/* Evolution routes curated against the Complete Pokédex Dataset; see POKEMON_EVOLUTION_ATTRIBUTION.md. */
const POKEMON_BOND_MAX = 255;
const POKEMON_BOND_GAIN = { correct: 1, victory: 2, sharedVictory: 1, level: 3 };

const BATTLE_EVOLUTION_STONES = [
  { id: 'fireStone', name: 'Fire Stone', slug: 'fire-stone', price: 1200, type: 'Fire', routes: [
    [37, 38, 'Ninetales'], [58, 59, 'Arcanine'], [133, 136, 'Flareon'],
    [513, 514, 'Simisear'], [951, 952, 'Scovillain', 'Grass']
  ] },
  { id: 'waterStone', name: 'Water Stone', slug: 'water-stone', price: 1200, type: 'Water', routes: [
    [61, 62, 'Poliwrath'], [90, 91, 'Cloyster'], [120, 121, 'Starmie'],
    [133, 134, 'Vaporeon'], [271, 272, 'Ludicolo'], [515, 516, 'Simipour']
  ] },
  { id: 'thunderStone', name: 'Thunder Stone', slug: 'thunder-stone', price: 1200, type: 'Electric', routes: [
    [25, 26, 'Raichu'], [82, 462, 'Magnezone'], [133, 135, 'Jolteon'],
    [299, 476, 'Probopass', 'Rock'], [603, 604, 'Eelektross'], [737, 738, 'Vikavolt', 'Bug'],
    [938, 939, 'Bellibolt']
  ] },
  { id: 'leafStone', name: 'Leaf Stone', slug: 'leaf-stone', price: 1200, type: 'Grass', routes: [
    [44, 45, 'Vileplume'], [70, 71, 'Victreebel'], [102, 103, 'Exeggutor'],
    [133, 470, 'Leafeon'], [274, 275, 'Shiftry'], [511, 512, 'Simisage']
  ] },
  { id: 'moonStone', name: 'Moon Stone', slug: 'moon-stone', price: 1500, routes: [
    [30, 31, 'Nidoqueen'], [33, 34, 'Nidoking'], [35, 36, 'Clefable'],
    [39, 40, 'Wigglytuff'], [300, 301, 'Delcatty'], [517, 518, 'Musharna']
  ] },
  { id: 'sunStone', name: 'Sun Stone', slug: 'sun-stone', price: 1500, routes: [
    [44, 182, 'Bellossom'], [191, 192, 'Sunflora'], [546, 547, 'Whimsicott'],
    [548, 549, 'Lilligant'], [694, 695, 'Heliolisk']
  ] },
  { id: 'shinyStone', name: 'Shiny Stone', slug: 'shiny-stone', price: 1800, routes: [
    [176, 468, 'Togekiss'], [315, 407, 'Roserade'], [572, 573, 'Cinccino'], [670, 671, 'Florges']
  ] },
  { id: 'duskStone', name: 'Dusk Stone', slug: 'dusk-stone', price: 1800, routes: [
    [198, 430, 'Honchkrow'], [200, 429, 'Mismagius'], [608, 609, 'Chandelure'], [680, 681, 'Aegislash']
  ] },
  { id: 'dawnStone', name: 'Dawn Stone', slug: 'dawn-stone', price: 1800, routes: [
    [281, 475, 'Gallade', 'Psychic', 'male'], [361, 478, 'Froslass', 'Ice', 'female']
  ] },
  { id: 'iceStone', name: 'Ice Stone', slug: 'ice-stone', price: 1500, type: 'Ice', routes: [
    [133, 471, 'Glaceon'], [739, 740, 'Crabominable', 'Fighting'], [974, 975, 'Cetitan']
  ] }
];

// All other stone routes keep the familiar primary type, or are read from the Pokédex on evolution.
const POKEMON_EVOLUTION_RULES = new Map();
const POKEMON_EVOLUTION_ITEMS = new Set(BATTLE_EVOLUTION_STONES.map(stone => stone.id));
const EVOLUTION_STONE_CATALOG = BATTLE_EVOLUTION_STONES.map(({ id, name, slug, price }) => ({
  id, name, slug, price, evolution: true, desc: 'ใช้วิวัฒนาการโปเกมอนที่เข้ากันได้'
}));

function addPokemonEvolutionRule(fromId, rule) {
  if (!POKEMON_EVOLUTION_RULES.has(fromId)) POKEMON_EVOLUTION_RULES.set(fromId, []);
  POKEMON_EVOLUTION_RULES.get(fromId).push(rule);
}

for (const stone of BATTLE_EVOLUTION_STONES) {
  for (const [fromId, toId, toName, toType, gender] of stone.routes) {
    addPokemonEvolutionRule(fromId, {
      toId, toName, toType: toType || stone.type,
      gender, itemId: stone.id, condition: 'ใช้ ' + stone.name
    });
  }
}

const BATTLE_FRIENDSHIP_ROUTES = [
  [172, 25, 'Pikachu', 220], [173, 35, 'Clefairy', 160], [174, 39, 'Jigglypuff', 160],
  [42, 169, 'Crobat', 160], [113, 242, 'Blissey', 160], [175, 176, 'Togetic', 160],
  [298, 183, 'Marill', 160, { toType: 'Water' }], [406, 315, 'Roselia', 160, { time: 'day' }],
  [433, 358, 'Chimecho', 220, { time: 'night' }], [427, 428, 'Lopunny', 160],
  [446, 143, 'Snorlax', 160], [447, 448, 'Lucario', 160, { time: 'day' }],
  [527, 528, 'Swoobat', 160], [541, 542, 'Leavanny', 220], [772, 773, 'Silvally', 160],
  [872, 873, 'Frosmoth', 160, { time: 'night' }],
  [133, 700, 'Sylveon', 160, { fairyMove: true, toType: 'Fairy' }],
  [133, 196, 'Espeon', 160, { time: 'day', fairyMove: false, toType: 'Psychic' }],
  [133, 197, 'Umbreon', 160, { time: 'night', fairyMove: false, toType: 'Dark' }]
];

for (const [fromId, toId, toName, minBond, conditions] of BATTLE_FRIENDSHIP_ROUTES) {
  const time = conditions?.time === 'day' ? 'ช่วงกลางวัน' : conditions?.time === 'night' ? 'ช่วงกลางคืน' : '';
  const fairyMove = conditions?.fairyMove === true ? 'มีท่าธาตุ Fairy' : conditions?.fairyMove === false ? 'ไม่มีท่าธาตุ Fairy' : '';
  const condition = ['เลเวลอัป', 'Bond ' + minBond + '+', time, fairyMove].filter(Boolean).join(' · ');
  addPokemonEvolutionRule(fromId, { toId, toName, minBond, condition, ...conditions });
}
addPokemonEvolutionRule(281, { toId: 282, toName: 'Gardevoir', minLevel: 30, condition: 'เลเวล 30' });
addPokemonEvolutionRule(361, { toId: 362, toName: 'Glalie', minLevel: 42, condition: 'เลเวล 42' });
addPokemonEvolutionRule(54, { toId: 55, toName: 'Golduck', minLevel: 33, condition: 'เลเวล 33' });
addPokemonEvolutionRule(52, { toId: 53, toName: 'Persian', minLevel: 28, condition: 'เลเวล 28' });
addPokemonEvolutionRule(744, { toId: 745, toName: 'Lycanroc (Midday)', minLevel: 25, time: 'day', condition: 'เลเวล 25 · กลางวัน' });
addPokemonEvolutionRule(744, {
  toId: 745, toName: 'Lycanroc (Midnight)', minLevel: 25, time: 'night', condition: 'เลเวล 25 · กลางคืน',
  formData: { name: 'Midnight Lycanroc', pokemonId: 10126, types: ['Rock'], stats: [85, 115, 75, 55, 75, 82], ability: 'Keen Eye', category: 'alternate' }
});
addPokemonEvolutionRule(744, {
  toId: 745, toName: 'Lycanroc (Dusk)', minLevel: 25, time: 'dusk', requiresAbility: 'OwnTempo', condition: 'เลเวล 25 · ช่วงพลบค่ำ · Ability Own Tempo',
  formData: { name: 'Dusk Lycanroc', pokemonId: 10152, types: ['Rock'], stats: [75, 117, 65, 55, 65, 110], ability: 'Tough Claws', category: 'alternate' }
});

function getPokemonBond(mon) {
  const value = Number(mon?.friendship);
  return Number.isFinite(value) ? Math.max(0, Math.min(POKEMON_BOND_MAX, Math.round(value))) : 0;
}

function increasePokemonBond(mon, amount) {
  const gain = mon.heldItem === 'sootheBell' ? Math.ceil(amount * 1.5) : amount;
  mon.friendship = Math.min(POKEMON_BOND_MAX, getPokemonBond(mon) + gain);
}

function getEvolutionRulesForMon(mon) {
  return POKEMON_EVOLUTION_RULES.get(Number(mon?.id)) || [];
}

function getEvolutionRuleStatus(mon, rule) {
  const hour = new Date().getHours();
  const isNight = hour >= 18 || hour < 6;
  const isDusk = hour >= 17 && hour < 18;
  const isDay = !isNight && !isDusk;
  if (rule.time === 'day' && !isDay) return { eligible: false, label: 'รอกลางวัน' };
  if (rule.time === 'night' && !isNight) return { eligible: false, label: 'รอกลางคืน' };
  if (rule.time === 'dusk' && !isDusk) return { eligible: false, label: 'รอช่วงพลบค่ำ' };
  if (rule.requiresAbility && mon.ability !== rule.requiresAbility) return { eligible: false, label: 'ต้องมี Ability ' + rule.requiresAbility };
  if (rule.gender && mon.gender !== rule.gender) {
    return { eligible: false, label: rule.gender === 'male' ? 'ต้องเป็นเพศผู้' : 'ต้องเป็นเพศเมีย' };
  }
  if (rule.minLevel && mon.level < rule.minLevel) {
    return { eligible: false, label: 'ต้องถึง Lv.' + rule.minLevel };
  }
  if (rule.minBond != null) {
    if (getPokemonBond(mon) < rule.minBond) return { eligible: false, label: 'Bond ยังไม่ถึง ' + rule.minBond };
    const knowsFairyMove = (mon.moves || []).some(move => move.type === 'Fairy');
    if (rule.fairyMove === true && !knowsFairyMove) return { eligible: false, label: 'ต้องมีท่าธาตุ Fairy' };
    if (rule.fairyMove === false && knowsFairyMove) return { eligible: false, label: 'ท่าธาตุ Fairy จะนำไปสู่ Sylveon' };
  }
  return { eligible: true, label: rule.itemId ? 'ใช้หินได้' : rule.minBond != null ? 'พร้อมเมื่อเลเวลอัป' : 'ถึงเงื่อนไขแล้ว' };
}

function getEvolutionItemTargets(itemId) {
  return battleState.party.flatMap((mon, partyIdx) => getEvolutionRulesForMon(mon)
    .filter(rule => rule.itemId === itemId && getEvolutionRuleStatus(mon, rule).eligible)
    .map(rule => ({ mon, partyIdx, rule })));
}

function useEvolutionItemForParty(partyIdx, itemId) {
  if (!POKEMON_EVOLUTION_ITEMS.has(itemId) || !(Number(battleState.bag[itemId]) > 0) || _pendingEvolution || _battleCatchInProgress) return;
  const match = getEvolutionItemTargets(itemId).find(entry => entry.partyIdx === partyIdx);
  if (!match) {
    setBattleDialog('โปเกมอนที่เลือกใช้หินนี้ไม่ได้');
    return;
  }
  const stone = EVOLUTION_STONE_CATALOG.find(item => item.id === itemId);
  showEvolutionPrompt(partyIdx, match.mon, {
    id: match.rule.toId, name: match.rule.toName, type: match.rule.toType,
    rule: match.rule, itemId, itemName: stone.name
  });
}
