import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-sync-secret",
  "Content-Type": "application/json"
};

const ALLOWED_ADMINS = new Set(["admin", "maxnum"]);
const VALID_BANKS = new Set(["CC", "IP", "PC", "Y1", "Y2", "Y3", "Y4", "Y5"]);
const VALID_STATUSES = new Set(["pending", "approved", "rejected", "manual", "applied"]);
const STATUS_SHEET_VALUE: Record<string, string> = {
  pending: "⏳ รอประธานอนุมัติ (Pending)",
  approved: "✅ อนุมัติ (Approved)",
  rejected: "❌ ปฏิเสธ (Rejected)",
  manual: "✏️ แก้ไขเองแล้ว (Manual Fixed)",
  applied: "🚀 นำไปใช้ในชีตข้อสอบแล้ว (Applied)"
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: CORS });
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifyPokemonCloudToken(secret: string, token: unknown): Promise<string | null> {
  if (!secret || typeof token !== "string" || token.length > 160) return null;
  const items = token.split(".");
  if (
    items.length !== 4 ||
    !/^[a-f0-9-]{36}$/.test(items[0]) ||
    !/^\d{13}$/.test(items[1]) ||
    Number(items[1]) <= Date.now() ||
    !/^[a-f0-9-]{36}$/.test(items[2])
  ) {
    return null;
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign(
    "HMAC",
    key,
    enc.encode("session:" + items.slice(0, 3).join("."))
  );
  const expected = toBase64Url(new Uint8Array(sigBuf));
  return safeEqual(expected, items[3]) ? items[0] : null;
}

function thaiNowString(): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "00";
  return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

function normalizeTopTag(raw: unknown): string {
  const v = String(raw || "CC").trim().toUpperCase();
  if (v === "IP" || v === "IP1") return "IP";
  if (v === "PC" || v === "PC1") return "PC";
  if (v === "CLASSROOM" || v === "POI" || v === "RXCU POI" || v.startsWith("Y")) return "CLASSROOM";
  return "CC";
}

function topTagForBank(bank: string): string {
  if (bank === "CC") return "CC";
  if (bank === "IP") return "IP";
  if (bank === "PC") return "PC";
  return "CLASSROOM";
}

function emptyCounts() {
  return { all: 0, pending: 0, approved: 0, rejected: 0, manual: 0, applied: 0 };
}

function mapListItem(r: Record<string, any>) {
  return {
    reportId: r.report_id,
    bank: r.bank,
    topTag: r.top_tag,
    courseCode: r.course_code || "",
    sheetRow: r.sheet_row || null,
    timestamp: r.timestamp_text || "",
    reportedAtMs: Number(r.reported_at_ms || 0),
    user: r.reporter || "",
    category: r.category || "",
    questionId: r.question_id || "",
    issueType: r.issue_type || "",
    detail: r.student_detail || "",
    diagnosis: r.ai_diagnosis || "",
    topicM: r.topic_m || "",
    subtopicN: r.subtopic_n || "",
    changeSummary: r.change_summary || "",
    proposedPreview: r.proposed_preview || "",
    status: r.status || "pending",
    appliedLog: r.applied_log || "",
    reviewedBy: r.reviewed_by || "",
    reviewedAt: r.reviewed_at_text || "",
    reviewNote: r.review_note || "",
    syncState: r.sync_state || "synced",
    syncError: r.sync_error || ""
  };
}

function mapDetailItem(r: Record<string, any>) {
  return {
    ...mapListItem(r),
    currentExamSnippet: r.current_exam_snippet || "",
    proposed: {
      caseContext: r.ai_proposed_case_context || "",
      question: r.ai_proposed_question || "",
      choices: r.ai_proposed_choices || "",
      answer: r.ai_proposed_answer || "",
      explanation: r.ai_proposed_explanation || "",
      targetSheet: r.ai_proposed_target_sheet || "",
      topicSubtopic: r.ai_proposed_topic_subtopic || "",
      track: r.ai_proposed_track || ""
    },
    aiJson: r.ai_full_payload_json || {}
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ success: false, error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const cloudSecret = Deno.env.get("POKEMON_CLOUD_SECRET") ?? "";
  const syncSecret = Deno.env.get("REPORT_SYNC_SECRET") ?? "";
  if (!url || !serviceKey) return json({ success: false, error: "Supabase env missing" }, 500);

  let body: Record<string, any>;
  try {
    body = await req.json();
  } catch {
    return json({ success: false, error: "Invalid JSON" }, 400);
  }

  const action = String(body.action || "").trim();
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    // ── Internal GAS Worker Endpoints (x-sync-secret) ──
    if (action === "sync_pull_pending" || action === "sync_ack" || action === "sync_upsert_reports") {
      const provided = req.headers.get("x-sync-secret") || "";
      if (!syncSecret || !safeEqual(provided, syncSecret)) {
        return json({ success: false, code: "FORBIDDEN", error: "Invalid sync secret" }, 403);
      }

      if (action === "sync_pull_pending") {
        const limit = Math.max(1, Math.min(30, Number(body.limit) || 20));
        const { data: jobs, error } = await db
          .from("report_sync_jobs")
          .select("*")
          .eq("status", "pending")
          .order("created_at", { ascending: true })
          .limit(limit);
        if (error) throw error;
        const ids = (jobs || []).map((j) => j.id);
        if (ids.length) {
          await db.from("report_sync_jobs").update({ status: "processing" }).in("id", ids);
          const reportIds = [...new Set((jobs || []).map((j) => j.report_id))];
          await db.from("report_quiz_issues").update({ sync_state: "syncing" }).in("report_id", reportIds);
        }
        return json({ success: true, jobs: jobs || [] });
      }

      if (action === "sync_ack") {
        const results = Array.isArray(body.results) ? body.results : [];
        const nowIso = new Date().toISOString();
        for (const res of results) {
          const jobId = Number(res.jobId);
          const reportId = String(res.reportId || "").trim();
          const ok = Boolean(res.ok);
          const errMsg = String(res.error || "").slice(0, 500);
          if (Number.isFinite(jobId) && jobId > 0) {
            await db
              .from("report_sync_jobs")
              .update({
                status: ok ? "done" : "error",
                attempts: Number(res.attempts || 1),
                last_error: ok ? "" : errMsg,
                processed_at: nowIso
              })
              .eq("id", jobId);
          }
          if (reportId) {
            await db
              .from("report_quiz_issues")
              .update({
                sync_state: ok ? "synced" : "error",
                sync_error: ok ? "" : errMsg,
                last_synced_at: ok ? nowIso : undefined,
                updated_at: nowIso
              })
              .eq("report_id", reportId);
          }
        }
        return json({ success: true, acked: results.length });
      }

      if (action === "sync_upsert_reports") {
        const items = Array.isArray(body.items) ? body.items : [];
        const nowIso = new Date().toISOString();
        const rows = items
          .filter((it) => it && it.reportId && VALID_BANKS.has(String(it.bank || "").toUpperCase()))
          .map((it) => {
            const bank = String(it.bank).toUpperCase();
            const status = VALID_STATUSES.has(String(it.status || "")) ? String(it.status) : "pending";
            return {
              report_id: String(it.reportId).trim(),
              bank,
              top_tag: topTagForBank(bank),
              course_code: String(it.courseCode || ""),
              sheet_row: Number.isFinite(Number(it.sheetRow)) ? Number(it.sheetRow) : null,
              reported_at_ms: Number(it.reportedAtMs || 0),
              timestamp_text: String(it.timestamp || ""),
              reporter: String(it.user || ""),
              category: String(it.category || ""),
              question_id: String(it.questionId || ""),
              issue_type: String(it.issueType || ""),
              student_detail: String(it.detail || ""),
              current_exam_snippet: String(it.currentExamSnippet || ""),
              ai_diagnosis: String(it.diagnosis || ""),
              ai_proposed_case_context: String(it.proposedCaseContext || ""),
              ai_proposed_question: String(it.proposedQuestion || ""),
              ai_proposed_choices: String(it.proposedChoices || ""),
              ai_proposed_answer: String(it.proposedAnswer || ""),
              ai_proposed_explanation: String(it.proposedExplanation || ""),
              ai_proposed_target_sheet: String(it.proposedTargetSheet || ""),
              ai_proposed_topic_subtopic: String(it.proposedTopicSubtopic || ""),
              ai_proposed_track: String(it.proposedTrack || ""),
              ai_full_payload_json: it.aiJson && typeof it.aiJson === "object" ? it.aiJson : {},
              topic_m: String(it.topicM || ""),
              subtopic_n: String(it.subtopicN || ""),
              change_summary: String(it.changeSummary || ""),
              proposed_preview: String(it.proposedPreview || ""),
              status,
              applied_log: String(it.appliedLog || ""),
              reviewed_by: String(it.reviewedBy || ""),
              reviewed_at_text: String(it.reviewedAt || ""),
              review_note: String(it.reviewNote || ""),
              sync_state: "synced",
              sync_error: "",
              last_synced_at: nowIso,
              updated_at: nowIso
            };
          });
        if (rows.length) {
          const { error } = await db.from("report_quiz_issues").upsert(rows, { onConflict: "report_id" });
          if (error) throw error;
        }
        return json({ success: true, upserted: rows.length });
      }
    }

    // ── Admin Endpoints (verify GAS HMAC token directly, 0 GAS round-trips) ──
    const username = String(body.username || "").trim().toLowerCase();
    if (!ALLOWED_ADMINS.has(username)) {
      return json({ success: false, code: "FORBIDDEN", error: "เฉพาะ Admin เท่านั้น (admin / maxnum)" }, 403);
    }
    const owner = await verifyPokemonCloudToken(cloudSecret, body.token);
    if (!owner) {
      return json({ success: false, code: "FORBIDDEN", error: "กรุณาเข้าสู่ระบบ Cloud ด้วยบัญชี Admin อีกครั้ง" }, 403);
    }

    if (action === "reportAdminSummary") {
      const { data: rows, error } = await db
        .from("report_quiz_issues")
        .select("bank, top_tag, status, sync_state");
      if (error) throw error;

      const topTags: Record<string, any> = {
        CC: emptyCounts(),
        IP: emptyCounts(),
        PC: emptyCounts(),
        CLASSROOM: emptyCounts()
      };
      const banks: Record<string, any> = {};
      const syncCounts = { pendingPush: 0, syncing: 0, error: 0 };

      for (const r of rows || []) {
        const t = topTags[r.top_tag] || (topTags[r.top_tag] = emptyCounts());
        const b = banks[r.bank] || (banks[r.bank] = emptyCounts());
        const st = VALID_STATUSES.has(r.status) ? r.status : "pending";
        t.all++;
        t[st]++;
        b.all++;
        b[st]++;
        if (r.sync_state === "pending_push") syncCounts.pendingPush++;
        else if (r.sync_state === "syncing") syncCounts.syncing++;
        else if (r.sync_state === "error") syncCounts.error++;
      }

      return json({
        success: true,
        topTags,
        banks,
        syncCounts,
        source: "supabase",
        generatedAt: thaiNowString()
      });
    }

    if (action === "reportAdminList") {
      const topTag = normalizeTopTag(body.topTag);
      const subBank = String(body.subBank || "ALL").trim().toUpperCase();
      const status = String(body.status || "all").trim().toLowerCase();
      const course = String(body.course || "all").trim();
      const search = String(body.search || "").trim().toLowerCase();
      const offset = Math.max(0, Number(body.offset) || 0);
      const limit = Math.max(1, Math.min(100, Number(body.limit) || 20));

      let q = db
        .from("report_quiz_issues")
        .select("*", { count: "exact" })
        .eq("top_tag", topTag)
        .order("reported_at_ms", { ascending: false });

      if (topTag === "CLASSROOM" && subBank !== "ALL" && VALID_BANKS.has(subBank)) {
        q = q.eq("bank", subBank);
      }

      const { data: allRows, error } = await q;
      if (error) throw error;

      const statusCounts = emptyCounts();
      const courseSet = new Set<string>();
      const syncCounts = { pendingPush: 0, syncing: 0, error: 0 };

      for (const r of allRows || []) {
        const st = VALID_STATUSES.has(r.status) ? r.status : "pending";
        statusCounts.all++;
        statusCounts[st]++;
        if (r.course_code) courseSet.add(r.course_code);
        if (r.sync_state === "pending_push") syncCounts.pendingPush++;
        else if (r.sync_state === "syncing") syncCounts.syncing++;
        else if (r.sync_state === "error") syncCounts.error++;
      }

      const filtered = (allRows || []).filter((r) => {
        if (status !== "all" && r.status !== status) return false;
        if (course !== "all" && r.course_code !== course) return false;
        if (search) {
          const hay = [
            r.report_id,
            r.question_id,
            r.category,
            r.course_code,
            r.reporter,
            r.issue_type,
            r.student_detail,
            r.ai_diagnosis,
            r.topic_m,
            r.subtopic_n,
            r.change_summary
          ].join(" ").toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      const pageItems = filtered.slice(offset, offset + limit).map(mapListItem);
      return json({
        success: true,
        items: pageItems,
        total: filtered.length,
        courses: Array.from(courseSet).sort(),
        statusCounts,
        syncCounts,
        source: "supabase"
      });
    }

    if (action === "reportAdminDetail") {
      const reportId = String(body.reportId || "").trim();
      const { data: row, error } = await db
        .from("report_quiz_issues")
        .select("*")
        .eq("report_id", reportId)
        .maybeSingle();
      if (error) throw error;
      if (!row) return json({ success: false, error: "ไม่พบรายงานนี้ใน Supabase" }, 404);

      const { data: audits } = await db
        .from("report_admin_audit")
        .select("*")
        .eq("report_id", reportId)
        .order("created_at", { ascending: false })
        .limit(20);

      return json({
        success: true,
        item: mapDetailItem(row),
        audit: audits || [],
        source: "supabase"
      });
    }

    if (action === "reportAdminApprove" || action === "reportAdminReject" || action === "reportAdminMarkManual") {
      const reportId = String(body.reportId || "").trim();
      const note = String(body.note || body.reason || "").trim();
      const status =
        action === "reportAdminApprove" ? "approved" :
        action === "reportAdminReject" ? "rejected" : "manual";
      const logPrefix =
        status === "approved" ? "✅ อนุมัติโดย " :
        status === "rejected" ? "❌ ปฏิเสธโดย " : "✏️ แก้ไขเองแล้วโดย ";
      const thaiNow = thaiNowString();
      const appliedLog = logPrefix + username + " เมื่อ " + thaiNow + (note ? " (" + note + ")" : "");

      const { data: existing, error: findErr } = await db
        .from("report_quiz_issues")
        .select("report_id, bank, status")
        .eq("report_id", reportId)
        .maybeSingle();
      if (findErr) throw findErr;
      if (!existing) return json({ success: false, error: "ไม่พบรายงานนี้" }, 404);

      const { error: updErr } = await db
        .from("report_quiz_issues")
        .update({
          status,
          applied_log: appliedLog,
          reviewed_by: username,
          reviewed_at_text: thaiNow,
          review_note: note,
          sync_state: "pending_push",
          sync_error: "",
          updated_at: new Date().toISOString()
        })
        .eq("report_id", reportId);
      if (updErr) throw updErr;

      await db.from("report_admin_audit").insert({
        report_id: reportId,
        bank: existing.bank,
        action,
        actor: username,
        note,
        payload: { previousStatus: existing.status, newStatus: status }
      });

      await db.from("report_sync_jobs").insert({
        report_id: reportId,
        bank: existing.bank,
        job_type: "status_update",
        payload: {
          status,
          statusSheetValue: STATUS_SHEET_VALUE[status],
          appliedLog,
          reviewedBy: username,
          reviewedAt: thaiNow,
          reviewNote: note
        }
      });

      return json({
        success: true,
        reportId,
        bank: existing.bank,
        status,
        appliedLog,
        reviewedBy: username,
        reviewedAt: thaiNow,
        syncState: "pending_push"
      });
    }

    if (action === "reportAdminBatchApprove") {
      const items = Array.isArray(body.items) ? body.items : [];
      const reportIds = [...new Set(items.map((x) => String(x?.reportId || "").trim()).filter(Boolean))];
      if (!reportIds.length) return json({ success: false, error: "กรุณาเลือกรายการอย่างน้อย 1 รายการ" }, 400);

      const thaiNow = thaiNowString();
      const { data: rows, error } = await db
        .from("report_quiz_issues")
        .select("report_id, bank, status")
        .in("report_id", reportIds);
      if (error) throw error;

      const eligible = (rows || []).filter((r) => r.status === "pending");
      const results: any[] = [];
      for (const r of eligible) {
        const appliedLog = "✅ อนุมัติ (Batch) โดย " + username + " เมื่อ " + thaiNow;
        await db.from("report_quiz_issues").update({
          status: "approved",
          applied_log: appliedLog,
          reviewed_by: username,
          reviewed_at_text: thaiNow,
          sync_state: "pending_push",
          sync_error: "",
          updated_at: new Date().toISOString()
        }).eq("report_id", r.report_id);

        await db.from("report_sync_jobs").insert({
          report_id: r.report_id,
          bank: r.bank,
          job_type: "status_update",
          payload: {
            status: "approved",
            statusSheetValue: STATUS_SHEET_VALUE.approved,
            appliedLog,
            reviewedBy: username,
            reviewedAt: thaiNow,
            reviewNote: "Batch Approve"
          }
        });
        results.push({ reportId: r.report_id, ok: true });
      }
      if (eligible.length) {
        await db.from("report_admin_audit").insert(
          eligible.map((r) => ({
            report_id: r.report_id,
            bank: r.bank,
            action: "reportAdminBatchApprove",
            actor: username,
            note: "Batch Approve",
            payload: { previousStatus: r.status, newStatus: "approved" }
          }))
        );
      }

      return json({
        success: true,
        approvedCount: eligible.length,
        skippedCount: reportIds.length - eligible.length,
        results,
        syncState: eligible.length ? "pending_push" : "synced"
      });
    }

    if (action === "reportAdminMarkApplied") {
      // Called by frontend immediately after synchronous GAS apply/batchApply succeeds
      const items = Array.isArray(body.items) ? body.items : [];
      const thaiNow = thaiNowString();
      const nowIso = new Date().toISOString();
      let updated = 0;
      for (const it of items) {
        const reportId = String(it?.reportId || "").trim();
        if (!reportId) continue;
        const { error } = await db
          .from("report_quiz_issues")
          .update({
            status: "applied",
            applied_log: String(it.appliedLog || ("🚀 นำไปใช้ในชีตข้อสอบแล้ว โดย " + username + " เมื่อ " + thaiNow)),
            reviewed_by: username,
            reviewed_at_text: thaiNow,
            sync_state: "synced",
            sync_error: "",
            last_synced_at: nowIso,
            updated_at: nowIso
          })
          .eq("report_id", reportId);
        if (!error) updated++;
      }
      return json({ success: true, updated });
    }

    return json({ success: false, error: "Unsupported action: " + action }, 400);
  } catch (err) {
    console.error("[report-admin]", err);
    return json({ success: false, error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
