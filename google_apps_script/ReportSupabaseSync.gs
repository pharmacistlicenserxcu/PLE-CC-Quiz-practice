// Report Quiz Supabase-first Auto-Sync Worker (v341.19)
// Syncs status updates from Supabase `report_sync_jobs` down to Google Sheets every 5 minutes,
// and pushes new student reports / one-time backfill up to Supabase.
// Required Script Properties:
//   - REPORT_SYNC_SECRET (matches Supabase Edge Function secret `REPORT_SYNC_SECRET`)
// Optional Script Properties:
//   - REPORT_SUPABASE_URL (defaults to project Edge Function URL below)

const REPORT_SB_DEFAULT_URL = 'https://vaeobhcaqhzjedlqcidy.supabase.co/functions/v1/report-admin';
const REPORT_SB_SYNC_MINUTES = 5;

function reportSbConfig_() {
  const props = PropertiesService.getScriptProperties();
  return {
    url: String(props.getProperty('REPORT_SUPABASE_URL') || REPORT_SB_DEFAULT_URL).trim(),
    secret: String(props.getProperty('REPORT_SYNC_SECRET') || '').trim()
  };
}

function reportSbPost_(payload) {
  const cfg = reportSbConfig_();
  if (!cfg.url || !cfg.secret) {
    throw Error('Missing REPORT_SYNC_SECRET in Script Properties');
  }
  const res = UrlFetchApp.fetch(cfg.url, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-sync-secret': cfg.secret },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
    followRedirects: false
  });
  const code = res.getResponseCode();
  const text = res.getContentText() || '{}';
  if (code < 200 || code >= 300) {
    throw Error('Supabase sync HTTP ' + code + ': ' + text.slice(0, 200));
  }
  const parsed = JSON.parse(text);
  if (!parsed || !parsed.success) {
    throw Error('Supabase sync failed: ' + (parsed?.error || 'unknown'));
  }
  return parsed;
}

function pushReportRowToSupabase_(record) {
  try {
    const cfg = reportSbConfig_();
    if (!cfg.secret || !record || !record.reportId) return false;
    reportSbPost_({ action: 'sync_upsert_reports', items: [record] });
    return true;
  } catch (err) {
    Logger.log('pushReportRowToSupabase_ deferred: ' + err.toString());
    return false;
  }
}

function installReportSupabaseSyncTrigger_(minutes) {
  const interval = Number(minutes) === 1 ? 1 : REPORT_SB_SYNC_MINUTES;
  const triggers = ScriptApp.getProjectTriggers();
  const exists = triggers.some(t => t.getHandlerFunction() === 'flushReportSupabaseSync_');
  if (exists) return { ok: true, alreadyInstalled: true, intervalMinutes: interval };
  ScriptApp.newTrigger('flushReportSupabaseSync_')
    .timeBased()
    .everyMinutes(interval)
    .create();
  return { ok: true, alreadyInstalled: false, intervalMinutes: interval };
}

function flushReportSupabaseSync_() {
  const cfg = reportSbConfig_();
  if (!cfg.secret) return { ok: false, reason: 'missing_secret' };

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return { ok: false, reason: 'busy' };

  const results = [];
  try {
    const pulled = reportSbPost_({ action: 'sync_pull_pending', limit: 25 });
    const jobs = Array.isArray(pulled.jobs) ? pulled.jobs : [];
    if (!jobs.length) return { ok: true, processed: 0 };

    const booksByBank = {};
    for (const job of jobs) {
      const jobId = job.id;
      const reportId = String(job.report_id || '').trim();
      const bank = String(job.bank || 'CC').trim().toUpperCase();
      const payload = job.payload || {};
      try {
        if (job.job_type !== 'status_update') {
          throw Error('Unsupported job_type: ' + job.job_type);
        }
        const def = getBankDefByKey_(bank);
        if (!def) throw Error('Unknown bank: ' + bank);
        if (!booksByBank[bank]) booksByBank[bank] = openReportBook_(def);
        const book = booksByBank[bank];
        const located = locateReportRowById_(book, bank, reportId);
        if (!located) throw Error('Report row not found in Sheet: ' + reportId);

        const statusKey = String(payload.status || 'approved');
        const statusSheetVal = String(
          payload.statusSheetValue || (REPORT_STATUS_META[statusKey]?.sheetValue) || REPORT_STATUS_META.approved.sheetValue
        );
        updateReportReviewFields_(
          located.sheet,
          located.rowNum,
          reportId,
          statusSheetVal,
          String(payload.appliedLog || ''),
          String(payload.reviewedBy || 'admin'),
          String(payload.reviewedAt || ''),
          String(payload.reviewNote || '')
        );
        appendReportAdminAudit_(book, {
          reportId,
          bank,
          action: 'supabase_auto_sync:' + statusKey,
          actor: String(payload.reviewedBy || 'admin'),
          note: String(payload.reviewNote || '')
        });
        results.push({ jobId, reportId, ok: true, attempts: (Number(job.attempts) || 0) + 1 });
      } catch (jobErr) {
        results.push({
          jobId,
          reportId,
          ok: false,
          attempts: (Number(job.attempts) || 0) + 1,
          error: jobErr.toString().slice(0, 400)
        });
      }
    }

    if (typeof clearReportAdminSummaryCache_ === 'function') clearReportAdminSummaryCache_();
    reportSbPost_({ action: 'sync_ack', results });
    return {
      ok: true,
      processed: results.length,
      succeeded: results.filter(r => r.ok).length,
      failed: results.filter(r => !r.ok).length
    };
  } finally {
    lock.releaseLock();
  }
}

function buildSupabaseRecordFromSheetRow_(def, rowNum, vals) {
  const reportId = String(vals[19] || '').trim() || computeDeterministicReportId_(def.bank, rowNum, vals);
  const category = String(vals[2] || '').trim();
  const questionId = String(vals[3] || '').trim();
  const ref = parseQuestionRef_(questionId, category);
  let aiJson = {};
  try {
    if (vals[18]) aiJson = JSON.parse(String(vals[18]));
  } catch (_) {}
  const quick = buildQuickChangeSummary_({
    proposedCaseContext: vals[8],
    proposedQuestion: vals[9],
    proposedChoices: vals[10],
    proposedAnswer: vals[11],
    proposedExplanation: vals[12],
    proposedTargetSheet: vals[13],
    proposedTopicSubtopic: vals[14],
    proposedTrack: vals[15]
  });
  const tsRaw = vals[0];
  const tsStr = tsRaw instanceof Date
    ? Utilities.formatDate(tsRaw, 'Asia/Bangkok', 'dd/MM/yyyy HH:mm:ss')
    : String(tsRaw || '').trim();

  return {
    reportId,
    bank: def.bank,
    courseCode: resolveCourseCodeForReport_(def, ref.sheetName, category),
    sheetRow: rowNum,
    reportedAtMs: parseThaiTimestampMs_(tsRaw),
    timestamp: tsStr,
    user: String(vals[1] || '').trim(),
    category,
    questionId,
    issueType: String(vals[4] || '').trim(),
    detail: String(vals[5] || '').trim(),
    currentExamSnippet: String(vals[6] || '').trim(),
    diagnosis: String(vals[7] || '').trim(),
    proposedCaseContext: String(vals[8] || '').trim(),
    proposedQuestion: String(vals[9] || '').trim(),
    proposedChoices: String(vals[10] || '').trim(),
    proposedAnswer: String(vals[11] || '').trim(),
    proposedExplanation: String(vals[12] || '').trim(),
    proposedTargetSheet: String(vals[13] || '').trim(),
    proposedTopicSubtopic: String(vals[14] || '').trim(),
    proposedTrack: String(vals[15] || '').trim(),
    aiJson,
    topicM: String(aiJson.proposedTopic || '').trim(),
    subtopicN: String(aiJson.proposedSubtopic || '').trim(),
    changeSummary: String(quick.changeSummary || ''),
    proposedPreview: String(quick.proposedPreview || ''),
    status: normalizeReportStatus_(vals[16]),
    appliedLog: String(vals[17] || '').trim(),
    reviewedBy: String(vals[20] || '').trim(),
    reviewedAt: String(vals[21] || '').trim(),
    reviewNote: String(vals[22] || '').trim()
  };
}

function backfillAllReportsToSupabase_() {
  const defs = getAllReportBankDefs_();
  let totalUpserted = 0;
  const perBank = {};

  for (const def of defs) {
    let bankCount = 0;
    try {
      const book = openReportBook_(def);
      const sheet = book ? book.getSheetByName('Report_Quiz_Issues') : null;
      if (!sheet) {
        perBank[def.bank] = 0;
        continue;
      }
      const lastRow = sheet.getLastRow();
      if (lastRow < 2) {
        perBank[def.bank] = 0;
        continue;
      }
      const colCount = Math.max(23, sheet.getLastColumn());
      const values = sheet.getRange(2, 1, lastRow - 1, colCount).getValues();
      const batch = [];
      for (let i = 0; i < values.length; i++) {
        const vals = values[i];
        if (!vals[0] && !vals[3] && !vals[5]) continue;
        batch.push(buildSupabaseRecordFromSheetRow_(def, i + 2, vals));
        if (batch.length >= 50) {
          reportSbPost_({ action: 'sync_upsert_reports', items: batch.splice(0, 50) });
        }
      }
      if (batch.length) {
        reportSbPost_({ action: 'sync_upsert_reports', items: batch });
      }
      bankCount = values.filter(v => v[0] || v[3] || v[5]).length;
      totalUpserted += bankCount;
      perBank[def.bank] = bankCount;
    } catch (err) {
      Logger.log('backfillAllReportsToSupabase_ error on ' + def.bank + ': ' + err.toString());
      perBank[def.bank] = 'ERROR: ' + err.toString();
    }
  }

  installReportSupabaseSyncTrigger_(REPORT_SB_SYNC_MINUTES);
  return { ok: true, totalUpserted, perBank };
}

// Public wrappers visible in the Apps Script Editor Run dropdown & Triggers UI.
function backfillAllReportsToSupabase() {
  const result = backfillAllReportsToSupabase_();
  Logger.log('backfillAllReportsToSupabase result: ' + JSON.stringify(result));
  return result;
}

function runReportSupabaseSyncNow() {
  const result = flushReportSupabaseSync_();
  Logger.log('runReportSupabaseSyncNow result: ' + JSON.stringify(result));
  return result;
}

function installReportSupabaseSyncTrigger() {
  const result = installReportSupabaseSyncTrigger_(REPORT_SB_SYNC_MINUTES);
  Logger.log('installReportSupabaseSyncTrigger result: ' + JSON.stringify(result));
  return result;
}
