const QUESTION_ADMIN_ACTIONS = ['addQuestion','updateQuestion','moveQuestion','deleteQuestion','questionHistory','questionHistoryDetail','undoQuestion'];

function questionAdmin_(data) {
  if (!['admin','maxnum'].includes(data.username)) throw Error('เฉพาะ Admin เท่านั้น');
  const user = quizCloudIdentity_(data);
  if (!user) throw Error('กรุณาเข้าสู่ระบบ Cloud อีกครั้ง');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const db = SpreadsheetApp.getActiveSpreadsheet();
    const book = user.book;
    let log = book.getSheetByName('Question History');
    if (!log) {
      log = book.insertSheet('Question History');
      log.appendRow(['Event','Time','Editor','Action','UUID','Category','Before','After','Revision','Status','Undo of']);
      log.setFrozenRows(1);
    }
    const events = log.getDataRange().getValues().slice(1);
    if (data.action === 'questionHistory') {
      const latest = new Map(events.map(e=>[e[4],e[0]]));
      const matching = events.reverse().filter(e => e.slice(0,8).join(' ').toLowerCase().includes(String(data.search || '').toLowerCase()));
      const offset = Math.max(0, Number(data.offset) || 0);
      return {success:true,total:matching.length,rows:matching.slice(offset,offset+25).map(e=>[...e.slice(0,11),latest.get(e[4])===e[0] && e[9]==="done" && ["deleteQuestion","updateQuestion"].includes(e[3])])};
    }
    if (data.action === 'questionHistoryDetail') {
      const event = events.find(row=>row[0]===data.event);
      if (!event) throw Error('ไม่พบรายการ');
      return {success:true,before:readQuestionSnapshot_(book,'Snapshot '+event[0]),after:readQuestionSnapshot_(book,'After '+event[0])};
    }
    if (data.action === 'undoQuestion') {
      const e = events.find(r => r[0] === data.event);
      if (!e || !['updateQuestion','deleteQuestion'].includes(e[3]) || e[9] !== 'done' ||
          events.filter(r=>r[4]===e[4]).pop()[0] !== e[0]) throw Error('รายการนี้ถูกเปลี่ยนต่อแล้ว');
      const current = locateQuestion_(db,e[4]);
      if (!current || current.getSheet().getName() !== e[5] || digestQuestion_(current) !== e[8]) throw Error('ข้อมูลเปลี่ยนแล้ว กรุณาตรวจสอบอีกครั้ง');
      const saved = book.getSheetByName('Snapshot '+e[0]);
      if (!saved) throw Error('ไม่พบสำเนาสำหรับกู้คืน');
      const event = beginQuestionEvent_(log,book,current,user,data.action,e[4],e[0]);
      const tmp = saved.copyTo(db);
      try {
        const width = saved.getLastColumn();
        tmp.getRange(2,1,1,width).copyTo(current.getCell(1,1));
        const formulas = saved.getRange(3,1,1,width).getNotes()[0];
        formulas.forEach((f,i)=>{ if (f) current.getCell(1,i+1).setFormula(f); });
      }
      finally { db.deleteSheet(tmp); }
      finishQuestionEvent_(log,event,current);
      return {success:true,sheet:e[5],questionId:e[5]+'::'+current.getRow()};
    }
    const source = String(data.questionId || data.sourceQuestionId || '').split('::');
    const name = data.action === 'addQuestion' ? data.sheetName : source[0];
    const sheet = findSheetSafely_(db,name);
    const destination = data.targetSheetName || data.destSheetName;
    if (!sheet || isSystemSheet_(sheet.getName()) || (data.action === 'moveQuestion' && (!db.getSheetByName(destination) || isSystemSheet_(destination)))) throw Error('หมวดข้อสอบไม่ถูกต้อง');
    let range = null;
    let uuid = Utilities.getUuid();
    if (data.action !== 'addQuestion') {
      const row = Number(source[1]);
      if (!Number.isInteger(row) || row < 3 || row > sheet.getLastRow()) throw Error('ไม่พบข้อสอบ');
      range = questionRange_(sheet,row);
      const text = sheet.getRange(row,resolveSheetColumnMap_(sheet).question).getDisplayValue();
      if (!text || !data.expectedQuestion || normalizeQuestion_(text) !== normalizeQuestion_(data.expectedQuestion)) throw Error('โจทย์เปลี่ยนแล้ว กรุณาซิงค์คลังก่อนทำรายการ');
      uuid = questionKey_(sheet,row);
    }
    const event = beginQuestionEvent_(log,book,range,user,data.action,uuid,'',sheet.getName());
    let result;
    if (data.action === 'deleteQuestion') {
      range.clearContent();
      range.clearNote();
      range.getCell(1,1).setValue("Deleted "+uuid);
      result = {success:true,sheet:name,row:range.getRow()};
    } else {
      data.editorUsername = user.username;
      data.editorName = user.username;
      result = JSON.parse(writeQuestion_(data).getContent());
      if (!result.success) throw Error(result.error || 'บันทึกไม่สำเร็จ');
      const target = db.getSheetByName(result.targetSheet || result.sheet);
      range = questionRange_(target,result.newRow || result.row);
      if (data.action !== 'updateQuestion') questionKey_(target,range.getRow(),uuid);
    }
    finishQuestionEvent_(log,event,range);
    return result;
  } finally { lock.releaseLock(); }
}

function normalizeQuestion_(v) { return String(v).replace(/<br\s*\/?>/gi,' ').replace(/<[^>]*>/g,'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim(); }
function questionRange_(sheet,row) { return sheet.getRange(row,1,1,Math.max(sheet.getLastColumn(),19)); }
function questionKey_(sheet,row,id) {
  const full = sheet.getRange(row+':'+row);
  const old = full.getDeveloperMetadata().find(m=>m.getKey()==='PLE_UUID' && m.getLocation().getRow()?.getRow()===row);
  if (old) return old.getValue();
  const value = id || Utilities.getUuid();
  full.addDeveloperMetadata('PLE_UUID',value);
  return value;
}
function locateQuestion_(db,id) {
  const found = db.createDeveloperMetadataFinder().withKey('PLE_UUID').withValue(id).find();
  if (found.length !== 1) return null;
  const row = found[0].getLocation().getRow();
  return questionRange_(row.getSheet(),row.getRow());
}
function questionPreview_(r) {
  if (!r) return '';
  const values = r.getDisplayValues()[0], notes = r.getNotes()[0], formulas = r.getFormulas()[0];
  const headers = r.getSheet().getRange(2,1,1,r.getNumColumns()).getDisplayValues()[0];
  return values.map((v,i)=>[headers[i] || String(i+1),v,notes[i],formulas[i]]).filter(a=>a.slice(1).some(Boolean)).map(a=>a.filter(Boolean).join(' · ')).join('\n');
}
function digestQuestion_(r) {
  const values = r.getValues()[0], formulas = r.getFormulas()[0];
  const cells = values.map((v,i)=>{
    if (formulas[i]) return formulas[i];
    if (v && v.valueType === SpreadsheetApp.ValueType.IMAGE) {
      return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,UrlFetchApp.fetch(v.getContentUrl()).getBlob().getBytes()));
    }
    return v;
  });
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify([cells,r.getNotes()])));
}
function beginQuestionEvent_(log,book,r,user,action,uuid,parent,category) {
  const id = Utilities.getUuid();
  if (r) saveQuestionSnapshot_(book,r,'Snapshot '+id);
  log.appendRow([id,new Date(),user.username,action,uuid,category || r.getSheet().getName(),questionPreview_(r).slice(0,48000),'','','pending',parent]);
  return log.getLastRow();
}
function saveQuestionSnapshot_(book,r,title) {
    const id = Utilities.getUuid();
    const db = r.getSheet().getParent();
    const tmp = db.insertSheet('Log_Stage_'+id);
    try {
      if (tmp.getMaxColumns()<r.getNumColumns()) tmp.insertColumnsAfter(tmp.getMaxColumns(),r.getNumColumns()-tmp.getMaxColumns());
      tmp.deleteRows(4,tmp.getMaxRows()-3);
      r.getSheet().getRange(2,1,1,r.getNumColumns()).copyTo(tmp.getRange(1,1));
      r.copyTo(tmp.getRange(2,1));
      tmp.getRange(3,1,1,r.getNumColumns()).setNotes(r.getFormulas());
      tmp.copyTo(book).setName(title).hideSheet();
    } finally { db.deleteSheet(tmp); }
}
function finishQuestionEvent_(log,event,r) {
  SpreadsheetApp.flush();
  saveQuestionSnapshot_(log.getParent(),r,'After '+log.getRange(event,1).getValue());
  log.getRange(event,8,1,3).setValues([[questionPreview_(r).slice(0,48000),digestQuestion_(r),'done']]);
}

function readQuestionSnapshot_(book,title) {
  const sheet = book.getSheetByName(title);
  if (!sheet) return null;
  const width = sheet.getLastColumn();
  const headers = sheet.getRange(1,1,1,width).getDisplayValues()[0];
  const range = sheet.getRange(2,1,1,width);
  const values = range.getValues()[0], display = range.getDisplayValues()[0], notes = range.getNotes()[0];
  const formulas = sheet.getRange(3,1,1,width).getNotes()[0];
  return values.map((value,i)=>{
    let image = '';
    if (value && value.valueType === SpreadsheetApp.ValueType.IMAGE) image = value.getContentUrl();
    if (!image && /รูป|image/i.test(headers[i])) {
      const match = String(formulas[i] || '').match(/IMAGE\(\s*"([^"]+)"/i);
      const url = match ? match[1] : (notes[i] || display[i]);
      if (/^https:\/\//i.test(url)) image = url;
    }
    return {label:headers[i] || String(i+1),text:formulas[i] || display[i],note:notes[i],image};
  }).filter(cell=>cell.text || cell.note || cell.image);
}
