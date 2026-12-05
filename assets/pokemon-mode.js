/* Pokémon menu views. Battle outcomes and item effects are handled by index.html. */
const ITEM_SECTIONS = [
  { id: 'all', label: 'ทั้งหมด', icon: 'poke-ball' },
  { id: 'recovery', label: 'ฟื้นฟู', icon: 'potion', items: ['potion', 'superPotion', 'hyperPotion', 'revive', 'ether', 'elixir'] },
  { id: 'medicine', label: 'รักษาสถานะ', icon: 'antidote', items: ['antidote', 'fullHeal'] },
  { id: 'battle', label: 'ไอเทมต่อสู้', icon: 'x-attack', items: ['xAttack', 'xDefense'] },
  { id: 'balls', label: 'Poké Balls', icon: 'great-ball', items: ['pokeball', 'greatball', 'ultraball', 'quickball', 'duskball', 'timerball', 'masterball'] },
  { id: 'evolution', label: 'วิวัฒนาการ', icon: 'thunder-stone', evolution: true },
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
  quickball: 'เหมาะกับเทิร์นแรก', duskball: 'เหมาะกับถ้ำ / กลางคืน', timerball: 'ยิ่งสู้นานยิ่งดี', masterball: 'จับสำเร็จ 100%',
  sootheBell: 'เพิ่ม Bond ที่ได้รับ'
};

function pokemonMenuIcon(slug, css = '') {
  return `<img class="pk-item-sprite ${css}" src="${ITEM_ICON(slug)}" alt="" draggable="false">`;
}

function pokemonTypeIcons(pokemon, css = '') {
  const types = getPokemonTypes(pokemon);
  return (types.length ? types : ['Normal']).map(type => typeIconMarkup(type, css)).join(' ');
}

const pokemonUiPaths = {
  fight: '<path d="m4 3 5 1 11 11-5 5L4 9 4 3Zm13 13 4 4M4 20l4-4m2-9 5-4 5 1-1 5-4 4"/>',
  bag: '<rect x="4" y="7" width="16" height="14" rx="4"/><path d="M9 7V5a3 3 0 0 1 6 0v2M4 13h16m-10 0v3h4v-3"/>',
  pokemon: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.6"/><path d="M3 12h6m6 0h6"/>',
  mart: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6c-1 3-4 3-6 1-1 2-5 2-6 0-2 2-5 2-6-1Zm7 10v-5h4"/>',
  trainer: '<path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/><circle cx="12" cy="7" r="4"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0V4Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 1h8"/>',
  dex: '<rect x="5" y="3" width="14" height="18" rx="3"/><rect x="8" y="6" width="8" height="7" rx="1"/><path d="M9 17h6"/>',
  chart: '<path d="M4 20h16M6 16v-4m6 4V7m6 9V3"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="white"/><circle cx="16" cy="17" r="2" fill="white"/>',
  badge: '<path d="m12 3 7 4v8l-7 6-7-6V7l7-4Z"/><path d="m9 12 2 2 4-4"/>',
  hit: '<path d="M12 3v4m0 10v4M3 12h4m10 0h4"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  streak: '<path d="M12 3c0 5-5 6-5 11a5 5 0 0 0 10 0c0-3-2-5-3-6 0 3-1 4-2 4 1-4 1-6 0-9Z"/>',
  heart: '<path d="M12 20S3 15 3 9a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 6-9 11-9 11Z"/>',
  shield: '<path d="m12 3 7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3Z"/>',
  bolt: '<path d="m13 3-8 11h6l-1 7 9-11h-6l1-7Z"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10m-3-8h4a2 2 0 0 1 0 4H9"/>'
};

function pokemonUiIcon(name) {
  return `<svg class="pk-ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pokemonUiPaths[name] || pokemonUiPaths.pokemon}</svg>`;
}

function pokemonSectionTitle(title, icon, extra = '') {
  return `<header class="pk-section-title"><h3><span class="pk-section-icon">${pokemonUiIcon(icon)}</span> ${title}</h3>${extra}</header>`;
}

function pokemonHeldItemIcon(mon) {
  const item = MART_CATALOG.find(entry => entry.id === mon?.heldItem);
  return item ? `<span class="pk-held-item" role="img" aria-label="ไอเทมถือ ${escapeHtml(item.name)}" title="${escapeHtml(item.name)}">${pokemonMenuIcon(item.slug)}</span>` : '';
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
  else if (item.evolution && !getEvolutionItemTargets(item.id, battleState.activePartyIdx).length) reason = 'คู่หูที่ลงสนามยังใช้ไอเทมนี้วิวัฒนาการไม่ได้';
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
  const items = MART_CATALOG.filter(item => (section.evolution ? !!item.evolution : (!section.items || section.items.includes(item.id))) &&
    (isMart || (Number(bag[item.id]) || 0) > 0));
  if (!items.length) {
    el.innerHTML = `<section class="pk-scene pk-inventory">
      ${pokemonSectionTitle('Item Bag', 'bag', `<div class="pk-counts"><span>${used} / ${cap}</span></div>`)}
      <div class="pk-inventory-body"><nav class="pk-categories" aria-label="หมวดไอเทม">
        ${ITEM_SECTIONS.map(s => `<button type="button" aria-pressed="${s.id === section.id}" onclick="setItemMenuSelection('${s.id}', null)">${pokemonMenuIcon(s.icon)}<span>${s.label}</span></button>`).join('')}
      </nav><div class="pk-item-grid pk-empty"><p>ไม่มีไอเทมในหมวดนี้</p></div></div>
    </section>`;
    return;
  }
  const current = items.find(item => item.id === selection.item) || items[0];
  selection.item = current.id;
  const action = getItemMenuAction(current, isMart, bag[current.id] || 0, used >= cap);
  const catchRate = !isMart && ITEM_SECTIONS.find(s => s.id === 'balls').items.includes(current.id) && battleState.enemy?.kind === 'wild'
    ? ` · โอกาสจับ ${Math.round(getCatchProbability(current.id) * 100)}%` : '';
  el.innerHTML = `<section class="pk-scene pk-inventory">
    ${pokemonSectionTitle(isMart ? 'PokéMart' : 'Item Bag', isMart ? 'mart' : 'bag',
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

function renderPokemonBondPanel(mon) {
  const value = Math.max(0, Math.min(255, Number(mon?.friendship) || 0));
  const label = value >= 220 ? 'ผูกพันมาก' : value >= 160 ? 'สนิท' : value >= 100 ? 'เริ่มไว้ใจ' : 'กำลังทำความรู้จัก';
  return `<section class="pk-bond-panel" aria-label="ระดับ Bond">
    <div class="pk-bond-copy"><strong>${pokemonUiIcon('heart')} Bond · ${label}</strong><span>${value}/255</span></div>
    ${pokemonMeter(value, 255, '#e64f86', 'Bond')}
    <small>เพิ่มจากการตอบคำถามถูก การต่อสู้ และการเลเวลอัป</small>
  </section>`;
}

function renderPokemonEvolutionPanel(mon, partyIdx) {
  if (typeof getEvolutionRulesForMon !== 'function') return '';
  const rules = getEvolutionRulesForMon(mon);
  if (!rules.length) return '';
  const visibleRules = rules.slice(0, 12);
  const ruleRows = visibleRules.map(rule => {
    const status = getEvolutionRuleStatus(mon, rule);
    const target = rule.toForm || rule.toName;
    let action = '';
    if (rule.trigger === 'Use item' && rule.item) {
      const itemId = getEvolutionItemId(rule.item);
      const owned = Number(battleState.bag[itemId]) || 0;
      action = `<button type="button" class="pk-button pk-evo-use" ${!owned || !status.eligible ? 'disabled' : ''} onclick="useEvolutionItemForParty(${partyIdx}, '${itemId}')">${owned ? `ใช้ ${escapeHtml(rule.item)} ×${owned}` : `ต้องมี ${escapeHtml(rule.item)}`}</button>`;
    } else if (rule.trigger === 'Trade or Linking Cord') {
      const cordId = getEvolutionItemId('Linking Cord');
      const owned = Number(battleState.bag[cordId]) || 0;
      action = `<button type="button" class="pk-button pk-evo-use" ${!owned || !status.eligible ? 'disabled' : ''} onclick="useEvolutionItemForParty(${partyIdx}, '${cordId}')">${owned ? `ใช้ Linking Cord ×${owned}` : 'ต้องมี Linking Cord'}</button>`;
    } else if (rule.trigger === 'Spin') {
      action = `<button type="button" class="pk-button pk-evo-use" onclick="performSpecialEvolutionAction(${partyIdx}, 'spin')">เลือกท่าหมุน</button>`;
    }
    return `<li class="pk-evo-option"><div><strong>${escapeHtml(target)}</strong><small>${escapeHtml(rule.condition || rule.trigger)}</small><span class="pk-evo-state${status.eligible ? ' ready' : ''}">${escapeHtml(status.label)}</span></div>${action}</li>`;
  }).join('');
  const hiddenCount = rules.length - visibleRules.length;
  return `<details class="pk-panel pk-evolution-panel">
    <summary><span>${pokemonUiIcon('streak')} เส้นทางวิวัฒนาการ (${rules.length})</span><small>เงื่อนไขตามข้อมูลเกม</small></summary>
    <ul>${ruleRows}</ul>${hiddenCount ? `<small class="pk-evo-more">อีก ${hiddenCount} ฟอร์ม ดูใน Pokédex</small>` : ''}
  </details>`;
}

function renderPokemonTeam(el) {
  const inspected = battleState.party[battleState.inspectedPartyIdx] || battleState.party[0];
  if (!inspected) return;
  const mon = ensureMonStats(inspected);
  const index = battleState.party.indexOf(mon);
  const inBattle = index === battleState.activePartyIdx;
  const moves = getMonMoves(mon);
  const upcoming = getUpcomingMovesForMon(mon);
  const relearnMoves = getRelearnableMovesForMon(mon);
  const relearnState = moveRelearnSelection?.partyIdx === index ? moveRelearnSelection : null;
  const ability = ABILITY_META[mon.ability];
  const held = MART_CATALOG.find(item => item.id === mon.heldItem);
  const stats = [
    ['HP', mon.hp, mon.maxHp, '#11a86b', 'heart'], ['ATK', mon.atk, 200, '#377ce3', 'fight'],
    ['Sp. Atk', mon.spAtk, 200, '#d94d9c', 'hit'], ['DEF', mon.def, 200, '#e29428', 'shield'],
    ['Sp. Def', mon.spDef, 200, '#159ea6', 'shield'], ['SPD', mon.spd, 200, '#8b63dc', 'bolt']
  ];
  el.innerHTML = `<section class="pk-scene pk-team">
    ${pokemonSectionTitle(`ทีมปัจจุบัน (${battleState.party.length}/6)`, 'pokemon')}
    <div class="pk-team-line">
      ${battleState.party.map((p, i) => `<button type="button" id="pk-team-choice-${i}" class="pk-party-slot" aria-pressed="${i === index}" onclick="inspectPartyMon(${i}, true)">
        ${pokemonHeldItemIcon(p)}<img data-party-sprite="${i}" alt="" draggable="false"><strong>${escapeHtml(p.name)}</strong><span>Lv.${p.level} · ${p.hp}/${p.maxHp} HP</span>
        ${pokemonMeter(p.hp, p.maxHp, '#11a86b', 'HP')}${i === battleState.activePartyIdx ? '<small>ลงสนาม</small>' : ''}
      </button>`).join('')}
    </div>
    <section class="pk-panel pk-team-inspect">
      ${pokemonSectionTitle(`${escapeHtml(mon.name)} <small>Lv.${mon.level}</small>${mon.isShiny ? ' <span class="battle-shiny-badge">SHINY</span>' : ''}`, 'pokemon', `<span class="pk-type-pair">${pokemonTypeIcons(mon, 'battle-type-icon')}</span>`)}
      <div class="pk-team-main">
        <button type="button" class="pk-pedestal" aria-label="ขยายภาพและข้อมูล ${escapeHtml(mon.name)}" onclick="openMonZoomModal('party', ${index})"><img id="inspMonAnimImg" alt="${escapeHtml(mon.name)}"></button>
        <div class="pk-team-data">
          <div class="pk-team-meta">
            <div><small>Ability</small><strong>${escapeHtml(ability?.name || mon.ability || '—')}</strong><span>${escapeHtml(ability?.desc || '')}</span></div>
            <div><small>EXP</small><strong>${mon.exp}/${getBattleExpNeeded(mon.level)}</strong>${pokemonMeter(mon.exp, getBattleExpNeeded(mon.level), '#377ce3', 'EXP')}</div>
            <div><small>ไอเทมถือ</small><strong>${held ? pokemonMenuIcon(held.slug) + ' ' + held.name : '—'}</strong>${held ? `<button class="pk-button" type="button" onclick="unequipHeldItem(${index})">ถอด</button>` : ''}</div>
            <div><small>Nature</small><strong>${escapeHtml(mon.nature || 'Hardy')}</strong></div>
          </div>
          <div class="pk-stat-grid">${stats.map(([label, value, max, color, icon]) => `<div><span style="--pk-stat-color:${color}">${pokemonUiIcon(icon)} ${label}</span><strong>${label === 'HP' ? `${value}/${max}` : value}</strong>${pokemonMeter(value, max, color, label)}</div>`).join('')}</div>
        </div>
      </div>
      ${renderPokemonBondPanel(mon)}
    </section>
    ${renderPokemonEvolutionPanel(mon, index)}
    <section class="pk-panel pk-moves">
      ${pokemonSectionTitle(`ท่าที่จำได้ (${moves.length}/4)`, 'fight', '<span class="pk-tag">Exp. Share 50%</span>')}
      ${moves.map(move => {
        const info = formatDetailedMoveDesc(move, battleState.enemy);
        return `<details class="pk-move"><summary>${typeIconMarkup(move.type)} <strong>${escapeHtml(move.name)}</strong><span>${info.baseLine}</span></summary><p>${escapeHtml(info.detail)}</p></details>`;
      }).join('')}
      <button type="button" class="pk-button pk-relearn-toggle" onclick="toggleMoveRelearner(${index})">${relearnState ? 'ปิดรายการท่าคืน' : 'เรียนท่าที่ลืม · ₽1,500'}</button>
      ${relearnState ? `<div class="pk-relearn-list" aria-live="polite">
        <strong>เลือกท่าที่จะเรียนคืน</strong>
        ${relearnMoves.length ? relearnMoves.map(move => `<button type="button" class="pk-relearn-move" onclick="selectMoveToRelearn(decodeURIComponent('${encodeURIComponent(move.name).replace(/'/g, '%27')}'))">${typeIconMarkup(move.type)}<span><b>${escapeHtml(move.name)}</b><small>เรียนได้ตั้งแต่ Lv.${move.lv}</small></span></button>`).join('') : '<p>ยังไม่มีท่าที่สามารถเรียนคืนได้</p>'}
        ${relearnState.move ? `<div class="pk-relearn-replace"><b>เลือกท่าที่จะลืมแทนที่ ${escapeHtml(relearnState.move.name)}</b>${moves.map((move, slot) => `<button type="button" class="pk-relearn-move" onclick="confirmMoveRelearn(${index}, ${slot})">${typeIconMarkup(move.type)}<span><b>${escapeHtml(move.name)}</b><small>PP ${move.pp}/${move.maxPp}</small></span></button>`).join('')}</div>` : '' }
        ${!relearnState.move && moves.length < 4 && relearnMoves.length ? '<small>มีช่องว่าง ระบบจะเพิ่มท่าโดยไม่ลบท่าปัจจุบัน</small>' : ''}
      </div>` : ''}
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
let trainerBadgeRegion = null;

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
  trainerBadgeRegion = null;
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

function selectPokemonBadgeRegion(value) {
  trainerBadgeRegion = value === 'current' ? null : Number(value);
  renderPokemonTrainer(document.getElementById('gbaPanelTrainer'));
  document.getElementById('pk-badge-region')?.focus({ preventScroll: true });
}


let pokemonLeaderboardData = { status: 'idle', entries: [], myEntry: null, fetchedAt: 0, pending: null, autoShareReady: false };

function pokemonLeaderboardProgress(entry) {
  const region = BATTLE_REGIONS[entry.regionIdx] || BATTLE_REGIONS[0];
  const city = region.cities[Math.min(entry.cityIdx, region.cities.length - 1)];
  const stageNames = ['ป่าช่วง 1', 'ป่าช่วง 2', 'ป่าช่วง 3', 'Trainer', 'Gym'];
  const stage = entry.badges >= region.cities.length
    ? 'League ' + Math.min(entry.stageStep + 1, region.league.length)
    : (city?.name || region.name) + ' · ' + stageNames[Math.min(entry.stageStep, stageNames.length - 1)];
  return 'รอบ ' + entry.season + ' · ' + region.name + ' · ' + entry.badges + '/' + region.cities.length + ' badges · ' + stage + ' · แชมป์ลีก ' + entry.leagueWins;
}

function pokemonLeaderboardEntryMarkup(entry, isCurrent = false) {
  const avatarSlug = TRAINER_AVATARS.some(a => a.slug === entry.trainerAvatar) ? entry.trainerAvatar : 'red';
  const avatar = TRAINER_AVATARS.find(a => a.slug === avatarSlug) || TRAINER_AVATARS[0];
  const rank = Math.max(1, Number(entry.rank) || 1);
  const team = Array.from({ length: 6 }, (_, index) => {
    const mon = entry.party?.[index];
    if (!mon) return '<span class="pk-lb-mon is-empty" aria-label="ช่องทีมว่าง"><span>＋</span></span>';
    const id = Math.max(1, Math.min(1025, Number(mon.id) || 1));
    const dexName = _pokedexStatsDb?.[String(id)]?.n || ('#' + id);
    const title = dexName + ' Lv.' + mon.level + (mon.shiny ? ' · Shiny' : '');
    return '<span class="pk-lb-mon' + (mon.shiny ? ' is-shiny' : '') + '" title="' + escapeHtml(title) + '">' +
      '<img src="' + MINI_ICON(id) + '" data-fallback="' + MINI_FALLBACK(id) + '" onerror="this.onerror=null;this.src=this.dataset.fallback" alt="' + escapeHtml(dexName) + '" loading="lazy">' +
      '<small>Lv.' + Math.max(1, Math.min(100, Number(mon.level) || 1)) + (mon.shiny ? ' ✦' : '') + '</small></span>';
  }).join('');
  const rankLabel = rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : '#' + rank;
  return '<article class="pk-lb-row' + (isCurrent ? ' is-current' : '') + '">' +
    '<span class="pk-lb-rank rank-' + Math.min(rank, 4) + '">' + rankLabel + '</span>' +
    '<img class="pk-lb-avatar" src="' + TRAINER_SPRITE(avatarSlug) + '" alt="' + escapeHtml(avatar.name) + '" loading="lazy">' +
    '<div class="pk-lb-identity"><strong>' + escapeHtml(entry.trainerName || 'Trainer') + (isCurrent ? ' <small>คุณ</small>' : '') + '</strong>' +
    '<span>' + escapeHtml(pokemonLeaderboardProgress(entry)) + '</span></div>' +
    '<div class="pk-lb-team" aria-label="ทีม Pokémon 6 ช่อง">' + team + '</div></article>';
}

function renderPokemonLeaderboardPanel() {
  const list = document.getElementById('pk-leaderboard-rows');
  const statusEl = document.getElementById('pk-leaderboard-status');
  const countEl = document.getElementById('pk-leaderboard-count');
  if (!list) return;
  const data = pokemonLeaderboardData;
  const entries = Array.isArray(data.entries) ? data.entries : [];
  const shown = entries.map(entry => pokemonLeaderboardEntryMarkup(entry, entry.rank === data.myEntry?.rank));
  if (data.myEntry && !entries.some(entry => entry.rank === data.myEntry.rank)) {
    shown.push(pokemonLeaderboardEntryMarkup(data.myEntry, true));
  }
  list.innerHTML = shown.join('') || (data.status === 'error'
    ? '<p class="pk-empty">โหลด Leaderboard ไม่สำเร็จ · ลองเปิดหน้า Trainer ใหม่</p>'
    : data.status === 'loading'
      ? '<p class="pk-empty" role="status">กำลังโหลดอันดับ Trainer…</p>'
      : '<p class="pk-empty">ยังไม่มี Trainer เปิดแชร์อันดับ · คุณเริ่มเป็นคนแรกได้</p>');
  if (countEl) countEl.textContent = entries.length ? 'Top ' + entries.length : 'ยังไม่มีอันดับ';
  if (statusEl) {
    const cloudLogin = typeof pokemonCloudLogin === 'function' ? pokemonCloudLogin() : null;
    const cloudState = typeof pokemonCloud !== 'undefined' ? pokemonCloud : null;
    if (!cloudLogin) statusEl.textContent = 'แชร์โปรไฟล์อัตโนมัติเมื่อเข้าสู่ระบบ Pokémon Cloud';
    else if (!battleState.starterChosen) statusEl.textContent = 'เลือก Starter ก่อน แล้วชื่อ Trainer และทีมจะปรากฏบน Leaderboard';
    else if (!data.autoShareReady) statusEl.textContent = 'รออัปเดต Apps Script ให้รองรับการแชร์อัตโนมัติ';
    else if (cloudState?.status === 'saving') statusEl.textContent = 'กำลังบันทึกและแชร์โปรไฟล์ขึ้น Leaderboard…';
    else if (cloudState?.status === 'offline') statusEl.textContent = 'เชื่อมต่อ Cloud ไม่ได้ · โปรไฟล์จะถูกแชร์เมื่อซิงก์สำเร็จ';
    else if (cloudState?.status === 'choice') statusEl.textContent = 'มีเซฟ Cloud รอเลือกชุดข้อมูล · เลือกเซฟก่อนแชร์โปรไฟล์';
    else statusEl.textContent = 'การแชร์อัตโนมัติเปิดอยู่ · ชื่อ Trainer ความคืบหน้า และทีมจะแสดงต่อสาธารณะ';
    if (data.status === 'loading') statusEl.textContent += ' · กำลังโหลดอันดับ';
    else if (data.status === 'error') statusEl.textContent += ' · เชื่อมต่อ Leaderboard ไม่ได้';
  }
}

function refreshPokemonLeaderboard(force = false) {
  if (pokemonLeaderboardData.pending) return pokemonLeaderboardData.pending;
  if (!force && pokemonLeaderboardData.fetchedAt && Date.now() - pokemonLeaderboardData.fetchedAt < 60000) {
    renderPokemonLeaderboardPanel();
    return Promise.resolve(pokemonLeaderboardData);
  }
  if (typeof pokemonCloudLeaderboardGet !== 'function') {
    pokemonLeaderboardData.status = 'error';
    renderPokemonLeaderboardPanel();
    return Promise.resolve(pokemonLeaderboardData);
  }
  pokemonLeaderboardData.status = 'loading';
  renderPokemonLeaderboardPanel();
  pokemonLeaderboardData.pending = pokemonCloudLeaderboardGet().then(result => {
    if (!result?.ok || !Array.isArray(result.entries)) throw new Error('Leaderboard unavailable');
    pokemonLeaderboardData = {
      status: 'ready', entries: result.entries, myEntry: result.myEntry || null,
      fetchedAt: Date.now(), pending: null, autoShareReady: result.autoShare === true
    };
    renderPokemonLeaderboardPanel();
    return pokemonLeaderboardData;
  }).catch(() => {
    pokemonLeaderboardData = { ...pokemonLeaderboardData, status: 'error', fetchedAt: 0, pending: null };
    renderPokemonLeaderboardPanel();
    return pokemonLeaderboardData;
  });
  return pokemonLeaderboardData.pending;
}

window.addEventListener('pokemon-cloud-save', (event) => {
  pokemonLeaderboardData.fetchedAt = 0;
  const feedback = document.getElementById('pk-profile-save-status');
  if (feedback && event.detail?.leaderboardSynced === false) feedback.textContent = 'เซฟเกมแล้ว แต่ Leaderboard ยังซิงก์ไม่สำเร็จ';
  else if (feedback && event.detail?.leaderboardAutoShare) feedback.textContent = 'บันทึก Cloud และแชร์โปรไฟล์แล้ว';
  else if (feedback) feedback.textContent = 'เซฟ Cloud แล้ว · ต้องอัปเดต Apps Script ก่อนเปิดแชร์อัตโนมัติ';
  if (battleState.activeTab === 'trainer') refreshPokemonLeaderboard(true);
});

async function savePokemonTrainerProfile() {
  const nameInput = document.getElementById('pk-trainer-public-name');
  const saveButton = document.getElementById('pk-trainer-save-profile');
  const feedback = document.getElementById('pk-profile-save-status');
  const cleanName = String(nameInput?.value || '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  const name = Array.from(cleanName).slice(0, 24).join('');
  if (!name) {
    if (nameInput) {
      nameInput.setCustomValidity('กรุณาใส่ชื่อ Trainer');
      nameInput.reportValidity();
      nameInput.focus();
    }
    return;
  }
  nameInput?.setCustomValidity('');
  battleState.trainerName = name;
  saveBattleState();
  const heading = document.querySelector('.pk-trainer-main h4');
  if (heading) heading.textContent = name;
  renderPokemonLeaderboardPanel();

  if (!battleState.starterChosen) {
    if (feedback) feedback.textContent = 'เลือก Starter Pokémon ก่อน แล้วโปรไฟล์จึงจะแชร์ได้';
    return;
  }
  if (typeof pokemonCloudLogin !== 'function' || !pokemonCloudLogin()) {
    if (feedback) feedback.textContent = 'ชื่อบันทึกในเครื่องแล้ว · เข้าสู่ระบบ Pokémon Cloud เพื่อแชร์ออนไลน์';
    return;
  }
  if (typeof savePokemonCloudNow !== 'function') {
    if (feedback) feedback.textContent = 'ระบบ Cloud ยังโหลดไม่เสร็จ · ลองใหม่อีกครั้ง';
    return;
  }

  if (saveButton) saveButton.disabled = true;
  if (feedback) feedback.textContent = 'กำลังบันทึกและแชร์โปรไฟล์…';
  try {
    const result = await savePokemonCloudNow();
    if (result?.ok && result.leaderboardSynced !== false && result.leaderboardAutoShare === true) {
      if (feedback) feedback.textContent = 'แชร์โปรไฟล์แล้ว · กำลังโหลดอันดับของคุณ';
      await refreshPokemonLeaderboard(true);
      const rank = pokemonLeaderboardData.myEntry?.rank;
      if (feedback && rank) feedback.textContent = 'แชร์แล้ว · อันดับ #' + rank;
      else if (feedback && pokemonLeaderboardData.status === 'ready') feedback.textContent = 'แชร์โปรไฟล์แล้ว';
    } else if (result?.ok && feedback) {
      feedback.textContent = 'เซฟ Cloud แล้ว · ต้องอัปเดต Apps Script ก่อนเปิดแชร์อัตโนมัติ';
    } else if (feedback) {
      const messages = {
        loading: 'กำลังโหลดเซฟ Cloud · รอสักครู่แล้วกดบันทึกอีกครั้ง',
        saving: 'เซฟ Cloud กำลังบันทึก · รอสักครู่แล้วกดอีกครั้ง',
        conflict: 'มีเซฟ Cloud รอให้เลือกก่อน จึงแชร์โปรไฟล์ได้',
        sign_in: 'เข้าสู่ระบบ Pokémon Cloud ใหม่ก่อนแชร์โปรไฟล์',
        unavailable: 'บันทึก Cloud ไม่สำเร็จ · ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง'
      };
      feedback.textContent = messages[result?.code] || 'แชร์ไม่สำเร็จ · ' + (result?.code || 'ลองอีกครั้ง');
    }
  } catch (_) {
    if (feedback) feedback.textContent = 'แชร์ไม่สำเร็จ · ลองกดบันทึกอีกครั้ง';
  } finally {
    if (saveButton?.isConnected) saveButton.disabled = false;
  }
}

function renderPokemonTrainer(el) {
  const currentRegion = battleState.regionIdx % BATTLE_REGIONS.length;
  const region = BATTLE_REGIONS[currentRegion];
  const selectedRegion = BATTLE_REGIONS[trainerBadgeRegion] ? trainerBadgeRegion : currentRegion;
  const badgeRegion = BATTLE_REGIONS[selectedRegion];
  const regionsBehind = (currentRegion - selectedRegion + BATTLE_REGIONS.length) % BATTLE_REGIONS.length;
  const leagueCleared = regionsBehind > 0 && battleState.leagueWins >= regionsBehind;
  const earnedBadges = leagueCleared ? badgeRegion.cities.length : selectedRegion === currentRegion ? battleState.badges.length : 0;
  const avatar = TRAINER_AVATARS.find(a => a.slug === battleState.trainerAvatar) || TRAINER_AVATARS[0];
  const progress = battleState.achievements;
  const metrics = getPokemonAchievementMetrics();
  const achieved = ACHIEVEMENTS.filter(goal => Object.hasOwn(progress.earned, goal.id))
    .sort((a, b) => (progress.earned[b.id] || '').localeCompare(progress.earned[a.id] || ''));
  const visibleGoals = fullAchievementList ? ACHIEVEMENTS : achieved.slice(0, 3);
  const accuracy = progress.answers ? `${(100 * progress.right / progress.answers).toFixed(1)}%` : '—';
  const trainerName = battleState.trainerName || currentUser?.displayName || getTrainerUsername();
  const trainerLeagueMarkup = '<section class="pk-panel pk-trainer-leaderboard">' +
    pokemonSectionTitle('Trainer League', 'trophy', '<span class="pk-tag" id="pk-leaderboard-count">กำลังโหลด</span>') +
    '<div class="pk-lb-share"><label>ชื่อ Trainer <input id="pk-trainer-public-name" maxlength="24" autocomplete="nickname" value="' + escapeHtml(trainerName) + '"></label>' +
    '<p class="pk-lb-auto-share">แชร์ชื่อ Trainer ความคืบหน้า และทีมสูงสุด 6 ตัวอัตโนมัติเมื่อเซฟ Cloud</p>' +
    '<button id="pk-trainer-save-profile" type="button" class="pk-button pk-primary" onclick="savePokemonTrainerProfile()">บันทึกและแชร์ตอนนี้</button></div>' +
    '<p id="pk-profile-save-status" class="pk-lb-status" aria-live="polite"></p>' +
    '<p id="pk-leaderboard-status" class="pk-lb-status" aria-live="polite"></p><div id="pk-leaderboard-rows" class="pk-lb-list" aria-label="อันดับ Trainer"></div></section>';
  el.innerHTML = `<section class="pk-scene pk-profile">
    <div class="pk-profile-top">
      <section class="pk-panel pk-trainer-card">
        ${pokemonSectionTitle('Trainer Profile', 'trainer', '<button type="button" class="pk-button" onclick="switchGbaTab(\'fight\')">← กลับสนาม</button>')}
        <div class="pk-trainer-main">
          <div class="pk-pedestal"><img src="${TRAINER_SPRITE(avatar.slug)}" alt="${escapeHtml(avatar.name)}"></div>
          <div><h4>${escapeHtml(battleState.trainerName || currentUser?.displayName || getTrainerUsername())}</h4><span class="pk-tag">${region.name} Trainer</span>
            <p>${escapeHtml(getCurrentStageMeta().chip)}</p><p>ขีดจำกัด Lv.${getCurrentLevelCap()} · แชมป์ ${battleState.leagueWins} สมัย</p>
          </div>
        </div>
      </section>
      <section class="pk-panel pk-quick">
        ${pokemonSectionTitle('Quiz Stats', 'chart')}
        <dl><div><dt>${pokemonUiIcon('badge')} ตอบถูกสะสม</dt><dd>${battleState.totalCorrect}</dd></div><div><dt title="คำนวณจากคำตอบที่บันทึกใน Pokémon MODE ตั้งแต่อัปเดตนี้">${pokemonUiIcon('hit')} ความแม่นยำ</dt><dd>${accuracy}</dd></div><div><dt>${pokemonUiIcon('streak')} ตอบถูกรวดสูงสุด</dt><dd>${metrics.combo} ข้อ</dd></div></dl>
      </section>
    </div>
    <section class="pk-panel pk-badges">
      ${pokemonSectionTitle('Badge Collection', 'badge', `<div class="pk-badge-tools">
        <select id="pk-badge-region" aria-label="เลือกภูมิภาคเข็มกลัด" onchange="selectPokemonBadgeRegion(this.value)">
          <option value="current">ปัจจุบัน · ${region.name}</option>
          ${BATTLE_REGIONS.map((r, i) => `<option value="${i}"${trainerBadgeRegion === i ? ' selected' : ''}>${r.name}</option>`).join('')}
        </select><span class="pk-tag">${earnedBadges} / ${badgeRegion.cities.length}</span></div>`)}
      <div class="pk-badge-grid">${badgeRegion.cities.map(({ gym }, index) => {
        const earned = leagueCleared || (selectedRegion === currentRegion && battleState.badges.includes(gym.badge));
        return `<article class="${earned ? 'is-earned' : ''}" aria-label="${escapeHtml(gym.badge)} ${earned ? 'ได้รับแล้ว' : 'ยังไม่ได้รับ'}"><img class="pk-medal" src="images/gym_badges/${badgeRegion.name.toLowerCase()}-${index + 1}.webp" alt="" loading="lazy"><strong>${escapeHtml(gym.badge)}</strong><span>${escapeHtml(gym.leader)}</span></article>`;
      }).join('')}</div>
    </section>
    ${trainerLeagueMarkup}
    <div class="pk-profile-bottom">
      <div class="pk-profile-column">
        <section class="pk-panel">
          ${pokemonSectionTitle('Pokémon Team', 'pokemon', '<button type="button" class="pk-button" onclick="switchGbaTab(\'pokemon\')">ดูทีม</button>')}
          <div class="pk-trainer-team">${battleState.party.map(mon => `<div><img src="${MINI_ICON(mon.id)}" onerror="this.onerror=null;this.src='${MINI_FALLBACK(mon.id)}';" alt="${escapeHtml(mon.name)}"><strong>Lv.${mon.level}</strong>${pokemonMeter(mon.hp, mon.maxHp, '#11a86b', 'HP')}</div>`).join('')}</div>
        </section>
        <section class="pk-panel pk-achievements">
          ${pokemonSectionTitle('Achievements', 'trophy', `<button type="button" id="pk-achievement-toggle" class="pk-button" aria-expanded="${fullAchievementList}" aria-controls="pk-achievement-list" onclick="togglePokemonAchievementList()">${fullAchievementList ? 'แสดงล่าสุด' : 'ดูทั้งหมด'} · ${achieved.length}/${ACHIEVEMENTS.length}</button>`)}
          <div id="pk-achievement-list">${visibleGoals.length ? visibleGoals.map((goal, index) => {
            const earned = Object.hasOwn(progress.earned, goal.id);
            const date = progress.earned[goal.id];
            const recent = date && Date.now() - Date.parse(date) < 7 * 86400000;
            const showHeading = fullAchievementList && visibleGoals[index - 1]?.group !== goal.group;
            return `${showHeading ? `<h4 class="pk-achievement-group">${goal.group}</h4>` : ''}<article class="pk-achievement${earned ? ' is-earned' : ''}">${pokemonMenuIcon(goal.icon)}<div><strong>${goal.title}</strong><p>${goal.description}</p></div>
              <small>${earned ? (date ? `<time datetime="${escapeHtml(date)}">${new Date(date).toLocaleDateString('th-TH', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric' })}</time>` : 'สำเร็จแล้ว · ไม่มีวันที่บันทึก') : `${metrics[goal.metric]} / ${goal.target}`}${recent ? '<span class="pk-new">ใหม่</span>' : ''}</small></article>`;
          }).join('') : '<p class="pk-empty">เริ่มตอบคำถามและออกสำรวจเพื่อปลดล็อกความสำเร็จ</p>'}</div>
        </section>
      </div>
      <div class="pk-profile-column">
        <section class="pk-panel pk-quick">
          ${pokemonSectionTitle('Quick Info', 'dex')}
          <dl><div><dt>${pokemonUiIcon('dex')} Pokédex</dt><dd>${metrics.dex}/1,025</dd></div><div><dt>${pokemonUiIcon('pokemon')} เคยพบ</dt><dd>${metrics.seen}</dd></div><div><dt>${pokemonUiIcon('coin')} เงิน</dt><dd>₽${battleState.money.toLocaleString('th-TH')}</dd></div></dl>
          <button type="button" class="pk-button" onclick="openBattlePokedexModal()">เปิด Pokédex</button>
        </section>
        <section class="pk-panel">
          ${pokemonSectionTitle('เซฟข้ามเครื่อง', 'dex')}
          <div id="pokemonCloudStatus" class="pk-cloud-status" aria-live="polite">${pokemonCloudPanelContent()}</div>
        </section>
        <section class="pk-panel pk-settings">
          ${pokemonSectionTitle('ตั้งค่าเกม', 'settings')}
          <div><span>เสียงเอฟเฟกต์</span><button type="button" class="pk-button" aria-pressed="${!battleState.muted}" onclick="toggleBattleMute()">${battleState.muted ? 'ปิด' : 'เปิด'}</button></div>
          <div><span>เพลงประกอบ</span><button type="button" class="pk-button" aria-pressed="${battleState.bgmEnabled}" onclick="toggleBattleBgm()">${battleState.bgmEnabled ? 'เปิด' : 'ปิด'}</button></div>
          <div><span>คัตซีนยิม</span><button type="button" class="pk-button" aria-pressed="${!battleState.skipCutscenes}" onclick="toggleBattleCutscenes()">${battleState.skipCutscenes ? 'ปิด' : 'เปิด'}</button></div>
          <label>เลือกเพลง <select onchange="setBattleBgmTrackMode(this.value)"><option value="auto">อัตโนมัติตามฉาก</option>${Object.entries(BATTLE_BGM_TRACKS).map(([key, track]) => `<option value="${key}"${battleState.bgmTrackMode === key ? ' selected' : ''}>${track.label}</option>`).join('')}</select></label>
          <div><button type="button" class="pk-button pk-danger" onclick="resetBattleAccountSave()">เริ่มเล่นใหม่</button></div>
        </section>
      </div>
    </div>
  </section>`;
  refreshPokemonLeaderboard();
}

const POKEDEX_GEN_RANGES = {
  1: [1, 151], 2: [152, 251], 3: [252, 386], 4: [387, 493], 5: [494, 649],
  6: [650, 721], 7: [722, 809], 8: [810, 905], 9: [906, 1025]
};
const POKEDEX_BATCH_SIZE = 24;
const pokemonDexPalette = {
  Normal: '#d2dcdc', Fighting: '#fac9b2', Flying: '#d3e7ff', Poison: '#e6d0ff',
  Ground: '#f1d4ae', Rock: '#e8dbb7', Bug: '#d9eab2', Ghost: '#dcd3fb',
  Steel: '#cedfee', Fire: '#ffcda7', Water: '#bce2ff', Grass: '#c1ebc2',
  Electric: '#ffea9f', Psychic: '#f8c8e0', Ice: '#c1f1f5', Dragon: '#c5ccfa',
  Dark: '#d3c9df', Fairy: '#f8cde2'
};
const pokemonDex = {
  filter: 'all', gen: 'all', results: [], rendered: 0, selectedId: null,
  scrollTop: 0, trigger: null, paging: null, sprites: null
};

function openBattlePokedexModal() {
  const dialog = document.getElementById('battlePokedexModal');
  if (!dialog || dialog.open) return;
  pokemonDex.trigger = document.activeElement;
  dialog.showModal();
  buildPokemonDexObservers();
  renderPokedexGrid();
  document.getElementById('pkDexClose').focus({ preventScroll: true });
}

function closeBattlePokedexModal() {
  document.getElementById('battlePokedexModal')?.close();
}

function finishPokemonDexClose() {
  pokemonDex.paging?.disconnect();
  pokemonDex.sprites?.disconnect();
  document.getElementById('battlePokedexGrid').replaceChildren();
  document.getElementById('pkDexDetail').replaceChildren();
  document.getElementById('pkDexDetail').hidden = true;
  document.getElementById('pkDexList').hidden = false;
  pokemonDex.selectedId = null;
  if (pokemonDex.trigger?.isConnected) pokemonDex.trigger.focus({ preventScroll: true });
  pokemonDex.trigger = null;
}

function setPokedexFilter(filter) {
  pokemonDex.filter = filter;
  renderPokedexGrid();
}

function setPokedexGenFilter(gen) {
  pokemonDex.gen = gen;
  renderPokedexGrid();
}

function getPokemonDexEntry(id) {
  const data = _pokedexStatsDb?.[id];
  const caught = battleState.caughtMap[id];
  const seen = battleState.seenMap[id];
  const types = data?.t?.length ? data.t : [caught?.type || seen?.type || 'Normal'];
  return {
    id, data, types, status: caught ? 'caught' : seen ? 'seen' : 'unknown',
    name: caught || seen ? data?.n || caught?.name || seen?.name || `#${id}` : 'ยังไม่พบ'
  };
}

function renderPokedexGrid() {
  const dialog = document.getElementById('battlePokedexModal');
  if (!dialog?.open) return;
  const seenCount = new Set([...Object.keys(battleState.seenMap), ...Object.keys(battleState.caughtMap)]).size;
  document.getElementById('battlePokedexSummary').textContent = `เคยพบ ${seenCount} · จับแล้ว ${Object.keys(battleState.caughtMap).length} / 1,025`;
  for (const filter of ['all', 'seen', 'caught']) {
    document.getElementById(`pdxFilter${capWord(filter)}`).setAttribute('aria-pressed', String(filter === pokemonDex.filter));
  }
  const query = document.getElementById('pdxSearchInput').value.trim().toLowerCase().replace(/^#/, '');
  const [first, last] = POKEDEX_GEN_RANGES[pokemonDex.gen] || [1, 1025];
  pokemonDex.results = [];
  for (let id = first; id <= last; id++) {
    const entry = getPokemonDexEntry(id);
    if (pokemonDex.filter === 'caught' && entry.status !== 'caught') continue;
    if (pokemonDex.filter === 'seen' && entry.status === 'unknown') continue;
    const matchesName = entry.status !== 'unknown' && entry.name.toLowerCase().includes(query);
    if (query && !String(id).includes(query) && !String(id).padStart(4, '0').includes(query) && !matchesName) continue;
    pokemonDex.results.push(entry);
  }
  pokemonDex.rendered = 0;
  pokemonDex.sprites?.disconnect();
  pokemonDex.paging?.disconnect();
  const grid = document.getElementById('battlePokedexGrid');
  grid.replaceChildren();
  document.getElementById('pkDexScroll').scrollTop = 0;
  if (!pokemonDex.results.length) grid.innerHTML = '<p class="pk-dex-empty">ไม่พบโปเกมอนตามตัวกรองนี้</p>';
  appendPokemonDexEntries();
  pokemonDex.paging?.observe(document.getElementById('pkDexSentinel'));
}

function buildPokemonDexObservers() {
  if (!('IntersectionObserver' in window)) return;
  const root = document.getElementById('pkDexScroll');
  pokemonDex.paging = new IntersectionObserver(items => {
    if (items.some(item => item.isIntersecting)) appendPokemonDexEntries();
  }, { root, rootMargin: '0px 0px 120px' });
  pokemonDex.sprites = new IntersectionObserver(items => {
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const { target, isIntersecting } of items) {
      target.classList.toggle('is-visible', isIntersecting);
      const animated = target.querySelector('.pk-dex-animated');
      if (!animate || !animated) continue;
      if (isIntersecting && !animated.hasAttribute('src')) {
        setPokemonSpriteWithFallback(animated, Number(target.dataset.dexEntry), false, false);
      } else if (!isIntersecting && animated.hasAttribute('src')) {
        animated.onerror = null;
        animated.removeAttribute('src');
        animated.removeAttribute('data-loaded-id');
        animated.hidden = true;
      }
    }
  }, { root });
}

function appendPokemonDexEntries() {
  const grid = document.getElementById('battlePokedexGrid');
  const batch = pokemonDex.results.slice(pokemonDex.rendered, pokemonDex.rendered + POKEDEX_BATCH_SIZE);
  const template = document.createElement('template');
  template.innerHTML = batch.map(({ id, name, status, types }) => {
    const isCaught = status === 'caught';
    const tag = isCaught ? 'button' : 'article';
    const button = isCaught ? ` type="button" onclick="openPokemonDexEntry(${id})"` : '';
    const color = status !== 'unknown' ? (pokemonDexPalette[types[0]] || pokemonDexPalette.Normal) : '#e0e8f3';
    return `<${tag}${button} class="pk-dex-card is-${status}" id="pkDexEntry-${id}" data-dex-entry="${id}">
      <span class="pk-dex-art" style="--pk-dex-color:${color}">
        <span class="pk-dex-number">#${String(id).padStart(4, '0')}</span>
        <img src="${MINI_FALLBACK(id)}" alt="" loading="lazy" decoding="async">
        ${isCaught ? '<img class="pk-dex-animated" alt="" hidden onload="this.hidden=false">' : ''}
      </span>
      <span class="pk-dex-card-info"><strong>${escapeHtml(name)}</strong>
        <span>${isCaught ? types.map(type => typeIconMarkup(type)).join(' ') : status === 'seen' ? 'เคยเจอ' : '???'}</span>
      </span>
    </${tag}>`;
  }).join('');
  const newCards = Array.from(template.content.children);
  grid.append(template.content);
  newCards.forEach(card => pokemonDex.sprites?.observe(card));
  pokemonDex.rendered += batch.length;
  document.getElementById('pkDexSentinel').hidden = pokemonDex.rendered >= pokemonDex.results.length;
}

function openPokemonDexEntry(id) {
  if (!battleState.caughtMap[id]) return;
  pokemonDex.selectedId = id;
  pokemonDex.scrollTop = document.getElementById('pkDexScroll').scrollTop;
  document.getElementById('pkDexList').hidden = true;
  document.getElementById('pkDexDetail').hidden = false;
  renderPokemonDexEntry('about');
  document.getElementById('pkDexBack').focus();
}

function backToPokemonDexList() {
  const id = pokemonDex.selectedId;
  pokemonDex.selectedId = null;
  const detail = document.getElementById('pkDexDetail');
  detail.hidden = true;
  detail.replaceChildren();
  document.getElementById('pkDexList').hidden = false;
  document.getElementById('pkDexScroll').scrollTop = pokemonDex.scrollTop;
  document.getElementById(`pkDexEntry-${id}`)?.focus({ preventScroll: true });
}

function renderPokemonDexEntry(tab, restoreFocus = false) {
  const entry = getPokemonDexEntry(pokemonDex.selectedId);
  if (entry.status !== 'caught') return;
  const { id, name, data, types } = entry;
  const member = [...battleState.party, ...battleState.pcBox].find(mon => mon.id === id);
  let content;
  if (tab === 'stats') {
    const labels = ['HP', 'ATK', 'DEF', 'Sp. Atk', 'Sp. Def', 'SPD'];
    content = data?.s?.length ? `<div class="pk-stat-grid">${labels.map((label, index) => `<div><span>${label}</span><strong>${data.s[index]}</strong>${pokemonMeter(data.s[index], 255, '#377ce3', label)}</div>`).join('')}</div>` : '<p>ยังไม่มีข้อมูลค่าสถานะ</p>';
  } else if (tab === 'moves') {
    const moves = member?.moves?.length ? member.moves.map(move => [move.name, move.type]) : (_pokeMovesCache[id] || []).slice(0, 12).map(move => [move.name, null]);
    content = moves.length ? `<ul class="pk-dex-moves">${moves.map(([move, type]) => `<li>${type ? typeIconMarkup(type) : ''} ${escapeHtml(move)}</li>`).join('')}</ul>` : '<p>ยังไม่มีข้อมูลท่าของตัวนี้ในสมุด</p>';
  } else {
    const gen = Object.keys(POKEDEX_GEN_RANGES).find(key => id >= POKEDEX_GEN_RANGES[key][0] && id <= POKEDEX_GEN_RANGES[key][1]);
    content = `<dl class="pk-dex-about"><div><dt>สถานะ</dt><dd>จับแล้ว</dd></div><div><dt>ภูมิภาคแรกที่พบ</dt><dd>${BATTLE_REGIONS[Number(gen) - 1]?.name || '—'}</dd></div><div><dt>ธาตุ</dt><dd>${types.map(type => typeIconMarkup(type)).join(' ')}</dd></div></dl>`;
  }
  const detail = document.getElementById('pkDexDetail');
  detail.innerHTML = `
    <button type="button" class="pk-button" id="pkDexBack" onclick="backToPokemonDexList()">← กลับหน้ารายการ</button>
    <div class="pk-dex-art pk-dex-hero" style="--pk-dex-color:${pokemonDexPalette[types[0]] || pokemonDexPalette.Normal}">
      <span class="pk-dex-number">#${String(id).padStart(4, '0')}</span><img id="pkDexHeroSprite" src="${MINI_FALLBACK(id)}" alt="${escapeHtml(name)}">
    </div>
    <h3>${escapeHtml(name)}</h3>
    <div class="pk-dex-filter-choice" aria-label="ข้อมูลโปเกมอน">${[['about', 'ข้อมูล'], ['stats', 'ค่าสถานะ'], ['moves', 'ท่า']].map(([key, label]) => `<button type="button" id="pkDexTab-${key}" class="pk-button" aria-pressed="${key === tab}" onclick="renderPokemonDexEntry('${key}', true)">${label}</button>`).join('')}</div>
    <div class="pk-dex-entry-data">${content}</div>`;
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setPokemonSpriteWithFallback(document.getElementById('pkDexHeroSprite'), id, false, !!member?.isShiny);
  }
  if (restoreFocus) document.getElementById(`pkDexTab-${tab}`).focus({ preventScroll: true });
}
