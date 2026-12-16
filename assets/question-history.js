async function sendQuestionAdminRequest(payload, { signal } = {}) {
  const login = pokemonCloudLogin();
  if (!login || !isUserAllowedAdmin(login.username)) throw Error('กรุณาเข้าสู่ระบบ Cloud ด้วยบัญชี Admin');
  const id = String(payload.questionId || payload.sourceQuestionId || '');
  const category = id.split('::')[0];
  const original = (allQuestionsMap[category] || []).find(q=>String(q.id) === id)
    || (id && Object.values(allQuestionsMap).flat().find(q=>String(q.id) === id));
  const response = await fetch(window.QUIZ_GAS_WEBAPP_URL, {
    method:'POST', headers:{'Content-Type':'text/plain;charset=UTF-8'}, cache:'no-store', signal,
    body:JSON.stringify({expectedQuestion:original?.question, expectedStem:original?.caseStem,
      expectedItem:original?.itemNo, expectedChoices:original?.choices, ...payload,
      username:login.username, token:login.token})
  });
  if (!response.ok) throw Error('เชื่อมต่อ Google Sheet ไม่สำเร็จ');
  const result = await response.json();
  if (!result.success) {
    const error = new Error(result.error || result.message || 'บันทึกไม่สำเร็จ');
    error.code = result.code;
    if (error.code === 'EDIT_CONFLICT') window.showPaperEditorConflict?.();
    throw error;
  }
  return result;
}

async function openQuestionHistory() {
  if (!browseAdminMode || !isUserAllowedAdmin(currentUser?.username)) return;
  const dialog = document.getElementById('questionHistoryDialog');
  const search = document.getElementById('historySearch');
  const rows = document.getElementById('historyRows');
  const more = document.getElementById('historyMore');
  if (!dialog.open) dialog.showModal();
  let offset = 0;
  let generation = 0;
  async function load(reset) {
    const seq = ++generation;
    more.hidden = true;
    if (reset) { offset = 0; rows.textContent = 'กำลังโหลด…'; }
    try {
      const result = await sendQuestionAdminRequest({action:'questionHistory', search:search.querySelector('input').value, offset});
      if (seq !== generation || !dialog.open) return;
      if (reset) rows.textContent = result.total ? '' : 'ไม่พบรายการ';
      for (const [id,time,user,action,uuid,category,before,after,,status,parent,eligible] of result.rows) {
        const details = document.createElement('details');
        const summary = document.createElement('summary');
        const labels = {updateQuestion:'แก้ไข',deleteQuestion:'ลบ',moveQuestion:'ย้าย',addQuestion:'เพิ่ม',undoQuestion:'ย้อนรายการ'};
        summary.textContent = [new Date(time).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}),user,labels[action],category,status==='done'?'':'รอตรวจสอบ'].filter(Boolean).join(' · ');
        details.append(summary);
        const pre = document.createElement('pre');
        pre.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere';
        pre.textContent = ['รหัสข้อสอบ '+uuid,parent && 'ย้อนรายการ '+parent,'ก่อนเปลี่ยน',before || '—','หลังเปลี่ยน',after || '—'].filter(Boolean).join('\n');
        details.append(pre);
        let detailLoaded = false;
        details.ontoggle = async () => {
          if (!details.open || detailLoaded) return;
          detailLoaded = true;
          try {
            const snapshots = await sendQuestionAdminRequest({action:'questionHistoryDetail',event:id});
            const content = document.createDocumentFragment();
            for (const [label,cells] of [['ก่อนเปลี่ยน',snapshots.before],['หลังเปลี่ยน',snapshots.after]]) {
              const heading = document.createElement('h4');
              heading.textContent = label;
              content.append(heading);
              for (const cell of cells || []) {
                const line = document.createElement('div');
                line.style.whiteSpace = 'pre-wrap';
                line.textContent = [cell.label,cell.text,cell.note].filter(Boolean).join(' · ');
                content.append(line);
                if (cell.image && /^https:\/\//i.test(cell.image)) {
                  const image = document.createElement('img');
                  image.src = cell.image;
                  image.alt = cell.label;
                  image.referrerPolicy = 'no-referrer';
                  image.style.cssText = 'max-width:100%;max-height:300px';
                  content.append(image);
                }
              }
            }
            const metadata = document.createElement('div');
            metadata.textContent = ['รหัสข้อสอบ '+uuid,parent && 'ย้อนรายการ '+parent].filter(Boolean).join(' · ');
            pre.replaceChildren(metadata,content);
          } catch (e) { detailLoaded = false; showToast(e.message); }
        };
        if (eligible) {
          const undo = document.createElement('button');
          undo.textContent = 'ย้อนรายการ';
          undo.onclick = async () => {
            if (!confirm('ยืนยันการย้อนรายการนี้?')) return;
            undo.disabled = true;
            try {
              const done = await sendQuestionAdminRequest({action:'undoQuestion',event:id});
              await load(true);
              const live = await fetchLiveSheetQuestions(done.sheet);
              if (!Array.isArray(live)) throw Error('ย้อนสำเร็จแล้ว กรุณาซิงค์ข้อมูลคลัง');
              allQuestionsMap[done.sheet] = live;
              const cat = categories.find(c=>c.name===done.sheet);
              if (cat) cat.count = live.length;
              deleteAdminLocalOverride(done.questionId);
              renderBrowseList(true);
              showToast('ย้อนรายการแล้ว');
            } catch (e) { showToast(e.message); undo.disabled = false; }
          };
          details.append(undo);
        }
        rows.append(details);
      }
      offset += result.rows.length;
      more.hidden = offset >= result.total;
    } catch (e) { if (seq === generation) rows.textContent = e.message; }
  }
  search.onsubmit = e => { e.preventDefault(); load(true); };
  more.onclick = () => load(false);
  await load(true);
}

function bankAddress(q) {
  return {questionId:q.id, courseCode:q.courseCode || '', bank:q.sourceBank || 'CC'};
}
async function openBankEditor(q, options = {}) {
  const address = bankAddress(q);
  const dialog = document.createElement('dialog');
  dialog.style.cssText='width:min(600px,94vw);max-height:88dvh;overflow:auto;border:1px solid #cbd5e1;border-radius:18px;padding:22px;color:#163735;font:inherit';
  dialog.innerHTML='<form><button type="button" style="float:right" aria-label="ปิด">ปิด</button><strong></strong><section></section><p role="status">กำลังอ่านข้อมูลจาก Google Sheets…</p><button class="submit-btn" disabled>บันทึกลง Google Sheets</button></form>';
  const form=dialog.firstElementChild, status=form.querySelector('p'), save=form.lastElementChild;
  form.querySelector('strong').textContent='แก้ไขข้อสอบ · '+q.id;
  form.firstElementChild.onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
  try {
    const record=await sendQuestionAdminRequest({...address,action:'bankRead',expectedQuestion:q.question});
    if (!record.fields || record.bank!==address.bank || record.questionId!==q.id) throw Error('ระบบหลังบ้านยังไม่รองรับคลังนี้');
    const labels={3:'คำถาม',4:record.kind==='tf'?'เฉลย (ถูก หรือ ผิด)':'คำตอบที่ยอมรับได้ คั่นด้วย |',10:'เฉลย (1–5)',11:'คำอธิบายเฉลย',13:'หัวข้อหลัก (M)',14:'หัวข้อย่อย (N)',17:'ประเภทแหล่งข้อสอบ',18:'ปี / รหัสชุด',20:'สถานการณ์หรือข้อมูลผู้ป่วย'};
    const inputs={};
    for(const [key,value] of Object.entries(record.fields)) {
      const label=document.createElement('label');
      label.textContent=labels[key] || 'ตัวเลือก '+(key-4);
      label.style.cssText='display:block;margin-top:12px';
      const field=document.createElement(['3','11','20'].includes(key)?'textarea':'input');
      field.className='form-input';
      field.style.cssText='display:block;width:100%;box-sizing:border-box';
      field.rows=4;
      field.value=value;
      inputs[key]=field;
      label.append(field);
      form.querySelector('section').append(label);
    }
    status.textContent='รูปแบบ '+record.kind.toUpperCase()+' · ระบบจะบันทึกเฉพาะช่องที่แก้ไข';
    save.disabled=false;
    form.onsubmit=async e=>{
      e.preventDefault();
      if(save.disabled)return;
      const changes={};
      for(const [k,input] of Object.entries(inputs))if(input.value!==record.fields[k]) changes[k]=input.value.trim();
      if(!Object.keys(changes).length){status.textContent='ยังไม่มีการเปลี่ยนแปลง';return;}
      save.disabled=true;
      status.textContent='กำลังบันทึก…';
      try {
        const result=await sendQuestionAdminRequest({...address,action:'bankEdit',changes,revision:record.revision});
        if(result.questionId!==q.id || result.bank!==address.bank || !result.revision)throw Error('ไม่พบคำยืนยันจากชีต');
        const v=result.fields;
        const patch={question:v[3],explanation:v[11],topic:v[13],subtopic:v[14],examType:v[17],examYear:v[18],caseStem:v[20],caseContext:v[20]};
        if(record.kind==='short')patch.acceptedAnswers=v[4].split('|').map(t=>t.trim()).filter(Boolean);
        else if(record.kind==='tf')patch.answer=/^(true|t|ถูก|จริง|1|yes|ใช่)$/i.test(v[4])?1:2;
        else {patch.choices=[5,6,7,8,9].map((c,i)=>v[c]??q.choices?.[i]??'').filter((x,i)=>i<4||x);patch.answer=Number(v[10]);}
        const pool=[q,...(activeQuizQuestions||[]),...Object.values(allQuestionsMap).flat(),...Object.values(browseScope?.rows||{}).flat()];
        for(const x of pool) if(x?.id===q.id)Object.assign(x,patch);
        window.StudyHub.updateLoaded(q.id,patch);
        delete browseUserAnswers[q.id];
        dialog.close();
        if (typeof options?.onSaved === 'function') await options.onSaved(result);
        if(currentAppMode==='browse')await prepareBrowse();
        else if(typeof refreshAppViewsAfterQuestionEdit==='function')refreshAppViewsAfterQuestionEdit();
        showToast('บันทึกลงชีตแล้ว · Compile เพื่อเผยแพร่ให้ผู้ใช้อื่น');
      } catch(err){status.textContent=err.message+' · กรุณาปิดแล้วเปิดใหม่เพื่อตรวจข้อมูล';}
    };
  } catch(err){status.textContent=err.message;}
}
