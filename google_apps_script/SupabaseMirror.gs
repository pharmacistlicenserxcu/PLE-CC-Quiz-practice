// Sheets is authoritative. Never forward player credentials or GAS session tokens.
const GAS_SB_URL = 'https://vaeobhcaqhzjedlqcidy.supabase.co';
const GAS_SB_PUBLIC = 'sb_publishable_ink1y0gIqA5Dp52Yr73O1w_mZobP3iR';

function mirrorPost_(path, body, token) {
  const headers = {apikey:GAS_SB_PUBLIC};
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = UrlFetchApp.fetch(GAS_SB_URL + path, {
    method:'post', contentType:'application/json', headers,
    payload:JSON.stringify(body), muteHttpExceptions:true, followRedirects:false
  });
  if (res.getResponseCode() !== 200) throw Error('Mirror unavailable');
  return JSON.parse(res.getContentText());
}

function mirrorToken_(owner, secret) {
  if (!secret) throw Error('Missing configuration');
  const hex = tag => Utilities.computeHmacSha256Signature('sb-v1:' + tag + ':' + owner, secret, Utilities.Charset.UTF_8)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
  const username = 'gas_' + hex('id').slice(0,32);
  const cache = CacheService.getScriptCache();
  const cached = cache.get(username);
  if (cached) return cached;
  const login = action => mirrorPost_('/functions/v1/pokemon-auth', {action,username,verifier:hex('auth')});
  let res = login('SignIn');
  if (res.code === 'account_missing') res = login('Create');
  if (!res.ok || !res.token) throw Error('Mirror login failed');
  cache.put(username,res.token,Math.max(1, Math.min(3000,Math.floor((res.expires-Date.now())/1000)-90)));
  return res.token;
}

function mirrorSend_(kind, snapshot, token) {
  return mirrorPost_('/rest/v1/rpc/sync_gas_snapshot',{
    p_kind:kind,p_revision:snapshot.revision,p_data:JSON.parse(snapshot.save),p_saved_at:snapshot.savedAt
  },token).ok === true;
}

function mirrorWorkerReady_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('sb-worker')) return true;
  const lock = LockService.getUserLock();
  if (!lock.tryLock(500)) return false;
  try {
    if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='flushGasMirror_'))
      ScriptApp.newTrigger('flushGasMirror_').timeBased().everyMinutes(5).create();
    cache.put('sb-worker','1',3600);
    return true;
  } finally { lock.releaseLock(); }
}

function mirrorAfter_(data, result) {
  try {
    if (!result.ok) return result;
    if (data.action === 'pokemonCloudStatus') {
      const cache = CacheService.getScriptCache();
      if (!cache.get('sb-health')) {
        const probe = mirrorPost_('/rest/v1/rpc/get_pokemon_leaderboard',{p_limit:1});
        if (probe.ok && Array.isArray(probe.entries)) cache.put('sb-health','1',300);
      }
      result.supabase = cache.get('sb-health') === '1' && mirrorWorkerReady_() ? 'ready' : 'pending';
    } else if (/^pokemonCloud(Quiz)?(Read|Write)$/.test(data.action) && result.revision > 0) {
      const props = PropertiesService.getScriptProperties();
      const owner = pokemonCloudReadToken_(props.getProperty('POKEMON_CLOUD_SECRET'),data.token);
      if (!owner) return result;
      const kind = data.action.includes('Quiz') ? 'quiz' : 'game';
      const guard = LockService.getScriptLock();
      if (!guard.tryLock(1500)) return result;
      try {
        const key = 'sbq:'+kind+':'+owner;
        props.setProperty(key, String(Math.max(result.revision,Number(props.getProperty(key))||0)));
      } finally { guard.releaseLock(); }
      mirrorWorkerReady_();
    }
  } catch (_) { if (data.action==='pokemonCloudStatus') result.supabase='pending'; }
  return result;
}

function flushGasMirror_() {
  const lock = LockService.getUserLock();
  if (!lock.tryLock(100)) return;
  try {
    const props = PropertiesService.getScriptProperties();
    const keys = props.getKeys().filter(k=>/^sbq:(quiz|game):[a-f0-9-]{36}$/.test(k));
    if (!keys.length) return;
    const book = pokemonCloudBook_(false);
    const secret = props.getProperty('POKEMON_CLOUD_SECRET');
    const until = Date.now()+100000;
    const start = Math.floor(Math.random()*keys.length);
    for (let i=0;i<Math.min(keys.length,60) && Date.now()<until;i++) {
      const key = keys[(i+start)%keys.length];
      const [,kind,owner] = key.split(':');
      try {
        const sheet = book.getSheetByName(kind==='quiz'?'Quiz Saves':'Pokemon Saves');
        const snapshot = pokemonCloudLoad_(sheet,owner);
        if (!snapshot.save || !mirrorSend_(kind,snapshot,mirrorToken_(owner,secret))) continue;
        const guard = LockService.getScriptLock();
        if (guard.tryLock(500)) {
          try { if (Number(props.getProperty(key)) <= snapshot.revision) props.deleteProperty(key); }
          finally { guard.releaseLock(); }
        }
      } catch (_) { console.warn('Supabase mirror deferred: '+kind); }
    }
  } finally { lock.releaseLock(); }
}

