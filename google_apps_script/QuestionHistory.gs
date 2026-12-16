const QUESTION_ADMIN_ACTIONS = ['addQuestion','updateQuestion','moveQuestion','deleteQuestion','readQuestionForEdit','questionHistory','questionHistoryDetail','undoQuestion'];

function questionAdmin_(data) {
  if (!['admin','maxnum'].includes(String(data.username || '').trim().toLowerCase())) throw Error('เฉพาะ Admin เท่านั้น');
  const user = quizCloudIdentity_(data);
  if (!user) throw Error('กรุณาเข้าสู่ระบบ Cloud อีกครั้ง');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const db = SpreadsheetApp.getActiveSpreadsheet();
    if (data.action === 'readQuestionForEdit') return readQuestionForEdit_(db, data);
    const book = user.book;
    let log = book.getSheetByName('Question History');
    if (!log) {
      log = book.insertSheet('Question History');
      log.appendRow(['Event','Time','Editor','Action','UUID','Category','Before','After','Revision','Status','Undo of','Before snapshot','After snapshot']);
      log.setFrozenRows(1);
    }
    // Saving a question does not need to load the existing history.
    const needsHistory = ['questionHistory', 'questionHistoryDetail', 'undoQuestion'].includes(data.action);
    const last = needsHistory ? log.getLastRow() : 0;
    const events = last > 1 ? log.getRange(2, 1, last - 1, 11).getValues() : [];
    if (data.action === 'questionHistory') {
      const latest = new Map(events.map(e=>[e[4],e[0]]));
      const matching = events.reverse().filter(e => e.slice(0,8).join(' ').toLowerCase().includes(String(data.search || '').toLowerCase()));
      const offset = Math.max(0, Number(data.offset) || 0);
      return {success:true,total:matching.length,rows:matching.slice(offset,offset+25).map(e=>[...e.slice(0,11),latest.get(e[4])===e[0] && e[9]==="done" && ["deleteQuestion","updateQuestion"].includes(e[3])])};
    }
    if (data.action === 'questionHistoryDetail') {
      const index = events.findIndex(row => row[0] === data.event);
      if (index < 0) throw Error('ไม่พบรายการ');
      const [before, after] = readPackedQuestionEvent_(log, index + 2);
      return {
        success: true,
        before: before ? questionSnapshotDetails_(before) : readQuestionSnapshot_(book, 'Snapshot ' + data.event),
        after: after ? questionSnapshotDetails_(after) : readQuestionSnapshot_(book, 'After ' + data.event)
      };
    }
    if (data.action === 'undoQuestion') {
      const index = events.findIndex(row => row[0] === data.event);
      const e = events[index];
      if (!e || !['updateQuestion','deleteQuestion'].includes(e[3]) || e[9] !== 'done') {
        throw Error('รายการนี้ถูกเปลี่ยนต่อแล้ว');
      }
      const latest = events.slice(index + 1).reverse().find(row => row[4] === e[4]) || e;
      const retry = latest !== e && latest[3] === 'undoQuestion' && latest[10] === e[0] && latest[9] === 'done';
      if (latest !== e && !retry) throw Error('รายการนี้ถูกเปลี่ยนต่อแล้ว');
      const current = locateQuestion_(db, e[4]);
      const currentCells = current && readQuestionCells_(current);
      const revision = currentCells && digestQuestion_(currentCells);
      if (!current || current.getSheet().getName() !== e[5] || revision !== latest[8]) {
        throw Error('ข้อมูลเปลี่ยนแล้ว กรุณาตรวจสอบอีกครั้ง');
      }
      const [before] = readPackedQuestionEvent_(log, index + 2);
      if (retry && !before) throw Error('รายการนี้ถูกเปลี่ยนต่อแล้ว');
      const saved = before ? null : book.getSheetByName('Snapshot ' + e[0]);
      if (!before && !saved) throw Error('ไม่พบสำเนาสำหรับกู้คืน');
      const original = before ? unpackQuestionCells_(before) : null;
      const originalRevision = original && digestQuestion_(original);
      const result = {success:true,sheet:e[5],questionId:e[5]+'::'+current.getRow()};
      if (retry && revision === originalRevision) return result;
      const event = beginQuestionEvent_(log, book, current, user, data.action, e[4], e[0], e[5], currentCells, !!before);
      if (before) {
        restorePackedQuestion_(current, original);
      } else {
        const tmp = saved.copyTo(db);
        try {
          const width = saved.getLastColumn();
          tmp.getRange(2,1,1,width).copyTo(current.getCell(1,1));
          const formulas = saved.getRange(3,1,1,width).getNotes()[0];
          formulas.forEach((f,i)=>{ if (f) current.getCell(1,i+1).setFormula(f); });
        } finally { db.deleteSheet(tmp); }
      }
      finishQuestionEvent_(log, event, current, originalRevision);
      return result;
    }
    const located = data.questionKey ? locateQuestion_(db, data.questionKey) : null;
    const locatedCells = located && readQuestionCells_(located);
    if (data.questionKey && (!located || !data.revision || digestQuestion_(locatedCells) !== data.revision)) {
      return { success: false, code: 'EDIT_CONFLICT', error: 'ข้อสอบเปลี่ยนหลังเปิดฟอร์ม กรุณาเปิดข้อมูลล่าสุดเพื่อตรวจเทียบ' };
    }
    if (located) {
      const id = located.getSheet().getName() + '::' + located.getRow();
      data.questionId = id;
      data.sourceQuestionId = id;
    }
    const source = String(data.questionId || data.sourceQuestionId || '').split('::');
    const name = data.action === 'addQuestion' ? data.sheetName : source[0];
    const sheet = located ? located.getSheet() : findSheetSafely_(db,name);
    const destination = data.targetSheetName || data.destSheetName;
    if (!sheet || isSystemSheet_(sheet.getName()) || (data.action === 'moveQuestion' && (!db.getSheetByName(destination) || isSystemSheet_(destination)))) throw Error('หมวดข้อสอบไม่ถูกต้อง');
    let range = null;
    let map = null;
    let uuid = Utilities.getUuid();
    if (data.action !== 'addQuestion') {
      const row = Number(source[1]);
      if (!Number.isInteger(row) || row < 3 || row > sheet.getLastRow()) throw Error('ไม่พบข้อสอบ');
      range = located || questionRange_(sheet,row);
      map = resolveSheetColumnMap_(sheet);
      if (!located && !matchesEditorQuestion_(range.getDisplayValues()[0], map, data)) {
        throw Error('ระบุข้อสอบจากข้อมูลเดิมไม่ได้ กรุณาโหลดหมวดนี้ใหม่');
      }
      uuid = located ? data.questionKey : questionKey_(sheet,row);
    }
    const isUpdate = data.action === 'updateQuestion';
    const cells = locatedCells || (range && readQuestionCells_(range));
    const event = beginQuestionEvent_(log, book, range, user, data.action, uuid, '', sheet.getName(), cells, isUpdate);
    let result;
    if (data.action === 'deleteQuestion') {
      range.clearContent();
      range.clearNote();
      range.getCell(1,1).setValue("Deleted "+uuid);
      result = {success:true,sheet:name,row:range.getRow()};
    } else {
      data.editorUsername = user.username;
      data.editorName = user.username;
      const editRow = isUpdate ? { sheet, range, map, cells } : null;
      result = JSON.parse(writeQuestion_(data, editRow).getContent());
      if (!result.success) throw Error(result.error || 'บันทึกไม่สำเร็จ');
      if (!isUpdate) {
        const target = db.getSheetByName(result.targetSheet || result.sheet);
        range = questionRange_(target,result.newRow || result.row);
        questionKey_(target,range.getRow(),uuid);
      }
    }
    finishQuestionEvent_(log,event,range);
    return result;
  } finally { lock.releaseLock(); }
}

function normalizeQuestion_(value) {
  return String(value || '').normalize('NFC')
    .replace(/<\/?(?:br|p|div)\b[^>]*>/gi, ' ')
    .replace(/<\/?[a-z][a-z0-9]*\b[^>]*>/gi, '')
    .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/gi, entity => ({
      '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'"
    })[entity.toLowerCase()])
    .replace(/\*\*/g, '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
}

function matchesEditorQuestion_(row, map, data) {
  const cell = normalizeQuestion_(row[map.question - 1]);
  const context = normalizeQuestion_(row[map.caseContext - 1]);
  const expected = normalizeQuestion_(data.expectedQuestion);
  const stem = normalizeQuestion_(data.expectedStem);
  if (!cell || !expected) return false;
  if (data.expectedItem && String(row[0]).trim() !== String(data.expectedItem).trim()) return false;
  if (data.expectedChoices?.length) {
    const choicesMatch = data.expectedChoices.every((choice, index) =>
      normalizeQuestion_(choice).replace(/---/g, '').trim() ===
      normalizeQuestion_(row[map['c' + (index + 1)] - 1]).replace(/---/g, '').trim());
    if (!choicesMatch) return false;
  }
  return expected === cell || (context && (expected === context + ' ' + cell ||
    (stem === cell && expected.endsWith(' ' + cell))));
}

function readQuestionForEdit_(db, data) {
  const [name] = String(data.questionId || '').split('::');
  const sheet = findSheetSafely_(db, name);
  if (!sheet || isSystemSheet_(sheet.getName())) throw Error('ไม่พบหมวดข้อสอบ');
  let range = data.questionKey ? locateQuestion_(db, data.questionKey) : null;
  if (data.questionKey && !range) throw Error('ไม่พบข้อสอบนี้ในชีต');
  if (!range) {
    const map = resolveSheetColumnMap_(sheet);
    const last = sheet.getLastRow();
    if (last < 3) throw Error('ไม่พบข้อสอบในหมวดนี้');
    const rows = sheet.getRange(3, 1, last - 2, questionRange_(sheet, 3).getNumColumns()).getDisplayValues();
    const matches = rows.flatMap((values, index) => matchesEditorQuestion_(values, map, data) ? [index + 3] : []);
    if (matches.length !== 1) throw Error('ระบุข้อสอบจากข้อมูลเดิมไม่ได้ กรุณาโหลดหมวดนี้ใหม่');
    range = questionRange_(sheet, matches[0]);
  }

  const target = range.getSheet();
  const row = range.getRow();
  const map = resolveSheetColumnMap_(target);
  const cells = readQuestionCells_(range);
  const { values, formulas, notes } = cells;
  const display = range.getDisplayValues()[0];
  const read = key => display[map[key] - 1] || '';
  const nameNow = target.getName();
  if (!read('question') && !read('c1')) throw Error('ข้อสอบนี้ถูกลบแล้ว');
  const image = key => {
    const col = map[key];
    return resolveImageUrl_(formulas[col - 1] || values[col - 1] || notes[col - 1], nameNow, row, col);
  };
  const caseMatch = read('caseId').replace(/^\[CASE:\s*/i, '').replace(/\]$/, '').match(/^(CASE[_-].*?)(?:[_-]Q(\d+))?$/i);
  const caseGroupId = caseMatch?.[1] || '';
  return {
    success: true,
    question: {
      id: nameNow + '::' + row, rowIndex: row, itemNo: display[0], sheetName: nameNow, category: nameNow,
      questionKey: questionKey_(target, row), revision: digestQuestion_(cells),
      question: read('question'), caseContext: read('caseContext'),
      caseGroupId, caseOrder: Number(caseMatch?.[2] || 0),
      caseType: caseGroupId.match(/^CASE[_-]([A-Z]+)[_-]/i)?.[1] || '',
      choices: ['c1', 'c2', 'c3', 'c4', 'c5'].map(read), answer: parseInt(read('answer'), 10) || 1,
      questionImage: image('imgQ'), answerImage: image('imgA'), explanation: read('explanation'),
      topic: read('topic'), subtopic: read('subtopic'), track: read('track'),
      note: read('note'), examType: read('examType'), examYear: read('examYear')
    }
  };
}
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
function readQuestionCells_(range) {
  return { values: range.getValues()[0], formulas: range.getFormulas()[0], notes: range.getNotes()[0] };
}

function questionPreview_(headers, display, { notes, formulas }) {
  return display.map((v,i)=>[headers[i] || String(i+1),v,notes[i],formulas[i]])
    .filter(a=>a.slice(1).some(Boolean)).map(a=>a.filter(Boolean).join(' · ')).join('\n');
}

function digestQuestion_({ values, formulas, notes }) {
  const cells = values.map((v,i)=>{
    if (formulas[i]) return formulas[i];
    if (v && v.valueType === SpreadsheetApp.ValueType.IMAGE) {
      return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,UrlFetchApp.fetch(v.getContentUrl()).getBlob().getBytes()));
    }
    return v;
  });
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,JSON.stringify([cells,[notes]])));
}

// Ordinary rows can be recorded in the Cloud history log itself. Rich text and
// embedded cell images still use the sheet copy format to preserve those objects.
const PACKED_QUESTION_SNAPSHOT_PREFIX = 'row1:';
function packQuestionSnapshot_(range, cells, headers, display) {
  const {values, formulas, notes} = cells;
  const typed = [];
  for (let i = 0; i < values.length; i++) {
    const value = values[i];
    if (formulas[i]) typed.push(['formula', formulas[i]]);
    else if (value instanceof Date) typed.push(['date', value.getTime()]);
    else if (typeof value === 'string' && /^[=']/.test(value)) return '';
    else if (['string', 'number', 'boolean'].includes(typeof value)) typed.push(['value', value]);
    else return '';
  }
  const rich = range.getRichTextValues()[0];
  if (rich.some((cell, i) => !formulas[i] && cell && (cell.getLinkUrl() || cell.getRuns().length > 1))) return '';
  const data = JSON.stringify({ typed, headers, display, notes });
  const packed = PACKED_QUESTION_SNAPSHOT_PREFIX + Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(data, 'application/json', 'row.json')).getBytes());
  // A Google Sheets cell can hold at most 50,000 characters.
  return packed.length <= 48000 ? packed : '';
}

function readPackedQuestionEvent_(log, row) {
  if (log.getMaxColumns() < 13) return [];
  return log.getRange(row, 12, 1, 2).getValues()[0].map(value => {
    if (typeof value !== 'string' || !value.startsWith(PACKED_QUESTION_SNAPSHOT_PREFIX)) return null;
    const bytes = Utilities.base64Decode(value.slice(PACKED_QUESTION_SNAPSHOT_PREFIX.length));
    return JSON.parse(Utilities.ungzip(Utilities.newBlob(bytes, 'application/gzip')).getDataAsString());
  });
}

function unpackQuestionCells_({typed, notes}) {
  return {
    values: typed.map(([kind, value]) => kind === 'date' ? new Date(value) : kind === 'formula' ? '' : value),
    formulas: typed.map(([kind, value]) => kind === 'formula' ? value : ''),
    notes
  };
}

function restorePackedQuestion_(range, {values, formulas, notes}) {
  // A batch write otherwise reparses number-like and date-like text.
  const input = values.map((value, i) => formulas[i] || (typeof value === 'string' && value ? "'" + value : value));
  const target = range.getSheet().getRange(range.getRow(), 1, 1, values.length);
  target.setValues([input]);
  target.setNotes([notes]);
}

function beginQuestionEvent_(log, book, range, user, action, uuid, parent, category, cells, allowPacked) {
  const id = Utilities.getUuid();
  const headers = range ? range.getSheet().getRange(2, 1, 1, range.getNumColumns()).getDisplayValues()[0] : [];
  const display = range ? range.getDisplayValues()[0] : [];
  const before = range && allowPacked ? packQuestionSnapshot_(range, cells, headers, display) : '';
  if (range && !before) saveQuestionSnapshot_(book, range, 'Snapshot ' + id);
  if (before && log.getMaxColumns() < 13) log.insertColumnsAfter(log.getMaxColumns(), 13 - log.getMaxColumns());
  const entry = [id, new Date(), user.username, action, uuid, category,
    cells ? questionPreview_(headers, display, cells).slice(0,48000) : '', '', '', 'pending', parent];
  if (before) entry.push(before);
  log.appendRow(entry);
  // Keep the before snapshot durable even if a subsequent write does not finish.
  if (before) SpreadsheetApp.flush();
  return { id, row: log.getLastRow(), before, headers, parent };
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
function finishQuestionEvent_(log, event, range, expectedRevision = null) {
  SpreadsheetApp.flush();
  const cells = readQuestionCells_(range);
  const revision = digestQuestion_(cells);
  if (expectedRevision && revision !== expectedRevision) throw Error('ตรวจสอบค่าหลังย้อนแล้วไม่ตรงกับสำเนาเดิม');
  const display = range.getDisplayValues()[0];
  // A move can place the row on a sheet with a different header layout.
  const headers = event.before ? event.headers : range.getSheet().getRange(2, 1, 1, range.getNumColumns()).getDisplayValues()[0];
  const after = event.before ? packQuestionSnapshot_(range, cells, headers, display) : '';
  if (!after) saveQuestionSnapshot_(log.getParent(), range, 'After ' + event.id);
  const fields = [questionPreview_(headers, display, cells).slice(0,48000), revision, 'done'];
  if (after) fields.push(event.parent, event.before, after);
  log.getRange(event.row, 8, 1, fields.length).setValues([fields]);
}

function questionSnapshotDetails_({typed, headers, display, notes}) {
  const formulas = typed.map(([kind, value]) => kind === 'formula' ? value : '');
  return questionSnapshotFields_(headers, display, notes, formulas, []);
}

function readQuestionSnapshot_(book,title) {
  const sheet = book.getSheetByName(title);
  if (!sheet) return null;
  const width = sheet.getLastColumn();
  const headers = sheet.getRange(1,1,1,width).getDisplayValues()[0];
  const range = sheet.getRange(2,1,1,width);
  const values = range.getValues()[0], display = range.getDisplayValues()[0], notes = range.getNotes()[0];
  const formulas = sheet.getRange(3,1,1,width).getNotes()[0];
  return questionSnapshotFields_(headers, display, notes, formulas, values);
}

function questionSnapshotFields_(headers, display, notes, formulas, values) {
  return display.map((_,i)=>{
    const value = values[i];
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

// Resolve from the server's own course registry, never from a client file ID.
function bankEdit_(data) {
  if (!['admin','maxnum'].includes(String(data.username || '').trim().toLowerCase()) || !quizCloudIdentity_(data))
    throw Error('ต้องเข้าสู่ระบบด้วยบัญชีผู้ดูแล');
  const match = /^(.+)::([1-9]\d*)$/.exec(String(data.questionId || ''));
  if (!match || +match[2] < 3) throw Error('รหัสข้อสอบไม่ถูกต้อง');
  const [,title,number] = match;
  const subject = reportSubject_({questionId:data.questionId,courseCode:data.courseCode});
  if (subject ? subject.title !== title : !/^\d+\. /.test(title)) throw Error('วิชาไม่ตรงกับแหล่งข้อมูล');
  const bank = subject ? subject.bank : 'CC';
  if (bank !== data.bank) throw Error('คลังไม่ตรงกัน');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const book = subject ? SpreadsheetApp.openById(subject.file) : SpreadsheetApp.getActiveSpreadsheet();
    const sheet = book.getSheetByName(title);
    if (!sheet || +number > sheet.getLastRow() || !resolveSheetColumnMap_(sheet).mixed)
      throw Error('ไม่พบแถวหรือรูปแบบตารางไม่ตรง');
    const range = sheet.getRange(+number,1,1,21);
    const snap = () => {
      const row = range.getValues()[0], formulas = range.getFormulas()[0];
      const revision = Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
        JSON.stringify([bank,title,number,row,formulas]), Utilities.Charset.UTF_8));
      const kind = mixedSheetFields(row[1],row[3]).questionType || 'mcq';
      const columns = [3, ...(kind === 'mcq' ? [5,6,7,8,9,10] : [4]),11,13,14,17,18,20];
      const fields = {};
      for (const c of columns) if (!formulas[c-1]) fields[c] = String(row[c-1] ?? '');
      if (!fields[3] || fields[3].startsWith('[ย้ายไป')) throw Error('ข้อสอบนี้ถูกย้ายหรือไม่มีข้อมูลแล้ว');
      return {success:true,revision,kind,fields,bank,questionId:data.questionId};
    };
    const original = snap();
    if (data.action === 'bankRead') {
      if (normalizeQuestion_(original.fields[3]) !== normalizeQuestion_(data.expectedQuestion))
        throw Error('โจทย์ในชีตเปลี่ยนหรือย้ายแถวแล้ว กรุณา Compile ใหม่');
      return original;
    }
    if (data.revision !== original.revision) throw Error('ข้อมูลถูกแก้ไขแล้ว กรุณาเปิดข้อสอบอีกครั้ง');
    const changes = Object.entries(data.changes || {});
    for (const [key,value] of changes) {
      if (!Object.prototype.hasOwnProperty.call(original.fields,key) || typeof value !== 'string' ||
          value.length > 30000 || /^\s*=|<[a-zA-Z!\/]|^\[ย้ายไป/.test(value)) throw Error('ข้อมูลไม่ถูกต้อง');
      if ([3,4,5,6,7,8,10,13].includes(+key) && !value.trim()) throw Error('กรุณากรอกข้อมูลให้ครบ');
      if (key === '10' && !/^[1-5]$/.test(value)) throw Error('เฉลยต้องเป็นเลข 1 ถึง 5');
      if (key === '4') mixedSheetFields(original.kind,value);
    }
    if (original.kind === 'mcq') {
      const finalAns = Number(Object.prototype.hasOwnProperty.call(data.changes || {}, '10') ? data.changes['10'] : original.fields[10]);
      const finalC5 = String(Object.prototype.hasOwnProperty.call(data.changes || {}, '9') ? data.changes['9'] : (original.fields[9] || '')).trim();
      if (finalAns === 5 && !finalC5) throw Error('เฉลยข้อ 5 ต้องมีตัวเลือกที่ 5');
    }
    for (const [key,value] of changes) range.getCell(1,+key).setValue(key === '10' ? Number(value) : (value ? "'" + value : ''));
    SpreadsheetApp.flush();
    const saved = snap();
    if (changes.some(([key,value]) => saved.fields[key] !== value)) throw Error('อ่านกลับไม่ตรง กรุณาตรวจสอบชีต');
    return saved;
  } finally { lock.releaseLock(); }
}
