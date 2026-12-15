import scopeIndex from "./scope.json" with { type: "json" };

function drawScope(scope: string[]): string[] {
  const pool: string[] = [];
  for (const [keys,pairs] of scopeIndex.groups as [string[],number[][]][]) {
    if (keys[0] !== scope[0] || !keys.every((v,i)=>scope[i]==="ALL" || scope[i]===v)) continue;
    for (const [id,answer] of pairs) pool.push(id+":"+answer);
  }
  for(let i=pool.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [pool[i],pool[j]]=[pool[j],pool[i]];
  }
  return pool.slice(0,60);
}
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json"
};
const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const TURN_MS = 30000, PLAN_MS = 15000, DRAFT_PICK_MS = 15000, VERSUS_MS = 4500;
const WEB_BANK_URLS = [
  "https://pharmacistlicenserxcu.github.io/PLE-CC-Quiz-practice/battle-bank.json",
  "https://raw.githubusercontent.com/pharmacistlicenserxcu/PLE-CC-Quiz-practice/main/battle-bank.json"
];
const BANK_TTL_MS = 5 * 60 * 1000;
const BANK_COOL_MS = 15 * 1000;

let bankCache: { build: string; bank: string; fetchedAt: number } = {
  build: "",
  bank: "",
  fetchedAt: 0
};
let lastFetchAttempt = 0;

async function getLiveBank(expectedBuild?: string) {
  const now = Date.now();
  const want = (expectedBuild || "").trim();
  const empty = !bankCache.bank;
  const expired = !bankCache.fetchedAt || (now - bankCache.fetchedAt >= BANK_TTL_MS);
  const mismatch = Boolean(want && want !== bankCache.build);
  if (empty || ((expired || mismatch) && (!lastFetchAttempt || now - lastFetchAttempt >= BANK_COOL_MS))) {
    lastFetchAttempt = now;
    let best: { build: string; bank: string } | null = null;
    for (const base of WEB_BANK_URLS) {
      try {
        const res = await fetch(`${base}?v=${now}`, {
          headers: { "Cache-Control": "no-cache" },
          signal: AbortSignal.timeout(5000)
        });
        if (!res.ok) continue;
        const data = await res.json();
        if (typeof data?.build === "string" && data.build && typeof data?.bank === "string" && /^[.A-O]{100,}$/.test(data.bank)) {
          if (want && data.build === want) {
            best = { build: data.build, bank: data.bank };
            break;
          }
          if (!best || data.build > best.build) {
            best = { build: data.build, bank: data.bank };
          }
          if (!want) break;
        }
      } catch {
        // Try next source
      }
    }
    if (best) {
      bankCache = { build: best.build, bank: best.bank, fetchedAt: now };
    }
  }
  return bankCache;
}

function draw(bankStr: string, track: string): string[] {
  const entries: string[] = [];
  for (let i = 0; i < bankStr.length; i++) {
    const ch = bankStr.charCodeAt(i);
    if (ch < 65 || ch > 79) continue;
    const code = ch - 65;
    if (track === "ALL" || ["Clinic", "Product", "SAP"][Math.floor(code / 5)] === track) {
      entries.push(`${i}:${(code % 5) + 1}`);
    }
  }
  for (let j = entries.length - 1; j > 0; j--) {
    const k = Math.floor(Math.random() * (j + 1));
    [entries[j], entries[k]] = [entries[k], entries[j]];
  }
  return entries.slice(0, 60);
}

function poolQId(entry: string): string {
  const sep = entry.indexOf(":");
  return sep >= 0 ? entry.slice(0, sep) : entry;
}

function gradeRoom(room: any, bankStr: string): number {
  const qid = String(room.question_id ?? "");
  const pool: string[] = Array.isArray(room.question_pool) ? room.question_pool : [];
  const prefix = qid + ":";
  const hit = pool.find((e) => typeof e === "string" && e.startsWith(prefix));
  if (hit) {
    const ans = Number(hit.slice(prefix.length));
    if (ans >= 1 && ans <= 5) return ans;
  }
  const idx = Number(qid);
  if (Number.isInteger(idx) && idx >= 0 && idx < bankStr.length) {
    const ch = bankStr.charCodeAt(idx);
    if (ch >= 65 && ch <= 79) return ((ch - 65) % 5) + 1;
  }
  return 0;
}

const SUPER: Record<string, string[]> = { Fire:["Grass","Ice","Bug","Steel"], Water:["Fire","Ground","Rock"], Grass:["Water","Ground","Rock"], Electric:["Water","Flying"], Ice:["Grass","Ground","Flying","Dragon"], Fighting:["Normal","Ice","Rock","Dark","Steel"], Poison:["Grass","Fairy"], Ground:["Fire","Electric","Poison","Rock","Steel"], Flying:["Grass","Fighting","Bug"], Psychic:["Fighting","Poison"], Bug:["Grass","Psychic","Dark"], Rock:["Fire","Ice","Flying","Bug"], Ghost:["Psychic","Ghost"], Dragon:["Dragon"], Dark:["Psychic","Ghost"], Steel:["Ice","Rock","Fairy"], Fairy:["Fighting","Dragon","Dark"] };
const RESIST: Record<string, string[]> = { Normal:["Rock","Steel"], Fire:["Fire","Water","Rock","Dragon"], Water:["Water","Grass","Dragon"], Grass:["Fire","Grass","Poison","Flying","Bug","Dragon","Steel"], Electric:["Grass","Electric","Dragon"], Ice:["Fire","Water","Ice","Steel"], Fighting:["Poison","Flying","Psychic","Bug","Fairy"], Poison:["Poison","Ground","Rock","Ghost"], Ground:["Grass","Bug"], Flying:["Electric","Rock","Steel"], Psychic:["Psychic","Steel"], Bug:["Fire","Fighting","Poison","Flying","Ghost","Steel","Fairy"], Rock:["Fighting","Ground","Steel"], Ghost:["Dark"], Dragon:["Steel"], Dark:["Fighting","Dark","Fairy"], Steel:["Fire","Water","Electric","Steel"], Fairy:["Fire","Poison","Steel"] };
const IMMUNE: Record<string, string[]> = { Normal:["Ghost"], Electric:["Ground"], Fighting:["Ghost"], Poison:["Steel"], Ground:["Flying"], Psychic:["Dark"], Ghost:["Normal"], Dragon:["Fairy"] };

function typeEff(mt: string, dts: string[]) {
  let m = 1;
  for (const d of dts || []) {
    if ((IMMUNE[mt] || []).includes(d)) return 0;
    if ((SUPER[mt] || []).includes(d)) m *= 2;
    else if ((RESIST[mt] || []).includes(d)) m *= 0.5;
  }
  return m;
}
const json = (b: Record<string, unknown>, s = 200) => new Response(JSON.stringify(b), { status: s, headers: CORS });
const cleanStr = (v: unknown, max: number, fb = "") => String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max) || fb;
const cleanAv = (v: unknown) => /^[a-zA-Z0-9_-]{1,32}$/.test(String(v ?? "")) ? String(v) : "red";
function genCode() {
  const b = new Uint8Array(6); crypto.getRandomValues(b);
  return Array.from(b, n => CHARS[n % CHARS.length]).join("");
}
function sanitizeTeam(raw: unknown, size: number, flat: boolean) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, size).map((m: Record<string, unknown>) => {
    const id = Math.max(1, Math.min(1025, Math.floor(Number(m?.id) || 25)));
    const origLv = Math.max(1, Math.min(100, Math.floor(Number(m?.level ?? m?.lv) || 50)));
    const lv = flat ? 50 : origLv;
    const baseMax = Math.max(80, Math.min(400, Math.floor(Number(m?.maxHp ?? m?.max) || (110 + origLv * 2))));
    const max = flat ? Math.max(120, Math.min(260, Math.round(baseMax * (50 / origLv)))) : baseMax;
    const types = Array.isArray(m?.types) && m.types.length ? m.types.slice(0, 2).map((t: unknown) => cleanStr(t, 16, "Normal")) : [cleanStr(m?.type, 16, "Normal")];
    const rMoves = Array.isArray(m?.moves) ? m.moves.slice(0, 4) : [];
    const moves = rMoves.length ? rMoves.map((mv: unknown) => {
      if (Array.isArray(mv)) return [cleanStr(mv[0], 28, "Tackle"), cleanStr(mv[1], 16, types[0]), Math.max(40, Math.min(140, Math.floor(Number(mv[2]) || 65)))];
      const o = (mv && typeof mv === "object") ? mv as Record<string, unknown> : {};
      return [cleanStr(o.name, 28, "Tackle"), cleanStr(o.type, 16, types[0]), Math.max(40, Math.min(140, Math.floor(Number(o.power) || 65)))];
    }) : [["Tackle", types[0], 60], ["Quick Attack", "Normal", 55]];
    return { id, name: cleanStr(m?.name, 28, "#" + id), lv, hp: max, max, atk: Math.max(40, Math.min(240, Math.floor(Number(m?.atk) || 85))), def: Math.max(40, Math.min(240, Math.floor(Number(m?.def) || 80))), spd: Math.max(30, Math.min(240, Math.floor(Number(m?.spd) || 80))), shiny: Boolean(m?.shiny ?? m?.isShiny), types, status: "", item: cleanStr(m?.item ?? m?.heldItem, 28, ""), moves };
  });
}
function pickQ(pool: string[], turn: number, prev: string | null) {
  if (!pool.length) return null;
  const i = (turn - 1) % pool.length;
  const id = poolQId(pool[i]);
  return (id === prev && pool.length > 1) ? poolQId(pool[(i + 1) % pool.length]) : id;
}
async function ensureRating(db: ReturnType<typeof createClient>, ownerId: string, name?: string, avatar?: string) {
  const { data: ex } = await db.from("pvp_ratings").select("*").eq("owner_id", ownerId).maybeSingle();
  if (ex) {
    const nn = name ? cleanStr(name, 24, ex.trainer_name) : ex.trainer_name;
    const na = avatar ? cleanAv(avatar) : ex.trainer_avatar;
    if (nn !== ex.trainer_name || na !== ex.trainer_avatar) {
      const { data: up } = await db.from("pvp_ratings").update({ trainer_name: nn, trainer_avatar: na, updated_at: new Date().toISOString() }).eq("owner_id", ownerId).select("*").single();
      if (up) return up;
    }
    return ex;
  }
  const { data: cr } = await db.from("pvp_ratings").insert({ owner_id: ownerId, trainer_name: cleanStr(name, 24, "Trainer"), trainer_avatar: cleanAv(avatar), elo: 1200, wins: 0, losses: 0, bp: 0 }).select("*").single();
  return cr || { owner_id: ownerId, trainer_name: cleanStr(name, 24, "Trainer"), trainer_avatar: cleanAv(avatar), elo: 1200, wins: 0, losses: 0, bp: 0 };
}
function createDraftState(s0: any, s1: any) {
  const first = Math.random() < 0.5 ? 0 : 1;
  const order = [first, 1 - first, first, 1 - first, first, 1 - first];
  const r0 = Array.isArray(s0.roster) && s0.roster.length ? s0.roster : s0.team;
  const r1 = Array.isArray(s1.roster) && s1.roster.length ? s1.roster : s1.team;
  const sides = [
    { ...s0, slot: 0, team: [], roster: r0 },
    { ...s1, slot: 0, team: [], roster: r1 }
  ];
  return {
    sides,
    draft: { order, step: 0, activeSide: order[0], picks: [], pickMs: DRAFT_PICK_MS, versusMs: VERSUS_MS, done: false }
  };
}
function applyDraftPick(roomSides: any[], roomDraft: any, sideIdx: number, requestedIdx: number, isAuto: boolean, now: number) {
  const sides = structuredClone(roomSides);
  const draft = structuredClone(roomDraft);
  const side = sides[sideIdx];
  const roster = Array.isArray(side?.roster) ? side.roster : [];
  const used = new Set((draft.picks || []).filter((p: any) => p.side === sideIdx).map((p: any) => Number(p.rosterIdx)));
  let chosen = Number.isInteger(requestedIdx) && requestedIdx >= 0 && requestedIdx < roster.length && !used.has(requestedIdx) ? requestedIdx : -1;
  if (chosen < 0) {
    if (!isAuto) return null;
    chosen = roster.findIndex((_: any, i: number) => !used.has(i));
  }
  if (chosen >= 0) {
    const mon = structuredClone(roster[chosen]);
    const slotIdx = side.team.length;
    side.team.push(mon);
    draft.picks.push({
      step: draft.step,
      side: sideIdx,
      rosterIdx: chosen,
      slotIdx,
      mon: { id: mon.id, name: mon.name, lv: mon.lv, shiny: mon.shiny, types: mon.types },
      auto: isAuto,
      at: now
    });
  }
  let nextStep = draft.step + 1;
  while (nextStep < draft.order.length) {
    const ns = draft.order[nextStep];
    const cap = Math.min(3, (sides[ns]?.roster || []).length);
    if ((sides[ns]?.team || []).length < cap) break;
    nextStep++;
  }
  draft.step = nextStep;
  if (nextStep >= draft.order.length) {
    draft.done = true;
    draft.activeSide = -1;
    sides[0].slot = 0; sides[1].slot = 0;
    return {
      sides,
      pending_actions: { versus: true, draft },
      turn: 0,
      turn_started_at: new Date(now + VERSUS_MS).toISOString()
    };
  }
  draft.activeSide = draft.order[nextStep];
  return {
    sides,
    pending_actions: { draft },
    turn: 0,
    turn_started_at: new Date(now).toISOString()
  };
}
function formatRoom(row: Record<string, unknown>, ownerId: string) {
  const me = row.host_id === ownerId ? 0 : row.guest_id === ownerId ? 1 : -1;
  const pending: any = row.pending_actions || {};
  const phase = pending.versus ? "versus" : pending.draft ? "draft" : pending.quiz ? "quiz" : "plan";
  const pa = phase === "quiz" ? pending.answers || {} : phase === "plan" ? pending.moves || {} : {};
  const publicSides = (row.sides as any[]).map(({ ownerId: _oid, ...s }) => s);
  return {
    code: row.code, mode: row.mode, status: row.status, track: row.track, scope: pending.scope, size: row.team_size, flat: row.flat_lv50,
    me, sides: publicSides, turn: row.turn, phase,
    draft: pending.draft || null,
    question: phase === "quiz" ? row.question_id : null,
    start: row.turn_started_at ? new Date(String(row.turn_started_at)).getTime() : Date.now(),
    now: Date.now(),
    locked: [Boolean(pa["0"]), Boolean(pa["1"])],
    last: row.last_result || null,
    winner: row.winner_side,
    forfeit: row.forfeit_by !== null && row.forfeit_by !== undefined
  };
}
async function finalizeRatings(db: ReturnType<typeof createClient>, sides: any[], winner: number, forfeitBy: number | null) {
  const s0 = sides[0], s1 = sides[1];
  if (!s0?.ownerId || !s1?.ownerId) return { deltas: [0, 0], rewards: [0, 0] };
  const r0 = await ensureRating(db, s0.ownerId), r1 = await ensureRating(db, s1.ownerId);
  const exp0 = 1 / (1 + Math.pow(10, (r1.elo - r0.elo) / 400));
  const d0 = Math.round(28 * ((winner === 0 ? 1 : winner === 1 ? 0 : 0.5) - exp0));
  const bp0 = winner === 0 ? 25 : (forfeitBy === 0 ? 0 : 8);
  const bp1 = winner === 1 ? 25 : (forfeitBy === 1 ? 0 : 8);
  const now = new Date().toISOString();
  const e0 = Math.max(100, r0.elo + d0), e1 = Math.max(100, r1.elo - d0);
  await db.from("pvp_ratings").update({ elo: e0, wins: r0.wins + (winner === 0 ? 1 : 0), losses: r0.losses + (winner === 1 ? 1 : 0), bp: r0.bp + bp0, updated_at: now }).eq("owner_id", s0.ownerId);
  await db.from("pvp_ratings").update({ elo: e1, wins: r1.wins + (winner === 1 ? 1 : 0), losses: r1.losses + (winner === 0 ? 1 : 0), bp: r1.bp + bp1, updated_at: now }).eq("owner_id", s1.ownerId);
  return { deltas: [d0, -d0], rewards: [bp0, bp1], elos: [e0, e1], bps: [r0.bp + bp0, r1.bp + bp1] };
}
async function resolveTurn(db: ReturnType<typeof createClient>, room: any, actions: Record<number, any>, bankStr: string) {
  const sides = structuredClone(room.sides);
  const verdicts = [0, 1].map(i => {
    const a = actions[i];
    return { choice: a?.choice || 0, correct: !!a?.is_correct, power: !a?.choice ? 0 : a.is_correct ? (a.answered_ms <= 8000 ? 120 : 100) : 50, swap: a.swap_idx >= 0 };
  });
  const originalSlots = sides.map((s: any) => s.slot);
  const events: any[] = []; const notes: string[] = [];
  for (const s of [0, 1]) {
    const sw = Number(actions[s]?.swap_idx ?? -1);
    if (sw >= 0 && sw < sides[s].team.length && sw !== sides[s].slot && sides[s].team[sw].hp > 0) {
      sides[s].slot = sw;
      events.push({ side: s, kind: "swap", actorName: sides[s].team[sw].name, slot: sw });
      notes.push(`${sides[s].name} ส่ง ${sides[s].team[sw].name} ลงสนาม!`);
    }
  }
  const spd0 = sides[0].team[sides[0].slot]?.spd || 80, spd1 = sides[1].team[sides[1].slot]?.spd || 80;
  const ms0 = Number(actions[0]?.answered_ms ?? TURN_MS), ms1 = Number(actions[1]?.answered_ms ?? TURN_MS);
  const order = (spd0 > spd1 || (spd0 === spd1 && ms0 <= ms1)) ? [0, 1] : [1, 0];
  let anyQuick = false, anyStrong = false;
  for (const s of order) {
    const opp = 1 - s, act = actions[s];
    const atk = sides[s].team[sides[s].slot], def = sides[opp].team[sides[opp].slot];
    if (sides[s].slot !== originalSlots[s] || !atk || atk.hp <= 0 || !def || def.hp <= 0 || Number(act?.swap_idx ?? -1) >= 0) continue;
    const [mName, mType, mPow] = atk.moves[Math.max(0, Math.min(atk.moves.length - 1, Number(act?.move_idx ?? 0)))] || ["Tackle", "Normal", 60];
    if (!act?.choice) {
      events.push({ side: s, kind: "miss", actorName: atk.name, moveName: mName, moveType: mType });
      notes.push(`${atk.name} หมดเวลา พลาดการใช้ ${mName}!`);
      continue;
    }
    const eff = typeEff(mType, def.types);
    const stab = atk.types.includes(mType) ? 1.2 : 1;
    const quick = verdicts[s].power === 120;
    const crit = act.is_correct && Math.random() < 0.08;
    if (quick) anyQuick = true;
    if (eff >= 2 || crit) anyStrong = true;
    let dmg = 0;
    if (eff > 0) {
      const raw = (((2 * atk.lv / 5 + 2) * mPow * (atk.atk / Math.max(20, def.def))) / 42 + 6);
      dmg = Math.max(1, Math.round(raw * stab * eff * (verdicts[s].power / 100) * (crit ? 1.5 : 1) * (0.92 + Math.random() * 0.14)));
    }
    def.hp = Math.max(0, def.hp - dmg);
    events.push({ side: s, targetSide: opp, kind: "attack", actorName: atk.name, targetName: def.name, moveName: mName, moveType: mType, damage: dmg, effectiveness: eff, crit, quick, targetHp: def.hp, targetMaxHp: def.max });
    const tag = (eff === 0 ? " (ไม่มีผล)" : eff >= 2 ? " (ได้เปรียบธาตุ!)" : eff < 1 ? " (ต้านทาน)" : "") + (crit ? " Critical!" : "");
    notes.push(`${atk.name} ใช้ ${mName} ใส่ ${def.name} -${dmg} HP${tag}`);
    if (def.hp <= 0) {
      events.push({ side: opp, kind: "faint", actorName: def.name });
      notes.push(`${def.name} หมดสติ!`);
      const nxt = sides[opp].team.findIndex((m: any) => m.hp > 0);
      if (nxt >= 0) {
        sides[opp].slot = nxt;
        events.push({ side: opp, kind: "swap", actorName: sides[opp].team[nxt].name, slot: nxt });
        notes.push(`${sides[opp].name} ส่ง ${sides[opp].team[nxt].name} ลงสนาม!`);
      }
    }
  }
  const a0 = sides[0].team.some((m: any) => m.hp > 0), a1 = sides[1].team.some((m: any) => m.hp > 0);
  const idle = verdicts.map((v, i) => v.choice ? 0 : (room.last_result?.idle?.[i] || 0) + 1);
  const fin = !a0 || !a1 || Math.max(...idle) >= 2;
  const winner = fin ? (a0 && !a1 ? 0 : !a0 && a1 ? 1 : idle[0] === idle[1] ? -1 : idle[0] > idle[1] ? 1 : 0) : null;

  const nextTurn = Number(room.turn) + 1;
  const pool = Array.isArray(room.question_pool) ? room.question_pool : [];
  const nextQ = fin ? room.question_id : pickQ(pool, nextTurn, String(room.question_id || ""));
  return {
    sides, status: fin ? "finished" : "battling", turn: fin ? room.turn : nextTurn, question_id: nextQ,
    turn_started_at: new Date(Date.now() + 5500).toISOString(), pending_actions: {},
    last_result: { turn: room.turn, quick: anyQuick, strong: anyStrong, events, notes, verdicts, idle, answer: gradeRoom(room, bankStr) }, winner_side: winner
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ ok: false, code: "method_not_allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL") ?? "", key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (!url || !key) return json({ ok: false, code: "unavailable" }, 500);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ ok: false, code: "invalid" }, 400); }
  const action = cleanStr(body.action, 32), ownerId = cleanStr(body.ownerId, 80), reqBuild = cleanStr(body.build, 32);
  if (!/^live_[0-9a-f]{64}$/.test(ownerId)) return json({ ok: false, code: "sign_in" });
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    if (action === "lobby_list") {
      const liveBank = await getLiveBank(reqBuild);
      const rating = await ensureRating(db, ownerId, body.trainerName as string, body.trainerAvatar as string);
      const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const { data: open } = await db.from("pvp_phase_rooms").select("code,mode,track,team_size,flat_lv50,sides,host_id,pending_actions,created_at").eq("status", "waiting").in("mode", ["matchmaking", "lobby"]).gte("created_at", cutoff).order("created_at", { ascending: false }).limit(20);
      const { data: active } = await db.from("pvp_phase_rooms").select("code,status").in("status", ["waiting", "battling"]).or(`host_id.eq.${ownerId},guest_id.eq.${ownerId}`).gte("updated_at", cutoff).order("updated_at", { ascending: false }).limit(1).maybeSingle();
      const openRooms = (open || []).map((r: any) => ({ code: r.code, mode: r.mode, track: r.track, scope: r.pending_actions?.scope, teamSize: r.team_size, flatLv50: r.flat_lv50, draft: Boolean(r.pending_actions?.draftOptIn), bankBuild: r.pending_actions?.bankBuild || null, hostName: r.sides?.[0]?.name || "Trainer", hostAvatar: r.sides?.[0]?.avatar || "red", hostElo: r.sides?.[0]?.elo || 1200, isMine: r.host_id === ownerId, createdAt: r.created_at }));
      return json({ ok: true, rating, openRooms, activeRoomCode: active?.code || null, bankBuild: liveBank.build || null });
    }
    if (action === "room_create" || action === "matchmaking_join") {
      const liveBank = await getLiveBank(reqBuild);
      const scoped = reqBuild === scopeIndex.build;
      const scope = [body.topTag || "CC",body.track || "ALL",body.course || "ALL",body.topic || "ALL"].map(String);
      if (!scoped && (scope[0]!=="CC" || scope[2]!=="ALL" || scope[3]!=="ALL" || !liveBank.bank || (reqBuild && reqBuild !== liveBank.build))) return json({ ok: false, code: "bank" });
      const track = ["ALL", "Clinic", "Product", "SAP"].includes(String(body.track)) ? String(body.track) : "ALL";
      const size = Number(body.teamSize) === 6 ? 6 : 3, flat = body.flatLv50 !== false;
      const wantDraft = size === 3 && body.draft === true;
      const fullRoster = sanitizeTeam(body.team, 6, flat);
      if (!fullRoster.length) return json({ ok: false, code: "team" });
      const rating = await ensureRating(db, ownerId, body.trainerName as string, body.trainerAvatar as string);
      const mySide = wantDraft
        ? { ownerId, name: rating.trainer_name, avatar: rating.trainer_avatar, elo: rating.elo, slot: 0, team: fullRoster.slice(0, size), roster: fullRoster }
        : { ownerId, name: rating.trainer_name, avatar: rating.trainer_avatar, elo: rating.elo, slot: 0, team: fullRoster.slice(0, size) };
      const pool = scoped ? drawScope(scope) : draw(liveBank.bank, track);
      if (!pool.length) return json({ ok: false, code: "bank" });
      if (action === "matchmaking_join") {
        const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();
        const { data: cands } = await db.from("pvp_phase_rooms").select("*").eq("status", "waiting").eq("mode", "matchmaking").eq("track", track).eq("team_size", size).eq("flat_lv50", flat).neq("host_id", ownerId).is("guest_id", null).gte("created_at", cutoff).order("created_at", { ascending: true }).limit(8);
        for (const c of cands || []) {
          const roomBuild = c.pending_actions?.bankBuild;
          if (scoped ? (roomBuild !== reqBuild || JSON.stringify(c.pending_actions?.scope)!==JSON.stringify(scope)) : (roomBuild && roomBuild !== liveBank.build)) continue;
          const mp = Array.isArray(c.question_pool) && c.question_pool.length ? c.question_pool : pool;
          const useDraft = size === 3 && wantDraft && Boolean(c.pending_actions?.draftOptIn);
          const init = useDraft
            ? (() => {
                const d = createDraftState(c.sides[0], mySide);
                return { sides: d.sides, turn: 0, question_id: null, pending_actions: { draft: d.draft } };
              })()
            : { sides: [c.sides[0], { ...mySide, roster: undefined }], turn: 1, question_id: pickQ(mp, 1, null), pending_actions: {} };
          const { data: joined } = await db.from("pvp_phase_rooms").update({ guest_id: ownerId, revision: 1, sides: init.sides, status: "battling", turn: init.turn, question_pool: mp, question_id: init.question_id, turn_started_at: new Date().toISOString(), pending_actions: init.pending_actions, updated_at: new Date().toISOString() }).eq("code", c.code).eq("status", "waiting").is("guest_id", null).select("*").maybeSingle();
          if (joined) return json({ ok: true, matched: true, room: formatRoom(joined, ownerId) });
        }
      }
      const mode = action === "matchmaking_join" ? "matchmaking" : (body.mode === "lobby" ? "lobby" : "private");
      let code = genCode();
      for (let i = 0; i < 4; i++) { const { data: ex } = await db.from("pvp_phase_rooms").select("code").eq("code", code).maybeSingle(); if (!ex) break; code = genCode(); }
      const waitMeta: Record<string, unknown> = { bankBuild: scoped ? reqBuild : liveBank.build, scope };
      if (wantDraft) waitMeta.draftOptIn = true;
      const { data: cr, error: ce } = await db.from("pvp_phase_rooms").insert({ code, mode, status: "waiting", track, team_size: size, flat_lv50: flat, host_id: ownerId, sides: [mySide], turn: 0, question_pool: pool, pending_actions: waitMeta }).select("*").single();
      if (ce || !cr) return json({ ok: false, code: "unavailable" });
      return json({ ok: true, matched: false, room: formatRoom(cr, ownerId) });
    }
    if (action === "room_join") {
      const liveBank = await getLiveBank(reqBuild);
      const code = cleanStr(body.code, 10).toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!/^[A-Z0-9]{6}$/.test(code)) return json({ ok: false, code: "room" });
      const { data: ex } = await db.from("pvp_phase_rooms").select("*").eq("code", code).maybeSingle();
      if (!ex || ex.status !== "waiting") return json({ ok: false, code: "room" });
      if (ex.host_id === ownerId) return json({ ok: true, room: formatRoom(ex, ownerId) });
      if (ex.guest_id) return json({ ok: false, code: "full" });
      const roomBuild = ex.pending_actions?.bankBuild;
      if (roomBuild === scopeIndex.build ? body.scopeBuild !== roomBuild : (reqBuild && (roomBuild ? reqBuild !== roomBuild : reqBuild !== liveBank.build))) return json({ ok: false, code: "bank" });
      const useDraft = ex.team_size === 3 && body.draft === true && Boolean(ex.pending_actions?.draftOptIn);
      const fullRoster = sanitizeTeam(body.team, 6, ex.flat_lv50);
      if (!fullRoster.length) return json({ ok: false, code: "team" });
      const rating = await ensureRating(db, ownerId, body.trainerName as string, body.trainerAvatar as string);
      const gs = useDraft
        ? { ownerId, name: rating.trainer_name, avatar: rating.trainer_avatar, elo: rating.elo, slot: 0, team: fullRoster.slice(0, ex.team_size), roster: fullRoster }
        : { ownerId, name: rating.trainer_name, avatar: rating.trainer_avatar, elo: rating.elo, slot: 0, team: fullRoster.slice(0, ex.team_size) };
      if (roomBuild===scopeIndex.build && !ex.question_pool?.length) return json({ok:false,code:"bank"});
      const mp = Array.isArray(ex.question_pool) && ex.question_pool.length ? ex.question_pool : draw(liveBank.bank, ex.track || "ALL");
      if (!mp.length) return json({ ok: false, code: "bank" });
      const init = useDraft
        ? (() => {
            const d = createDraftState(ex.sides[0], gs);
            return { sides: d.sides, turn: 0, question_id: null, pending_actions: { draft: d.draft } };
          })()
        : { sides: [ex.sides[0], gs], turn: 1, question_id: pickQ(mp, 1, null), pending_actions: {} };
      const { data: joined } = await db.from("pvp_phase_rooms").update({ guest_id: ownerId, revision: 1, sides: init.sides, status: "battling", turn: init.turn, question_pool: mp, question_id: init.question_id, turn_started_at: new Date().toISOString(), pending_actions: init.pending_actions, updated_at: new Date().toISOString() }).eq("code", code).eq("status", "waiting").is("guest_id", null).select("*").maybeSingle();
      if (!joined) return json({ ok: false, code: "full" });
      return json({ ok: true, room: formatRoom(joined, ownerId) });
    }
    if (["room_state", "draft_pick", "lock_move", "submit_turn", "leave_room"].includes(action)) {
      const liveBank = await getLiveBank(reqBuild);
      const code = cleanStr(body.code, 6).toUpperCase();
      for (let retry = 0; retry < 6; retry++) {
        const { data: r } = await db.from("pvp_phase_rooms").select("*").eq("code", code).maybeSingle();
        const me = r?.host_id === ownerId ? 0 : r?.guest_id === ownerId ? 1 : -1;
        if (me < 0) return json({ ok: false, code: "room" });
        const p = r.pending_actions || {}, moves = p.moves || {}, answers = p.answers || {};
        const now = Date.now(), startMs = Date.parse(r.turn_started_at || "") || now, elapsed = now - startMs, same = Number(body.turn) === r.turn;
        let patch: any = null;
        if (action === "leave_room" && (r.status === "waiting" || p.draft || p.versus)) {
          patch = { status: "cancelled", pending_actions: {} };
        } else if (r.status === "battling") {
          if (action === "leave_room") {
            patch = { status: "finished", winner_side: 1 - me, forfeit_by: me, pending_actions: {}, last_result: { turn: r.turn, notes: [r.sides[me].name + " ยอมแพ้"], events: [] } };
          } else if (p.versus) {
            if (now >= startMs) {
              const pool = Array.isArray(r.question_pool) ? r.question_pool : [];
              const cleanSides = (r.sides as any[]).map(({ roster: _r, ...s }) => s);
              patch = { sides: cleanSides, turn: 1, question_id: pickQ(pool, 1, null), pending_actions: {}, turn_started_at: new Date(now).toISOString() };
            }
          } else if (p.draft) {
            const draft = p.draft;
            if (action === "draft_pick") {
              if (me !== draft.activeSide) return json({ ok: false, code: "not_your_turn" });
              const applied = applyDraftPick(r.sides, draft, me, Number(body.rosterIdx), false, now);
              if (!applied) return json({ ok: false, code: "invalid" });
              patch = applied;
            } else if (elapsed >= DRAFT_PICK_MS) {
              const applied = applyDraftPick(r.sides, draft, draft.activeSide, -1, true, now);
              if (applied) patch = applied;
            }
          } else if (!p.quiz) {
            if (action === "lock_move" && same && !moves[me] && elapsed >= 0 && elapsed < PLAN_MS) {
              const side = r.sides[me], swap = Number(body.swap ?? -1), move = Number(body.move);
              if (!Number.isInteger(move) || !side.team[side.slot].moves[move] || !Number.isInteger(swap) || swap < -1 ||
                (swap >= 0 && (swap === side.slot || !side.team[swap]?.hp))) return json({ ok: false, code: "invalid" });
              moves[me] = { move_idx: move, swap_idx: swap };
              patch = { pending_actions: { moves } };
            }
            if (elapsed >= PLAN_MS || (moves[0] && moves[1])) {
              for (const i of [0, 1]) moves[i] ??= { move_idx: 0, swap_idx: -1 };
              patch = { pending_actions: { moves, answers: {}, quiz: true }, turn_started_at: new Date(now + 1500).toISOString() };
            }
          } else {
            if (action === "submit_turn" && same && !answers[me] && elapsed >= 0 && elapsed < TURN_MS) {
              const choice = Number(body.choice);
              if (!Number.isInteger(choice) || choice < 1 || choice > 5 || String(body.question) !== r.question_id) return json({ ok: false, code: "invalid" });
              answers[me] = { choice, is_correct: choice === gradeRoom(r, liveBank.bank), answered_ms: elapsed };
              patch = { pending_actions: { moves, answers, quiz: true } };
            }
            if (elapsed >= TURN_MS || (answers[0] && answers[1])) {
              patch = await resolveTurn(db, r, [0, 1].map(i => ({ ...moves[i], ...answers[i] })), liveBank.bank);
            }
          }
        }
        if (!patch) return json({ ok: true, room: formatRoom(r, ownerId) });
        const { data: up, error } = await db.from("pvp_phase_rooms").update({ ...patch, revision: r.revision + 1, updated_at: new Date().toISOString() }).eq("code", code).eq("revision", r.revision).select("*").maybeSingle();
        if (error) throw error;
        if (!up) continue;
        if (up.status === "cancelled") return json({ ok: true, cancelled: true });
        if (up.status === "finished") {
          up.last_result.scoreSummary = await finalizeRatings(db, up.sides, up.winner_side, up.forfeit_by);
          await db.from("pvp_phase_rooms").update({ last_result: up.last_result }).eq("code", code);
        }
        return json({ ok: true, room: formatRoom(up, ownerId) });
      }
      return json({ ok: false, code: "busy" });
    }
    return json({ ok: false, code: "unknown_action" }, 400);
  } catch { return json({ ok: false, code: "unavailable" }, 500); }
});

