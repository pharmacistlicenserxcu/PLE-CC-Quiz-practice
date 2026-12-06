function quizProfilesSheet_() {
  const id = PropertiesService.getScriptProperties().getProperty('PLE_QUIZ_SHEET_ID');
  const book = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  return book?.getSheetByName('User_Profiles') || null;
}

function quizProfileRow_(sheet, username) {
  const count = sheet ? sheet.getLastRow() - 2 : 0;
  if (count <= 0) return 0;
  const match = sheet.getRange(3, 1, count, 1).createTextFinder(username)
    .matchCase(false).matchEntireCell(true).findNext();
  return match ? match.getRow() : 0;
}

function setupQuizAccountSheet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  if (!book?.getSheetByName('User_Profiles')) throw new Error('ไม่พบชีต User_Profiles');
  const props = PropertiesService.getScriptProperties();
  const linked = props.getProperty('PLE_QUIZ_SHEET_ID');
  if (linked && linked !== book.getId()) throw new Error('โปรเจกต์นี้เชื่อมกับไฟล์ Quiz อีกชุดอยู่แล้ว');
  props.setProperty('PLE_QUIZ_SHEET_ID', book.getId());
  SpreadsheetApp.getUi().alert('เชื่อมไฟล์ Quiz กับบัญชี Cloud แล้ว');
}

function quizActivationProperty_(secret, username) {
  return 'quiz_activation:' + pokemonCloudMac_(secret, 'user:' + username);
}

function quizActivationValid_(secret, username, code) {
  if (typeof code !== 'string' || !/^[a-f0-9]{32}$/.test(code)) return false;
  const raw = PropertiesService.getScriptProperties().getProperty(quizActivationProperty_(secret, username));
  let entry = null;
  try { entry = raw ? JSON.parse(raw) : null; } catch (_) {}
  return !!entry && typeof entry.hash === 'string' && entry.expires > Date.now() &&
    pokemonCloudSame_(entry.hash, pokemonCloudMac_(secret, 'quiz-activation:' + username + ':' + code));
}

function issueQuizActivationCode() {
  const ui = SpreadsheetApp.getUi();
  const response = ui.prompt('เปิดใช้บัญชี Quiz เดิม', 'กรอก Username ที่ยืนยันกับเจ้าของบัญชีแล้ว', ui.ButtonSet.OK_CANCEL);
  if (response.getSelectedButton() !== ui.Button.OK) return;
  const username = response.getResponseText().trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(username) || username === 'anonymous') {
    ui.alert('Username ไม่ถูกต้อง');
    return;
  }
  const result = pokemonCloudLocked_(() => {
    const props = PropertiesService.getScriptProperties();
    const activeBook = SpreadsheetApp.getActiveSpreadsheet();
    if (props.getProperty('PLE_QUIZ_SHEET_ID') !== activeBook?.getId()) {
      return { error: 'ใช้เมนูเชื่อมชีต Quiz กับบัญชี Cloud ในไฟล์นี้ก่อน' };
    }
    if (!quizProfileRow_(quizProfilesSheet_(), username)) return { error: 'ไม่พบชื่อใน User_Profiles' };
    const profileSheet = quizProfilesSheet_();
    const profileRow = quizProfileRow_(profileSheet, username);
    if (String(profileSheet.getRange(profileRow, 8).getValue() || '').trim()) {
      return { error: 'โปรไฟล์นี้เชื่อมบัญชีแล้ว หรือมีรหัสเปิดใช้ค้างอยู่' };
    }
    const book = pokemonCloudBook_(true);
    const secret = props.getProperty('POKEMON_CLOUD_SECRET');
    const code = Utilities.getUuid().replace(/-/g, '').toLowerCase();
    props.setProperty(quizActivationProperty_(secret, username), JSON.stringify({
      hash: pokemonCloudMac_(secret, 'quiz-activation:' + username + ':' + code),
      expires: Date.now() + 24 * 60 * 60 * 1000
    }));
    return { code };
  });
  ui.alert(result.code
    ? 'รหัสเปิดใช้สำหรับ ' + username + ' (ใช้ได้ครั้งเดียวภายใน 24 ชม.)\n\n' + result.code
    : result.error || 'ระบบกำลังยุ่ง กรุณาลองใหม่');
}

function quizCloudIdentity_(data) {
  const secret = PropertiesService.getScriptProperties().getProperty('POKEMON_CLOUD_SECRET');
  const owner = pokemonCloudReadToken_(secret, data.token);
  const username = typeof data.username === 'string' ? data.username : '';
  if (!owner || !/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(username)) return null;
  const book = pokemonCloudBook_(false);
  const accounts = book?.getSheetByName('Pokemon Accounts');
  if (!accounts) return null;
  const row = pokemonCloudRow_(accounts, 'u:' + pokemonCloudMac_(secret, 'user:' + username));
  if (!row || accounts.getRange(row, 2).getValue() !== owner) return null;
  const profiles = quizProfilesSheet_();
  const profileRow = quizProfileRow_(profiles, username);
  if (profileRow && String(profiles.getRange(profileRow, 8).getValue() || '').trim() !== owner) return null;
  return { owner, username, book, profiles };
}

function quizCloudClaim_(data) {
  const username = typeof data.username === 'string' ? data.username.trim().toLowerCase() : '';
  const verifier = typeof data.verifier === 'string' ? data.verifier : '';
  const code = typeof data.activationCode === 'string' ? data.activationCode.trim().toLowerCase() : '';
  if (!/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(username) || username === 'anonymous' ||
      !/^[a-f0-9]{64}$/.test(verifier) || !/^[a-f0-9]{32}$/.test(code)) {
    return { ok: false, code: 'credentials' };
  }
  const cache = CacheService.getScriptCache();
  return pokemonCloudLocked_(() => {
    const attemptKey = 'pk_login:' + username;
    const attempts = Number(cache.get(attemptKey)) || 0;
    if (attempts >= 8) return { ok: false, code: 'retry_later' };
    cache.put(attemptKey, String(attempts + 1), 600);
    const props = PropertiesService.getScriptProperties();
    const secret = props.getProperty('POKEMON_CLOUD_SECRET');
    const profiles = quizProfilesSheet_();
    if (!secret || !profiles || !props.getProperty('PLE_QUIZ_SHEET_ID')) {
      return { ok: false, code: 'quiz_link_unavailable' };
    }
    const profileRow = quizProfileRow_(profiles, username);
    if (!profileRow) return { ok: false, code: 'account_missing' };
    const ownerCell = profiles.getRange(profileRow, 8);
    if (String(ownerCell.getValue() || '').trim()) return { ok: false, code: 'already_linked' };
    if (!quizActivationValid_(secret, username, code)) return { ok: false, code: 'activation_invalid' };
    const book = pokemonCloudBook_(false);
    const accounts = book?.getSheetByName('Pokemon Accounts');
    if (!accounts) return { ok: false, code: 'unavailable' };
    const usernameKey = 'u:' + pokemonCloudMac_(secret, 'user:' + username);
    const accountRow = pokemonCloudRow_(accounts, usernameKey);
    let owner;
    let created = false;
    if (accountRow) {
      const [existingOwner, salt, expected] = accounts.getRange(accountRow, 2, 1, 3).getValues()[0];
      const actual = 'h:' + pokemonCloudMac_(secret, 'password:' + salt + ':' + verifier);
      if (!pokemonCloudSame_(String(expected), actual)) return { ok: false, code: 'credentials' };
      owner = String(existingOwner);
    } else {
      const signupKey = 'pk_signup_rate';
      const signups = Number(cache.get(signupKey)) || 0;
      if (signups >= 30) return { ok: false, code: 'retry_later' };
      owner = Utilities.getUuid();
      const salt = Utilities.getUuid();
      const hash = 'h:' + pokemonCloudMac_(secret, 'password:' + salt + ':' + verifier);
      accounts.appendRow([usernameKey, owner, salt, hash]);
      created = true;
      cache.put(signupKey, String(signups + 1), 3600);
    }
    if (!String(profiles.getRange(2, 8).getValue() || '').trim()) {
      profiles.getRange(2, 8).setValue('Cloud Owner ID');
    }
    ownerCell.setValue(owner);
    props.deleteProperty(quizActivationProperty_(secret, username));
    cache.remove(attemptKey);
    return { ok: true, created, claimed: true, ...pokemonCloudToken_(secret, owner) };
  });
}

function quizCloudDate_(value) {
  const timestamp = typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : '';
}

function quizCloudCount_(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function quizCloudSnapshot_(raw, username) {
  if (typeof raw !== 'string' || raw.length > 2000000) return null;
  const data = JSON.parse(raw);
  if (!data?.progress || typeof data.progress !== 'object' || Array.isArray(data.progress) || !Array.isArray(data.exams)) return null;
  const progress = Object.create(null);
  for (const [id, item] of Object.entries(data.progress)) {
    const timestamp = quizCloudDate_(item?.timestamp);
    if (!id || id.length > 500 || !timestamp || typeof item?.isCorrect !== 'boolean') continue;
    progress[id] = {
      selected: Number.isInteger(item.selected) ? item.selected : null,
      isCorrect: item.isCorrect,
      category: String(item.category || '').slice(0, 180),
      timestamp,
      attempts: Math.max(1, quizCloudCount_(item.attempts)),
      wrongCount: Math.max(item.isCorrect ? 0 : 1, quizCloudCount_(item.wrongCount)),
      lastWrongAt: quizCloudDate_(item.lastWrongAt) || (!item.isCorrect ? timestamp : null)
    };
  }
  const exams = [];
  for (const item of data.exams) {
    const timestamp = quizCloudDate_(item?.timestamp);
    if (typeof item?.id !== 'string' || !item.id || item.id.length > 120 || !timestamp) continue;
    const total = quizCloudCount_(item.total);
    const score = Math.min(total, quizCloudCount_(item.score));
    exams.push({
      id: item.id, username, category: String(item.category || '').slice(0, 180), score, total,
      percentage: total ? Math.round(score * 100 / total) : 0,
      mode: String(item.mode || 'exam').slice(0, 40), timestamp
    });
  }
  const deletedExams = [...new Set((Array.isArray(data.deletedExams) ? data.deletedExams : [])
    .filter(id => typeof id === 'string' && id.length > 0 && id.length <= 120).map(id => id.slice(0, 120)))].slice(-5000);
  const baseline = data.profileBaseline && typeof data.profileBaseline === 'object' ? data.profileBaseline : null;
  const profileBaseline = baseline ? {
    total: quizCloudCount_(baseline.total),
    correct: Math.min(quizCloudCount_(baseline.total), quizCloudCount_(baseline.correct)),
    knownIds: [...new Set((Array.isArray(baseline.knownIds) ? baseline.knownIds : [])
      .filter(id => typeof id === 'string' && id.length > 0 && id.length <= 500))].slice(0, 10000)
  } : null;
  return { progress, exams, deletedExams, profileBaseline };
}

function mergeQuizCloudSnapshot_(previous, incoming) {
  for (const [id, next] of Object.entries(incoming.progress)) {
    const old = previous.progress[id];
    if (!old) {
      previous.progress[id] = next;
      continue;
    }
    const answer = next.timestamp > old.timestamp ? next : old;
    previous.progress[id] = {
      ...answer,
      attempts: Math.max(old.attempts, next.attempts),
      wrongCount: Math.max(old.wrongCount, next.wrongCount),
      lastWrongAt: [old.lastWrongAt || '', next.lastWrongAt || ''].sort()[1] || null
    };
  }
  const exams = new Map(previous.exams.map(exam => [exam.id, exam]));
  incoming.exams.forEach(exam => { if (!exams.has(exam.id)) exams.set(exam.id, exam); });
  previous.deletedExams = [...new Set([...(previous.deletedExams || []), ...(incoming.deletedExams || [])])].slice(-5000);
  if (!previous.profileBaseline) previous.profileBaseline = incoming.profileBaseline || null;
  const deleted = new Set(previous.deletedExams);
  previous.exams = [...exams.values()].filter(exam => !deleted.has(exam.id))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 3000);
  return previous;
}

function quizCloudSheetText_(value) {
  const text = String(value || '').trim().slice(0, 180);
  return /^[=+@-]/.test(text) ? "'" + text : text;
}

function quizCloudProfileBaseline_(sheet, username, progress) {
  const row = quizProfileRow_(sheet, username);
  const old = row ? sheet.getRange(row, 3, 1, 2).getValues()[0] : [0, 0];
  const total = Math.max(0, Math.floor(Number(old[0]) || 0));
  const correct = Math.min(total, Math.max(0, Math.floor(Number(old[1]) || 0)));
  return { total, correct, knownIds: Object.keys(progress || {}).slice(0, 10000) };
}

function quizCloudUpdateProfile_(sheet, username, displayName, progress, owner, profileBaseline) {
  const row = quizProfileRow_(sheet, username);
  const old = row ? sheet.getRange(row, 2, 1, 5).getValues()[0] : [];
  if (row) {
    const existingOwner = String(sheet.getRange(row, 8).getValue() || '').trim();
    if (existingOwner && existingOwner !== owner) throw new Error('profile_owner_conflict');
  }
  const name = String(old[0] || displayName || username).trim().slice(0, 100);
  const baseline = profileBaseline || quizCloudProfileBaseline_(sheet, username, progress);
  const known = new Set(baseline.knownIds || []);
  const newAnswers = Object.entries(progress).filter(([id]) => !known.has(id)).map(([, answer]) => answer);
  const total = baseline.total + newAnswers.length;
  const correct = baseline.correct + newAnswers.filter(answer => answer.isCorrect).length;
  const accuracy = total ? Math.round(correct * 100 / total) : 0;
  if (!String(sheet.getRange(2, 8).getValue() || '').trim()) sheet.getRange(2, 8).setValue('Cloud Owner ID');
  sheet.getRange(row || Math.max(3, sheet.getLastRow() + 1), 1, 1, 8).setValues([[
    username, quizCloudSheetText_(name), total, correct, accuracy + '%', Number(old[4]) || 1,
    new Date().toISOString(), owner
  ]]);
  return name;
}

function handleQuizCloud_(data) {
  const identity = quizCloudIdentity_(data);
  if (!identity) return { ok: false, code: 'sign_in' };
  const profiles = identity.profiles;
  if (!profiles) return { ok: false, code: 'quiz_link_unavailable' };
  return pokemonCloudLocked_(() => {
    let sheet = identity.book.getSheetByName('Quiz Saves');
    const existing = sheet ? pokemonCloudLoad_(sheet, identity.owner) : { save: null, revision: 0 };
    const previous = existing.save
      ? quizCloudSnapshot_(existing.save, identity.username)
      : { progress: Object.create(null), exams: [] };
    if (!previous) return { ok: false, code: 'invalid_save' };
    if (data.action === 'pokemonCloudQuizRead') {
      return { ok: true, save: JSON.stringify(previous), revision: existing.revision };
    }
    if (data.action !== 'pokemonCloudQuizWrite') return { ok: false, code: 'unknown_action' };
    let incoming;
    try { incoming = quizCloudSnapshot_(data.save, identity.username); } catch (_) {}
    if (!incoming) return { ok: false, code: 'invalid_save' };
    const merged = mergeQuizCloudSnapshot_(previous, incoming);
    if (!merged.profileBaseline) merged.profileBaseline = quizCloudProfileBaseline_(profiles, identity.username, merged.progress);
    const save = JSON.stringify(merged);
    if (save.length > 2000000) return { ok: false, code: 'invalid_save' };
    if (existing.save !== save) {
      const payload = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(save)).getBytes());
      if (payload.length > POKEMON_CLOUD_CHUNK * POKEMON_CLOUD_CHUNKS) return { ok: false, code: 'invalid_save' };
      if (!sheet) {
        sheet = identity.book.insertSheet('Quiz Saves');
        sheet.appendRow(['Owner ID', 'Revision', 'Saved at',
          ...Array.from({ length: POKEMON_CLOUD_CHUNKS }, (_, i) => 'Save part ' + (i + 1))]);
      }
      const cells = Array.from({ length: POKEMON_CLOUD_CHUNKS }, (_, i) => {
        const chunk = payload.slice(i * POKEMON_CLOUD_CHUNK, (i + 1) * POKEMON_CLOUD_CHUNK);
        return chunk ? 'b:' + chunk : '';
      });
      const row = pokemonCloudRow_(sheet, identity.owner) || sheet.getLastRow() + 1;
      sheet.getRange(row, 1, 1, cells.length + 3)
        .setValues([[identity.owner, existing.revision + 1, new Date().toISOString(), ...cells]]);
    }
    const displayName = quizCloudUpdateProfile_(profiles, identity.username, data.displayName, merged.progress, identity.owner, merged.profileBaseline);
    return { ok: true, save, revision: existing.revision + (existing.save !== save ? 1 : 0), displayName };
  });
}
