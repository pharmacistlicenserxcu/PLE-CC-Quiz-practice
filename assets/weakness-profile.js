// Use the same category catalogue and account history as the lobby.
const wpDialog = document.getElementById('weaknessProfileModal');
const wpBody = document.getElementById('wpModalBody');
const wpTracks = document.getElementById('wpTrackFilterGroup');
let wpView = 'cat', wpTrack = 'all', wpMode = 'current';
const wpPageSize = 12;

function wpScope() {
  const labels = {clinic:'Clinic', product:'Product', sap:'SAP'};
  const questions = new Map();
  const allowed = getVisibleCategories('all');
  const tracks = new Set(allowed.map(cat => labels[getCategoryTrack(cat)]));
  for (const cat of allowed) {
    const defaultTrack = labels[getCategoryTrack(cat)];
    for (const q of allQuestionsMap[cat.name] || []) {
      if (q?.id == null || questions.has(String(q.id))) continue;
      const track = q.track ? labels[getSimulationQuestionTrack(q)] : defaultTrack;
      if (!tracks.has(track)) continue;
      questions.set(String(q.id), {q, track, category:q.category || cat.name});
    }
  }
  return {tracks:Object.values(labels).filter(t => tracks.has(t)), questions};
}

function computeWeaknessProfileStats(trackFilter = 'all', scope = wpScope()) {
  const stats = {attempted:0,currentCorrect:0,currentWrong:0,cumulativeWrong:0,missedQuestions:[]};
  const chapters = new Map(), topics = new Map();
  const sum = (a,b) => a == null || b == null ? null : a+b;
  function record(map, key, item, subtopic) {
    if (!map.has(key)) map.set(key, {
      key, track:item.track, category:item.category, name:subtopic || item.category,
      attempted:0, currentWrong:0, wrongCount:0, ever:false
    });
    const group = map.get(key);
    group.attempted++;
    if (!item.isCorrect) group.currentWrong++;
    group.wrongCount = sum(group.wrongCount,item.wrongCount);
    group.ever ||= item.ever;
  }
  for (const [id, rec] of Object.entries(getQuizProgress())) {
    const entry = scope.questions.get(id);
    if (!entry || typeof rec?.isCorrect !== 'boolean' || rec.selected === 0) continue;
    const {track,category,q} = entry;
    if (trackFilter !== 'all' && track !== trackFilter) continue;
    const wrongCount = Number.isSafeInteger(rec.wrongCount) && rec.wrongCount >= (rec.isCorrect ? 0 : 1)
      ? rec.wrongCount : null;
    const item = {...entry, isCorrect:rec.isCorrect, selected:rec.selected, wrongCount,
      ever:!rec.isCorrect || wrongCount > 0 || !!rec.lastWrongAt || !!rec.everWrong,
      lastWrongAt:rec.lastWrongAt || (!rec.isCorrect && rec.timestamp) || '',
      catKey:JSON.stringify([track,category]), subKeys:[]};
    stats.attempted++;
    if (item.isCorrect) stats.currentCorrect++; else stats.currentWrong++;
    stats.cumulativeWrong = sum(stats.cumulativeWrong,wrongCount);
    record(chapters,item.catKey,item);
    const subs = new Set(getQuestionSubtopics(q));
    if (!subs.size) subs.add(category);
    for (const sub of subs) {
      const key = JSON.stringify([track,category,sub]);
      item.subKeys.push(key);
      record(topics,key,item,sub);
    }
    if (item.ever) stats.missedQuestions.push(item);
  }
  const byCount = (a,b) => (b.wrongCount ?? -1) - (a.wrongCount ?? -1);
  const ranked = map => [...map.values()].filter(g => g.ever).sort((a,b) =>
    b.currentWrong-a.currentWrong || byCount(a,b) || b.currentWrong/b.attempted-a.currentWrong/a.attempted);
  stats.weakCats = ranked(chapters);
  stats.weakSubs = ranked(topics);
  stats.missedQuestions.sort((a,b) => Number(a.isCorrect)-Number(b.isCorrect) || byCount(a,b) ||
    (Date.parse(b.lastWrongAt)||0)-(Date.parse(a.lastWrongAt)||0));
  return stats;
}

function openWeaknessProfileModal(track) {
  const scope = wpScope();
  const initial = track || (currentAppMode === 'quiz' ? activeQuizQuestions[currentQuestionIndex]?.track :
    currentAppMode === 'browse' ? document.getElementById('browseTrackFilter').value : reviewTrackContext);
  document.getElementById('wpUserPill').textContent = document.getElementById('lobbyUserNameBadge').textContent.trim() || 'ผู้ใช้งาน';
  wpView = 'cat';
  wpMode = 'current';
  wpTracks.replaceChildren();
  for (const name of ['all',...scope.tracks]) {
    const button = document.createElement('button');
    button.dataset.wptrack = name;
    button.textContent = name === 'all' ? 'ทุกวิชา' : name;
    button.onclick = () => setWeaknessTrackFilter(name);
    wpTracks.append(button);
  }
  if (!wpDialog.open) wpDialog.showModal();
  setWeaknessTrackFilter(scope.tracks.find(t => t.toLowerCase() === initial?.toLowerCase()) || 'all',scope);
}
function closeWeaknessProfileModal() { wpDialog.close(); }
function setWeaknessTrackFilter(track,scope) {
  wpTrack = track;
  for (const btn of wpTracks.children) btn.setAttribute('aria-pressed',String(btn.dataset.wptrack === track));
  renderWeaknessProfileModal(scope);
}
function wpCount(count) { return count == null ? 'ไม่มีข้อมูล' : count + ' ครั้ง'; }

function wpQuestionRow(item) {
  const {q, selected, track, category, isCorrect, wrongCount} = item;
  const context = q.caseContext || q.caseStem;
  const plain = text => String(text || '').replace(/<[^>]+>|\s|\*/g,'');
  const separateCase = context && !plain(q.question).includes(plain(context));
  function answer(n) {
    if (!Number.isInteger(n) || n < 1 || n > q.choices?.length) return 'ไม่มีข้อมูล';
    const text = formatChoiceText(cleanChoiceString(q.choices[n-1] || ''));
    return `${THAI_CHOICE_LETTERS[n-1] || n+'.'} ${text}${choiceImageHtml(q,n-1)}`;
  }
  const image = (src,alt) => src ? `<img loading="lazy" src="${escapeAttr(src)}" alt="${alt}" onclick="openImgLightbox(this.src)">` : '';
  return `<details class="wp-question">
    <summary><small>${escapeHtml(track)} · ${escapeHtml(category)} ·
      <b class="wp-state ${isCorrect?'fixed':''}">${isCorrect?'แก้ถูกแล้ว':'ยังตอบผิด'}</b> · ผิดสะสม ${wpCount(wrongCount)}</small>
      <div class="wp-preview">${formatQuestionText(q.question)}</div>
    </summary>
    ${separateCase ? '<div>'+renderCaseContextForQuestion(q,formatQuestionText)+'</div>' : ''}
    ${image(q.questionImage,'รูปโจทย์')}
    <div>คำตอบล่าสุด · ${answer(selected)}</div>
    <div class="wp-answer">คำตอบที่ถูก · ${answer(q.answer)}</div>
    ${image(q.answerImage,'รูปเฉลย')}
  </details>`;
}

function wpGroupRow(item,index) {
  const {track,category,name,attempted,currentWrong,wrongCount} = item;
  return `<article class="wp-row">
    <span class="wp-number">${String(index+1).padStart(2,'0')}</span>
    <div><small>${escapeHtml(track)}${wpView==='sub'?' · '+escapeHtml(category):''}</small>
      <h3>${escapeHtml(name)}</h3>
      <p><b>${currentWrong?'ยังผิด '+currentWrong+' ข้อ':'แก้ถูกแล้ว'}</b> จากที่ทำ ${attempted} ข้อ
        <span>· ผิดสะสม ${wpCount(wrongCount)}</span></p></div>
    ${currentWrong?`<button data-drill="${index}">ฝึก ${currentWrong} ข้อ →</button>`:''}
  </article>`;
}

function renderWeaknessProfileModal(scope) {
  const stats = computeWeaknessProfileStats(wpTrack,scope);
  const {attempted,currentCorrect,currentWrong,cumulativeWrong} = stats;
  wpBody.scrollTop = 0;
  if (!attempted) {
    wpBody.innerHTML = '<p class="wp-empty">ยังไม่มีประวัติในวิชานี้</p>';
    return;
  }
  const acc = Math.round(100*currentCorrect/attempted);
  const current = wpMode === 'current';
  const source = wpView==='cat' ? stats.weakCats : wpView==='sub' ? stats.weakSubs : stats.missedQuestions;
  const items = current ? source.filter(it => wpView==='question' ? !it.isCorrect : it.currentWrong>0) : source;
  wpBody.innerHTML = `
    <section class="wp-summary">
      <div class="wp-ring" style="--score:${acc}%"><strong>${acc}%</strong></div>
      <div><h3>ความแม่นยำล่าสุด</h3><p>ตอบถูก ${currentCorrect} จาก ${attempted} ข้อ</p></div>
      <div class="wp-totals"><span>ยังตอบผิด <b>${currentWrong} ข้อ</b></span><span>ผิดสะสม <b>${wpCount(cumulativeWrong)}</b></span></div>
      <button id="wpDrillAllBtn" ${currentWrong?'':'disabled'}>${currentWrong?'ฝึกข้อที่ยังผิดทั้งหมด →':'แก้ถูกครบแล้ว'}</button>
    </section>
    <div class="wp-options"><div role="group" aria-label="รูปแบบรายการ">
      ${Object.entries({cat:'บทเรียน',sub:'หัวข้อย่อย',question:'รายข้อ'}).map(([key,name])=>
        `<button data-view="${key}" aria-pressed="${key===wpView}">${name}</button>`).join('')}
    </div><select aria-label="กรองสถานะคำตอบ"><option value="current">ยังตอบผิด</option><option value="ever" ${current?'':'selected'}>เคยผิดทั้งหมด</option></select></div>
    <p class="wp-hint" role="status">${wpView==='question'?'เลือกโจทย์เพื่อดูคำตอบล่าสุดและเฉลย':'เรียงตามจำนวนข้อที่ยังผิดมากที่สุด'} · ${items.length} รายการ</p>
    <section class="wp-list"></section><button class="wp-more"></button>`;
  wpBody.querySelector('#wpDrillAllBtn').onclick = () => launchWeaknessDrill('all');
  for (const b of wpBody.querySelectorAll('[data-view]')) b.onclick = () => {
    wpView=b.dataset.view;
    renderWeaknessProfileModal();
    wpBody.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  };
  wpBody.querySelector('select').onchange = e => {
    wpMode=e.target.value;
    renderWeaknessProfileModal();
    wpBody.querySelector('select').focus({preventScroll:true});
  };
  const list = wpBody.querySelector('.wp-list');
  const more = wpBody.querySelector('.wp-more');
  list.onclick = e => {
    const btn = e.target.closest('[data-drill]');
    if (btn) launchWeaknessDrill(wpView,items[Number(btn.dataset.drill)]);
  };
  if (!items.length) list.innerHTML = `<p class="wp-empty">${current && source.length ?
    'แก้ถูกครบแล้ว เลือก “เคยผิดทั้งหมด” เพื่อดูข้อที่แก้ถูกแล้ว' : 'ไม่มีข้อที่เคยตอบผิดในวิชานี้'}</p>`;
  let offset = 0;
  function appendPage() {
    const top = wpBody.scrollTop;
    const start = offset;
    for (const item of items.slice(start,start+wpPageSize)) {
      list.insertAdjacentHTML('beforeend',wpView==='question' ? wpQuestionRow(item) : wpGroupRow(item,offset));
      if (wpView==='question') renderMathInContainer(list.lastElementChild);
      offset++;
    }
    if (start) list.children[start].querySelector('summary,button')?.focus({preventScroll:true});
    if (offset === items.length) more.remove();
    else more.textContent = `แสดงเพิ่มอีก ${Math.min(wpPageSize,items.length-offset)} รายการ`;
    wpBody.scrollTop = top;
  }
  more.onclick = appendPage;
  appendPage();
}

function launchWeaknessDrill(view,group) {
  // Re-read permissions and latest answers, independently of list pagination.
  const scope = wpScope();
  if (wpTrack !== 'all' && !scope.tracks.includes(wpTrack)) {
    openWeaknessProfileModal('all');
    return;
  }
  const {missedQuestions} = computeWeaknessProfileStats(wpTrack,scope);
  const qs = missedQuestions.filter(m => !m.isCorrect && (view==='all' ||
    (view==='cat' ? m.catKey === group.key : m.subKeys.includes(group.key)))).map(m => m.q);
  if (!qs.length || (group && qs.length !== group.currentWrong)) {
    renderWeaknessProfileModal();
    return;
  }
  closeWeaknessProfileModal();
  closeUnifiedToolsModal();
  setAppQuizMode('practice');
  stopQuizCountdownTimer();
  currentSubtopic = scrollFilterSubtopic = '__all__';
  practiceExamTypeFilter = scrollFilterExamType = 'all';
  practiceExamYearFilter = scrollFilterExamYear = 'all';
  document.getElementById('quizSubtopicRow').style.display = 'none';
  currentCategory = null;
  const label = group ? [group.track, group.category, view==='sub' && group.name].filter(Boolean).join(' · ') :
    wpTrack==='all' ? 'ทุกวิชา' : wpTrack;
  startQuizWithQuestions(qs,'ทบทวนข้อที่ยังผิด · '+label,{skipRestore:true,review:true});
}
