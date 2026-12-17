const REPORT_ADMIN_ACTIONS = [
  'reportAdminSummary',
  'reportAdminList',
  'reportAdminDetail',
  'reportAdminApprove',
  'reportAdminReject',
  'reportAdminMarkManual',
  'reportAdminApply',
  'reportAdminBatchApprove',
  'reportAdminBatchApply'
];

const REPORT_ADMIN_ALLOWED_USERS = ['admin', 'maxnum'];
const REPORT_ADMIN_SUMMARY_CACHE_KEY = 'ple_report_admin_summary_v1';
const REPORT_ADMIN_LIST_CACHE_PREFIX = 'ple_report_admin_list_v1_';

const REPORT_ISSUES_FULL_HEADERS = [
  'Timestamp (เวลาไทย)',
  'User (ผู้แจ้ง)',
  'Category (หมวดวิชาปัจจุบัน)',
  'Question ID (รหัสข้อ)',
  'Issue Type (ประเภทปัญหา)',
  'Student Detail (สิ่งที่นิสิตแจ้ง)',
  'Current Exam & Key (โจทย์และเฉลยเดิม)',
  'AI Diagnosis & Reason (AI วินิจฉัย & CPG อ้างอิง)',
  'AI Proposed Case Context (สถานการณ์เคสใหม่)',
  'AI Proposed Question (โจทย์คำถามใหม่)',
  'AI Proposed Choices (ตัวเลือกใหม่ 1-5)',
  'AI Proposed Answer (เฉลยใหม่ 1-5)',
  'AI Proposed Explanation (เฉลย 3 ส่วนใหม่)',
  'AI Proposed Target Sheet (ชีตเป้าหมาย)',
  'AI Proposed Topic & Subtopic (หัวข้อโรค & หัวข้อย่อย)',
  'AI Proposed Track (สายวิชา)',
  'Status (สถานะการอนุมัติ)',
  'Applied Log (บันทึกการนำไปใช้)',
  'AI Full Payload JSON (JSON ก้อนเต็ม)',
  'Report ID (รหัสรายงาน)',
  'Reviewed By (ผู้ตรวจ)',
  'Reviewed At (เวลาตรวจ)',
  'Review Note / Reason (เหตุผล/หมายเหตุผู้ตรวจ)'
];

const REPORT_STATUS_META = {
  pending: {
    key: 'pending',
    label: 'รออนุมัติ',
    sheetValue: '⏳ รอประธานอนุมัติ (Pending)'
  },
  approved: {
    key: 'approved',
    label: 'อนุมัติแล้ว',
    sheetValue: '✅ อนุมัติ (Approved)'
  },
  rejected: {
    key: 'rejected',
    label: 'ปฏิเสธ',
    sheetValue: '❌ ปฏิเสธ (Rejected)'
  },
  manual: {
    key: 'manual',
    label: 'แก้ไขเองแล้ว',
    sheetValue: '✏️ แก้ไขเองแล้ว (Manual Fixed)'
  },
  applied: {
    key: 'applied',
    label: 'นำไปใช้แล้ว',
    sheetValue: '🚀 นำไปใช้ในชีตข้อสอบแล้ว (Applied)'
  }
};

function reportAdmin_(data) {
  const auth = requireReportAdmin_(data);
  if (!auth.ok) return { success: false, code: auth.code || 'FORBIDDEN', error: auth.error };

  const action = String(data?.action || '').trim();
  if (action === 'reportAdminSummary') {
    return {
      success: true,
      ...getReportAdminSummary_(Boolean(data.forceRefresh))
    };
  }
  if (action === 'reportAdminList') {
    return listReportAdminItems_(data);
  }
  if (action === 'reportAdminDetail') {
    return getReportAdminDetail_(data);
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    if (action === 'reportAdminApprove') return approveReportAdminItem_(data, auth.user);
    if (action === 'reportAdminReject') return rejectReportAdminItem_(data, auth.user);
    if (action === 'reportAdminMarkManual') return markManualReportAdminItem_(data, auth.user);
    if (action === 'reportAdminApply') return applyReportAdminItem_(data, auth.user);
    if (action === 'reportAdminBatchApprove') return batchApproveReportAdminItems_(data, auth.user);
    if (action === 'reportAdminBatchApply') return batchApplyReportAdminItems_(data, auth.user);
    return { success: false, error: 'ไม่พบคำสั่งที่รองรับ' };
  } finally {
    lock.releaseLock();
  }
}

function requireReportAdmin_(data) {
  const username = String(data?.username || '').trim().toLowerCase();
  if (!REPORT_ADMIN_ALLOWED_USERS.includes(username)) {
    return { ok: false, code: 'FORBIDDEN', error: 'เฉพาะ Admin เท่านั้น (admin / maxnum)' };
  }
  const identity = typeof quizCloudIdentity_ === 'function'
    ? quizCloudIdentity_({ username, token: data?.token })
    : null;
  if (!identity || String(identity.username || '').trim().toLowerCase() !== username) {
    return { ok: false, code: 'FORBIDDEN', error: 'กรุณาเข้าสู่ระบบ Cloud ด้วยบัญชี Admin อีกครั้ง' };
  }
  return { ok: true, user: identity };
}

function clearReportAdminSummaryCache_() {
  try {
    const cache = CacheService.getScriptCache();
    const keys = [
      REPORT_ADMIN_SUMMARY_CACHE_KEY,
      REPORT_ADMIN_LIST_CACHE_PREFIX + 'CC_ALL',
      REPORT_ADMIN_LIST_CACHE_PREFIX + 'IP_ALL',
      REPORT_ADMIN_LIST_CACHE_PREFIX + 'PC_ALL',
      REPORT_ADMIN_LIST_CACHE_PREFIX + 'CLASSROOM_ALL',
      REPORT_ADMIN_LIST_CACHE_PREFIX + 'CLASSROOM_Y1',
      REPORT_ADMIN_LIST_CACHE_PREFIX + 'CLASSROOM_Y2',
      REPORT_ADMIN_LIST_CACHE_PREFIX + 'CLASSROOM_Y3',
      REPORT_ADMIN_LIST_CACHE_PREFIX + 'CLASSROOM_Y4',
      REPORT_ADMIN_LIST_CACHE_PREFIX + 'CLASSROOM_Y5'
    ];
    if (typeof cache.removeAll === 'function') cache.removeAll(keys);
    else keys.forEach(k => cache.remove(k));
  } catch (_) {}
}

function getAllReportBankDefs_() {
  const list = [
    { bank: 'CC', topTag: 'CC', label: 'CC1', file: null, tabs: null }
  ];
  if (typeof REPORT_BANKS === 'object' && REPORT_BANKS) {
    for (const [bank, entry] of Object.entries(REPORT_BANKS)) {
      const topTag = bank.startsWith('Y') ? 'CLASSROOM' : bank;
      list.push({
        bank,
        topTag,
        label: bank === 'IP' ? 'IP1' : (bank === 'PC' ? 'PC1' : bank.replace('Y', 'ปี ')),
        file: entry.file,
        tabs: entry.tabs || {}
      });
    }
  }
  return list;
}

function getBankDefsForScope_(topTagRaw, subBankRaw) {
  const topTag = normalizeReportTopTag_(topTagRaw);
  const subBank = String(subBankRaw || '').trim().toUpperCase();
  const defs = getAllReportBankDefs_().filter(d => d.topTag === topTag);
  if (topTag === 'CLASSROOM' && subBank && subBank !== 'ALL') {
    const filtered = defs.filter(d => d.bank === subBank);
    if (!filtered.length) throw Error('ไม่พบคลังย่อย ' + subBank);
    return filtered;
  }
  if (!defs.length) throw Error('ไม่พบ Top Tag ที่ระบุ');
  return defs;
}

function getBankDefByKey_(bankRaw) {
  const key = String(bankRaw || '').trim().toUpperCase();
  const alias = { CC1: 'CC', IP1: 'IP', PC1: 'PC' };
  const normalized = alias[key] || key;
  const found = getAllReportBankDefs_().find(d => d.bank === normalized);
  if (!found) throw Error('ไม่พบคลังข้อสอบ ' + bankRaw);
  return found;
}

function normalizeReportTopTag_(raw) {
  const v = String(raw || 'CC').trim().toUpperCase();
  if (v === 'CC' || v === 'CC1') return 'CC';
  if (v === 'IP' || v === 'IP1') return 'IP';
  if (v === 'PC' || v === 'PC1') return 'PC';
  if (v === 'CLASSROOM' || v === 'RXCU POI' || v === 'POI' || /^Y[1-5]$/.test(v)) return 'CLASSROOM';
  return 'CC';
}

function openReportBook_(def) {
  if (!def || def.bank === 'CC' || !def.file) {
    return SpreadsheetApp.getActiveSpreadsheet();
  }
  return SpreadsheetApp.openById(def.file);
}

function normalizeReportStatus_(raw) {
  const text = String(raw || '').trim();
  const low = text.toLowerCase();
  if (low.includes('applied') || text.includes('นำไปใช้')) {
    return { ...REPORT_STATUS_META.applied, rawText: text };
  }
  if (low.includes('manual') || text.includes('แก้ไขเอง')) {
    return { ...REPORT_STATUS_META.manual, rawText: text };
  }
  if (low.includes('rejected') || text.includes('ปฏิเสธ')) {
    return { ...REPORT_STATUS_META.rejected, rawText: text };
  }
  if (low.includes('approved') || (text.includes('อนุมัติ') && !text.includes('รอ'))) {
    return { ...REPORT_STATUS_META.approved, rawText: text };
  }
  return { ...REPORT_STATUS_META.pending, rawText: text };
}

function safeReportCellText_(value) {
  const str = String(value == null ? '' : value);
  return /^\s*[=+\-@]/.test(str) ? "'" + str : str;
}

function computeDeterministicReportId_(bank, rowNum, rowVals) {
  const payload = JSON.stringify([
    String(bank || 'CC'),
    Number(rowNum),
    String(rowVals[0] || '').trim(),
    String(rowVals[1] || '').trim(),
    String(rowVals[3] || '').trim()
  ]);
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, payload, Utilities.Charset.UTF_8);
  let hex = '';
  for (let i = 0; i < 4; i++) {
    hex += ((digest[i] + 256) % 256).toString(16).padStart(2, '0');
  }
  return 'RPT-' + String(bank || 'CC') + '-R' + String(rowNum).padStart(4, '0') + '-' + hex.toUpperCase();
}

function ensureReportIssuesHeaders_(sheet) {
  if (!sheet) return;
  const targetCols = REPORT_ISSUES_FULL_HEADERS.length; // 23
  if (sheet.getMaxColumns() < targetCols) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), targetCols - sheet.getMaxColumns());
  }
  const existingExtra = sheet.getRange(1, 20, 1, 4).getDisplayValues()[0];
  if (existingExtra.some(v => !String(v || '').trim())) {
    const extraRange = sheet.getRange(1, 20, 1, 4);
    extraRange.setValues([REPORT_ISSUES_FULL_HEADERS.slice(19, 23)])
      .setFontWeight('bold')
      .setBackground('#831843')
      .setFontColor('#ffffff')
      .setFontFamily('Bai Jamjuree');
    try {
      sheet.setColumnWidth(20, 160);
      sheet.setColumnWidth(21, 110);
      sheet.setColumnWidth(22, 145);
      sheet.setColumnWidth(23, 240);
    } catch (_) {}
  }
}

function parseThaiTimestampMs_(raw) {
  const text = String(raw || '').trim();
  if (!text) return 0;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(text);
  if (m) {
    let year = Number(m[3]);
    if (year > 2400) year -= 543;
    const dt = Date.UTC(year, Number(m[2]) - 1, Number(m[1]), Number(m[4] || 0) - 7, Number(m[5] || 0), Number(m[6] || 0));
    return Number.isFinite(dt) ? dt : 0;
  }
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? parsed : 0;
}

function migrateReportIssuesSchema_(bankKey) {
  const defs = bankKey ? [getBankDefByKey_(bankKey)] : getAllReportBankDefs_();
  const report = [];
  for (const def of defs) {
    const book = openReportBook_(def);
    const sheet = book.getSheetByName('Report_Quiz_Issues');
    if (!sheet) {
      report.push({ bank: def.bank, skipped: 'Missing Report_Quiz_Issues' });
      continue;
    }
    ensureReportIssuesHeaders_(sheet);
    const lastRow = sheet.getLastRow();
    let filled = 0;
    if (def.bank === 'CC' && lastRow >= 2) {
      const maxCols = Math.min(Math.max(20, sheet.getLastColumn()), 23);
      const rows = sheet.getRange(2, 1, lastRow - 1, maxCols).getDisplayValues();
      const colT = sheet.getRange(2, 20, lastRow - 1, 1).getValues();
      for (let i = 0; i < rows.length; i++) {
        if (!String(colT[i][0] || '').trim()) {
          colT[i][0] = computeDeterministicReportId_(def.bank, i + 2, rows[i]);
          filled++;
        }
      }
      if (filled > 0) {
        sheet.getRange(2, 20, lastRow - 1, 1).setValues(colT);
      }
    }
    report.push({ bank: def.bank, rows: Math.max(0, lastRow - 1), backfilledIds: filled });
  }
  SpreadsheetApp.flush();
  clearReportAdminSummaryCache_();
  return report;
}

function resolveCourseCodeForReport_(def, sheetName, category) {
  if (!def || !def.tabs) return '';
  for (const [code, title] of Object.entries(def.tabs)) {
    if (title === sheetName || title === category || code === category) return code;
  }
  return '';
}

function parseQuestionRef_(questionId, category) {
  const qid = String(questionId || '').trim();
  const match = /^(.+)::([1-9]\d*)$/.exec(qid);
  if (match && Number(match[2]) >= 3) {
    return { valid: true, sheetName: match[1].trim(), rowNum: Number(match[2]) };
  }
  return { valid: false, sheetName: String(category || '').trim(), rowNum: 0 };
}

function emptyStatusCounts_() {
  return { all: 0, pending: 0, approved: 0, rejected: 0, manual: 0, applied: 0 };
}

function getReportAdminSummary_(forceRefresh) {
  const cache = CacheService.getScriptCache();
  if (!forceRefresh) {
    try {
      const cached = cache.get(REPORT_ADMIN_SUMMARY_CACHE_KEY);
      if (cached) return JSON.parse(cached);
    } catch (_) {}
  }

  const topTags = {
    CC: emptyStatusCounts_(),
    IP: emptyStatusCounts_(),
    PC: emptyStatusCounts_(),
    CLASSROOM: emptyStatusCounts_()
  };
  const banks = {};

  for (const def of getAllReportBankDefs_()) {
    const counts = emptyStatusCounts_();
    try {
      const book = openReportBook_(def);
      const sheet = book.getSheetByName('Report_Quiz_Issues');
      const lastRow = sheet ? sheet.getLastRow() : 0;
      if (sheet && lastRow >= 2) {
        const lastCol = Math.min(17, Math.max(4, sheet.getLastColumn()));
        const rows = sheet.getRange(2, 1, lastRow - 1, lastCol).getDisplayValues();
        for (const row of rows) {
          if (!String(row[0] || '').trim() && !String(row[3] || '').trim() && !String(row[5] || '').trim()) continue;
          const st = normalizeReportStatus_(row[16] || '');
          counts.all++;
          counts[st.key]++;
        }
      }
    } catch (err) {
      counts.error = String(err.message || err);
    }
    banks[def.bank] = counts;
    const tagBucket = topTags[def.topTag];
    if (tagBucket) {
      tagBucket.all += counts.all;
      tagBucket.pending += counts.pending;
      tagBucket.approved += counts.approved;
      tagBucket.rejected += counts.rejected;
      tagBucket.manual += counts.manual;
      tagBucket.applied += counts.applied;
    }
  }

  const result = { topTags, banks, updatedAt: Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss') };
  try {
    cache.put(REPORT_ADMIN_SUMMARY_CACHE_KEY, JSON.stringify(result), 90);
  } catch (_) {}
  return result;
}

function buildQuickChangeSummary_(r) {
  const tags = [];
  const pCase = String(r[8] || '').trim();
  const pQ = String(r[9] || '').trim();
  const pChoices = String(r[10] || '').trim();
  const pAns = String(r[11] || '').trim();
  const pExp = String(r[12] || '').trim();
  const pTopic = String(r[14] || '').trim();
  if (pCase) tags.push('สถานการณ์');
  if (pQ) tags.push('คำถาม');
  if (pChoices) tags.push('ตัวเลือก');
  if (pAns) tags.push('เฉลย → ' + (/^[1-5]$/.test(pAns) ? 'ข้อ ' + pAns : pAns.slice(0, 24)));
  if (pExp) tags.push('คำอธิบาย');
  if (pTopic) tags.push('หัวข้อ');
  const previewSrc = pQ || pExp || pCase || pChoices || '';
  const proposedPreview = previewSrc.replace(/\s+/g, ' ').trim().slice(0, 140);
  return { changeSummary: tags, proposedPreview };
}
function readBankReportSummaries_(def) {
  const book = openReportBook_(def);
  const sheet = book.getSheetByName('Report_Quiz_Issues');
  if (!sheet) return { items: [], book };
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { items: [], book };
  const maxCols = Math.min(Math.max(19, sheet.getLastColumn()), 23);
  const rows = sheet.getRange(2, 1, lastRow - 1, maxCols).getDisplayValues();
  const items = [];

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowNum = i + 2;
    const ts = String(r[0] || '').trim();
    const user = String(r[1] || '').trim();
    const category = String(r[2] || '').trim();
    const questionId = String(r[3] || '').trim();
    const issueType = String(r[4] || '').trim();
    const studentDetail = String(r[5] || '').trim();
    if (!ts && !user && !questionId && !studentDetail) continue;

    const status = normalizeReportStatus_(r[16] || '');
    const storedId = String(r[19] || '').trim();
    const reportId = storedId || computeDeterministicReportId_(def.bank, rowNum, r);
    const ref = parseQuestionRef_(questionId, category);
    const courseCode = resolveCourseCodeForReport_(def, ref.sheetName || category, category);
    const fallbackTopic = String(r[14] || '').split(/\s*[|\/]\s*/)[0].trim();
    const quick = buildQuickChangeSummary_(r);

    items.push({
      reportId,
      bank: def.bank,
      bankLabel: def.label,
      topTag: def.topTag,
      rowNum,
      timestamp: ts,
      tsMs: parseThaiTimestampMs_(ts),
      user: user || 'Anonymous',
      category: category || ref.sheetName || '-',
      courseCode,
      sheetName: ref.sheetName,
      questionRow: ref.rowNum,
      questionId: questionId || 'General',
      issueType: issueType || 'ทั่วไป',
      studentDetail,
      currentSnippet: String(r[6] || '').trim(),
      aiDiagnosis: String(r[7] || '').trim(),
      aiProposedTargetSheet: String(r[13] || '').trim(),
      aiProposedTopic: fallbackTopic,
      statusKey: status.key,
      statusLabel: status.label,
      statusSheet: status.sheetValue,
      statusRaw: status.rawText,
      appliedLog: String(r[17] || '').trim(),
      reviewedBy: String(r[20] || '').trim(),
      reviewedAt: String(r[21] || '').trim(),
      reviewNote: String(r[22] || '').trim(),
      changeSummary: quick.changeSummary,
      proposedPreview: quick.proposedPreview,
      topicM: ''
    });
  }
  return { items, book };
}

function enrichReportItemsTopicM_(pageItems, booksByBank) {
  const groups = new Map();
  for (const item of pageItems) {
    if (item.questionRow >= 3 && item.sheetName) {
      const key = item.bank + '::' + item.sheetName;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(item);
    } else {
      item.topicM = item.questionId === 'General'
        ? 'ปัญหาทั่วไป / ไม่ระบุข้อ'
        : (item.aiProposedTopic || item.category || '-');
    }
  }

  for (const items of groups.values()) {
    const first = items[0];
    try {
      const book = booksByBank.get(first.bank) || openReportBook_(getBankDefByKey_(first.bank));
      const sheet = findSheetSafely_(book, first.sheetName);
      if (!sheet) {
        for (const item of items) item.topicM = item.aiProposedTopic || item.category || '-';
        continue;
      }
      const colMap = resolveSheetColumnMap_(sheet);
      const topicCol = colMap.topic || 13;
      const lastRow = sheet.getLastRow();
      const validItems = items.filter(it => it.questionRow >= 3 && it.questionRow <= lastRow);
      if (validItems.length >= 2) {
        const minR = Math.min(...validItems.map(it => it.questionRow));
        const maxR = Math.max(...validItems.map(it => it.questionRow));
        const colVals = sheet.getRange(minR, topicCol, maxR - minR + 1, 1).getDisplayValues();
        for (const item of validItems) {
          const topicVal = String(colVals[item.questionRow - minR]?.[0] || '').trim();
          item.topicM = topicVal || item.aiProposedTopic || item.category || '-';
        }
      } else if (validItems.length === 1) {
        const item = validItems[0];
        const topicVal = String(sheet.getRange(item.questionRow, topicCol).getDisplayValue() || '').trim();
        item.topicM = topicVal || item.aiProposedTopic || item.category || '-';
      }
      for (const item of items) {
        if (!item.topicM) item.topicM = item.aiProposedTopic || item.category || '-';
      }
    } catch (_) {
      for (const item of items) {
        if (!item.topicM) item.topicM = item.aiProposedTopic || item.category || '-';
      }
    }
  }
}

function listReportAdminItems_(data) {
  const topTag = normalizeReportTopTag_(data.topTag);
  const subBank = String(data.subBank || 'ALL').trim().toUpperCase();
  const statusFilter = String(data.status || 'all').trim().toLowerCase();
  const courseFilter = String(data.courseFilter || 'all').trim();
  const search = String(data.search || '').trim().toLowerCase();
  const offset = Math.max(0, Number(data.offset) || 0);
  const limit = Math.min(50, Math.max(1, Number(data.limit) || 20));

  const defs = getBankDefsForScope_(topTag, subBank);
  const scopeSubKey = topTag === 'CLASSROOM' ? subBank : 'ALL';
  const listCacheKey = REPORT_ADMIN_LIST_CACHE_PREFIX + topTag + '_' + scopeSubKey;
  const cache = CacheService.getScriptCache();
  const booksByBank = new Map();
  let allItems = null;
  let coursesList = null;

  if (!data.forceRefresh) {
    try {
      const hit = cache.get(listCacheKey);
      if (hit) {
        const parsed = JSON.parse(hit);
        if (parsed && Array.isArray(parsed.items)) {
          allItems = parsed.items;
          coursesList = Array.isArray(parsed.courses) ? parsed.courses : [];
        }
      }
    } catch (_) {}
  }

  if (!allItems) {
    allItems = [];
    const courseSet = new Set();
    for (const def of defs) {
      const { items, book } = readBankReportSummaries_(def);
      booksByBank.set(def.bank, book);
      for (const item of items) {
        allItems.push(item);
        if (item.category) courseSet.add(item.category);
      }
      if (def.tabs) {
        for (const title of Object.values(def.tabs)) courseSet.add(title);
      }
    }
    allItems.sort((a, b) => (b.tsMs - a.tsMs) || (b.rowNum - a.rowNum));
    coursesList = Array.from(courseSet).sort((a, b) => a.localeCompare(b, 'th'));
    try {
      const payloadStr = JSON.stringify({ items: allItems, courses: coursesList });
      if (payloadStr.length < 95000) cache.put(listCacheKey, payloadStr, 60);
    } catch (_) {}
  }

  const scopedByCourse = courseFilter && courseFilter !== 'all'
    ? allItems.filter(item =>
        item.category === courseFilter ||
        item.sheetName === courseFilter ||
        item.courseCode === courseFilter
      )
    : allItems;

  const statusCounts = emptyStatusCounts_();
  for (const item of scopedByCourse) {
    statusCounts.all++;
    statusCounts[item.statusKey]++;
  }

  const filtered = scopedByCourse.filter(item => {
    if (statusFilter && statusFilter !== 'all' && item.statusKey !== statusFilter) return false;
    if (search) {
      const hay = [
        item.reportId,
        item.timestamp,
        item.user,
        item.category,
        item.questionId,
        item.issueType,
        item.studentDetail,
        item.currentSnippet,
        item.aiProposedTopic,
        item.reviewedBy,
        item.reviewNote
      ].join(' ').toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const pageItems = filtered.slice(offset, offset + limit).map(item => {
    const copy = { ...item };
    delete copy.tsMs;
    return copy;
  });
  if (booksByBank.size > 0) {
    enrichReportItemsTopicM_(pageItems, booksByBank);
  }

  const response = {
    success: true,
    topTag,
    subBank: topTag === 'CLASSROOM' ? subBank : defs[0].bank,
    total: filtered.length,
    offset,
    limit,
    statusCounts,
    courses: coursesList,
    items: pageItems
  };

  if (data.includeSummary) {
    response.summary = getReportAdminSummary_(Boolean(data.forceRefresh));
  }
  return response;
}

function locateReportRowById_(book, bank, reportId) {
  const targetId = String(reportId || '').trim();
  if (!targetId) throw Error('ไม่พบรหัสรายงาน');
  const sheet = book.getSheetByName('Report_Quiz_Issues');
  if (!sheet) throw Error('ไม่พบชีต Report_Quiz_Issues');
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) throw Error('ไม่พบรายการรายงานนี้ในชีต');

  const maxCols = Math.min(Math.max(19, sheet.getLastColumn()), 23);
  const rows = sheet.getRange(2, 1, lastRow - 1, maxCols).getDisplayValues();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const rowNum = i + 2;
    const storedId = String(r[19] || '').trim();
    const computedId = computeDeterministicReportId_(bank, rowNum, r);
    if (storedId === targetId || (!storedId && computedId === targetId)) {
      return { sheet, rowNum, rowVals: r, reportId: storedId || computedId };
    }
  }
  throw Error('ไม่พบรายการรายงานนี้ในชีต (แถวอาจถูกย้ายหรือลบแล้ว)');
}

function computeQuestionRevision_(bank, sheetName, rowNum, values, formulas) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    JSON.stringify([bank, sheetName, rowNum, values, formulas]),
    Utilities.Charset.UTF_8
  ));
}

function stripHtmlNoSpace_(value) {
  return String(value || '').normalize('NFC')
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*/g, '').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
}

function parseReportSnippetBaseline_(snippet) {
  const text = String(snippet || '');
  const qMatch = /(?:^|\n)โจทย์:\s*([\s\S]*?)(?=\nตัวเลือก:|\nเฉลยเดิม:|$)/.exec(text);
  const aMatch = /(?:^|\n)เฉลยเดิม:\s*ข้อ\s*([^\n]*)/.exec(text);
  let rawQ = qMatch ? qMatch[1].replace(/<[^>]*$/, '').replace(/&[a-z0-9#]*$/i, '').trim() : '';
  if (rawQ.length >= 90) rawQ = rawQ.slice(0, -2).trim();
  const rawA = aMatch ? aMatch[1].trim() : '';
  return {
    questionPrefix: normalizeQuestion_(rawQ),
    questionPrefixNoSpace: stripHtmlNoSpace_(rawQ),
    answerRaw: rawA === '-' ? '' : rawA
  };
}

function answersMatchBaseline_(kind, baselineAns, liveAnswerVal) {
  const base = String(baselineAns || '').trim();
  if (!base) return true;
  if (kind === 'mcq') {
    const bNum = parseInt(base, 10);
    const lNum = parseInt(String(liveAnswerVal || '').trim(), 10);
    return !Number.isFinite(bNum) || !Number.isFinite(lNum) || bNum === lNum;
  }
  if (kind === 'tf') {
    const normTf = v => {
      const s = String(v || '').trim().toLowerCase();
      if (/^(1|true|t|ถูก|จริง|yes|ใช่)$/.test(s)) return 1;
      if (/^(2|false|f|ผิด|เท็จ|no|ไม่ใช่)$/.test(s)) return 2;
      return 0;
    };
    const bTf = normTf(base);
    const lTf = normTf(liveAnswerVal);
    return !bTf || !lTf || bTf === lTf;
  }
  if (kind === 'short') {
    const normShort = v => String(v || '').split('|').map(s => s.trim()).filter(Boolean).join('|').toLowerCase();
    return normShort(base) === normShort(liveAnswerVal);
  }
  return true;
}

function readLiveQuestionForReport_(book, def, questionId, currentSnippet, statusKey, aiJson) {
  const ref = parseQuestionRef_(questionId, '');
  if (!ref.valid) {
    return {
      exists: false,
      questionId: String(questionId || 'General'),
      reason: String(questionId || '') === 'General'
        ? 'รายงานปัญหาทั่วไป ไม่ผูกกับข้อสอบรายข้อ'
        : 'รหัสข้อสอบไม่ได้ระบุตำแหน่งแถวในชีต',
      changedSinceReport: false
    };
  }
  const sheet = findSheetSafely_(book, ref.sheetName);
  if (!sheet || ref.rowNum > sheet.getLastRow()) {
    return {
      exists: false,
      questionId,
      sheetName: ref.sheetName,
      rowNum: ref.rowNum,
      reason: 'ไม่พบแท็บวิชาหรือแถวข้อสอบในชีต',
      changedSinceReport: false
    };
  }

  const colMap = resolveSheetColumnMap_(sheet);
  const width = Math.min(Math.max(21, sheet.getLastColumn()), sheet.getMaxColumns());
  const range = sheet.getRange(ref.rowNum, 1, 1, width);
  const values = range.getValues()[0];
  const display = range.getDisplayValues()[0];
  const formulas = range.getFormulas()[0];
  const notes = range.getNotes()[0];
  const getCellText = col => col > 0 ? String(display[col - 1] ?? '') : '';

  const qText = getCellText(colMap.question);
  if (!qText.trim() || qText.trim().startsWith('[ย้ายไป') || String(display[0] || '').startsWith('Deleted ')) {
    return {
      exists: false,
      questionId,
      sheetName: sheet.getName(),
      rowNum: ref.rowNum,
      reason: 'ข้อสอบแถวนี้ถูกลบหรือถูกย้ายไปแถวอื่นแล้ว',
      changedSinceReport: true
    };
  }

  let kind = 'mcq';
  let shortOrTfAnswer = '';
  let answer = 1;
  if (colMap.mixed) {
    try {
      const parsedMixed = mixedSheetFields(values[1], values[3]);
      kind = parsedMixed.questionType || 'mcq';
    } catch (_) {
      kind = 'mcq';
    }
    shortOrTfAnswer = String(display[3] ?? '').trim();
  }
  if (kind === 'mcq') {
    answer = parseInt(getCellText(colMap.answer), 10) || 1;
  } else if (kind === 'tf') {
    answer = /^(true|t|ถูก|จริง|1|yes|ใช่)$/i.test(shortOrTfAnswer) ? 1 : 2;
  } else {
    answer = 0;
  }

  const choices = [colMap.c1, colMap.c2, colMap.c3, colMap.c4, colMap.c5].map(c => getCellText(c));
  const revision = computeQuestionRevision_(def.bank, sheet.getName(), ref.rowNum, values, formulas);

  let questionKey = '';
  if (def.bank === 'CC') {
    try {
      const rowMeta = sheet.getRange(ref.rowNum + ':' + ref.rowNum).getDeveloperMetadata()
        .find(m => m.getKey() === 'PLE_UUID' && m.getLocation().getRow()?.getRow() === ref.rowNum);
      if (rowMeta) questionKey = rowMeta.getValue();
    } catch (_) {}
  }

  let changedSinceReport = false;
  const changeReasons = [];
  if (!['applied', 'manual'].includes(statusKey)) {
    const baselineRev = aiJson && typeof aiJson._baselineRevision === 'string' ? aiJson._baselineRevision.trim() : '';
    if (baselineRev) {
      if (revision !== baselineRev) {
        changedSinceReport = true;
        changeReasons.push('ข้อสอบในชีตถูกแก้ไขหลังจากมีผู้แจ้งรายงาน');
      }
    } else {
      const baseline = parseReportSnippetBaseline_(currentSnippet);
      const liveNorm = normalizeQuestion_(qText);
      const liveNoSpace = stripHtmlNoSpace_(qText);
      if (baseline.questionPrefix && baseline.questionPrefix.length >= 6) {
        const matchesNorm = liveNorm.startsWith(baseline.questionPrefix);
        const matchesNoSpace = baseline.questionPrefixNoSpace && liveNoSpace.startsWith(baseline.questionPrefixNoSpace);
        if (!matchesNorm && !matchesNoSpace) {
          changedSinceReport = true;
          changeReasons.push('ข้อความคำถามในชีตไม่ตรงกับตอนแจ้ง');
        }
      }
      const liveAnsVal = kind === 'mcq' ? answer : shortOrTfAnswer;
      if (!answersMatchBaseline_(kind, baseline.answerRaw, liveAnsVal)) {
        changedSinceReport = true;
        changeReasons.push('เฉลยในชีตเปลี่ยนไปจากตอนแจ้ง');
      }
    }
  }

  return {
    exists: true,
    bank: def.bank,
    courseCode: resolveCourseCodeForReport_(def, sheet.getName(), sheet.getName()),
    questionId: sheet.getName() + '::' + ref.rowNum,
    sheetName: sheet.getName(),
    rowNum: ref.rowNum,
    itemNo: String(display[0] || '').trim(),
    kind,
    revision,
    questionKey,
    caseContext: getCellText(colMap.caseContext),
    question: qText,
    choices,
    answer,
    shortOrTfAnswer,
    explanation: getCellText(colMap.explanation),
    topic: getCellText(colMap.topic),
    subtopic: getCellText(colMap.subtopic),
    track: getCellText(colMap.track),
    examType: getCellText(colMap.examType),
    examYear: getCellText(colMap.examYear),
    caseId: getCellText(colMap.caseId),
    formulasPresent: {
      caseContext: Boolean(colMap.caseContext && formulas[colMap.caseContext - 1]),
      question: Boolean(colMap.question && formulas[colMap.question - 1]),
      explanation: Boolean(colMap.explanation && formulas[colMap.explanation - 1])
    },
    hasNote: notes.some(Boolean),
    changedSinceReport,
    changeReason: changeReasons.join(' และ ')
  };
}

function buildReportDetailPayload_(def, book, located) {
  const r = located.rowVals;
  const status = normalizeReportStatus_(r[16] || '');
  let ai = null;
  if (r[18]) {
    try { ai = JSON.parse(String(r[18])); } catch (_) {}
  }

  const cellChoicesStr = String(r[10] || '').trim();
  let proposedChoices = ['', '', '', '', ''];
  if (cellChoicesStr) {
    const lines = cellChoicesStr.split('\n').map(l => l.trim()).filter(Boolean);
    for (let i = 0; i < Math.min(5, lines.length); i++) {
      proposedChoices[i] = lines[i].replace(/^(\d+[\.\)]|[ก-จ][\.\)])\s*/, '').trim();
    }
  } else if (ai && Array.isArray(ai.proposedChoices)) {
    for (let i = 0; i < Math.min(5, ai.proposedChoices.length); i++) {
      proposedChoices[i] = String(ai.proposedChoices[i] || '').trim();
    }
  }

  const cellTopicSub = String(r[14] || '').trim();
  let proposedTopic = '';
  let proposedSubtopic = '';
  if (cellTopicSub) {
    if (cellTopicSub.includes(' | ')) {
      const parts = cellTopicSub.split(' | ');
      proposedTopic = parts[0].trim();
      proposedSubtopic = parts.slice(1).join(' | ').trim();
    } else if (cellTopicSub.includes(' / ')) {
      const parts = cellTopicSub.split(' / ');
      proposedTopic = parts[0].trim();
      proposedSubtopic = parts.slice(1).join(' / ').trim();
    } else {
      proposedTopic = cellTopicSub;
    }
  }
  if (!proposedTopic && ai?.proposedTopic) proposedTopic = String(ai.proposedTopic).trim();
  if (!proposedSubtopic && ai?.proposedSubtopic) proposedSubtopic = String(ai.proposedSubtopic).trim();

  const rawAns = String(r[11] || '').trim() || (ai?.proposedAnswer != null ? String(ai.proposedAnswer).trim() : '');
  const parsedAns = parseInt(rawAns, 10);
  const questionId = String(r[3] || '').trim() || 'General';
  const liveQuestion = readLiveQuestionForReport_(book, def, questionId, r[6] || '', status.key, ai);
  const isNonMcqLive = Boolean(liveQuestion.exists && liveQuestion.kind && liveQuestion.kind !== 'mcq');
  const ref = parseQuestionRef_(questionId, r[2] || '');

  return {
    report: {
      reportId: located.reportId,
      bank: def.bank,
      bankLabel: def.label,
      topTag: def.topTag,
      rowNum: located.rowNum,
      timestamp: String(r[0] || '').trim(),
      user: String(r[1] || '').trim() || 'Anonymous',
      category: String(r[2] || '').trim(),
      courseCode: resolveCourseCodeForReport_(def, ref.sheetName || r[2], r[2]),
      questionId,
      issueType: String(r[4] || '').trim() || 'ทั่วไป',
      studentDetail: String(r[5] || '').trim(),
      currentSnippet: String(r[6] || '').trim(),
      aiDiagnosis: String(r[7] || '').trim(),
      proposed: {
        caseContext: String(r[8] || '').trim() || String(ai?.proposedCaseContext || '').trim(),
        question: String(r[9] || '').trim() || String(ai?.proposedQuestion || '').trim(),
        choices: proposedChoices,
        answer: (!isNonMcqLive && !isNaN(parsedAns) && parsedAns >= 1 && parsedAns <= 5) ? parsedAns : 0,
        shortOrTfAnswer: isNonMcqLive ? rawAns : (rawAns && isNaN(parsedAns) ? rawAns : ''),
        explanation: String(r[12] || '').trim() || String(ai?.proposedExplanation || '').trim(),
        targetSheet: String(r[13] || '').trim() || String(ai?.proposedTargetSheet || '').trim(),
        topic: proposedTopic,
        subtopic: proposedSubtopic,
        track: String(r[15] || '').trim() || String(ai?.proposedTrack || '').trim(),
        verdict: String(ai?.verdict || '').trim()
      },
      statusKey: status.key,
      statusLabel: status.label,
      statusSheet: status.sheetValue,
      statusRaw: status.rawText,
      appliedLog: String(r[17] || '').trim(),
      reviewedBy: String(r[20] || '').trim(),
      reviewedAt: String(r[21] || '').trim(),
      reviewNote: String(r[22] || '').trim(),
      topicM: liveQuestion.topic || proposedTopic || String(r[2] || '').trim() || '-'
    },
    liveQuestion
  };
}

function getReportAdminDetail_(data) {
  const def = getBankDefByKey_(data.bank);
  const book = openReportBook_(def);
  const located = locateReportRowById_(book, def.bank, data.reportId);
  return {
    success: true,
    ...buildReportDetailPayload_(def, book, located)
  };
}

function appendReportAdminAudit_(book, entry) {
  let log = book.getSheetByName('Log_Report_Admin');
  if (!log) {
    log = book.insertSheet('Log_Report_Admin');
    log.appendRow([
      'Timestamp (เวลาไทย)', 'Report ID', 'Bank', 'Report Row', 'Question ID',
      'Admin', 'Action', 'Old Status', 'New Status', 'Note / Reason', 'Changes'
    ]);
    log.getRange(1, 1, 1, 11).setFontWeight('bold').setBackground('#0f172a').setFontColor('#ffffff');
    log.setFrozenRows(1);
  }
  log.appendRow([
    entry.timestamp,
    entry.reportId,
    entry.bank,
    entry.rowNum,
    entry.questionId,
    entry.admin,
    entry.action,
    entry.oldStatus,
    entry.newStatus,
    safeReportCellText_(entry.note || ''),
    safeReportCellText_(entry.changes || '')
  ]);
}

function updateReportReviewFields_(sheet, rowNum, reportId, statusSheetVal, logText, adminUsername, thaiNow, note) {
  ensureReportIssuesHeaders_(sheet);
  if (typeof applyStatusValidationToRow_ === 'function') {
    applyStatusValidationToRow_(sheet, rowNum);
  }
  sheet.getRange(rowNum, 17, 1, 2).setValues([[
    statusSheetVal,
    safeReportCellText_(logText)
  ]]);
  sheet.getRange(rowNum, 20, 1, 4).setValues([[
    reportId,
    adminUsername,
    thaiNow,
    safeReportCellText_(note || '')
  ]]);
}

function approveReportAdminItem_(data, adminUser) {
  const def = getBankDefByKey_(data.bank);
  const book = openReportBook_(def);
  const located = locateReportRowById_(book, def.bank, data.reportId);
  const oldStatus = normalizeReportStatus_(located.rowVals[16] || '');
  if (oldStatus.key === 'applied') {
    throw Error('รายการนี้ถูกนำไปใช้ในชีตข้อสอบแล้ว');
  }
  const note = String(data.note || '').trim().slice(0, 1000);
  const thaiNow = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
  const prevLog = String(located.rowVals[17] || '').trim();
  const actionLine = 'อนุมัติรายการ (ยังไม่เขียนทับข้อสอบ) โดย ' + adminUser.username + ' เมื่อ ' + thaiNow + (note ? ' · ' + note : '');
  const logText = prevLog ? prevLog + '\n' + actionLine : actionLine;

  updateReportReviewFields_(
    located.sheet, located.rowNum, located.reportId,
    REPORT_STATUS_META.approved.sheetValue, logText, adminUser.username, thaiNow, note
  );
  appendReportAdminAudit_(book, {
    timestamp: thaiNow,
    reportId: located.reportId,
    bank: def.bank,
    rowNum: located.rowNum,
    questionId: located.rowVals[3] || 'General',
    admin: adminUser.username,
    action: 'APPROVE',
    oldStatus: oldStatus.sheetValue,
    newStatus: REPORT_STATUS_META.approved.sheetValue,
    note,
    changes: 'Status updated to Approved (sheet untouched)'
  });
  SpreadsheetApp.flush();
  clearReportAdminSummaryCache_();

  const refreshed = locateReportRowById_(book, def.bank, located.reportId);
  return {
    success: true,
    ...buildReportDetailPayload_(def, book, refreshed)
  };
}

function rejectReportAdminItem_(data, adminUser) {
  const reason = String(data.reason || data.note || '').trim().slice(0, 1000);
  if (reason.length < 2) {
    throw Error('กรุณาระบุเหตุผลในการปฏิเสธรายงาน');
  }
  const def = getBankDefByKey_(data.bank);
  const book = openReportBook_(def);
  const located = locateReportRowById_(book, def.bank, data.reportId);
  const oldStatus = normalizeReportStatus_(located.rowVals[16] || '');
  if (oldStatus.key === 'applied') {
    throw Error('รายการนี้ถูกนำไปใช้ในชีตข้อสอบแล้ว');
  }
  const thaiNow = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
  const prevLog = String(located.rowVals[17] || '').trim();
  const actionLine = 'ปฏิเสธโดย ' + adminUser.username + ' เมื่อ ' + thaiNow + ' · เหตุผล: ' + reason;
  const logText = prevLog ? prevLog + '\n' + actionLine : actionLine;

  updateReportReviewFields_(
    located.sheet, located.rowNum, located.reportId,
    REPORT_STATUS_META.rejected.sheetValue, logText, adminUser.username, thaiNow, reason
  );
  appendReportAdminAudit_(book, {
    timestamp: thaiNow,
    reportId: located.reportId,
    bank: def.bank,
    rowNum: located.rowNum,
    questionId: located.rowVals[3] || 'General',
    admin: adminUser.username,
    action: 'REJECT',
    oldStatus: oldStatus.sheetValue,
    newStatus: REPORT_STATUS_META.rejected.sheetValue,
    note: reason,
    changes: 'Rejected'
  });
  SpreadsheetApp.flush();
  clearReportAdminSummaryCache_();

  const refreshed = locateReportRowById_(book, def.bank, located.reportId);
  return {
    success: true,
    ...buildReportDetailPayload_(def, book, refreshed)
  };
}

function markManualReportAdminItem_(data, adminUser) {
  const def = getBankDefByKey_(data.bank);
  const book = openReportBook_(def);
  const located = locateReportRowById_(book, def.bank, data.reportId);
  const oldStatus = normalizeReportStatus_(located.rowVals[16] || '');
  if (oldStatus.key === 'applied') {
    throw Error('รายการนี้ถูกนำไปใช้ในชีตข้อสอบแล้ว');
  }
  const note = String(data.note || '').trim().slice(0, 1000);
  const thaiNow = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
  const prevLog = String(located.rowVals[17] || '').trim();
  const actionLine = 'แก้ไขข้อสอบเองโดย ' + adminUser.username + ' เมื่อ ' + thaiNow + (note ? ' · ' + note : '');
  const logText = prevLog ? prevLog + '\n' + actionLine : actionLine;

  updateReportReviewFields_(
    located.sheet, located.rowNum, located.reportId,
    REPORT_STATUS_META.manual.sheetValue, logText, adminUser.username, thaiNow, note
  );
  appendReportAdminAudit_(book, {
    timestamp: thaiNow,
    reportId: located.reportId,
    bank: def.bank,
    rowNum: located.rowNum,
    questionId: located.rowVals[3] || 'General',
    admin: adminUser.username,
    action: 'MANUAL_FIXED',
    oldStatus: oldStatus.sheetValue,
    newStatus: REPORT_STATUS_META.manual.sheetValue,
    note,
    changes: 'Marked Manual Fixed'
  });
  SpreadsheetApp.flush();
  clearReportAdminSummaryCache_();

  const refreshed = locateReportRowById_(book, def.bank, located.reportId);
  return {
    success: true,
    ...buildReportDetailPayload_(def, book, refreshed)
  };
}

function validateProposalField_(value, label, required) {
  const s = String(value == null ? '' : value).trim();
  if (required && !s) throw Error('กรุณากรอก' + label);
  if (s.length > 30000) throw Error(label + ' ยาวเกิน 30,000 ตัวอักษร');
  if (/^\s*=|^\[ย้ายไป|^(?:#REF!|#VALUE!|#NAME\?|#ERROR!)/i.test(s)) {
    throw Error(label + ' มีอักขระหรือคำสั่งต้องห้าม');
  }
  if (/(?:<\s*\/?\s*(?:script|iframe|object|embed|svg|math|form|input|textarea|button|select|meta|link|base|style|applet|frame|frameset)\b|\bon[a-z]+\s*=|javascript\s*:|data\s*:\s*text\/html)/i.test(s)) {
    throw Error(label + ' มีโค้ดที่ไม่อนุญาตเพื่อความปลอดภัย');
  }
  return s;
}

function applyReportAdminItem_(data, adminUser) {
  const def = getBankDefByKey_(data.bank);
  const book = openReportBook_(def);
  const located = locateReportRowById_(book, def.bank, data.reportId);
  const oldStatus = normalizeReportStatus_(located.rowVals[16] || '');
  if (oldStatus.key === 'applied') {
    throw Error('รายการนี้ถูกนำไปใช้ในชีตข้อสอบแล้ว');
  }

  let aiJson = null;
  if (located.rowVals[18]) {
    try { aiJson = JSON.parse(String(located.rowVals[18])); } catch (_) {}
  }
  const questionId = String(located.rowVals[3] || '').trim();
  const live = readLiveQuestionForReport_(book, def, questionId, located.rowVals[6] || '', oldStatus.key, aiJson);
  if (!live.exists) {
    throw Error(live.reason || 'ไม่พบข้อสอบปลายทางในชีต');
  }
  if (live.changedSinceReport) {
    return {
      success: false,
      code: 'QUESTION_ALREADY_MODIFIED',
      error: 'ข้อสอบข้อนี้ถูกแก้ไขจากที่อื่นไปแล้วหลังจากผู้เรียนแจ้งรายงาน (' + (live.changeReason || 'ข้อมูลเปลี่ยนไป') + ') ระบบจึงไม่เขียนทับอัตโนมัติ กรุณาตรวจโจทย์ปัจจุบันหรือกด "แก้ข้อสอบเอง"'
    };
  }
  if (!data.expectedQuestionRevision || data.expectedQuestionRevision !== live.revision) {
    return {
      success: false,
      code: 'EDIT_CONFLICT',
      error: 'ข้อสอบในชีตถูกแก้ไขหลังจากเปิดหน้ารายละเอียด กรุณาโหลดข้อมูลล่าสุดอีกครั้ง'
    };
  }

  const detail = buildReportDetailPayload_(def, book, located);
  const fallbackProp = detail.report.proposed;
  const incoming = (data.proposal && typeof data.proposal === 'object') ? data.proposal : {};
  const pick = (key, defVal) => Object.prototype.hasOwnProperty.call(incoming, key) ? incoming[key] : defVal;

  const nextCase = validateProposalField_(pick('caseContext', fallbackProp.caseContext || live.caseContext), 'สถานการณ์เคส', false);
  const nextQuestion = validateProposalField_(pick('question', fallbackProp.question || live.question), 'คำถาม', true);
  const nextExp = validateProposalField_(pick('explanation', fallbackProp.explanation || live.explanation), 'คำอธิบายเฉลย', false);
  const nextTopic = validateProposalField_(pick('topic', fallbackProp.topic || live.topic), 'หัวข้อหลัก (M)', true);
  const nextSubtopic = validateProposalField_(pick('subtopic', fallbackProp.subtopic || live.subtopic), 'หัวข้อย่อย (N)', false);

  const targetSheet = findSheetSafely_(book, live.sheetName);
  const colMap = resolveSheetColumnMap_(targetSheet);
  const width = Math.min(Math.max(21, targetSheet.getLastColumn()), targetSheet.getMaxColumns());
  const range = targetSheet.getRange(live.rowNum, 1, 1, width);
  const formulas = range.getFormulas()[0];

  const writePlan = []; // { col, value, isNumber, label }
  const checkChanged = (col, newStr, oldStr, label, isNumber = false) => {
    if (!col || col <= 0) return;
    if (formulas[col - 1]) return;
    if (String(newStr) !== String(oldStr)) {
      writePlan.push({ col, value: newStr, isNumber, label });
    }
  };

  checkChanged(colMap.caseContext, nextCase, live.caseContext, 'สถานการณ์เคส');
  checkChanged(colMap.question, nextQuestion, live.question, 'คำถาม');
  checkChanged(colMap.explanation, nextExp, live.explanation, 'คำอธิบายเฉลย');
  checkChanged(colMap.topic, nextTopic, live.topic, 'หัวข้อหลัก (M)');
  checkChanged(colMap.subtopic, nextSubtopic, live.subtopic, 'หัวข้อย่อย (N)');

  let nextChoices = live.choices.slice();
  let nextAnswer = live.answer;
  let nextShortOrTf = live.shortOrTfAnswer;

  if (live.kind === 'mcq') {
    const rawChoices = Array.isArray(incoming.choices)
      ? [0, 1, 2, 3, 4].map(i => incoming.choices[i] ?? fallbackProp.choices[i] ?? live.choices[i] ?? '')
      : [0, 1, 2, 3, 4].map(i => fallbackProp.choices[i] || live.choices[i] || '');
    nextChoices = [0, 1, 2, 3, 4].map(i => validateProposalField_(rawChoices[i], 'ตัวเลือก ' + (i + 1), i < 4));
    const ansCandidate = Number(pick('answer', fallbackProp.answer || live.answer));
    if (!Number.isInteger(ansCandidate) || ansCandidate < 1 || ansCandidate > 5) {
      throw Error('เฉลยต้องเป็นเลข 1 ถึง 5');
    }
    if (ansCandidate === 5 && !nextChoices[4]) {
      throw Error('เฉลยข้อ 5 ต้องมีตัวเลือกที่ 5');
    }
    nextAnswer = ansCandidate;

    const cCols = [colMap.c1, colMap.c2, colMap.c3, colMap.c4, colMap.c5];
    for (let i = 0; i < 5; i++) {
      checkChanged(cCols[i], nextChoices[i], live.choices[i] || '', 'ตัวเลือก ' + (i + 1));
    }
    checkChanged(colMap.answer, String(nextAnswer), String(live.answer), 'เฉลยเป็นข้อ ' + nextAnswer, true);
  } else {
    const rawMixedAns = validateProposalField_(
      pick('shortOrTfAnswer', fallbackProp.shortOrTfAnswer || live.shortOrTfAnswer),
      live.kind === 'tf' ? 'เฉลย (TRUE/FALSE)' : 'คำตอบที่ยอมรับได้',
      true
    );
    mixedSheetFields(live.kind, rawMixedAns);
    nextShortOrTf = rawMixedAns;
    checkChanged(4, nextShortOrTf, live.shortOrTfAnswer, 'คำตอบในคอลัมน์ D');
  }

  if (!writePlan.length) {
    throw Error('ยังไม่มีข้อมูลที่เปลี่ยนแปลงจากข้อสอบปัจจุบัน');
  }

  // Record CC1 Question History so Undo continues to work seamlessly
  let ccHistoryLog = null;
  let ccEvent = null;
  let ccRange = range;
  if (def.bank === 'CC' && adminUser.book && typeof beginQuestionEvent_ === 'function') {
    ccHistoryLog = adminUser.book.getSheetByName('Question History');
    if (!ccHistoryLog) {
      ccHistoryLog = adminUser.book.insertSheet('Question History');
      ccHistoryLog.appendRow(['Event', 'Time', 'Editor', 'Action', 'UUID', 'Category', 'Before', 'After', 'Revision', 'Status', 'Undo of', 'Before snapshot', 'After snapshot']);
      ccHistoryLog.setFrozenRows(1);
    }
    ccRange = typeof questionRange_ === 'function' ? questionRange_(targetSheet, live.rowNum) : range;
    const uuid = questionKey_(targetSheet, live.rowNum);
    const cellsBefore = readQuestionCells_(ccRange);
    ccEvent = beginQuestionEvent_(ccHistoryLog, adminUser.book, ccRange, adminUser.user || adminUser, 'updateQuestion', uuid, '', live.sheetName, cellsBefore, true);
  }

  for (const item of writePlan) {
    const cell = targetSheet.getRange(live.rowNum, item.col);
    cell.setValue(item.isNumber ? Number(item.value) : (item.value === '' ? '' : "'" + item.value));
  }
  SpreadsheetApp.flush();

  // Read back to verify literal text/number integrity (prevents Sheets TRUE/FALSE/number coercion surprises)
  const readBackRange = targetSheet.getRange(live.rowNum, 1, 1, width);
  const readBackDisplay = readBackRange.getDisplayValues()[0];
  const readBackValues = readBackRange.getValues()[0];
  for (const item of writePlan) {
    const matches = item.isNumber
      ? Number(readBackValues[item.col - 1]) === Number(item.value)
      : String(readBackDisplay[item.col - 1] ?? '') === String(item.value);
    if (!matches) {
      throw Error('ตรวจสอบค่าหลังบันทึกไม่ตรงในช่อง ' + item.label + ' กรุณาตรวจชีต');
    }
  }

  if (ccEvent && typeof finishQuestionEvent_ === 'function') {
    finishQuestionEvent_(ccHistoryLog, ccEvent, ccRange);
  }

  const thaiNow = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss');
  const changesSummary = writePlan.map(w => w.label).join(', ');
  let editLogSheet = book.getSheetByName('Log_Question_Edits');
  if (!editLogSheet) {
    editLogSheet = book.insertSheet('Log_Question_Edits');
    editLogSheet.appendRow([
      'Timestamp (เวลาไทย)', 'Editor', 'Question ID', 'Sheet Name', 'Row Number',
      'Old Question', 'New Question', 'Old Answer', 'New Answer',
      'Old Explanation', 'New Explanation', 'Status'
    ]);
    editLogSheet.getRange(1, 1, 1, 12).setFontWeight('bold').setBackground('#0f172a').setFontColor('#ffffff');
    editLogSheet.setFrozenRows(1);
  }
  const oldAnsLog = live.kind === 'mcq' ? String(live.answer) : live.shortOrTfAnswer;
  const newAnsLog = live.kind === 'mcq' ? String(nextAnswer) : nextShortOrTf;
  editLogSheet.appendRow([
    thaiNow,
    adminUser.username + ' (Report ' + located.reportId + ')',
    live.questionId,
    live.sheetName,
    live.rowNum,
    live.question.slice(0, 150),
    nextQuestion.slice(0, 150),
    safeReportCellText_(oldAnsLog),
    safeReportCellText_(newAnsLog),
    live.explanation.slice(0, 150),
    nextExp.slice(0, 150),
    'Applied from Report ' + located.reportId + ' (' + changesSummary + ')'
  ]);

  const note = String(data.note || '').trim().slice(0, 1000);
  // Save approved proposal snapshot in cols 9-15 of Report_Quiz_Issues too
  const choicesColText = live.kind === 'mcq'
    ? nextChoices.filter((c, i) => i < 4 || c).map((c, i) => (i + 1) + '. ' + c).join('\n')
    : '';
  const topicSubColText = nextTopic + (nextSubtopic ? ' | ' + nextSubtopic : '');
  located.sheet.getRange(located.rowNum, 9, 1, 7).setValues([[
    safeReportCellText_(nextCase),
    safeReportCellText_(nextQuestion),
    safeReportCellText_(choicesColText),
    safeReportCellText_(live.kind === 'mcq' ? String(nextAnswer) : nextShortOrTf),
    safeReportCellText_(nextExp),
    safeReportCellText_(live.sheetName),
    safeReportCellText_(topicSubColText)
  ]]);

  const logText = 'อัปเดตชีต ' + live.sheetName + ' แถว ' + live.rowNum + ' (' + changesSummary + ') โดย ' + adminUser.username + ' เมื่อ ' + thaiNow + (note ? ' · ' + note : '');
  updateReportReviewFields_(
    located.sheet, located.rowNum, located.reportId,
    REPORT_STATUS_META.applied.sheetValue, logText, adminUser.username, thaiNow, note
  );
  appendReportAdminAudit_(book, {
    timestamp: thaiNow,
    reportId: located.reportId,
    bank: def.bank,
    rowNum: located.rowNum,
    questionId: live.questionId,
    admin: adminUser.username,
    action: 'APPLY',
    oldStatus: oldStatus.sheetValue,
    newStatus: REPORT_STATUS_META.applied.sheetValue,
    note,
    changes: changesSummary
  });

  SpreadsheetApp.flush();
  clearReportAdminSummaryCache_();

  const refreshed = locateReportRowById_(book, def.bank, located.reportId);
  const payload = buildReportDetailPayload_(def, book, refreshed);
  return {
    success: true,
    ...payload,
    updatedQuestionPatch: {
      id: live.questionId,
      caseStem: nextCase,
      caseContext: nextCase,
      question: nextQuestion,
      explanation: nextExp,
      topic: nextTopic,
      subtopic: nextSubtopic,
      ...(live.kind === 'mcq'
        ? { choices: nextChoices.filter((c, i) => i < 4 || c), answer: nextAnswer }
        : live.kind === 'tf'
          ? { answer: /^(true|t|ถูก|จริง|1|yes|ใช่)$/i.test(nextShortOrTf) ? 1 : 2 }
          : { acceptedAnswers: nextShortOrTf.split('|').map(t => t.trim()).filter(Boolean) })
    }
  };
}

function batchApproveReportAdminItems_(data, adminUser) {
  const list = Array.isArray(data.items) ? data.items.slice(0, 25) : [];
  if (!list.length) throw Error('กรุณาเลือกรายการอย่างน้อย 1 รายการ');
  const note = String(data.note || '').trim().slice(0, 1000);
  const succeeded = [];
  const skipped = [];
  const failed = [];
  for (const entry of list) {
    const bank = String(entry?.bank || '').trim();
    const reportId = String(entry?.reportId || '').trim();
    if (!bank || !reportId) {
      failed.push({ bank, reportId, error: 'ข้อมูลรายการไม่ครบ' });
      continue;
    }
    try {
      const res = approveReportAdminItem_({ bank, reportId, note }, adminUser);
      if (res && res.success) succeeded.push({ bank, reportId, report: res.report });
      else skipped.push({ bank, reportId, error: res?.error || 'ข้ามรายการ' });
    } catch (err) {
      const msg = String(err.message || err);
      if (msg.includes('นำไปใช้แล้ว')) skipped.push({ bank, reportId, error: msg });
      else failed.push({ bank, reportId, error: msg });
    }
  }
  return { success: true, succeeded, skipped, failed };
}

function batchApplyReportAdminItems_(data, adminUser) {
  const list = Array.isArray(data.items) ? data.items.slice(0, 25) : [];
  if (!list.length) throw Error('กรุณาเลือกรายการอย่างน้อย 1 รายการ');
  const note = String(data.note || '').trim().slice(0, 1000);
  const succeeded = [];
  const skipped = [];
  const failed = [];
  for (const entry of list) {
    const bank = String(entry?.bank || '').trim();
    const reportId = String(entry?.reportId || '').trim();
    if (!bank || !reportId) {
      failed.push({ bank, reportId, error: 'ข้อมูลรายการไม่ครบ' });
      continue;
    }
    try {
      const def = getBankDefByKey_(bank);
      const book = openReportBook_(def);
      const located = locateReportRowById_(book, def.bank, reportId);
      const detail = buildReportDetailPayload_(def, book, located);
      if (!detail?.liveQuestion?.exists) {
        skipped.push({ bank, reportId, error: detail?.liveQuestion?.reason || 'ไม่พบข้อสอบปลายทาง' });
        continue;
      }
      if (detail.liveQuestion.changedSinceReport) {
        skipped.push({ bank, reportId, error: 'ข้อสอบถูกแก้ไขจากที่อื่นแล้ว' });
        continue;
      }
      const res = applyReportAdminItem_({
        bank,
        reportId,
        expectedQuestionRevision: detail.liveQuestion.revision,
        note
      }, adminUser);
      if (res && res.success) {
        succeeded.push({ bank, reportId, report: res.report, updatedQuestionPatch: res.updatedQuestionPatch });
      } else {
        skipped.push({ bank, reportId, error: res?.error || 'ข้ามรายการ' });
      }
    } catch (err) {
      const msg = String(err.message || err);
      if (msg.includes('ยังไม่มีข้อมูลที่เปลี่ยนแปลง') || msg.includes('นำไปใช้ในชีตข้อสอบแล้ว')) {
        skipped.push({ bank, reportId, error: msg });
      } else {
        failed.push({ bank, reportId, error: msg });
      }
    }
  }
  return { success: true, succeeded, skipped, failed };
}
