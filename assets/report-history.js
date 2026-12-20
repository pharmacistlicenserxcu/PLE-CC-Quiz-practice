/* Admin Report History UI (v341.14) */
(function (global) {
  'use strict';

  const ALLOWED_ADMINS = new Set(['admin', 'maxnum']);
  const TOP_TAGS = [
    { id: 'CC', label: 'CC1', full: 'สมรรถนะร่วม (CC1)' },
    { id: 'IP', label: 'IP1', full: 'เภสัชกรรมอุตสาหการ (IP1)' },
    { id: 'PC', label: 'PC1', full: 'บริบาลเภสัชกรรม (PC1)' },
    { id: 'CLASSROOM', label: 'RxCU POI', full: 'รายวิชาชั้นปี 1–5 (RxCU POI)' }
  ];
  const SUB_BANKS = [
    { id: 'ALL', label: 'ทุกชั้นปี' },
    { id: 'Y1', label: 'ปี 1' },
    { id: 'Y2', label: 'ปี 2' },
    { id: 'Y3', label: 'ปี 3' },
    { id: 'Y4', label: 'ปี 4' },
    { id: 'Y5', label: 'ปี 5' }
  ];
  const STATUS_FILTERS = [
    { key: 'all', label: 'ทั้งหมด' },
    { key: 'pending', label: '⏳ รออนุมัติ' },
    { key: 'approved', label: '✅ อนุมัติแล้ว' },
    { key: 'rejected', label: '❌ ปฏิเสธ' },
    { key: 'manual', label: '✏️ แก้ไขเองแล้ว' },
    { key: 'applied', label: '🚀 นำไปใช้แล้ว' }
  ];
  const PAGE_SIZE = 20;
  const SWR_CACHE_PREFIX = 'ple_rh_swr_v1_';
  const REPORT_ADMIN_SB_URL = 'https://vaeobhcaqhzjedlqcidy.supabase.co/functions/v1/report-admin';
  const REPORT_ADMIN_SB_KEY = 'sb_publishable_ink1y0gIqA5Dp52Yr73O1w_mZobP3iR';
  const GAS_SYNC_APPLY_ACTIONS = new Set(['reportAdminApply', 'reportAdminBatchApply']);

  const state = {
    open: false,
    view: 'list', // 'list' | 'detail'
    topTag: 'CC',
    subBank: 'ALL',
    status: 'all',
    courseFilter: 'all',
    search: '',
    offset: 0,
    loadingList: false,
    syncingInBackground: false,
    loadingDetail: false,
    busyAction: false,
    error: '',
    summary: null,
    items: [],
    total: 0,
    courses: [],
    statusCounts: { all: 0, pending: 0, approved: 0, rejected: 0, manual: 0, applied: 0 },
    selectedKeys: new Set(),
    detail: null,
    summaryLoadedForUser: '',
    syncCounts: null,
    dataSource: ''
  };

  function swrKey(topTag, subBank) {
    return SWR_CACHE_PREFIX + topTag + '_' + (topTag === 'CLASSROOM' ? (subBank || 'ALL') : 'ALL');
  }

  function readSwrCache(topTag, subBank) {
    try {
      const raw = localStorage.getItem(swrKey(topTag, subBank));
      return raw ? JSON.parse(raw) : null;
    } catch (_) { return null; }
  }

  function writeSwrCache(topTag, subBank, payload) {
    try {
      localStorage.setItem(swrKey(topTag, subBank), JSON.stringify({
        items: payload.items || [],
        total: Number(payload.total || 0),
        courses: payload.courses || [],
        statusCounts: payload.statusCounts || {},
        summary: payload.summary || null,
        cachedAt: Date.now()
      }));
    } catch (_) {}
  }

  let modalEl = null;
  let searchTimer = null;

  function escHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function getStatusMeta(key) {
    const map = {
      pending: { label: '⏳ รออนุมัติ', cls: 'rh-status-pending' },
      approved: { label: '✅ อนุมัติแล้ว', cls: 'rh-status-approved' },
      rejected: { label: '❌ ปฏิเสธ', cls: 'rh-status-rejected' },
      manual: { label: '✏️ แก้ไขเองแล้ว', cls: 'rh-status-manual' },
      applied: { label: '🚀 นำไปใช้แล้ว', cls: 'rh-status-applied' }
    };
    return map[key] || map.pending;
  }

  function canAccessReportHistory() {
    if (typeof currentUser === 'undefined' || !currentUser) return false;
    const uname = String(currentUser.username || '').trim().toLowerCase();
    if (!ALLOWED_ADMINS.has(uname)) return false;
    if (typeof isUserAllowedAdmin === 'function' && !isUserAllowedAdmin(uname)) return false;
    const login = typeof pokemonCloudLogin === 'function' ? pokemonCloudLogin() : null;
    if (!login || !login.token || String(login.username || '').trim().toLowerCase() !== uname) return false;
    return true;
  }

  async function callGasReportAdminApi(payload, login) {
    const endpoint = window.QUIZ_GAS_WEBAPP_URL;
    if (!endpoint || endpoint.includes('SAMPLE')) {
      throw new Error('ยังไม่ได้ตั้งค่าการเชื่อมต่อ Google Apps Script');
    }
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      cache: 'no-store',
      body: JSON.stringify({
        ...payload,
        username: String(login.username || '').trim().toLowerCase(),
        token: login.token
      })
    });
    if (!response.ok) {
      throw new Error('เชื่อมต่อ Google Sheets ไม่สำเร็จ (' + response.status + ')');
    }
    const result = await response.json();
    if (!result || !result.success) {
      const err = new Error(result?.error || result?.message || 'ดำเนินการไม่สำเร็จ');
      err.code = result?.code;
      throw err;
    }
    return result;
  }

  async function callSupabaseReportAdminApi(payload, login) {
    const sbUrl = window.REPORT_ADMIN_SUPABASE_URL || REPORT_ADMIN_SB_URL;
    const sbKey = window.REPORT_ADMIN_SUPABASE_KEY || REPORT_ADMIN_SB_KEY;
    const response = await fetch(sbUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: sbKey
      },
      cache: 'no-store',
      body: JSON.stringify({
        ...payload,
        username: String(login.username || '').trim().toLowerCase(),
        token: login.token
      })
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result || !result.success) {
      const err = new Error(result?.error || result?.message || ('Supabase HTTP ' + response.status));
      err.status = response.status;
      err.code = result?.code;
      throw err;
    }
    return result;
  }

  async function callReportAdminApi(payload) {
    if (!canAccessReportHistory()) {
      throw new Error('เฉพาะ Admin (admin / maxnum) ที่เข้าสู่ระบบ Cloud แล้วเท่านั้น');
    }
    const login = pokemonCloudLogin();
    const action = String(payload?.action || '').trim();

    // Synchronous Apply writes directly to Google Sheets for immediate REVISION_CONFLICT checks.
    if (GAS_SYNC_APPLY_ACTIONS.has(action)) {
      const gasRes = await callGasReportAdminApi(payload, login);
      // Best-effort notify Supabase so list/status stays instant & in sync.
      const appliedItems = action === 'reportAdminBatchApply'
        ? (gasRes.succeeded || []).map(s => ({ reportId: s.reportId, appliedLog: s.appliedLog || '' }))
        : (payload.reportId ? [{ reportId: payload.reportId, appliedLog: gasRes.report?.appliedLog || '' }] : []);
      if (appliedItems.length) {
        callSupabaseReportAdminApi({ action: 'reportAdminMarkApplied', items: appliedItems }, login).catch(() => {});
      }
      return gasRes;
    }

    // Supabase-first for fast reads/status reviews (~100-300ms); fallback to GAS if not deployed yet.
    if (!window.__REPORT_ADMIN_SB_OFFLINE) {
      try {
        const sbRes = await callSupabaseReportAdminApi(payload, login);
        if (action === 'reportAdminDetail' && sbRes.item && !sbRes.report) {
          sbRes.report = sbRes.item;
        }
        return sbRes;
      } catch (err) {
        if (err.code === 'FORBIDDEN' || err.status === 403) throw err;
        console.warn('[report-history] Supabase unavailable, falling back to GAS:', err.message);
        if (err.status === 404) window.__REPORT_ADMIN_SB_OFFLINE = true;
      }
    }
    return callGasReportAdminApi(payload, login);
  }

  function notifyToast(msg) {
    if (typeof showToast === 'function') showToast(msg);
  }

  function updatePendingBadgesFromSummary(summary) {
    if (!summary) return;
    state.summary = summary;
    const totalPending = Object.values(summary.topTags || {}).reduce((acc, item) => acc + (Number(item?.pending) || 0), 0);
    for (const id of ['reportHistoryBadgeTopbar', 'reportHistoryBadgeLobbyTools', 'reportHistoryBadgeMenu', 'reportHistoryBadgeBrowse']) {
      const badge = document.getElementById(id);
      if (!badge) continue;
      badge.textContent = String(totalPending);
      badge.hidden = totalPending <= 0;
    }
  }

  function syncAdminButtonsVisibility() {
    const allowed = canAccessReportHistory();
    const mappings = [
      ['btnOpenReportHistoryTopbar', 'inline-flex'],
      ['btnAdminReportHistoryLobbyTools', 'flex'],
      ['btnAdminReportHistoryMenu', 'flex'],
      ['btnBrowseReportHistory', 'inline-flex']
    ];
    for (const [id, displayType] of mappings) {
      const el = document.getElementById(id);
      if (el) el.style.display = allowed ? displayType : 'none';
    }
    if (!allowed) {
      onLogout();
      return;
    }
    const uname = String(currentUser?.username || '').toLowerCase();
    if (state.summaryLoadedForUser !== uname && navigator.onLine) {
      state.summaryLoadedForUser = uname;
      callReportAdminApi({ action: 'reportAdminSummary' })
        .then(res => updatePendingBadgesFromSummary(res))
        .catch(() => {});
    }
  }

  function ensureModalElement() {
    if (modalEl && document.body.contains(modalEl)) return modalEl;
    modalEl = document.getElementById('adminReportHistoryModal');
    if (!modalEl) {
      modalEl = document.createElement('div');
      modalEl.id = 'adminReportHistoryModal';
      modalEl.className = 'rh-modal-backdrop';
      modalEl.setAttribute('role', 'dialog');
      modalEl.setAttribute('aria-modal', 'true');
      modalEl.setAttribute('aria-labelledby', 'rhModalTitle');
      modalEl.addEventListener('click', e => {
        if (e.target === modalEl) closeAdminReportHistory();
      });
      document.body.appendChild(modalEl);
    }
    return modalEl;
  }

  function mapTopTagLabel(topTagId) {
    return TOP_TAGS.find(t => t.id === topTagId)?.label || topTagId;
  }

  function buildReportCardHtml(item) {
    const meta = getStatusMeta(item.statusKey);
    const topicText = item.topicM && item.topicM !== '-' ? item.topicM : (item.aiProposedTopic || '-');
    const reviewInfo = item.reviewedBy
      ? `ตรวจโดย ${escHtml(item.reviewedBy)} · ${escHtml(item.reviewedAt || '-')}${item.reviewNote ? ' · ' + escHtml(item.reviewNote) : ''}`
      : (item.appliedLog ? escHtml(item.appliedLog.split('\n').slice(-1)[0]) : 'รอตรวจสอบ');
    const selKey = `${item.bank}::${item.reportId}`;
    const isChecked = state.selectedKeys.has(selKey);
    const isApplied = item.statusKey === 'applied';
    const summaryTags = Array.isArray(item.changeSummary) ? item.changeSummary : [];
    const diffHtml = summaryTags.length ? `
      <div class="rh-card-diff-row">
        <span class="rh-diff-label">จุดที่เสนอแก้:</span>
        ${summaryTags.map(t => `<span class="rh-diff-chip">${escHtml(t)}</span>`).join('')}
      </div>
      ${item.proposedPreview ? `<div class="rh-card-proposed-preview">💡 ${escHtml(item.proposedPreview)}</div>` : ''}` : '';

    return `
      <div class="rh-card-wrap ${isChecked ? 'is-selected' : ''}">
        <label class="rh-card-check-wrap" title="เลือกรายการนี้" onclick="event.stopPropagation()">
          <input type="checkbox" class="rh-card-check" data-rh-select="${escHtml(selKey)}" ${isChecked ? 'checked' : ''} ${isApplied ? 'disabled' : ''}>
        </label>
        <button type="button" class="rh-card" data-rh-open="${escHtml(item.reportId)}" data-rh-bank="${escHtml(item.bank)}">
          <div class="rh-card-top">
            <div class="rh-card-meta-left">
              <span class="rh-status-badge ${meta.cls}">${escHtml(meta.label)}</span>
              <span class="rh-badge-neutral">${escHtml(item.bankLabel || item.bank)}</span>
              <span class="rh-badge-issue">${escHtml(item.issueType || 'ทั่วไป')}</span>
            </div>
            <span class="rh-card-id">${escHtml(item.reportId)}</span>
          </div>
          <div class="rh-card-subject-line">
            <span>📚 ${escHtml(item.category || '-')}</span>
            <span class="rh-badge-neutral rh-badge-topic">หัวข้อ (M): ${escHtml(topicText)}</span>
            <span class="rh-badge-neutral">ข้อ: ${escHtml(item.questionId || 'General')}</span>
          </div>
          <div class="rh-card-detail">${escHtml(item.studentDetail || '(ไม่มีรายละเอียดเพิ่มเติม)')}</div>
          ${diffHtml}
          <div class="rh-card-footer">
            <span>🕒 ${escHtml(item.timestamp || '-')} · 👤 ${escHtml(item.user || 'Anonymous')}</span>
            <span>${reviewInfo}</span>
          </div>
        </button>
      </div>`;
  }

  function renderListViewHtml() {
    const startNum = state.total ? (state.offset + 1) : 0;
    const endNum = Math.min(state.total, state.offset + state.items.length);
    const totalPages = Math.max(1, Math.ceil(state.total / PAGE_SIZE));
    const currentPage = Math.floor(state.offset / PAGE_SIZE) + 1;

    const subBankHtml = state.topTag === 'CLASSROOM' ? `
      <div class="rh-subbank-bar" aria-label="เลือกชั้นปี RxCU POI">
        ${SUB_BANKS.map(sb => {
          const cnt = sb.id === 'ALL'
            ? (state.summary?.topTags?.CLASSROOM?.pending || 0)
            : (state.summary?.banks?.[sb.id]?.pending || 0);
          return `
            <button type="button" class="rh-subbank-btn ${state.subBank === sb.id ? 'active' : ''}" data-rh-subbank="${sb.id}">
              <span>${escHtml(sb.label)}</span>
              ${cnt > 0 ? `<span class="rh-count-pill has-pending">${cnt}</span>` : ''}
            </button>`;
        }).join('')}
      </div>` : '';

    const courseOptions = [`<option value="all">ทุกวิชาใน${escHtml(mapTopTagLabel(state.topTag))}</option>`];
    for (const c of state.courses) {
      courseOptions.push(`<option value="${escHtml(c)}" ${state.courseFilter === c ? 'selected' : ''}>${escHtml(c)}</option>`);
    }

    const statusChipsHtml = STATUS_FILTERS.map(st => {
      const cnt = Number(state.statusCounts?.[st.key] ?? 0);
      return `
        <button type="button" class="rh-status-chip ${state.status === st.key ? 'active' : ''}" data-rh-status="${st.key}">
          <span>${escHtml(st.label)}</span>
          <span class="rh-count-pill">${cnt}</span>
        </button>`;
    }).join('');

    const selectablePageItems = state.items.filter(i => i.statusKey !== 'applied');
    const allPageSelected = selectablePageItems.length > 0 && selectablePageItems.every(i => state.selectedKeys.has(`${i.bank}::${i.reportId}`));
    const selectedCount = state.selectedKeys.size;
    const pendingCount = Number(state.statusCounts?.pending || 0);

    let bodyHtml = '';
    if (state.loadingList && !state.items.length) {
      bodyHtml = `<div class="rh-empty">⏳ กำลังโหลดประวัติรายงานจาก Google Sheets...</div>`;
    } else if (state.error && !state.items.length) {
      bodyHtml = `
        <div class="rh-alert rh-alert-danger">
          ⚠️ ${escHtml(state.error)}
          <div style="margin-top:10px;"><button type="button" class="rh-btn-ghost" id="rhRetryListBtn">ลองใหม่อีกครั้ง</button></div>
        </div>`;
    } else if (!state.items.length) {
      bodyHtml = `<div class="rh-empty">ไม่พบประวัติการแจ้งปัญหาที่ตรงกับตัวกรองในขณะนี้</div>`;
    } else {
      bodyHtml = `
        <div class="rh-bulk-bar">
          <label class="rh-select-all-label">
            <input type="checkbox" id="rhSelectAllPage" ${allPageSelected ? 'checked' : ''} ${selectablePageItems.length ? '' : 'disabled'}>
            <span>เลือกหน้านี้ (${selectablePageItems.length})</span>
          </label>
          <div class="rh-bulk-actions">
            ${selectedCount > 0 ? `
              <button type="button" class="rh-btn rh-btn-approve rh-btn-sm" id="rhBatchApproveBtn" ${state.busyAction ? 'disabled' : ''}>✅ อนุมัติที่เลือก (${selectedCount})</button>
              <button type="button" class="rh-btn rh-btn-apply rh-btn-sm" id="rhBatchApplyBtn" ${state.busyAction ? 'disabled' : ''}>🚀 อนุมัติและนำไปใช้ที่เลือก (${selectedCount})</button>
            ` : ''}
            ${pendingCount > 0 ? `
              <button type="button" class="rh-btn rh-btn-secondary rh-btn-sm" id="rhApproveAllPendingBtn" ${state.busyAction ? 'disabled' : ''}>✅ อนุมัติทั้งหมดที่รออนุมัติ (${Math.min(25, pendingCount)})</button>
            ` : ''}
            ${state.syncingInBackground ? `<span class="rh-bg-sync-pill">🔄 กำลังอัปเดตล่าสุดด้านหลัง...</span>` : ''}
          </div>
        </div>
        <div class="rh-list">
          ${state.items.map(buildReportCardHtml).join('')}
        </div>
        <div class="rh-pagination">
          <span style="font-size:0.8125rem;color:#475569;font-weight:600;">แสดง ${startNum}–${endNum} จาก ${state.total} รายการ</span>
          <div style="display:flex;align-items:center;gap:8px;">
            <button type="button" class="rh-btn-ghost" id="rhPrevPageBtn" ${state.offset <= 0 ? 'disabled' : ''}>← ก่อนหน้า</button>
            <span style="font-size:0.8125rem;font-weight:700;">หน้า ${currentPage} / ${totalPages}</span>
            <button type="button" class="rh-btn-ghost" id="rhNextPageBtn" ${endNum >= state.total ? 'disabled' : ''}>ถัดไป →</button>
          </div>
        </div>`;
    }

    return `
      ${subBankHtml}
      <div class="rh-toolbar">
        <div class="rh-toolbar-row">
          <div class="rh-search-wrap">
            <input type="search" id="rhSearchInput" class="rh-search-input" value="${escHtml(state.search)}" placeholder="ค้นหารหัสข้อ, ผู้แจ้ง, ข้อความรายงาน, รหัสรายงาน..." aria-label="ค้นหารายงาน">
          </div>
          <select id="rhCourseSelect" class="rh-course-select" aria-label="กรองตามวิชา">
            ${courseOptions.join('')}
          </select>
        </div>
        <div class="rh-status-chips" role="tablist" aria-label="กรองตามสถานะ">
          ${statusChipsHtml}
        </div>
      </div>
      <div class="rh-body">
        ${bodyHtml}
      </div>`;
  }

  function formatLiveAnswerDisplay(live) {
    if (!live || !live.exists) return '-';
    if (live.kind === 'mcq') return `ข้อ ${live.answer}`;
    return live.shortOrTfAnswer || '-';
  }

  function renderDetailViewHtml() {
    if (state.loadingDetail || !state.detail) {
      return `
        <div class="rh-body">
          <div class="rh-detail-nav" style="margin-bottom:12px;">
            <button type="button" class="rh-btn-ghost" id="rhBackToListBtn">← กลับรายการ</button>
          </div>
          ${state.error
            ? `<div class="rh-alert rh-alert-danger">⚠️ ${escHtml(state.error)}</div>`
            : `<div class="rh-empty">⏳ กำลังโหลดรายละเอียดข้อสอบจาก Google Sheets...</div>`}
        </div>`;
    }

    const { report, liveQuestion: live } = state.detail;
    const meta = getStatusMeta(report.statusKey);
    const prop = report.proposed || {};
    const isApplied = report.statusKey === 'applied';
    const hasLive = Boolean(live && live.exists);
    const canApply = hasLive && !isApplied && !live.changedSinceReport;
    const isMcq = !hasLive || live.kind === 'mcq';

    const propChoices = Array.isArray(prop.choices) ? prop.choices : ['', '', '', '', ''];
    const hasAiProposal = Boolean(
      prop.caseContext || prop.question || prop.explanation ||
      prop.topic || prop.subtopic || propChoices.some(Boolean) ||
      prop.answer || prop.shortOrTfAnswer
    );
    const propCase = hasLive ? (prop.caseContext || live.caseContext || '') : (prop.caseContext || '');
    const propQ = hasLive ? (prop.question || live.question || '') : (prop.question || '');
    const propExp = hasLive ? (prop.explanation || live.explanation || '') : (prop.explanation || '');
    const propTopic = hasLive ? (prop.topic || live.topic || '') : (prop.topic || '');
    const propSubtopic = hasLive ? (prop.subtopic || live.subtopic || '') : (prop.subtopic || '');
    const effectiveChoices = hasLive
      ? [0, 1, 2, 3, 4].map(i => (propChoices[i] || live.choices?.[i] || ''))
      : propChoices;
    const propAns = prop.answer || (hasLive && live.kind === 'mcq' ? live.answer : 1);
    const propMixedAns = hasLive ? (prop.shortOrTfAnswer || live.shortOrTfAnswer || '') : (prop.shortOrTfAnswer || '');

    const diffTag = (a, b) => String(a || '').trim() && String(a || '').trim() !== String(b || '').trim()
      ? '<span class="rh-diff-tag">ต่างจากเดิม</span>'
      : '';

    const conflictBanner = live?.changedSinceReport
      ? `<div class="rh-alert rh-alert-warn">⚠️ ข้อสอบข้อนี้ถูกแก้ไขจากที่อื่นหลังจากผู้เรียนแจ้ง (${escHtml(live.changeReason || 'เนื้อหาเปลี่ยนไป')}) ระบบจึงล็อกปุ่ม "อนุมัติและนำไปใช้" เพื่อป้องกันการเขียนทับ กรุณาตรวจสอบข้อมูลล่าสุดหรือกด "แก้ข้อสอบเอง"</div>`
      : (!hasLive
          ? `<div class="rh-alert rh-alert-info">ℹ️ ${escHtml(live?.reason || 'รายการนี้ไม่ผูกกับแถวข้อสอบในชีต')} สามารถกด "อนุมัติ", "ปฏิเสธ" หรือ "บันทึกว่าแก้ไขเองแล้ว" ได้ตามปกติ</div>`
          : '');

    const liveChoicesHtml = hasLive && live.kind === 'mcq'
      ? live.choices.map((c, idx) => c || idx < 4
          ? `<div class="rh-readonly-choice ${Number(live.answer) === idx + 1 ? 'is-answer' : ''}">${idx + 1}. ${escHtml(c || '-')} ${Number(live.answer) === idx + 1 ? '✅' : ''}</div>`
          : '').join('')
      : `<div class="rh-readonly-box">${escHtml(formatLiveAnswerDisplay(live))}</div>`;

    const proposalChoicesHtml = isMcq ? `
      <div class="rh-field">
        <span class="rh-field-label">ตัวเลือก 1–5</span>
        ${[0, 1, 2, 3, 4].map(i => `
          <input type="text" class="rh-input ${diffTag(effectiveChoices[i], live?.choices?.[i]) ? 'is-changed' : ''}" data-rh-choice="${i}" value="${escHtml(effectiveChoices[i] || '')}" placeholder="ตัวเลือก ${i + 1}${i === 4 ? ' (ถ้ามี)' : ''}" ${isApplied ? 'disabled' : ''}>
        `).join('')}
      </div>
      <div class="rh-field">
        <label class="rh-field-label" for="rhPropAnswer">เฉลย (1–5) ${diffTag(propAns, live?.answer)}</label>
        <select id="rhPropAnswer" class="rh-select" ${isApplied ? 'disabled' : ''}>
          ${[1, 2, 3, 4, 5].map(n => `<option value="${n}" ${Number(propAns) === n ? 'selected' : ''}>ข้อ ${n}</option>`).join('')}
        </select>
      </div>` : `
      <div class="rh-field">
        <label class="rh-field-label" for="rhPropMixedAnswer">${live?.kind === 'tf' ? 'เฉลย (TRUE หรือ FALSE)' : 'คำตอบที่ยอมรับได้ คั่นด้วย |'} ${diffTag(propMixedAns, live?.shortOrTfAnswer)}</label>
        <input type="text" id="rhPropMixedAnswer" class="rh-input" value="${escHtml(propMixedAns)}" placeholder="${live?.kind === 'tf' ? 'TRUE หรือ FALSE' : 'เช่น คำตอบ1|คำตอบ2'}" ${isApplied ? 'disabled' : ''}>
      </div>`;

    return `
      <div class="rh-body">
        <div class="rh-detail">
          <div class="rh-detail-nav">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" class="rh-btn-ghost" id="rhBackToListBtn">← กลับรายการ</button>
              <span class="rh-status-badge ${meta.cls}">${escHtml(meta.label)}</span>
              <span class="rh-badge-neutral">${escHtml(report.bankLabel || report.bank)}</span>
              <span class="rh-card-id">${escHtml(report.reportId)}</span>
            </div>
            <span style="font-size:0.8125rem;color:#475569;">🕒 ${escHtml(report.timestamp || '-')} · 👤 ${escHtml(report.user)}</span>
          </div>

          ${conflictBanner}

          <div class="rh-compare-grid">
            <section class="rh-panel">
              <h3 class="rh-panel-title">
                <span>📩 ข้อมูลที่ผู้เรียนแจ้ง</span>
                <span class="rh-badge-issue">${escHtml(report.issueType)}</span>
              </h3>
              <div style="font-size:0.8125rem;color:#475569;display:flex;gap:8px;flex-wrap:wrap;">
                <span><b>วิชา:</b> ${escHtml(report.category || '-')}</span>
                <span><b>รหัสข้อ:</b> ${escHtml(report.questionId)}</span>
                <span><b>หัวข้อ (M):</b> ${escHtml(report.topicM || '-')}</span>
              </div>
              <div class="rh-readonly-box">${escHtml(report.studentDetail || '(ไม่มีรายละเอียด)')}</div>
              ${report.currentSnippet ? `
                <details>
                  <summary style="cursor:pointer;font-size:0.8125rem;font-weight:700;color:#475569;">ข้อความโจทย์ตอนที่แจ้ง</summary>
                  <div class="rh-readonly-box" style="margin-top:6px;">${escHtml(report.currentSnippet)}</div>
                </details>` : ''}
            </section>

            <section class="rh-panel">
              <h3 class="rh-panel-title">
                <span>🤖 การวิเคราะห์และข้อมูลการตรวจ</span>
                ${prop.verdict ? `<span class="rh-badge-neutral">${escHtml(prop.verdict)}</span>` : ''}
              </h3>
              <div class="rh-readonly-box">${escHtml(report.aiDiagnosis || 'ไม่มีคำแนะนำจาก AI (กรอกหรือแก้ไขได้จากฝั่งขวาด้านล่าง)')}</div>
              <div style="font-size:0.8125rem;color:#334155;">
                ${prop.targetSheet ? `<div><b>ชีตเป้าหมายที่เสนอ:</b> ${escHtml(prop.targetSheet)}</div>` : ''}
                ${report.reviewedBy ? `<div><b>ผู้ตรวจล่าสุด:</b> ${escHtml(report.reviewedBy)} (${escHtml(report.reviewedAt || '-')})</div>` : ''}
                ${report.reviewNote ? `<div><b>เหตุผล/หมายเหตุ:</b> ${escHtml(report.reviewNote)}</div>` : ''}
                ${report.appliedLog ? `<div style="margin-top:4px;white-space:pre-wrap;color:#475569;"><b>บันทึก:</b> ${escHtml(report.appliedLog)}</div>` : ''}
              </div>
            </section>
          </div>

          <div class="rh-compare-grid">
            <section class="rh-panel">
              <h3 class="rh-panel-title"><span>📄 ข้อสอบปัจจุบันใน Google Sheets</span></h3>
              ${hasLive ? `
                <div class="rh-field"><span class="rh-field-label">สถานการณ์ / ข้อมูลผู้ป่วย</span><div class="rh-readonly-box">${escHtml(live.caseContext || '—')}</div></div>
                <div class="rh-field"><span class="rh-field-label">คำถาม</span><div class="rh-readonly-box">${escHtml(live.question || '—')}</div></div>
                <div class="rh-field"><span class="rh-field-label">${live.kind === 'mcq' ? 'ตัวเลือกและเฉลยปัจจุบัน' : 'คำตอบปัจจุบัน'}</span>${liveChoicesHtml}</div>
                <div class="rh-field"><span class="rh-field-label">คำอธิบายเฉลย</span><div class="rh-readonly-box">${escHtml(live.explanation || '—')}</div></div>
                <div class="rh-field"><span class="rh-field-label">หัวข้อหลัก (M) / หัวข้อย่อย (N)</span><div class="rh-readonly-box">${escHtml((live.topic || '-') + (live.subtopic ? ' | ' + live.subtopic : ''))}</div></div>
              ` : `<div class="rh-empty">${escHtml(live?.reason || 'ไม่พบข้อมูลข้อสอบในชีต')}</div>`}
            </section>

            <section class="rh-panel">
              <h3 class="rh-panel-title">
                <span>🛠️ ข้อเสนอแก้ไข (ปรับแก้ก่อนนำไปใช้ได้)</span>
                ${hasLive && !isApplied ? `
                  <span style="display:inline-flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="rh-btn-ghost" id="rhCopyLiveBtn">↺ รีเซ็ตเป็นข้อสอบปัจจุบัน</button>
                    ${hasAiProposal ? `<button type="button" class="rh-btn-ghost" id="rhLoadAiProposalBtn">✨ โหลดข้อเสนอ AI</button>` : ''}
                  </span>` : ''}
              </h3>
              <div class="rh-field">
                <label class="rh-field-label" for="rhPropCase">สถานการณ์ / ข้อมูลผู้ป่วย ${diffTag(propCase, live?.caseContext)}</label>
                <textarea id="rhPropCase" class="rh-textarea ${diffTag(propCase, live?.caseContext) ? 'is-changed' : ''}" ${isApplied ? 'disabled' : ''}>${escHtml(propCase)}</textarea>
              </div>
              <div class="rh-field">
                <label class="rh-field-label" for="rhPropQuestion">คำถาม ${diffTag(propQ, live?.question)}</label>
                <textarea id="rhPropQuestion" class="rh-textarea ${diffTag(propQ, live?.question) ? 'is-changed' : ''}" ${isApplied ? 'disabled' : ''}>${escHtml(propQ)}</textarea>
              </div>
              ${proposalChoicesHtml}
              <div class="rh-field">
                <label class="rh-field-label" for="rhPropExplanation">คำอธิบายเฉลย ${diffTag(propExp, live?.explanation)}</label>
                <textarea id="rhPropExplanation" class="rh-textarea ${diffTag(propExp, live?.explanation) ? 'is-changed' : ''}" rows="4" ${isApplied ? 'disabled' : ''}>${escHtml(propExp)}</textarea>
              </div>
              <div class="rh-compare-grid" style="gap:8px;">
                <div class="rh-field">
                  <label class="rh-field-label" for="rhPropTopic">หัวข้อหลัก (M) ${diffTag(propTopic, live?.topic)}</label>
                  <input type="text" id="rhPropTopic" class="rh-input" value="${escHtml(propTopic)}" ${isApplied ? 'disabled' : ''}>
                </div>
                <div class="rh-field">
                  <label class="rh-field-label" for="rhPropSubtopic">หัวข้อย่อย (N) ${diffTag(propSubtopic, live?.subtopic)}</label>
                  <input type="text" id="rhPropSubtopic" class="rh-input" value="${escHtml(propSubtopic)}" ${isApplied ? 'disabled' : ''}>
                </div>
              </div>
            </section>
          </div>

          <section class="rh-actions-panel">
            <div class="rh-field">
              <label class="rh-field-label" for="rhReviewNoteInput">เหตุผล / หมายเหตุผู้ตรวจ (บังคับกรอกเมื่อกด "ปฏิเสธ")</label>
              <textarea id="rhReviewNoteInput" class="rh-textarea" rows="2" placeholder="ระบุหมายเหตุการอนุมัติ หรือเหตุผลที่ปฏิเสธรายงาน..." ${isApplied ? 'disabled' : ''}>${escHtml(report.reviewNote || '')}</textarea>
            </div>
            <div class="rh-action-buttons">
              <button type="button" class="rh-btn rh-btn-approve" id="rhApproveBtn" ${isApplied || state.busyAction ? 'disabled' : ''}>${report.statusKey === 'approved' ? '✅ อนุมัติแล้ว (อัปเดตหมายเหตุ)' : '✅ อนุมัติ'}</button>
              <button type="button" class="rh-btn rh-btn-apply" id="rhApplyBtn" ${!canApply || state.busyAction ? 'disabled' : ''}>🚀 อนุมัติและนำไปใช้</button>
              <button type="button" class="rh-btn rh-btn-edit" id="rhEditOwnBtn" ${!hasLive || isApplied || state.busyAction ? 'disabled' : ''}>✏️ แก้ข้อสอบเอง</button>
              <button type="button" class="rh-btn rh-btn-reject" id="rhRejectBtn" ${isApplied || state.busyAction ? 'disabled' : ''}>❌ ปฏิเสธ</button>
              ${!isApplied ? `<button type="button" class="rh-btn rh-btn-secondary" id="rhMarkManualBtn" ${state.busyAction ? 'disabled' : ''}>📝 บันทึกว่าแก้ไขเองแล้ว</button>` : ''}
            </div>
          </section>
        </div>
      </div>`;
  }

  function render() {
    if (!state.open || !canAccessReportHistory()) return;
    const modal = ensureModalElement();
    const uname = String(currentUser?.username || '').trim();
    const activeEl = document.activeElement;
    const hadSearchFocus = activeEl && activeEl.id === 'rhSearchInput';
    const selStart = hadSearchFocus ? activeEl.selectionStart : null;
    const selEnd = hadSearchFocus ? activeEl.selectionEnd : null;

    const topTagHtml = TOP_TAGS.map(t => {
      const pending = Number(state.summary?.topTags?.[t.id]?.pending || 0);
      return `
        <button type="button" class="rh-toptag-btn ${state.topTag === t.id ? 'active' : ''}" data-rh-toptag="${t.id}" title="${escHtml(t.full)}">
          <span>${escHtml(t.label)}</span>
          <span class="rh-count-pill ${pending > 0 ? 'has-pending' : ''}">${pending}</span>
        </button>`;
    }).join('');

    const syncPillHtml = (() => {
      if (state.dataSource !== 'supabase') return '';
      const sc = state.syncCounts || { pendingPush: 0, syncing: 0, error: 0 };
      if (sc.error > 0) {
        return `<span class="rh-sync-pill rh-sync-error" title="มีรายการซิงก์ลง Google Sheets ไม่สำเร็จ">⚠️ ซิงก์ไม่สำเร็จ: ${sc.error}</span>`;
      }
      const queued = (sc.pendingPush || 0) + (sc.syncing || 0);
      if (queued > 0) {
        return `<span class="rh-sync-pill rh-sync-pending" title="จะซิงก์ลง Google Sheets อัตโนมัติทุก 5 นาที">⏳ รอลง Sheet: ${queued}</span>`;
      }
      return `<span class="rh-sync-pill rh-sync-synced" title="เชื่อมต่อ Supabase-first และซิงก์ลง Google Sheets ครบแล้ว">⚡ Supabase · ซิงก์แล้ว</span>`;
    })();

    modal.innerHTML = `
      <div class="rh-modal">
        <header class="rh-header">
          <div class="rh-header-left">
            <h2 class="rh-title" id="rhModalTitle">📋 ประวัติ Report ข้อสอบ</h2>
            <span class="rh-admin-pill">Admin: ${escHtml(uname)}</span>
            ${syncPillHtml}
          </div>
          <div class="rh-header-actions">
            <button type="button" class="rh-btn-ghost" id="rhRefreshBtn">🔄 รีเฟรช</button>
            <button type="button" class="rh-btn-ghost" id="rhCloseBtn" aria-label="ปิดหน้าต่าง">✕ ปิด</button>
          </div>
        </header>
        <div class="rh-toptag-bar" role="tablist" aria-label="เลือกคลังข้อสอบ">
          ${topTagHtml}
        </div>
        ${state.view === 'detail' ? renderDetailViewHtml() : renderListViewHtml()}
      </div>`;

    bindEvents();
    if (hadSearchFocus && state.view === 'list') {
      const nextSearch = document.getElementById('rhSearchInput');
      if (nextSearch) {
        nextSearch.focus({ preventScroll: true });
        if (selStart != null && selEnd != null) {
          try { nextSearch.setSelectionRange(selStart, selEnd); } catch (_) {}
        }
      }
    }
  }

  function collectProposalPayload() {
    const live = state.detail?.liveQuestion;
    const payload = {
      caseContext: document.getElementById('rhPropCase')?.value ?? '',
      question: document.getElementById('rhPropQuestion')?.value ?? '',
      explanation: document.getElementById('rhPropExplanation')?.value ?? '',
      topic: document.getElementById('rhPropTopic')?.value ?? '',
      subtopic: document.getElementById('rhPropSubtopic')?.value ?? ''
    };
    if (!live || live.kind === 'mcq') {
      payload.choices = [0, 1, 2, 3, 4].map(i => document.querySelector(`[data-rh-choice="${i}"]`)?.value ?? '');
      payload.answer = Number(document.getElementById('rhPropAnswer')?.value || 1);
    } else {
      payload.shortOrTfAnswer = document.getElementById('rhPropMixedAnswer')?.value ?? '';
    }
    return payload;
  }

  function applyLocalQuestionPatch(qId, patch) {
    if (!qId || !patch) return;
    const pools = [];
    if (typeof activeQuizQuestions !== 'undefined' && Array.isArray(activeQuizQuestions)) pools.push(activeQuizQuestions);
    if (typeof allQuestionsMap !== 'undefined' && allQuestionsMap) pools.push(...Object.values(allQuestionsMap));
    if (typeof browseScope !== 'undefined' && browseScope?.rows) pools.push(...Object.values(browseScope.rows));
    for (const pool of pools) {
      if (!Array.isArray(pool)) continue;
      for (const item of pool) {
        if (item && String(item.id) === String(qId)) Object.assign(item, patch);
      }
    }
    window.StudyHub?.updateLoaded?.(qId, patch);
    if (typeof browseUserAnswers !== 'undefined' && browseUserAnswers) delete browseUserAnswers[qId];
    if (typeof currentAppMode !== 'undefined' && currentAppMode === 'browse' && typeof prepareBrowse === 'function') {
      prepareBrowse();
    } else if (typeof refreshAppViewsAfterQuestionEdit === 'function') {
      refreshAppViewsAfterQuestionEdit();
    }
  }

  async function loadList(forceRefresh = false) {
    if (!canAccessReportHistory()) return;
    const isDefaultScope = state.status === 'all' && state.courseFilter === 'all' && !state.search && state.offset === 0;
    const cached = (!forceRefresh && isDefaultScope) ? readSwrCache(state.topTag, state.subBank) : null;
    if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
      state.items = cached.items;
      state.total = cached.total;
      state.courses = cached.courses;
      state.statusCounts = cached.statusCounts || state.statusCounts;
      if (cached.summary) updatePendingBadgesFromSummary(cached.summary);
      state.loadingList = false;
      state.syncingInBackground = true;
      state.error = '';
      render();
    } else {
      state.loadingList = true;
      state.syncingInBackground = false;
      state.error = '';
      render();
    }
    try {
      const res = await callReportAdminApi({
        action: 'reportAdminList',
        topTag: state.topTag,
        subBank: state.subBank,
        status: state.status,
        courseFilter: state.courseFilter,
        search: state.search,
        offset: state.offset,
        limit: PAGE_SIZE,
        includeSummary: true,
        forceRefresh
      });
      state.items = res.items || [];
      state.total = Number(res.total || 0);
      state.courses = res.courses || [];
      state.statusCounts = res.statusCounts || state.statusCounts;
      if (res.syncCounts) state.syncCounts = res.syncCounts;
      if (res.source) state.dataSource = res.source;
      if (res.summary) updatePendingBadgesFromSummary(res.summary);
      if (isDefaultScope) writeSwrCache(state.topTag, state.subBank, res);
    } catch (err) {
      if (!state.items.length) state.error = err.message || 'โหลดรายการไม่สำเร็จ';
    } finally {
      state.loadingList = false;
      state.syncingInBackground = false;
      render();
    }
  }

  async function openDetail(bank, reportId) {
    state.view = 'detail';
    state.loadingDetail = true;
    state.error = '';
    state.detail = null;
    render();
    try {
      const res = await callReportAdminApi({
        action: 'reportAdminDetail',
        bank,
        reportId
      });
      state.detail = { report: res.report, liveQuestion: res.liveQuestion };
    } catch (err) {
      state.error = err.message || 'โหลดรายละเอียดไม่สำเร็จ';
    } finally {
      state.loadingDetail = false;
      render();
    }
  }

  async function runReviewMutation(action, extraPayload = {}) {
    if (!state.detail?.report || state.busyAction) return;
    const { bank, reportId } = state.detail.report;
    state.busyAction = true;
    render();
    try {
      const res = await callReportAdminApi({
        action,
        bank,
        reportId,
        ...extraPayload
      });
      if (res.report) {
        state.detail = { report: res.report, liveQuestion: res.liveQuestion || state.detail.liveQuestion };
      } else if (res.status) {
        state.detail = {
          report: {
            ...state.detail.report,
            status: res.status,
            appliedLog: res.appliedLog || state.detail.report.appliedLog,
            reviewedBy: res.reviewedBy || state.detail.report.reviewedBy,
            reviewedAt: res.reviewedAt || state.detail.report.reviewedAt,
            syncState: res.syncState || 'pending_push'
          },
          liveQuestion: state.detail.liveQuestion
        };
      }
      if (res.updatedQuestionPatch) {
        applyLocalQuestionPatch(res.updatedQuestionPatch.id, res.updatedQuestionPatch);
      }
      const summary = await callReportAdminApi({ action: 'reportAdminSummary', forceRefresh: true }).catch(() => null);
      if (summary) updatePendingBadgesFromSummary(summary);
      return res;
    } finally {
      state.busyAction = false;
      render();
    }
  }

  function copyLiveToProposalFields() {
    const live = state.detail?.liveQuestion;
    if (!live || !live.exists) return;
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };
    setVal('rhPropCase', live.caseContext);
    setVal('rhPropQuestion', live.question);
    setVal('rhPropExplanation', live.explanation);
    setVal('rhPropTopic', live.topic);
    setVal('rhPropSubtopic', live.subtopic);
    if (live.kind === 'mcq') {
      [0, 1, 2, 3, 4].forEach(i => {
        const el = document.querySelector(`[data-rh-choice="${i}"]`);
        if (el) el.value = live.choices?.[i] || '';
      });
      setVal('rhPropAnswer', String(live.answer || 1));
    } else {
      setVal('rhPropMixedAnswer', live.shortOrTfAnswer || '');
    }
    notifyToast('รีเซ็ตช่องแก้ไขเป็นข้อสอบปัจจุบันแล้ว');
  }

  function loadAiProposalToFields() {
    const prop = state.detail?.report?.proposed;
    const live = state.detail?.liveQuestion;
    if (!prop) return;
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };
    setVal('rhPropCase', prop.caseContext || live?.caseContext || '');
    setVal('rhPropQuestion', prop.question || live?.question || '');
    setVal('rhPropExplanation', prop.explanation || live?.explanation || '');
    setVal('rhPropTopic', prop.topic || live?.topic || '');
    setVal('rhPropSubtopic', prop.subtopic || live?.subtopic || '');
    if (!live || live.kind === 'mcq') {
      [0, 1, 2, 3, 4].forEach(i => {
        const el = document.querySelector(`[data-rh-choice="${i}"]`);
        if (el) el.value = prop.choices?.[i] || live?.choices?.[i] || '';
      });
      setVal('rhPropAnswer', String(prop.answer || live?.answer || 1));
    } else {
      setVal('rhPropMixedAnswer', prop.shortOrTfAnswer || live?.shortOrTfAnswer || '');
    }
    notifyToast('โหลดข้อเสนอ AI ลงช่องแก้ไขแล้ว');
  }

  function openManualQuestionEditor() {
    const detail = state.detail;
    if (!detail?.report || !detail?.liveQuestion?.exists) return;
    const { report, liveQuestion: live } = detail;
    const qObj = {
      id: live.questionId,
      itemNo: live.itemNo,
      sheetName: live.sheetName,
      category: live.sheetName,
      courseCode: live.courseCode || report.courseCode || '',
      sourceBank: report.bank === 'CC' ? '' : report.bank,
      questionKey: live.questionKey || '',
      question: live.question,
      caseStem: live.caseContext,
      caseContext: live.caseContext,
      choices: live.choices,
      answer: live.answer,
      explanation: live.explanation,
      topic: live.topic,
      subtopic: live.subtopic,
      track: live.track,
      examType: live.examType,
      examYear: live.examYear,
      caseGroupId: live.caseId,
      questionType: live.kind !== 'mcq' ? live.kind : undefined
    };

    const onSaved = async () => {
      try {
        await runReviewMutation('reportAdminMarkManual', {
          note: 'แก้ไขข้อสอบเองจากหน้า Admin บนเว็บ'
        });
        notifyToast('✅ แก้ไขข้อสอบและอัปเดตสถานะรายงานเป็นแก้ไขเองแล้ว');
      } catch (err) {
        notifyToast('⚠️ บันทึกข้อสอบแล้ว แต่อัปเดตสถานะรายงานไม่สำเร็จ: ' + err.message);
      }
    };

    // Unified Paper Editor across all banks (CC1, IP1, PC1, Y1-Y5)
    if (typeof loadPaperEditorQuestion === 'function') {
      window._paperEditorOnSavedCallback = onSaved;
      loadPaperEditorQuestion(qObj, { onSaved });
    } else if (typeof openBankEditor === 'function') {
      openBankEditor(qObj, { onSaved });
    }
  }

  function bindEvents() {
    const modal = ensureModalElement();
    modal.querySelector('#rhCloseBtn')?.addEventListener('click', closeAdminReportHistory);
    modal.querySelector('#rhRefreshBtn')?.addEventListener('click', () => {
      if (state.view === 'detail' && state.detail?.report) {
        openDetail(state.detail.report.bank, state.detail.report.reportId);
      } else {
        loadList(true);
      }
    });

    modal.querySelectorAll('[data-rh-toptag]').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.rhToptag;
        if (next === state.topTag && state.view === 'list') return;
        state.topTag = next;
        state.subBank = 'ALL';
        state.courseFilter = 'all';
        state.offset = 0;
        state.view = 'list';
        loadList(false);
      });
    });

    if (state.view === 'list') {
      modal.querySelectorAll('[data-rh-subbank]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.subBank = btn.dataset.rhSubbank;
          state.courseFilter = 'all';
          state.offset = 0;
          loadList(false);
        });
      });

      modal.querySelectorAll('[data-rh-status]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.status = btn.dataset.rhStatus;
          state.offset = 0;
          loadList(false);
        });
      });

      modal.querySelector('#rhCourseSelect')?.addEventListener('change', e => {
        state.courseFilter = e.target.value;
        state.offset = 0;
        loadList(false);
      });

      const searchEl = modal.querySelector('#rhSearchInput');
      if (searchEl) {
        searchEl.addEventListener('input', e => {
          state.search = e.target.value;
          clearTimeout(searchTimer);
          searchTimer = setTimeout(() => {
            state.offset = 0;
            loadList(false);
          }, 320);
        });
      }

      modal.querySelector('#rhPrevPageBtn')?.addEventListener('click', () => {
        state.offset = Math.max(0, state.offset - PAGE_SIZE);
        loadList(false);
      });

      modal.querySelector('#rhNextPageBtn')?.addEventListener('click', () => {
        state.offset += PAGE_SIZE;
        loadList(false);
      });

      modal.querySelector('#rhRetryListBtn')?.addEventListener('click', () => loadList(true));

      modal.querySelectorAll('[data-rh-open]').forEach(card => {
        card.addEventListener('click', () => openDetail(card.dataset.rhBank, card.dataset.rhOpen));
      });

      modal.querySelectorAll('[data-rh-select]').forEach(chk => {
        chk.addEventListener('change', () => {
          const key = chk.dataset.rhSelect;
          if (chk.checked) state.selectedKeys.add(key);
          else state.selectedKeys.delete(key);
          render();
        });
      });

      modal.querySelector('#rhSelectAllPage')?.addEventListener('change', e => {
        const check = e.target.checked;
        for (const item of state.items) {
          if (item.statusKey === 'applied') continue;
          const k = `${item.bank}::${item.reportId}`;
          if (check) state.selectedKeys.add(k);
          else state.selectedKeys.delete(k);
        }
        render();
      });

      modal.querySelector('#rhBatchApproveBtn')?.addEventListener('click', () => runBatchAction('reportAdminBatchApprove', Array.from(state.selectedKeys)));
      modal.querySelector('#rhBatchApplyBtn')?.addEventListener('click', () => runBatchAction('reportAdminBatchApply', Array.from(state.selectedKeys)));
      modal.querySelector('#rhApproveAllPendingBtn')?.addEventListener('click', () => {
        const pendingKeys = state.items.filter(i => i.statusKey === 'pending').slice(0, 25).map(i => `${i.bank}::${i.reportId}`);
        if (!pendingKeys.length) {
          notifyToast('ไม่มีรายการรออนุมัติในหน้านี้');
          return;
        }
        runBatchAction('reportAdminBatchApprove', pendingKeys);
      });
      return;
    }

    modal.querySelector('#rhBackToListBtn')?.addEventListener('click', () => {
      state.view = 'list';
      loadList(true);
    });

    modal.querySelector('#rhCopyLiveBtn')?.addEventListener('click', copyLiveToProposalFields);
    modal.querySelector('#rhLoadAiProposalBtn')?.addEventListener('click', loadAiProposalToFields);

    modal.querySelector('#rhApproveBtn')?.addEventListener('click', async () => {
      const note = document.getElementById('rhReviewNoteInput')?.value?.trim() || '';
      try {
        await runReviewMutation('reportAdminApprove', { note });
        notifyToast('✅ อนุมัติรายงานเรียบร้อย (ยังไม่แก้ไขข้อสอบจริง)');
      } catch (err) {
        notifyToast('⚠️ ' + err.message);
      }
    });

    modal.querySelector('#rhRejectBtn')?.addEventListener('click', async () => {
      const noteEl = document.getElementById('rhReviewNoteInput');
      const reason = noteEl?.value?.trim() || '';
      if (reason.length < 2) {
        notifyToast('⚠️ กรุณาระบุเหตุผลในการปฏิเสธในช่องหมายเหตุ');
        noteEl?.focus();
        return;
      }
      try {
        await runReviewMutation('reportAdminReject', { reason });
        notifyToast('✅ ปฏิเสธรายงานและบันทึกเหตุผลแล้ว');
      } catch (err) {
        notifyToast('⚠️ ' + err.message);
      }
    });

    modal.querySelector('#rhMarkManualBtn')?.addEventListener('click', async () => {
      const note = document.getElementById('rhReviewNoteInput')?.value?.trim() || '';
      try {
        await runReviewMutation('reportAdminMarkManual', { note });
        notifyToast('✅ บันทึกสถานะเป็นแก้ไขเองแล้ว');
      } catch (err) {
        notifyToast('⚠️ ' + err.message);
      }
    });

    modal.querySelector('#rhApplyBtn')?.addEventListener('click', async () => {
      const live = state.detail?.liveQuestion;
      if (!live?.exists) return;
      const proposal = collectProposalPayload();
      const changedLabels = [];
      const trim = v => String(v ?? '').trim();
      if (trim(proposal.caseContext) !== String(live.caseContext ?? '')) changedLabels.push('สถานการณ์เคส');
      if (trim(proposal.question) !== String(live.question ?? '')) changedLabels.push('คำถาม');
      if (live.kind === 'mcq') {
        for (let i = 0; i < 5; i++) {
          if (trim(proposal.choices?.[i]) !== String(live.choices?.[i] ?? '')) changedLabels.push('ตัวเลือก ' + (i + 1));
        }
        if (Number(proposal.answer) !== Number(live.answer)) changedLabels.push('เฉลย (ข้อ ' + proposal.answer + ')');
      } else if (trim(proposal.shortOrTfAnswer) !== String(live.shortOrTfAnswer ?? '')) {
        changedLabels.push('คำตอบ');
      }
      if (trim(proposal.explanation) !== String(live.explanation ?? '')) changedLabels.push('คำอธิบายเฉลย');
      if (trim(proposal.topic) !== String(live.topic ?? '')) changedLabels.push('หัวข้อหลัก (M)');
      if (trim(proposal.subtopic) !== String(live.subtopic ?? '')) changedLabels.push('หัวข้อย่อย (N)');
      if (!changedLabels.length) {
        notifyToast('ยังไม่มีข้อมูลที่เปลี่ยนแปลงจากข้อสอบปัจจุบัน');
        return;
      }
      if (!confirm('ยืนยันนำข้อเสนอแก้ไขนี้เขียนลง Google Sheets ข้อสอบจริง และเปลี่ยนสถานะเป็นนำไปใช้แล้วหรือไม่?\n\nส่วนที่แก้ไข: ' + changedLabels.join(', '))) {
        return;
      }
      const note = document.getElementById('rhReviewNoteInput')?.value?.trim() || '';
      try {
        await runReviewMutation('reportAdminApply', {
          expectedQuestionRevision: live.revision,
          proposal,
          note
        });
        notifyToast('🚀 อัปเดตข้อสอบลง Google Sheets และบันทึกประวัติเรียบร้อย');
      } catch (err) {
        notifyToast('⚠️ ' + err.message);
      }
    });

    modal.querySelector('#rhEditOwnBtn')?.addEventListener('click', openManualQuestionEditor);
  }

  async function runBatchAction(action, keyList) {
    if (state.busyAction || !keyList.length) return;
    const isApply = action === 'reportAdminBatchApply';
    if (isApply && !confirm(`ยืนยันอนุมัติและนำข้อเสนอแก้ไขทั้ง ${keyList.length} รายการเขียนลง Google Sheets ข้อสอบจริงหรือไม่?`)) {
      return;
    }
    const items = keyList.slice(0, 25).map(k => {
      const [bank, reportId] = String(k).split('::');
      return { bank, reportId };
    });
    state.busyAction = true;
    render();
    try {
      const res = await callReportAdminApi({ action, items });
      const okCnt = Number.isFinite(res.approvedCount) ? res.approvedCount : (res.succeeded || []).length;
      const skipCnt = Number.isFinite(res.skippedCount) ? res.skippedCount : (res.skipped || []).length;
      const failCnt = (res.failed || []).length;
      if (isApply && Array.isArray(res.succeeded)) {
        for (const s of res.succeeded) {
          if (s.updatedQuestionPatch) applyLocalQuestionPatch(s.updatedQuestionPatch.id, s.updatedQuestionPatch);
        }
      }
      state.selectedKeys.clear();
      notifyToast(`✅ ดำเนินการกลุ่มสำเร็จ ${okCnt} รายการ${skipCnt ? ` · ข้าม ${skipCnt}` : ''}${failCnt ? ` · ผิดพลาด ${failCnt}` : ''}`);
      await loadList(true);
    } catch (err) {
      notifyToast('⚠️ ' + (err.message || 'ดำเนินการกลุ่มไม่สำเร็จ'));
    } finally {
      state.busyAction = false;
      render();
    }
  }

  async function openAdminReportHistory(initialTopTag) {
    if (!canAccessReportHistory()) {
      notifyToast('⚠️ เฉพาะผู้ดูแลระบบ (admin / maxnum) เท่านั้น');
      return;
    }
    const activeTag = initialTopTag || window.StudyHub?.getActiveTopTag?.() || 'CC';
    state.topTag = TOP_TAGS.some(t => t.id === activeTag) ? activeTag : 'CC';
    state.subBank = 'ALL';
    state.status = 'all';
    state.courseFilter = 'all';
    state.search = '';
    state.offset = 0;
    state.view = 'list';
    state.detail = null;
    state.selectedKeys.clear();
    state.open = true;

    const modal = ensureModalElement();
    modal.classList.add('show');
    await loadList(false);
  }

  function closeAdminReportHistory() {
    state.open = false;
    const modal = document.getElementById('adminReportHistoryModal');
    if (modal) modal.classList.remove('show');
  }

  function onLogout() {
    closeAdminReportHistory();
    state.items = [];
    state.detail = null;
    state.summary = null;
    state.total = 0;
    state.summaryLoadedForUser = '';
    for (const id of ['reportHistoryBadgeTopbar', 'reportHistoryBadgeLobbyTools', 'reportHistoryBadgeMenu', 'reportHistoryBadgeBrowse']) {
      const badge = document.getElementById(id);
      if (badge) {
        badge.textContent = '0';
        badge.hidden = true;
      }
    }
  }

  const api = {
    open: openAdminReportHistory,
    close: closeAdminReportHistory,
    onLogout,
    syncAdminButtonsVisibility,
    canAccessReportHistory,
    _testHelpers: {
      escHtml,
      getStatusMeta,
      buildReportCardHtml
    }
  };

  global.AdminReportHistory = api;
  global.openAdminReportHistory = openAdminReportHistory;
  global.closeAdminReportHistory = closeAdminReportHistory;

  if (typeof document !== 'undefined') {
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !state.open) return;
      const peOpen = document.getElementById('adminPaperEditorModal')?.classList.contains('show');
      const dialogOpen = document.querySelector('dialog[open]');
      if (peOpen || dialogOpen) return;
      closeAdminReportHistory();
    });
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => syncAdminButtonsVisibility());
    } else {
      syncAdminButtonsVisibility();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
