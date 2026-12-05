// Pokémon cloud data lives in its own private spreadsheet. The quiz API never reads it.
var POKEMON_CLOUD_TTL_MS = 12 * 60 * 60 * 1000;
var POKEMON_CLOUD_CHUNK = 40000;
var POKEMON_CLOUD_CHUNKS = 23;

function handlePokemonCloud_(data) {
  try {
    if (data.action === 'pokemonCloudStatus') return { ok: true, version: 1 };
    if (data.action === 'pokemonCloudSignIn' || data.action === 'pokemonCloudCreate') {
      return pokemonCloudAuth_(data, data.action === 'pokemonCloudCreate');
    }
    if (data.action !== 'pokemonCloudRead' && data.action !== 'pokemonCloudWrite') {
      return { ok: false, code: 'unknown_action' };
    }
    const secret = PropertiesService.getScriptProperties().getProperty('POKEMON_CLOUD_SECRET');
    const owner = pokemonCloudReadToken_(secret, data.token);
    if (!owner) return { ok: false, code: 'sign_in' };
    const db = pokemonCloudBook_(false);
    if (!db) return { ok: false, code: 'unavailable' };
    const saves = db.getSheetByName('Pokemon Saves');
    if (data.action === 'pokemonCloudRead') {
      return { ok: true, ...pokemonCloudLoad_(saves, owner) };
    }
    const payload = pokemonCloudEncode_(data.save);
    if (!payload || !Number.isSafeInteger(data.expectedRevision) || data.expectedRevision < 0) {
      return { ok: false, code: 'invalid_save' };
    }
    return pokemonCloudLocked_(() => {
      const current = pokemonCloudLoad_(saves, owner);
      if (current.revision !== data.expectedRevision) return { ok: false, code: 'conflict', ...current };
      const revision = current.revision + 1;
      const savedAt = new Date().toISOString();
      const row = pokemonCloudRow_(saves, owner) || saves.getLastRow() + 1;
      const cells = Array.from({ length: POKEMON_CLOUD_CHUNKS }, (_, i) => {
        const chunk = payload.slice(i * POKEMON_CLOUD_CHUNK, (i + 1) * POKEMON_CLOUD_CHUNK);
        return chunk ? 'b:' + chunk : '';
      });
      saves.getRange(row, 1, 1, cells.length + 3).setValues([[owner, revision, savedAt, ...cells]]);
      return { ok: true, revision, savedAt };
    });
  } catch (_) {
    // Auth credentials, session tokens and save contents must never appear in logs.
    return { ok: false, code: 'unavailable' };
  }
}

function pokemonCloudLocked_(write) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(8000)) return { ok: false, code: 'busy' };
  try {
    const result = write();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function pokemonCloudBook_(create) {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('POKEMON_CLOUD_SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  if (!create) return null;
  const book = SpreadsheetApp.create('PLE CC Quiz – Pokémon Cloud Saves');
  book.getSheets()[0].setName('Pokemon Accounts')
    .appendRow(['Username key', 'Owner ID', 'Salt', 'Password hash']);
  book.insertSheet('Pokemon Saves')
    .appendRow(['Owner ID', 'Revision', 'Saved at', ...Array.from({ length: POKEMON_CLOUD_CHUNKS }, (_, i) => 'Save part ' + (i + 1))]);
  props.setProperties({
    POKEMON_CLOUD_SHEET_ID: book.getId(),
    POKEMON_CLOUD_SECRET: Utilities.getUuid() + Utilities.getUuid()
  });
  return book;
}

function pokemonCloudMac_(secret, value) {
  const mac = Utilities.computeHmacSha256Signature(value, secret, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(mac).replace(/=+$/, '');
}

function pokemonCloudSame_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function pokemonCloudToken_(secret, owner) {
  const expires = Date.now() + POKEMON_CLOUD_TTL_MS;
  const body = owner + '.' + expires + '.' + Utilities.getUuid();
  return { token: body + '.' + pokemonCloudMac_(secret, 'session:' + body), owner, expires };
}

function pokemonCloudReadToken_(secret, token) {
  if (!secret || typeof token !== 'string' || token.length > 160) return null;
  const items = token.split('.');
  if (items.length !== 4 || !/^[a-f0-9-]{36}$/.test(items[0]) ||
      !/^\d{13}$/.test(items[1]) || Number(items[1]) <= Date.now() || !/^[a-f0-9-]{36}$/.test(items[2])) return null;
  const signature = pokemonCloudMac_(secret, 'session:' + items.slice(0, 3).join('.'));
  return pokemonCloudSame_(signature, items[3]) ? items[0] : null;
}

function pokemonCloudAuth_(data, create) {
  const username = typeof data.username === 'string' ? data.username : '';
  const verifier = typeof data.verifier === 'string' ? data.verifier : '';
  if (!/^[a-z0-9][a-z0-9_.-]{2,39}$/.test(username) || username === 'anonymous' || !/^[a-f0-9]{64}$/.test(verifier)) {
    return { ok: false, code: 'credentials' };
  }
  const cache = CacheService.getScriptCache();
  return pokemonCloudLocked_(() => {
    const attemptKey = 'pk_login:' + username;
    const attempts = Number(cache.get(attemptKey)) || 0;
    if (attempts >= 8) return { ok: false, code: 'retry_later' };
    cache.put(attemptKey, String(attempts + 1), 600);
    const signupKey = 'pk_signup_rate';
    const signups = Number(cache.get(signupKey)) || 0;
    if (create && signups >= 30) return { ok: false, code: 'retry_later' };
    const book = pokemonCloudBook_(create);
    if (!book) return { ok: false, code: 'account_missing' };
    const secret = PropertiesService.getScriptProperties().getProperty('POKEMON_CLOUD_SECRET');
    if (!secret) return { ok: false, code: 'unavailable' };
    const accounts = book.getSheetByName('Pokemon Accounts');
    const usernameKey = 'u:' + pokemonCloudMac_(secret, 'user:' + username);
    const row = pokemonCloudRow_(accounts, usernameKey);
    if (!row) {
      if (!create) return { ok: false, code: 'account_missing' };
      const owner = Utilities.getUuid();
      const salt = Utilities.getUuid();
      const hash = 'h:' + pokemonCloudMac_(secret, 'password:' + salt + ':' + verifier);
      accounts.appendRow([usernameKey, owner, salt, hash]);
      cache.put(signupKey, String(signups + 1), 3600);
      cache.remove(attemptKey);
      return { ok: true, created: true, ...pokemonCloudToken_(secret, owner) };
    }
    const [owner, salt, expected] = accounts.getRange(row, 2, 1, 3).getValues()[0];
    const actual = 'h:' + pokemonCloudMac_(secret, 'password:' + salt + ':' + verifier);
    if (!pokemonCloudSame_(String(expected), actual)) return { ok: false, code: 'credentials' };
    cache.remove(attemptKey);
    if (create) return { ok: false, code: 'already_registered' };
    return { ok: true, ...pokemonCloudToken_(secret, owner) };
  });
}

function pokemonCloudRow_(sheet, key) {
  const count = sheet.getLastRow() - 1;
  if (count < 1) return 0;
  const found = sheet.getRange(2, 1, count, 1).createTextFinder(key).matchEntireCell(true).findNext();
  return found ? found.getRow() : 0;
}

function pokemonCloudEncode_(save) {
  if (typeof save !== 'string' || save.length > 2000000) return '';
  let p;
  try { p = JSON.parse(save); } catch (_) { return ''; }
  if (!p || typeof p.starterChosen !== 'boolean' || !Array.isArray(p.party) ||
      !Array.isArray(p.pcBox) || !Array.isArray(p.unlockedZones) || !p.bag || p.party.length > 6) return '';
  const payload = Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(save, 'application/json')).getBytes());
  return payload.length <= POKEMON_CLOUD_CHUNK * POKEMON_CLOUD_CHUNKS ? payload : '';
}

function pokemonCloudLoad_(sheet, owner) {
  const row = pokemonCloudRow_(sheet, owner);
  if (!row) return { revision: 0, savedAt: null, save: null };
  const [revision, savedAt, ...parts] = sheet.getRange(row, 2, 1, 2 + POKEMON_CLOUD_CHUNKS).getValues()[0];
  const payload = parts.map(part => String(part).slice(2)).join('');
  const compressed = Utilities.newBlob(Utilities.base64Decode(payload), 'application/gzip');
  const save = Utilities.ungzip(compressed).getDataAsString('UTF-8');
  return { revision: Number(revision), savedAt: new Date(savedAt).toISOString(), save };
}
