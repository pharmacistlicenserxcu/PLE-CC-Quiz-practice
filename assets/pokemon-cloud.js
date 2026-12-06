const POKEMON_CLOUD_SESSION = 'ple_pokemon_cloud_login_v1';
const POKEMON_CLOUD_DELAY = 1800;
let pokemonCloud = null;

function canUsePokemonCloud(username) {
  return /^[a-z0-9][a-z0-9_.-]{2,39}$/.test(username) && username !== 'anonymous';
}

async function pokemonCloudRequest(action, fields) {
  const endpoint = window.QUIZ_GAS_WEBAPP_URL;
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(endpoint || '')) {
    return { ok: false, code: 'unavailable' };
  }
  const body = JSON.stringify({ action: 'pokemonCloud' + action, ...fields });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      credentials: 'omit',
      cache: 'no-store',
      body,
      signal: controller.signal,
      keepalive: action === 'Write' && new Blob([body]).size < 60000
    });
    if (!response.ok) return { ok: false, code: 'unavailable' };
    const result = await response.json();
    return typeof result?.ok === 'boolean' ? result : { ok: false, code: 'unavailable' };
  } catch (_) {
    return { ok: false, code: 'unavailable' };
  } finally {
    clearTimeout(timeout);
  }
}

async function pokemonCloudLeaderboardGet() {
  const login = pokemonCloudLogin();
  return pokemonCloudRequest('LeaderboardGet', login ? { token: login.token } : {});
}

async function authenticatePokemonCloud(username, password, createIfMissing) {
  if (!canUsePokemonCloud(username)) return { ok: false, code: 'username' };
  if (!window.crypto?.subtle || !navigator.onLine) return { ok: false, code: 'unavailable' };
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode('ple-cc-pokemon-cloud-v1:' + username), iterations: 600000
  }, key, 256);
  const fields = { username, verifier: Array.from(new Uint8Array(bits), n => n.toString(16).padStart(2, '0')).join('') };
  let result = await pokemonCloudRequest('SignIn', fields);
  if (createIfMissing && result.code === 'account_missing') {
    result = await pokemonCloudRequest('Create', fields);
    if (result.code === 'already_registered') result = await pokemonCloudRequest('SignIn', fields);
  }
  return result;
}

function setPokemonCloudLogin(username, result) {
  try {
    sessionStorage.setItem(POKEMON_CLOUD_SESSION, JSON.stringify({
      username, token: result.token, owner: result.owner, expires: result.expires
    }));
  } catch (_) {}
}

function stopPokemonCloudSync() {
  clearTimeout(pokemonCloud?.timer);
  pokemonCloud = null;
  try { sessionStorage.removeItem(POKEMON_CLOUD_SESSION); } catch (_) {}
}

function pokemonCloudLogin() {
  try {
    const login = JSON.parse(sessionStorage.getItem(POKEMON_CLOUD_SESSION));
    if (login?.username === currentUser?.username && login?.expires > Date.now()) return login;
  } catch (_) {}
  return null;
}

function pokemonCloudMeta(key) {
  try { return JSON.parse(localStorage.getItem(key + '__cloud_v1')); } catch (_) { return null; }
}

function setPokemonCloudMeta(state, dirty) {
  localStorage.setItem(state.key + '__cloud_v1', JSON.stringify({
    owner: state.owner, revision: state.revision, savedAt: state.savedAt, dirty
  }));
}

function pokemonCloudIsCurrent(state) {
  return pokemonCloud === state && currentUser?.username === state.username && getBattleStorageKey() === state.key;
}

function startPokemonCloudSync() {
  const login = pokemonCloudLogin();
  if (!login) return;
  if (pokemonCloud && pokemonCloud.token === login.token && pokemonCloudIsCurrent(pokemonCloud)) {
    return pokemonCloud.initialRead;
  }
  clearTimeout(pokemonCloud?.timer);
  const state = { ...login, key: getBattleStorageKey(), status: 'loading', pending: null, working: false };
  pokemonCloud = state;
  state.initialRead = readPokemonCloud(state);
  return state.initialRead;
}

let pokemonCloudAutoLinkPromise = null;
async function autoLinkLocalPokemonSaveToCloud() {
  if (pokemonCloudLogin()) return { ok: true, existing: true };
  const username = currentUser?.username;
  if (!username || username === 'anonymous' || !navigator.onLine) return { ok: false, code: 'local_only' };
  const users = getLocalUsers();
  const local = Object.hasOwn(users, username) ? users[username] : null;
  if (!local?.pass || local.cloud) return { ok: false, code: 'local_only' };
  if (pokemonCloudAutoLinkPromise) return pokemonCloudAutoLinkPromise;

  pokemonCloudAutoLinkPromise = (async () => {
    const result = await authenticatePokemonCloud(username, local.pass, true);
    if (currentUser?.username !== username) return { ok: false, code: 'sign_in' };
    if (!result.ok) {
      const messages = {
        credentials: 'บัญชี Cloud ชื่อนี้มีอยู่แล้ว แต่รหัสผ่านไม่ตรงกับบัญชี local · เซฟเดิมยังอยู่ในเครื่อง',
        short_password: 'รหัสผ่านบัญชี local สั้นเกินไปสำหรับ Cloud (ต้องมีอย่างน้อย 10 ตัว) · เซฟยังอยู่ในเครื่อง',
        username: 'ชื่อบัญชีนี้ใช้กับ Cloud ไม่ได้ · เซฟเดิมยังอยู่ในเครื่อง',
        retry_later: 'Cloud ขอให้รอสักครู่ก่อนเชื่อมบัญชี · เซฟยังอยู่ในเครื่อง',
        unavailable: 'ยังเชื่อม Cloud ไม่ได้ · เกมจะใช้เซฟในเครื่องต่อไป'
      };
      if (messages[result.code]) setBattleDialog(messages[result.code]);
      refreshPokemonCloudPanel();
      return result;
    }

    const latestUsers = getLocalUsers();
    const latestLocal = latestUsers[username] || local;
    const { pass, ...profile } = latestLocal;
    saveLocalUsers({ ...latestUsers, [username]: { ...profile, username, cloud: true } });
    setPokemonCloudLogin(username, result);
    startPokemonCloudSync();
    setBattleDialog('กำลังเชื่อมและสำรองเซฟ Pokémon ขึ้น Cloud…');
    refreshPokemonCloudPanel();
    return { ...result, linked: true };
  })();

  try { return await pokemonCloudAutoLinkPromise; }
  finally { pokemonCloudAutoLinkPromise = null; }
}

function pokemonCloudHasProgress(raw) {
  try {
    const save = JSON.parse(raw);
    return !!(save?.starterChosen || save?.party?.length || save?.pcBox?.length || save?.wins);
  } catch (_) {
    return !!raw;
  }
}

async function readPokemonCloud(state) {
  if (!pokemonCloudIsCurrent(state) || state.working || state.pending) return;
  state.working = true;
  state.status = 'loading';
  refreshPokemonCloudPanel();
  const remote = await pokemonCloudRequest('Read', { token: state.token });
  if (!pokemonCloudIsCurrent(state)) return;
  state.working = false;
  if (!remote.ok) {
    setPokemonCloudError(state, remote);
    return;
  }

  const local = localStorage.getItem(state.key);
  const meta = pokemonCloudMeta(state.key);
  let autoUploadLocalSave = false;
  state.revision = remote.revision;
  state.savedAt = remote.savedAt;
  if (local === remote.save) {
    setPokemonCloudMeta(state, false);
  } else if (meta?.owner === state.owner && meta.dirty && meta.revision === remote.revision) {
    schedulePokemonCloudWrite(state);
  } else if (pokemonCloudHasProgress(local) && !remote.save) {
    setPokemonCloudMeta(state, true);
    autoUploadLocalSave = true;
  } else if (pokemonCloudHasProgress(local) && (!remote.save || meta?.owner !== state.owner || meta.dirty)) {
    state.pending = remote;
  } else if (remote.save) {
    applyPokemonCloudSnapshot(state, remote);
  } else {
    setPokemonCloudMeta(state, false);
  }
  state.status = state.pending ? 'choice' : 'ready';
  refreshPokemonCloudPanel();
  if (autoUploadLocalSave) writePokemonCloud(state);
}

function applyPokemonCloudSnapshot(state, remote) {
  const wasEnabled = battleState.enabled;
  const raw = localStorage.getItem(state.key);
  if (pokemonCloudHasProgress(raw)) localStorage.setItem(state.key + '__previous_local', raw);
  localStorage.setItem(state.key, remote.save);
  setPokemonCloudMeta(state, false);
  loadBattleState();
  battleState.enabled = wasEnabled;
  syncBattleModeUI();
}

function notePokemonCloudSave(raw) {
  const key = getBattleStorageKey();
  const meta = pokemonCloudMeta(key);
  if (meta && !meta.dirty) {
    localStorage.setItem(key + '__cloud_v1', JSON.stringify({ ...meta, dirty: true }));
  }
  const state = pokemonCloud;
  if (!state || !pokemonCloudIsCurrent(state) || state.pending || !Number.isInteger(state.revision)) return;
  if (state.status === 'sign_in' || (!pokemonCloudHasProgress(raw) && !state.revision)) return;
  if (!meta || meta.owner !== state.owner) return;
  schedulePokemonCloudWrite(state);
  refreshPokemonCloudPanel();
}

function schedulePokemonCloudWrite(state, delay = POKEMON_CLOUD_DELAY) {
  clearTimeout(state.timer);
  state.timer = setTimeout(() => writePokemonCloud(state), delay);
}

function flushPokemonCloudSave() {
  const state = pokemonCloud;
  if (!state) return;
  if (state.status === 'saving') {
    state.flushAfterWrite = true;
    return;
  }
  writePokemonCloud(state);
}

async function savePokemonCloudNow() {
  const state = pokemonCloud;
  if (!state || !pokemonCloudLogin() || !pokemonCloudIsCurrent(state)) return { ok: false, code: 'sign_in' };
  if (state.pending) return { ok: false, code: 'conflict' };
  if (state.working) return { ok: false, code: state.status === 'loading' ? 'loading' : 'saving' };
  if (!Number.isInteger(state.revision)) return { ok: false, code: 'loading' };
  const meta = pokemonCloudMeta(state.key);
  if (!meta || meta.owner !== state.owner) return { ok: false, code: 'sign_in' };
  setPokemonCloudMeta(state, true);
  clearTimeout(state.timer);
  return writePokemonCloud(state);
}

async function writePokemonCloud(state) {
  if (!pokemonCloudIsCurrent(state)) return { ok: false, code: 'sign_in' };
  if (state.working) return { ok: false, code: 'saving' };
  if (state.pending) return { ok: false, code: 'conflict' };
  if (!Number.isInteger(state.revision)) return { ok: false, code: 'loading' };
  if (state.status === 'sign_in') return { ok: false, code: 'sign_in' };
  const meta = pokemonCloudMeta(state.key);
  if (meta?.owner !== state.owner || !meta.dirty) return { ok: false, code: 'unchanged' };
  const save = localStorage.getItem(state.key);
  if (!save || (!state.revision && !pokemonCloudHasProgress(save))) return;
  clearTimeout(state.timer);
  state.working = true;
  state.status = 'saving';
  refreshPokemonCloudPanel();
  const result = await pokemonCloudRequest('Write', {
    token: state.token, expectedRevision: state.revision, save
  });
  if (!pokemonCloudIsCurrent(state)) return;
  state.working = false;
  const flushAfterWrite = state.flushAfterWrite;
  state.flushAfterWrite = false;
  const saveAccepted = result.ok || (result.code === 'conflict' && result.save === save);
  if (saveAccepted) {
    const changed = localStorage.getItem(state.key) !== save;
    state.revision = result.revision;
    state.savedAt = result.savedAt;
    setPokemonCloudMeta(state, changed);
    state.status = 'ready';
    if (changed) schedulePokemonCloudWrite(state, flushAfterWrite ? 0 : POKEMON_CLOUD_DELAY);
    window.dispatchEvent(new CustomEvent('pokemon-cloud-save', {
      detail: { leaderboardSynced: result.leaderboardSynced !== false, leaderboardAutoShare: result.leaderboardAutoShare === true }
    }));
  } else if (result.code === 'conflict') {
    state.revision = result.revision;
    state.savedAt = result.savedAt;
    state.pending = result;
    state.status = 'choice';
  } else {
    setPokemonCloudError(state, result);
    return { ok: false, code: result.code || 'unavailable' };
  }
  refreshPokemonCloudPanel();
  return saveAccepted
    ? { ok: true, leaderboardSynced: result.leaderboardSynced !== false, leaderboardAutoShare: result.leaderboardAutoShare === true }
    : { ok: false, code: 'conflict' };
}

function setPokemonCloudError(state, result) {
  state.status = result.code === 'sign_in' ? 'sign_in' : result.code === 'invalid_save' ? 'invalid' : 'offline';
  if (state.status === 'offline' && navigator.onLine) {
    clearTimeout(state.timer);
    state.timer = setTimeout(retryPokemonCloudSync, 20000);
  }
  refreshPokemonCloudPanel();
}

function retryPokemonCloudSync() {
  const state = pokemonCloud;
  if (!state || state.pending || state.status === 'invalid' || state.status === 'sign_in') return;
  if (Number.isInteger(state.revision)) {
    writePokemonCloud(state);
  } else {
    readPokemonCloud(state);
  }
}

function choosePokemonCloudSave(useLocal) {
  const state = pokemonCloud;
  if (!state?.pending || !pokemonCloudIsCurrent(state)) return;
  const remote = state.pending;
  if (useLocal && remote.save && !confirm('แทนที่เซฟออนไลน์ด้วยเซฟจากเครื่องนี้หรือไม่?')) return;
  if (!useLocal && !confirm('โหลดเซฟออนไลน์และเก็บเซฟเครื่องนี้เป็นสำรองในเครื่องหรือไม่?')) return;
  state.pending = null;
  state.status = 'ready';
  if (useLocal) {
    setPokemonCloudMeta(state, true);
    writePokemonCloud(state);
  } else {
    applyPokemonCloudSnapshot(state, remote);
    refreshPokemonCloudPanel();
  }
}

function pokemonCloudPanelContent() {
  const state = pokemonCloud;
  const button = (action, label) => '<button type="button" class="pk-button" onclick="' + action + '">' + label + '</button>';
  if (!state || state.status === 'sign_in' || state.expires <= Date.now()) {
    return '<p>เซฟในเครื่อง · ยังไม่ได้เชื่อม Cloud</p>';
  }
  const saved = state.savedAt ? new Date(state.savedAt).toLocaleString('th-TH', {
    timeZone: 'Asia/Bangkok', dateStyle: 'medium', timeStyle: 'medium'
  }) : '';
  if (state.pending) {
    return state.pending.save
      ? '<p>พบความคืบหน้าคนละชุด · ออนไลน์ล่าสุด ' + saved + '</p>' + button('choosePokemonCloudSave(false)', 'ใช้เซฟออนไลน์') + button('choosePokemonCloudSave(true)', 'ใช้เซฟเครื่องนี้')
      : '<p>พบเซฟเดิมในเครื่องนี้</p>' + button('choosePokemonCloudSave(true)', 'นำเซฟเครื่องนี้ขึ้นออนไลน์');
  }
  if (state.status === 'offline') return '<p>' + (saved ? 'บันทึกออนไลน์ล่าสุด ' + saved + ' · ' : '') + 'รอซิงก์</p>';
  if (state.status === 'loading') return '<p>กำลังโหลดเซฟออนไลน์…</p>';
  if (state.status === 'invalid') return '<p>เซฟชุดนี้ส่งขึ้นออนไลน์ไม่ได้ · เก็บความคืบหน้าในเครื่อง</p>';
  if (state.status === 'saving' || pokemonCloudMeta(state.key)?.dirty) return '<p>กำลังบันทึกเซฟออนไลน์…</p>';
  return '<p>' + (saved ? 'บันทึกออนไลน์ล่าสุด ' + saved : 'ยังไม่มีเซฟออนไลน์') + '</p>';
}

function refreshPokemonCloudPanel() {
  const panel = document.getElementById('pokemonCloudStatus');
  if (panel) panel.innerHTML = pokemonCloudPanelContent();
}

window.addEventListener('online', () => {
  if (pokemonCloud) retryPokemonCloudSync();
  else autoLinkLocalPokemonSaveToCloud();
});
window.addEventListener('pagehide', flushPokemonCloudSave);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') retryPokemonCloudSync();
  else flushPokemonCloudSave();
});
