/**
 * System Announcements & Admin Announcement Studio Backend
 * Sheet Tab: 'Announcements' in active spreadsheet
 * Drive Folder: 'PLE_Announcement_Images'
 */

const ANNOUNCEMENTS_SHEET_NAME = 'Announcements';
const ANNOUNCEMENTS_CACHE_KEY = 'ple_announcements_public_v3_';
const ANN_BANKS = ['CC1', 'IP1', 'PC1', 'RxCU POI'];
const ANNOUNCEMENTS_DRIVE_FOLDER = 'PLE_Announcement_Images';
const ANNOUNCEMENTS_HEADERS = [
  'id',
  'version',
  'category',
  'title',
  'image_url',
  'image_caption',
  'body_text',
  'cta_label',
  'cta_action',
  'is_active',
  'start_at',
  'end_at',
  'updated_by',
  'updated_at',
  'bank'
];

function isCloudAdminUsername_(username) {
  const key = String(username || '').trim().toLowerCase();
  if (!key) return false;
  const raw = PropertiesService.getScriptProperties().getProperty('ADMIN_USERNAMES') || '';
  const list = raw
    .split(/[,\s;]+/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  const admins = list.length ? list : ['admin', 'maxnum'];
  return admins.indexOf(key) !== -1;
}

function verifyAnnouncementAdmin_(data) {
  if (!data || typeof data !== 'object') {
    return { ok: false, code: 'unauthorized', error: 'ข้อมูลคำขอไม่ถูกต้อง' };
  }
  const identity = typeof quizCloudIdentity_ === 'function' ? quizCloudIdentity_(data) : null;
  if (!identity) {
    return { ok: false, code: 'sign_in', error: 'กรุณาเข้าสู่ระบบ Cloud อีกครั้งก่อนจัดการประกาศ' };
  }
  if (!isCloudAdminUsername_(identity.username)) {
    return { ok: false, code: 'forbidden', error: 'บัญชี ' + identity.username + ' ไม่มีสิทธิ์ Admin จัดการประกาศ' };
  }
  return { ok: true, username: identity.username, owner: identity.owner };
}

function clearAnnouncementsCache_() {
  try {
    CacheService.getScriptCache().removeAll(ANN_BANKS.map(bank => ANNOUNCEMENTS_CACHE_KEY + bank));
  } catch (_) {}
}

function isSafeAnnouncementImageUrl_(url) {
  const s = String(url || '').trim();
  if (!s || s.indexOf('..') !== -1 || /^data:/i.test(s)) return false;
  return /^https:\/\//i.test(s) || /^(?:\.\/)?images\/[a-zA-Z0-9._\/-]+$/.test(s);
}

function seedDefaultBlessingAnnouncement_(sheet) {
  if (!sheet || sheet.getLastRow() > 1) return;
  installAnnouncementBank_(sheet);
  const nowIso = '2026-12-12T16:35:00.000Z';
  const bodyHtml = '[RICH]\n<p>ทุกชั่วโมงที่คุณนั่งทบทวน ทุกข้อสอบที่คุณลองผิดลองถูก และทุกครั้งที่คุณไม่ยอมแพ้แม้จะเหนื่อยแค่ไหน สิ่งเหล่านั้นไม่เคยสูญเปล่าเลย คลังข้อสอบนี้ถูกสร้างขึ้นมาเพื่อให้เดินไปเคียงข้างคุณ ไม่ว่าวันนี้คุณจะรู้สึกพร้อมแล้ว หรือยังรู้สึกว่าเหลืออะไรต้องเก็บอีกมาก ขอให้ค่อยๆ เดินไปทีละข้อ ทีละเรื่อง และใจดีกับตัวเองให้มากๆ นะ</p><p>ขอให้ทุกความทุ่มเทตอบแทนคุณด้วยความสำเร็จและขอให้พวกเราทุกคนได้ยิ้มกว้างๆ กับการที่จะได้บอกว่า <strong style="color:#0f766e;">"สอบใบประกอบผ่านแล้ว :D"</strong></p><p style="color:#475569; margin-bottom:0;">ด้วยรักและเป็นกำลังใจให้เสมอ<br><strong>จาก โครงการเตรียมความพร้อมสอบใบประกอบวิชาชีพ</strong></p>';
  sheet.appendRow([
    'ann_welcome_blessing_2026',
    1,
    'กำลังใจก่อนสอบ',
    'ขอส่งกำลังใจให้เพื่อนๆ ทุกคนสอบผ่าน PLE-CC ไปด้วยกัน 100%',
    './images/announcements/ple_cc_passed_100.webp',
    '',
    bodyHtml,
    '',
    '',
    true,
    '',
    '',
    'โครงการเตรียมความพร้อมสอบใบประกอบวิชาชีพ',
    nowIso,
    'CC1'
  ]);
}

function installAnnouncementBank_(sheet) {
  const header = sheet.getRange(1, 15);
  if (header.getValue() && header.getValue() !== 'bank') throw new Error('Announcements column O already in use');
  header.setValue('bank');
  sheet.getRange(2, 15, sheet.getMaxRows()-1, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(ANN_BANKS, true).setAllowInvalid(false).build());
}

function ensureAnnouncementsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(ANNOUNCEMENTS_SHEET_NAME);
  if (sheet && sheet.getLastRow() > 0 && sheet.getRange(1,15).getValue() !== 'bank') installAnnouncementBank_(sheet);
  if (!sheet) {
    sheet = ss.insertSheet(ANNOUNCEMENTS_SHEET_NAME);
    sheet.getRange(1, 1, 1, ANNOUNCEMENTS_HEADERS.length).setValues([ANNOUNCEMENTS_HEADERS]);
    sheet.getRange(1, 1, 1, ANNOUNCEMENTS_HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#0F172A')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    seedDefaultBlessingAnnouncement_(sheet);
    return sheet;
  }
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, ANNOUNCEMENTS_HEADERS.length).setValues([ANNOUNCEMENTS_HEADERS]);
    sheet.getRange(1, 1, 1, ANNOUNCEMENTS_HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#0F172A')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    seedDefaultBlessingAnnouncement_(sheet);
  }
  return sheet;
}

function parseAnnouncementBool_(val) {
  if (val === true) return true;
  const s = String(val == null ? '' : val).trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes';
}

function normalizeAnnouncementIso_(val) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    return val.toISOString();
  }
  const s = String(val == null ? '' : val).trim();
  if (!s) return '';
  const ts = Date.parse(s);
  return Number.isFinite(ts) ? new Date(ts).toISOString() : s;
}

function sanitizeAnnouncementSheetCell_(value, allowRich) {
  const raw = String(value == null ? '' : value);
  if (!allowRich) {
    const t = raw.trim();
    return /^[=+@-]/.test(t) ? "'" + t : t;
  }
  // Protect formula injection if text begins with = + @ - (but preserve [RICH])
  const trimmed = raw.trim();
  if (/^[=+@-]/.test(trimmed) && !/^\s*\[RICH\]/i.test(trimmed)) {
    return "'" + trimmed;
  }
  return trimmed;
}

function readAllAnnouncementRows_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(ANNOUNCEMENTS_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const lastRow = sheet.getLastRow();
  const values = sheet.getRange(2, 1, lastRow - 1, ANNOUNCEMENTS_HEADERS.length).getValues();
  const list = [];
  for (let i = 0; i < values.length; i++) {
    const r = values[i];
    const id = String(r[0] || '').trim();
    const title = String(r[3] || '').trim();
    if (!id && !title) continue;
    list.push({
      id: id || ('ann_row_' + (i + 2)),
      version: Math.max(1, parseInt(r[1], 10) || 1),
      category: String(r[2] || 'ประกาศทั่วไป').trim(),
      title: title,
      image_url: String(r[4] || '').trim(),
      image_caption: String(r[5] || '').trim(),
      body_text: String(r[6] || '').trim(),
      cta_label: String(r[7] || '').trim(),
      cta_action: String(r[8] || '').trim(),
      is_active: parseAnnouncementBool_(r[9]),
      start_at: normalizeAnnouncementIso_(r[10]),
      end_at: normalizeAnnouncementIso_(r[11]),
      updated_by: String(r[12] || '').trim(),
      updated_at: normalizeAnnouncementIso_(r[13]),
      bank: String(r[14] || '').trim() || 'CC1',
      _row: i + 2
    });
  }
  list.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  return list;
}

function isAnnouncementVisibleNow_(item, nowMs) {
  if (!item || !item.is_active || !item.title) return false;
  if (item.start_at) {
    const startMs = Date.parse(item.start_at);
    if (Number.isFinite(startMs) && nowMs < startMs) return false;
  }
  if (item.end_at) {
    const endMs = Date.parse(item.end_at);
    if (Number.isFinite(endMs) && nowMs > endMs) return false;
  }
  return true;
}

function handleAnnouncementsGet_(requestedBank) {
  const bank = String(requestedBank || 'CC1').trim();
  if (!ANN_BANKS.includes(bank)) return {success:false, error:'Invalid bank'};
  const key = ANNOUNCEMENTS_CACHE_KEY + bank;
  const cache = CacheService.getScriptCache();
  try {
    const hit = cache.get(key);
    if (hit) {
      const parsed = JSON.parse(hit);
      if (parsed && Array.isArray(parsed.announcements)) {
        return {
          success: true,
          cached: true,
          announcements: parsed.announcements,
          knownIds: Array.isArray(parsed.knownIds) ? parsed.knownIds : []
        };
      }
      if (Array.isArray(parsed)) {
        return { success: true, cached: true, announcements: parsed, knownIds: [] };
      }
    }
  } catch (_) {}

  const nowMs = Date.now();
  ensureAnnouncementsSheet_();
  const allRows = readAllAnnouncementRows_().filter(item => item.bank === bank);
  const knownIds = allRows.map(item => String(item.id || '').trim()).filter(Boolean);
  const visible = allRows
    .filter(item => isAnnouncementVisibleNow_(item, nowMs))
    .map(item => ({
      id: item.id,
      version: item.version,
      bank: item.bank,
      category: item.category,
      title: item.title,
      image_url: item.image_url,
      image_caption: item.image_caption,
      body_text: item.body_text,
      cta_label: item.cta_label,
      cta_action: item.cta_action,
      is_active: item.is_active,
      start_at: item.start_at,
      end_at: item.end_at,
      updated_by: item.updated_by,
      updated_at: item.updated_at
    }));

  try {
    cache.put(key, JSON.stringify({ announcements: visible, knownIds: knownIds }), 60);
  } catch (_) {}

  return { success: true, cached: false, announcements: visible, knownIds: knownIds };
}

function findAnnouncementRowById_(sheet, id) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2 || !id) return 0;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  const target = String(id).trim();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0] || '').trim() === target) return i + 2;
  }
  return 0;
}

function uploadAnnouncementWebPToDrive_(dataUri, filenameHint) {
  const s = String(dataUri || '').trim();
  if (!s.startsWith('data:image/')) {
    throw new Error('รูปแบบไฟล์ภาพไม่ถูกต้อง');
  }
  const parts = s.split(',');
  if (parts.length < 2) throw new Error('ข้อมูลภาพไม่สมบูรณ์');
  const header = parts[0];
  const base64Body = parts[1];
  const mimeMatch = header.match(/^data:(image\/[a-z0-9.+-]+);base64$/i);
  const mimeType = mimeMatch ? mimeMatch[1].toLowerCase() : 'image/webp';
  if (!['image/webp', 'image/png', 'image/jpeg'].includes(mimeType)) {
    throw new Error('รองรับเฉพาะไฟล์ WebP, PNG หรือ JPEG');
  }
  const bytes = Utilities.base64Decode(base64Body);
  if (bytes.length > 2 * 1024 * 1024) {
    throw new Error('ขนาดรูปภาพต้องไม่เกิน 2 MB หลังบีบอัด');
  }

  const ext = mimeType === 'image/webp' ? 'webp' : (mimeType === 'image/png' ? 'png' : 'jpg');
  const safeHint = String(filenameHint || 'announcement').replace(/[^\w\-]+/g, '_').slice(0, 40);
  const fileName = 'PLE_ANN_' + safeHint + '_' + Date.now() + '.' + ext;
  const blob = Utilities.newBlob(bytes, mimeType, fileName);

  let folder = null;
  const iter = DriveApp.getFoldersByName(ANNOUNCEMENTS_DRIVE_FOLDER);
  if (iter.hasNext()) {
    folder = iter.next();
  } else {
    folder = DriveApp.createFolder(ANNOUNCEMENTS_DRIVE_FOLDER);
    try {
      folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (_) {}
  }

  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  const fileId = file.getId();
  return {
    fileId: fileId,
    image_url: 'https://lh3.googleusercontent.com/d/' + fileId
  };
}

function handleAnnouncementsPost_(data) {
  const action = String(data?.action || '');
  const auth = verifyAnnouncementAdmin_(data);
  if (!auth.ok) {
    return { success: false, code: auth.code, error: auth.error };
  }

  if (action === 'announcement_admin_list') {
    ensureAnnouncementsSheet_();
    return { success: true, announcements: readAllAnnouncementRows_() };
  }

  if (action === 'announcement_upload_image') {
    const uploaded = uploadAnnouncementWebPToDrive_(data.imageData || data.imageBase64, data.filename);
    clearAnnouncementsCache_();
    return { success: true, fileId: uploaded.fileId, image_url: uploaded.image_url };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(12000)) {
    return { success: false, code: 'busy', error: 'ระบบกำลังบันทึกข้อมูลอื่นอยู่ กรุณาลองอีกครั้ง' };
  }

  try {
    const sheet = ensureAnnouncementsSheet_();
    const nowIso = new Date().toISOString();

    if (action === 'announcement_save') {
      const title = sanitizeAnnouncementSheetCell_(data.title, false).slice(0, 200);
      if (!title) {
        return { success: false, error: 'กรุณาระบุหัวข้อประกาศ' };
      }

      const imageUrl = String(data.image_url || '').trim();
      if (imageUrl && /^data:/i.test(imageUrl)) {
        return { success: false, error: 'ห้ามบันทึก Base64 ลง Google Sheet กรุณาอัปโหลดภาพขึ้น Drive ก่อน' };
      }
      if (imageUrl && !isSafeAnnouncementImageUrl_(imageUrl)) {
        return { success: false, error: 'ลิงก์รูปภาพต้องขึ้นต้นด้วย https:// หรือเป็นพาธภาพ ./images/ ที่ถูกต้อง' };
      }

      const ctaAction = String(data.cta_action || '').trim().slice(0, 500);
      if (ctaAction && /^javascript:/i.test(ctaAction)) {
        return { success: false, error: 'CTA Action ไม่ปลอดภัย' };
      }

      const rawId = String(data.id || '').trim();
      const existingRow = rawId ? findAnnouncementRowById_(sheet, rawId) : 0;
      const previousBank = existingRow >= 2 ? String(sheet.getRange(existingRow, 15).getValue() || 'CC1').trim() : 'CC1';
      const bank = data.bank == null ? previousBank : String(data.bank).trim();
      if (!ANN_BANKS.includes(bank)) return {success:false, error:'กรุณาเลือกคลังประกาศ'};
      let oldVersion = 1;
      if (existingRow >= 2) {
        oldVersion = Math.max(1, parseInt(sheet.getRange(existingRow, 2).getValue(), 10) || 1);
      }

      const id = existingRow >= 2 ? rawId : (rawId || ('ann_' + Date.now() + '_' + Utilities.getUuid().slice(0, 6)));
      const bump = previousBank !== bank || data.bumpVersion === true || data.bumpVersion === 'true';
      const version = existingRow >= 2
        ? (bump ? oldVersion + 1 : Math.max(1, parseInt(data.version, 10) || oldVersion))
        : Math.max(1, parseInt(data.version, 10) || 1);

      const category = sanitizeAnnouncementSheetCell_(data.category || 'ประกาศทั่วไป', false).slice(0, 80);
      const imageCaption = sanitizeAnnouncementSheetCell_(data.image_caption || '', true).slice(0, 5000);
      const bodyText = sanitizeAnnouncementSheetCell_(data.body_text || '', true).slice(0, 25000);
      const ctaLabel = sanitizeAnnouncementSheetCell_(data.cta_label || '', false).slice(0, 80);
      const isActive = data.is_active === false || data.is_active === 'false' || data.is_active === 'FALSE' ? 'FALSE' : 'TRUE';
      const startAt = normalizeAnnouncementIso_(data.start_at || '');
      const endAt = normalizeAnnouncementIso_(data.end_at || '');

      const rowValues = [
        id,
        version,
        category,
        title,
        imageUrl,
        imageCaption,
        bodyText,
        ctaLabel,
        ctaAction,
        isActive,
        startAt,
        endAt,
        auth.username,
        nowIso,
        bank
      ];

      const targetRow = existingRow >= 2 ? existingRow : sheet.getLastRow() + 1;
      sheet.getRange(targetRow, 1, 1, ANNOUNCEMENTS_HEADERS.length).setValues([rowValues]);
      SpreadsheetApp.flush();
      clearAnnouncementsCache_();

      return {
        success: true,
        announcement: {
          id: id,
          version: version,
          bank: bank,
          category: category,
          title: title,
          image_url: imageUrl,
          image_caption: imageCaption,
          body_text: bodyText,
          cta_label: ctaLabel,
          cta_action: ctaAction,
          is_active: isActive === 'TRUE',
          start_at: startAt,
          end_at: endAt,
          updated_by: auth.username,
          updated_at: nowIso
        }
      };
    }

    if (action === 'announcement_toggle') {
      const id = String(data.id || '').trim();
      const row = findAnnouncementRowById_(sheet, id);
      if (row < 2) return { success: false, error: 'ไม่พบประกาศที่ต้องการสลับสถานะ' };
      const currentActive = parseAnnouncementBool_(sheet.getRange(row, 10).getValue());
      const nextActive = typeof data.is_active === 'boolean' ? data.is_active : !currentActive;
      sheet.getRange(row, 10).setValue(nextActive ? 'TRUE' : 'FALSE');
      sheet.getRange(row, 13, 1, 2).setValues([[auth.username, nowIso]]);
      SpreadsheetApp.flush();
      clearAnnouncementsCache_();
      return { success: true, id: id, is_active: nextActive };
    }

    if (action === 'announcement_delete') {
      const id = String(data.id || '').trim();
      const row = findAnnouncementRowById_(sheet, id);
      if (row < 2) return { success: false, error: 'ไม่พบประกาศที่ต้องการลบ' };
      sheet.deleteRow(row);
      SpreadsheetApp.flush();
      clearAnnouncementsCache_();
      return { success: true, id: id };
    }

    return { success: false, error: 'Unknown announcement action: ' + action };
  } finally {
    lock.releaseLock();
  }
}
