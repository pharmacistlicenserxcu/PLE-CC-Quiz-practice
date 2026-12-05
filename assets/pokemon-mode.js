/* Pokémon menu views. Battle outcomes and item effects are handled by index.html. */
const ITEM_SECTIONS = [
  { id: 'all', label: 'ทั้งหมด', icon: 'poke-ball' },
  { id: 'recovery', label: 'ฟื้นฟู', icon: 'potion', items: ['potion', 'superPotion', 'hyperPotion', 'revive', 'ether', 'elixir'] },
  { id: 'medicine', label: 'รักษาสถานะ', icon: 'antidote', items: ['antidote', 'fullHeal'] },
  { id: 'battle', label: 'ไอเทมต่อสู้', icon: 'x-attack', items: ['xAttack', 'xDefense'] },
  { id: 'balls', label: 'Poké Balls', icon: 'great-ball', items: ['pokeball', 'greatball', 'ultraball', 'quickball', 'duskball', 'timerball', 'masterball'] },
  { id: 'berries', label: 'Berries', icon: 'oran-berry', items: ['oranBerry', 'sitrusBerry'] },
  { id: 'held', label: 'ไอเทมถือ', icon: 'leftovers', items: ['leftovers', 'focusSash'] },
  { id: 'other', label: 'อื่น ๆ', icon: 'rare-candy', items: ['rareCandy'] }
];
const itemMenuSelection = {
  bag: { category: 'all', item: 'potion' },
  mart: { category: 'all', item: 'potion' }
};
const BAG_ITEM_SUMMARIES = {
  potion: 'ฟื้น HP +30', superPotion: 'ฟื้น HP +70', hyperPotion: 'ฟื้น HP เต็ม',
  antidote: 'แก้พิษ', fullHeal: 'ล้างสถานะ', revive: 'ชุบชีวิต HP 50%',
  xAttack: 'เพิ่ม ATK / Sp. Atk', xDefense: 'เพิ่ม DEF / Sp. Def',
  ether: 'ฟื้น PP +10', elixir: 'ฟื้น PP ทุกท่า', rareCandy: 'เพิ่ม 1 เลเวล',
  oranBerry: 'ฟื้น HP 25%', sitrusBerry: 'ฟื้น HP 50%', leftovers: 'ฟื้น HP ทุกเทิร์น', focusSash: 'ป้องกันการ KO',
  pokeball: 'จับโปเกมอนป่า', greatball: 'อัตราจับ 1.5×', ultraball: 'อัตราจับ 2×',
  quickball: 'เหมาะกับเทิร์นแรก', duskball: 'เหมาะกับถ้ำ / กลางคืน', timerball: 'ยิ่งสู้นานยิ่งดี', masterball: 'จับสำเร็จ 100%'
};

function pokemonMenuIcon(slug, css = '') {
  return `<img class="pk-item-sprite ${css}" src="${ITEM_ICON(slug)}" alt="" draggable="false">`;
}

function pokemonSectionTitle(title, icon, extra = '') {
  return `<header class="pk-section-title"><h3>${pokemonMenuIcon(icon)} ${title}</h3>${extra}</header>`;
}

function setItemMenuSelection(category, item) {
  const tab = battleState.activeTab;
  if (tab !== 'bag' && tab !== 'mart') return;
  const selection = itemMenuSelection[tab];
  if (category) selection.category = category;
  if (item) selection.item = item;
  renderPokemonItemMenu(document.getElementById(tab === 'bag' ? 'gbaPanelBag' : 'gbaPanelMart'), tab);
  const key = category ? `category-${category}` : `item-${item}`;
  document.getElementById(`pk-${tab}-${key}`)?.focus({ preventScroll: true });
}

function getItemMenuAction(item, isMart, count, isFull) {
  if (isMart) return {
    label: `ซื้อ ₽${item.price.toLocaleString('th-TH')}`,
    command: `buyMartItem('${item.id}')`,
    reason: isFull ? 'กระเป๋าเต็ม' : battleState.money < item.price ? 'เงินไม่พอ' : ''
  };
  const mon = getActiveMon();
  const isBall = ITEM_SECTIONS.find(s => s.id === 'balls').items.includes(item.id);
  let reason = '';
  if (!count) reason = 'ไม่มีไอเทมนี้ในกระเป๋า';
  else if (!mon) reason = 'ยังไม่มีโปเกมอนลงสนาม';
  else if (isBall && battleState.enemy?.kind !== 'wild') reason = 'ใช้จับได้เฉพาะโปเกมอนป่า';
  else if (isBall && _battleCatchInProgress) reason = 'กำลังจับโปเกมอน';
  else if (item.id === 'antidote' && mon.status !== 'PSN') reason = 'คู่หูไม่ได้ติดพิษ';
  else if (item.id === 'fullHeal' && !mon.status && !mon.confused) reason = 'คู่หูไม่มีสถานะผิดปกติ';
  else if (item.id === 'revive' && !battleState.party.some(p => p.hp <= 0)) reason = 'ไม่มีโปเกมอนหมดสติ';
  else if (item.id === 'rareCandy' && mon.level >= getCurrentLevelCap()) reason = `ถึงขีดจำกัด Lv.${getCurrentLevelCap()}`;
  return {
    label: isBall ? 'ปาบอล' : item.held ? 'สวมไอเทม' : 'ใช้ไอเทม',
    command: `${item.held ? 'equipHeldItem' : 'useBagItem'}('${item.id}')`,
    reason
  };
}

function renderPokemonItemMenu(el, tab) {
  const isMart = tab === 'mart';
  const bag = battleState.bag;
  const used = getBagTotalCount();
  const cap = getBagMaxCapacity();
  const selection = itemMenuSelection[tab];
  const previousGrid = el.querySelector('.pk-item-grid');
  const scrollTop = previousGrid?.dataset.category === selection.category ? previousGrid.scrollTop : 0;
  const section = ITEM_SECTIONS.find(s => s.id === selection.category) || ITEM_SECTIONS[0];
  const items = MART_CATALOG.filter(item => !section.items || section.items.includes(item.id));
  const current = items.find(item => item.id === selection.item) || items[0];
  selection.item = current.id;
  const action = getItemMenuAction(current, isMart, bag[current.id] || 0, used >= cap);
  const catchRate = !isMart && ITEM_SECTIONS.find(s => s.id === 'balls').items.includes(current.id) && battleState.enemy?.kind === 'wild'
    ? ` · โอกาสจับ ${Math.round(getCatchProbability(current.id) * 100)}%` : '';
  el.innerHTML = `<section class="pk-scene pk-inventory">
    ${pokemonSectionTitle(isMart ? 'PokéMart' : 'Item Bag', isMart ? 'great-ball' : 'potion',
      `<div class="pk-counts">${isMart ? `<span>₽ ${battleState.money.toLocaleString('th-TH')}</span>` : ''}<span title="ความจุกระเป๋า">${used} / ${cap}</span></div>`)}
    ${isMart ? `<section class="pk-panel pk-center"><span>${pokemonMenuIcon('full-heal')} <strong>Pokémon Center</strong> <span>รักษาฟรี ${battleState.centerHealsLeft}/2</span></span><button type="button" class="pk-button" onclick="healPlayerAtPokemonCenter()" ${battleState.centerHealsLeft <= 0 ? 'disabled' : ''}>รักษาทีม</button></section>` : ''}
    <div class="pk-inventory-body">
      <nav class="pk-categories" aria-label="หมวดไอเทม">
        ${ITEM_SECTIONS.map(s => `<button type="button" id="pk-${tab}-category-${s.id}" aria-pressed="${s.id === section.id}" onclick="setItemMenuSelection('${s.id}', null)">${pokemonMenuIcon(s.icon)}<span>${s.label}</span></button>`).join('')}
      </nav>
      <div class="pk-item-grid" data-category="${section.id}">
        ${items.map(item => `<button type="button" id="pk-${tab}-item-${item.id}" class="pk-item-tile" aria-pressed="${item.id === current.id}" onclick="setItemMenuSelection(null, '${item.id}')">
          <span class="pk-item-art">${pokemonMenuIcon(item.slug)}<small>×${bag[item.id] || 0}</small></span>
          <strong>${item.name}</strong><span>${isMart ? `₽ ${item.price.toLocaleString('th-TH')}` : BAG_ITEM_SUMMARIES[item.id] || item.desc}</span>
        </button>`).join('')}
      </div>
    </div>
    <footer class="pk-panel pk-item-detail" aria-label="ไอเทมที่เลือก">
      ${pokemonMenuIcon(current.slug)}<div><h4>${current.name}</h4><p>${current.desc}${catchRate}</p>${action.reason ? `<small>${action.reason}</small>` : ''}</div>
      <button type="button" class="pk-button pk-primary" ${action.reason ? 'disabled' : ''} onclick="${action.command}">${action.label}</button>
    </footer>
  </section>`;
  el.querySelector('.pk-item-grid').scrollTop = scrollTop;
}

function pokemonMeter(value, max, color, label) {
  const percent = Math.min(100, Math.max(0, Math.round(value / Math.max(1, max) * 100)));
  return `<span class="pk-meter" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="--pk-progress:${percent}%;--pk-meter-color:${color}"></span></span>`;
}

function renderPokemonTeam(el) {
  const inspected = battleState.party[battleState.inspectedPartyIdx] || battleState.party[0];
  if (!inspected) return;
  const mon = ensureMonStats(inspected);
  const index = battleState.party.indexOf(mon);
  const inBattle = index === battleState.activePartyIdx;
  const moves = getMonMoves(mon);
  const upcoming = getUpcomingMovesForMon(mon);
  const ability = ABILITY_META[mon.ability];
  const held = MART_CATALOG.find(item => item.id === mon.heldItem);
  const stats = [
    ['HP', mon.hp, mon.maxHp, '#11a86b'], ['ATK', mon.atk, 200, '#377ce3'],
    ['Sp. Atk', mon.spAtk, 200, '#d94d9c'], ['DEF', mon.def, 200, '#e29428'],
    ['Sp. Def', mon.spDef, 200, '#159ea6'], ['SPD', mon.spd, 200, '#8b63dc']
  ];
  el.innerHTML = `<section class="pk-scene pk-team">
    ${pokemonSectionTitle(`ทีมปัจจุบัน (${battleState.party.length}/6)`, 'poke-ball')}
    <div class="pk-team-line">
      ${battleState.party.map((p, i) => `<button type="button" id="pk-team-choice-${i}" class="pk-party-slot" aria-pressed="${i === index}" onclick="inspectPartyMon(${i}, true)">
        <img data-party-sprite="${i}" alt="" draggable="false"><strong>${escapeHtml(p.name)}</strong><span>Lv.${p.level} · ${p.hp}/${p.maxHp} HP</span>
        ${pokemonMeter(p.hp, p.maxHp, '#11a86b', 'HP')}${i === battleState.activePartyIdx ? '<small>ลงสนาม</small>' : ''}
      </button>`).join('')}
    </div>
    <section class="pk-panel pk-team-inspect">
      <header><h4>${escapeHtml(mon.name)} <span>Lv.${mon.level}</span>${mon.isShiny ? ' <span class="battle-shiny-badge">SHINY</span>' : ''}</h4>${typeIconMarkup(mon.type, 'battle-type-icon')}</header>
      <div class="pk-team-main">
        <button type="button" class="pk-pedestal" aria-label="ขยายภาพและข้อมูล ${escapeHtml(mon.name)}" onclick="openMonZoomModal('party', ${index})"><img id="inspMonAnimImg" alt="${escapeHtml(mon.name)}"></button>
        <div class="pk-team-data">
          <div class="pk-team-meta">
            <div><small>Ability</small><strong>${escapeHtml(ability?.name || mon.ability || '—')}</strong><span>${escapeHtml(ability?.desc || '')}</span></div>
            <div><small>EXP</small><strong>${mon.exp}/${getBattleExpNeeded(mon.level)}</strong>${pokemonMeter(mon.exp, getBattleExpNeeded(mon.level), '#377ce3', 'EXP')}</div>
            <div><small>ไอเทมถือ</small><strong>${held ? pokemonMenuIcon(held.slug) + ' ' + held.name : '—'}</strong>${held ? `<button class="pk-button" type="button" onclick="unequipHeldItem(${index})">ถอด</button>` : ''}</div>
            <div><small>Nature</small><strong>${escapeHtml(mon.nature || 'Hardy')}</strong></div>
          </div>
          <div class="pk-stat-grid">${stats.map(([label, value, max, color]) => `<div><span>${label}</span><strong>${label === 'HP' ? `${value}/${max}` : value}</strong>${pokemonMeter(value, max, color, label)}</div>`).join('')}</div>
        </div>
      </div>
    </section>
    <section class="pk-panel pk-moves">
      ${pokemonSectionTitle(`ท่าที่จำได้ (${moves.length}/4)`, 'tm-normal', '<span class="pk-tag">Exp. Share 50%</span>')}
      ${moves.map(move => {
        const info = formatDetailedMoveDesc(move, battleState.enemy?.type);
        return `<details class="pk-move"><summary>${typeIconMarkup(move.type)} <strong>${escapeHtml(move.name)}</strong><span>${info.baseLine}</span></summary><p>${escapeHtml(info.detail)}</p></details>`;
      }).join('')}
    </section>
    ${upcoming.length ? `<details class="pk-panel pk-team-next"><summary>ท่าที่กำลังจะได้เรียน</summary><ul>${upcoming.map(({ lv, move }) => `<li>Lv.${lv} ${typeIconMarkup(move.type)} <strong>${escapeHtml(move.name)}</strong> · ${escapeHtml(move.desc || '')}</li>`).join('')}</ul></details>` : ''}
    <div class="pk-team-actions"><button type="button" class="pk-button pk-primary" ${inBattle || mon.hp <= 0 ? 'disabled' : ''} onclick="switchActiveParty(${index})">${inBattle ? 'กำลังลงสนาม' : mon.hp <= 0 ? 'หมดสติ' : getActiveMon()?.hp > 0 ? 'เปลี่ยนตัว (ศัตรูโจมตี 1 เทิร์น)' : 'ส่งลงสนาม'}</button></div>
    <details class="pk-panel pk-team-next"><summary>PC Box (${battleState.pcBox.length})</summary>
      ${battleState.pcBox.length ? `<div class="pk-box-grid">${battleState.pcBox.map((p, i) => `<article class="pk-party-slot"><img src="${MINI_ICON(p.id)}" onerror="this.onerror=null;this.src='${MINI_FALLBACK(p.id)}';" alt=""><strong>${escapeHtml(p.name)} · Lv.${p.level}</strong><button type="button" class="pk-button" onclick="openMonZoomModal('box', ${i})">ดูข้อมูล</button><button type="button" class="pk-button" onclick="swapBoxWithParty(${i})">เข้าทีม</button></article>`).join('')}</div>` : '<p>PC Box ว่าง</p>'}
    </details>
  </section>`;
  el.querySelectorAll('[data-party-sprite]').forEach(img => {
    const member = battleState.party[Number(img.dataset.partySprite)];
    setPokemonSpriteWithFallback(img, member.id, false, !!member.isShiny);
  });
  setPokemonSpriteWithFallback(document.getElementById('inspMonAnimImg'), mon.id, false, !!mon.isShiny);
}

const ACHIEVEMENT_GROUPS = [
  { label: 'ตอบคำถาม', icon: 'exp-share', goals: [
    ['answer-1', 'ก้าวแรก', 'ตอบถูกสะสม 1 ข้อ', 'correct', 1],
    ['answer-100', 'นักเรียนรู้ไว', 'ตอบถูกสะสม 100 ข้อ', 'correct', 100],
    ['answer-500', 'เภสัชมือโปร', 'ตอบถูกสะสม 500 ข้อ', 'correct', 500],
    ['answer-1000', 'ยอดนักติว', 'ตอบถูกสะสม 1,000 ข้อ', 'correct', 1000],
    ['combo-5', 'แม่นต่อเนื่อง', 'ตอบถูกติดต่อกัน 5 ข้อ', 'combo', 5],
    ['combo-10', 'อ่านเกมขาด', 'ตอบถูกติดต่อกัน 10 ข้อ', 'combo', 10],
    ['perfect-10', 'ชุดสมบูรณ์แบบ', 'ตอบข้อที่ไม่ซ้ำถูก 10 ข้อรวดในชุดเดียว', 'perfect', 10],
    ['perfect-25', 'สมบูรณ์แบบ 25', 'ตอบข้อที่ไม่ซ้ำถูก 25 ข้อรวดในชุดเดียว', 'perfect', 25]
  ] },
  { label: 'การต่อสู้', icon: 'vs-seeker', goals: [
    ['win-1', 'ชัยชนะแรก', 'ผ่านการต่อสู้ครั้งแรก', 'wins', 1],
    ['win-10', 'นักสู้สิบศึก', 'ผ่านการต่อสู้สะสม 10 ครั้ง', 'wins', 10],
    ['win-50', 'นักสู้ห้าสิบศึก', 'ผ่านการต่อสู้สะสม 50 ครั้ง', 'wins', 50],
    ['win-100', 'ตำนานสนามประลอง', 'ผ่านการต่อสู้สะสม 100 ครั้ง', 'wins', 100],
    ['win-run-5', 'ชนะรวด 5', 'ชนะ 5 การต่อสู้รวดโดยไม่หมดสติทั้งทีม', 'winRun', 5],
    ['win-run-10', 'ชนะรวด 10', 'ชนะ 10 การต่อสู้รวดโดยไม่หมดสติทั้งทีม', 'winRun', 10],
    ['badge-1', 'Badge แรก', 'ได้เข็มกลัดยิม 1 อัน', 'badges', 1],
    ['league-1', 'แชมป์คนใหม่', 'ชนะ League ครั้งแรก', 'league', 1]
  ] },
  { label: 'Pokédex', icon: 'poke-ball', goals: [
    ['seen-1', 'พบโปเกมอนตัวแรก', 'บันทึก Seen อย่างน้อย 1 ชนิด', 'seen', 1],
    ['capture-1', 'จับตัวแรก', 'ใช้ Poké Ball จับโปเกมอนป่าได้ครั้งแรก', 'captures', 1],
    ['dex-25', 'นักสะสม 25', 'ลงทะเบียน Caught 25 ชนิด', 'dex', 25],
    ['dex-100', 'นักสะสม 100', 'ลงทะเบียน Caught 100 ชนิด', 'dex', 100],
    ['dex-300', 'นักสะสม 300', 'ลงทะเบียน Caught 300 ชนิด', 'dex', 300],
    ['dex-500', 'นักสะสม 500', 'ลงทะเบียน Caught 500 ชนิด', 'dex', 500],
    ['dex-1025', 'Pokédex สมบูรณ์', 'ลงทะเบียน Caught ครบ 1,025 ชนิด', 'dex', 1025],
    ['shiny-1', 'ประกายหายาก', 'จับโปเกมอน Shiny ได้ 1 ตัว', 'shiny', 1]
  ] },
  { label: 'การสำรวจ', icon: 'town-map', goals: [
    ['zone-1', 'ออกเดินทาง', 'ปลดล็อกเมืองแรก', 'zones', 1],
    ['zone-9', 'นักเดินทาง 9 เมือง', 'ปลดล็อก 9 เมือง', 'zones', 9],
    ['zone-27', 'นักเดินทาง 27 เมือง', 'ปลดล็อก 27 เมือง', 'zones', 27],
    ['zone-54', 'นักเดินทาง 54 เมือง', 'ปลดล็อก 54 เมือง', 'zones', 54],
    ['zone-72', 'เดินทางครบทุกเมือง', 'ปลดล็อกครบ 72 เมือง', 'zones', 72],
    ['region-3', 'เที่ยว 3 ภูมิภาค', 'ปลดล็อกเมืองใน 3 ภูมิภาค', 'regions', 3],
    ['region-9', 'เที่ยวครบ 9 ภูมิภาค', 'ปลดล็อกเมืองใน 9 ภูมิภาค', 'regions', 9],
    ['fly-1', 'บินครั้งแรก', 'ใช้ FLY เดินทางครั้งแรก', 'flights', 1]
  ] },
  { label: 'ทีมและการเติบโต', icon: 'rare-candy', goals: [
    ['party-6', 'ทีมพร้อมลุย', 'มีโปเกมอนในทีมครบ 6 ตัว', 'party', 6],
    ['box-10', 'PC เริ่มแน่น', 'ฝากโปเกมอนใน PC Box ครบ 10 ตัว', 'box', 10],
    ['evolve-1', 'เปลี่ยนร่างครั้งแรก', 'วิวัฒนาการโปเกมอน 1 ครั้ง', 'evolutions', 1],
    ['evolve-10', 'นักวิวัฒนาการ', 'วิวัฒนาการสะสม 10 ครั้ง', 'evolutions', 10],
    ['level-10', 'Lv.10', 'มีโปเกมอนถึง Lv.10', 'level', 10],
    ['level-25', 'Lv.25', 'มีโปเกมอนถึง Lv.25', 'level', 25],
    ['level-50', 'Lv.50', 'มีโปเกมอนถึง Lv.50', 'level', 50],
    ['badge-8', 'ผู้พิชิตยิม', 'ได้เข็มกลัดครบ 8 อันในภูมิภาคเดียว', 'badges', 8]
  ] }
];
const ACHIEVEMENTS = ACHIEVEMENT_GROUPS.flatMap(group =>
  group.goals.map(([id, title, description, metric, target]) => ({ id, title, description, metric, target, icon: group.icon, group: group.label }))
);

let achievementQuiz = null;
const achievementQuestions = new Set();
let fullAchievementList = false;

function newPokemonAchievementProgress(saved) {
  const progress = { answers: 0, right: 0, combo: 0, perfect: 0, winRun: 0, bestWinRun: 0, captures: 0, shiny: 0, flights: 0, evolutions: 0, earned: {} };
  if (!saved || typeof saved !== 'object') return progress;
  for (const key of Object.keys(progress)) {
    if (key !== 'earned') progress[key] = Math.max(0, Math.floor(Number(saved[key]) || 0));
  }
  for (const { id } of ACHIEVEMENTS) {
    if (!Object.hasOwn(saved.earned || {}, id)) continue;
    const date = saved.earned[id];
    if (date === null || (typeof date === 'string' && Number.isFinite(Date.parse(date)))) progress.earned[id] = date;
  }
  return progress;
}

function resetPokemonMenuSession() {
  achievementQuiz = null;
  achievementQuestions.clear();
  fullAchievementList = false;
  for (const selection of Object.values(itemMenuSelection)) {
    selection.category = 'all';
    selection.item = 'potion';
  }
}

function recordPokemonQuizAnswer(isCorrect, question) {
  const progress = battleState.achievements;
  progress.answers++;
  if (achievementQuiz !== activeQuizQuestions) {
    achievementQuiz = activeQuizQuestions;
    achievementQuestions.clear();
  }
  if (!isCorrect) {
    achievementQuestions.clear();
    return;
  }
  progress.right++;
  const key = question?.id ?? currentQuestionIndex;
  achievementQuestions.add(key);
  progress.perfect = Math.max(progress.perfect, achievementQuestions.size);
}

function getPokemonAchievementMetrics() {
  const progress = battleState.achievements;
  const { badges, leagueWins, party, pcBox, seenMap, caughtMap, unlockedZones } = battleState;
  const allMon = [...party, ...pcBox];
  const zones = new Set(unlockedZones);
  return {
    correct: battleState.totalCorrect, combo: Math.max(progress.combo, battleState.streak), perfect: progress.perfect,
    wins: battleState.wins, winRun: progress.bestWinRun, badges: leagueWins > 0 ? 8 : badges.length, league: leagueWins,
    seen: Object.keys(seenMap).length, dex: Object.keys(caughtMap).length,
    captures: Math.max(progress.captures, Number(allMon.some(mon => !mon.isStarter))),
    shiny: Math.max(progress.shiny, Number(allMon.some(mon => mon.isShiny && !mon.isStarter))),
    zones: zones.size, regions: new Set([...zones].map(key => key.split(':')[0])).size,
    flights: progress.flights, party: party.length, box: pcBox.length, evolutions: progress.evolutions,
    level: allMon.reduce((best, mon) => Math.max(best, mon.level), 0)
  };
}

function refreshPokemonAchievements(fromSave = false) {
  if (!battleState.starterChosen) return;
  const progress = battleState.achievements;
  progress.combo = Math.max(progress.combo, battleState.streak);
  const metrics = getPokemonAchievementMetrics();
  for (const goal of ACHIEVEMENTS) {
    if (!Object.hasOwn(progress.earned, goal.id) && metrics[goal.metric] >= goal.target) {
      progress.earned[goal.id] = fromSave ? null : new Date().toISOString();
    }
  }
}

function togglePokemonAchievementList() {
  fullAchievementList = !fullAchievementList;
  renderPokemonTrainer(document.getElementById('gbaPanelTrainer'));
  document.getElementById('pk-achievement-toggle')?.focus({ preventScroll: true });
}

function renderPokemonTrainer(el) {
  const region = BATTLE_REGIONS[battleState.regionIdx % BATTLE_REGIONS.length];
  const avatar = TRAINER_AVATARS.find(a => a.slug === battleState.trainerAvatar) || TRAINER_AVATARS[0];
  const progress = battleState.achievements;
  const metrics = getPokemonAchievementMetrics();
  const achieved = ACHIEVEMENTS.filter(goal => Object.hasOwn(progress.earned, goal.id))
    .sort((a, b) => (progress.earned[b.id] || '').localeCompare(progress.earned[a.id] || ''));
  const visibleGoals = fullAchievementList ? ACHIEVEMENTS : achieved.slice(0, 3);
  const accuracy = progress.answers ? `${(100 * progress.right / progress.answers).toFixed(1)}%` : '—';
  el.innerHTML = `<section class="pk-scene pk-profile">
    <div class="pk-profile-top">
      <section class="pk-panel pk-trainer-card">
        ${pokemonSectionTitle('Trainer Profile', 'vs-seeker', '<button type="button" class="pk-button" onclick="switchGbaTab(\'fight\')">← กลับสนาม</button>')}
        <div class="pk-trainer-main">
          <div class="pk-pedestal"><img src="${TRAINER_SPRITE(avatar.slug)}" alt="${escapeHtml(avatar.name)}"></div>
          <div><h4>${escapeHtml(getTrainerUsername())}</h4><span class="pk-tag">${region.name} Trainer</span>
            <p>${escapeHtml(getCurrentStageMeta().chip)}</p><p>ขีดจำกัด Lv.${getCurrentLevelCap()} · แชมป์ ${battleState.leagueWins} สมัย</p>
          </div>
        </div>
      </section>
      <section class="pk-panel pk-quick">
        ${pokemonSectionTitle('Quiz Stats', 'exp-share')}
        <dl><div><dt>ตอบถูกสะสม</dt><dd>${battleState.totalCorrect}</dd></div><div><dt title="คำนวณจากคำตอบที่บันทึกใน Pokémon MODE ตั้งแต่อัปเดตนี้">ความแม่นยำ</dt><dd>${accuracy}</dd></div><div><dt>ตอบถูกรวดสูงสุด</dt><dd>${metrics.combo} ข้อ</dd></div></dl>
      </section>
    </div>
    <section class="pk-panel pk-badges">
      ${pokemonSectionTitle('Badge Collection', 'star-piece', `<span class="pk-tag">${battleState.badges.length} / ${region.cities.length}</span>`)}
      <div class="pk-badge-grid">${region.cities.map(({ gym }) => {
        const earned = battleState.badges.includes(gym.badge);
        return `<article class="${earned ? 'is-earned' : ''}" aria-label="${escapeHtml(gym.badge)} ${earned ? 'ได้รับแล้ว' : 'ยังไม่ได้รับ'}">${renderGymBadgeSvg(gym.badge, earned)}<strong>${escapeHtml(gym.badge)}</strong><span>${escapeHtml(gym.leader)}</span></article>`;
      }).join('')}</div>
    </section>
    <div class="pk-profile-bottom">
      <div class="pk-profile-column">
        <section class="pk-panel">
          ${pokemonSectionTitle('Pokémon Team', 'poke-ball', '<button type="button" class="pk-button" onclick="switchGbaTab(\'pokemon\')">ดูทีม</button>')}
          <div class="pk-trainer-team">${battleState.party.map(mon => `<div><img src="${MINI_ICON(mon.id)}" onerror="this.onerror=null;this.src='${MINI_FALLBACK(mon.id)}';" alt="${escapeHtml(mon.name)}"><strong>Lv.${mon.level}</strong>${pokemonMeter(mon.hp, mon.maxHp, '#11a86b', 'HP')}</div>`).join('')}</div>
        </section>
        <section class="pk-panel pk-achievements">
          ${pokemonSectionTitle('Achievements', 'star-piece', `<button type="button" id="pk-achievement-toggle" class="pk-button" aria-expanded="${fullAchievementList}" aria-controls="pk-achievement-list" onclick="togglePokemonAchievementList()">${fullAchievementList ? 'แสดงล่าสุด' : 'ดูทั้งหมด'} · ${achieved.length}/${ACHIEVEMENTS.length}</button>`)}
          <div id="pk-achievement-list">${visibleGoals.length ? visibleGoals.map((goal, index) => {
            const earned = Object.hasOwn(progress.earned, goal.id);
            const date = progress.earned[goal.id];
            const recent = date && Date.now() - Date.parse(date) < 7 * 86400000;
            const showHeading = fullAchievementList && visibleGoals[index - 1]?.group !== goal.group;
            return `${showHeading ? `<h4 class="pk-achievement-group">${goal.group}</h4>` : ''}<article class="pk-achievement${earned ? ' is-earned' : ''}">${pokemonMenuIcon(goal.icon)}<div><strong>${goal.title}</strong><p>${goal.description}</p></div>
              <small>${earned ? (date ? new Date(date).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' }) : 'สำเร็จแล้ว') : `${metrics[goal.metric]} / ${goal.target}`}${recent ? '<span class="pk-new">ใหม่</span>' : ''}</small></article>`;
          }).join('') : '<p class="pk-empty">เริ่มตอบคำถามและออกสำรวจเพื่อปลดล็อกความสำเร็จ</p>'}</div>
        </section>
      </div>
      <div class="pk-profile-column">
        <section class="pk-panel pk-quick">
          ${pokemonSectionTitle('Quick Info', 'town-map')}
          <dl><div><dt>Pokédex</dt><dd>${metrics.dex}/1,025</dd></div><div><dt>เคยพบ</dt><dd>${metrics.seen}</dd></div><div><dt>เงิน</dt><dd>₽${battleState.money.toLocaleString('th-TH')}</dd></div></dl>
          <button type="button" class="pk-button" onclick="openBattlePokedexModal()">เปิด Pokédex</button>
        </section>
        <section class="pk-panel pk-settings">
          ${pokemonSectionTitle('ตั้งค่าเกม', 'gb-sounds')}
          <div><span>เสียงเอฟเฟกต์</span><button type="button" class="pk-button" aria-pressed="${!battleState.muted}" onclick="toggleBattleMute()">${battleState.muted ? 'ปิด' : 'เปิด'}</button></div>
          <div><span>เพลงประกอบ</span><button type="button" class="pk-button" aria-pressed="${battleState.bgmEnabled}" onclick="toggleBattleBgm()">${battleState.bgmEnabled ? 'เปิด' : 'ปิด'}</button></div>
          <div><span>คัตซีนยิม</span><button type="button" class="pk-button" aria-pressed="${!battleState.skipCutscenes}" onclick="toggleBattleCutscenes()">${battleState.skipCutscenes ? 'ปิด' : 'เปิด'}</button></div>
          <label>เลือกเพลง <select onchange="setBattleBgmTrackMode(this.value)"><option value="auto">อัตโนมัติตามฉาก</option>${Object.entries(BATTLE_BGM_TRACKS).map(([key, track]) => `<option value="${key}"${battleState.bgmTrackMode === key ? ' selected' : ''}>${track.label}</option>`).join('')}</select></label>
          <div><button type="button" class="pk-button pk-danger" onclick="resetBattleAccountSave()">เริ่มเล่นใหม่</button></div>
        </section>
      </div>
    </div>
  </section>`;
}
