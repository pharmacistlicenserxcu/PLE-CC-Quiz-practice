
const towerStore_={choiceBand:75,leftovers:75,focusSash:60,fireStone:50,waterStone:50,thunderStone:50,leafStone:50,moonStone:50};
function arenaId_(owner){
  return pokemonCloudMac_(PropertiesService.getScriptProperties().getProperty('POKEMON_CLOUD_SECRET'),'tower:'+owner).slice(0,22);
}
function arenaParty_(party,flat,limit,db){
  const legal=new Set('oranBerry sitrusBerry leftovers focusSash sootheBell lifeOrb choiceBand choiceSpecs shellBell amuletCoin luckyEgg scopeLens'.split(' '));
  return (Array.isArray(party)?party:[]).slice(0,limit).filter(m=>Number.isInteger(m?.id)&&db.stats[m.id]).map(m=>{
    const lv=flat?50:Math.min(100,Math.max(1,Math.floor(+m.level||1)));
    const [types,base]=db.stats[m.id];
    const [hp,atk,def,spa,spd,speed]=base.map((n,i)=>Math.floor((2*n+31)*lv/100)+(i?5:lv+10));
    const moves=(Array.isArray(m.moves)?m.moves:[]).slice(0,4).map(mv=>{
      const name=String(mv?.name||mv).slice(0,32);
      const known=db.moves.find(a=>a[0]===name);
      if(known)return known;
      if(!/^[a-zA-Z][a-zA-Z .'-]{0,30}$/.test(name)||!Object.hasOwnProperty.call(db.types,mv?.type))return null;
      // Additional learned moves use bounded tournament power, never a client stat.
      return [name,mv.type,mv.power>0?35:0,mv.power>0?'dmg':'buff',''];
    }).filter(Boolean);
    if(!moves.length)moves.push(db.moves[0]);
    return {id:m.id,lv,shiny:!!m.isShiny,item:legal.has(m.heldItem)?m.heldItem:'',types,hp,max:hp,atk,def,spa,spd,speed,moves};
  });
}
function towerEffect_(type,defender,chart){
  const c=chart[type];
  return defender.types.reduce((n,t)=>n*(c.immune.includes(t)?0:c.strong.includes(t)?2:c.weak.includes(t)?.5:1),1);
}
function towerGhost_(r,chart){
  const [player,bot]=r.sides,enemy=player.team[player.slot],mon=bot.team[bot.slot];
  const risk=m=>Math.max(...enemy.moves.map(v=>v[2]?towerEffect_(v[1],m,chart):0));
  const best=bot.team.map((m,i)=>({i,risk:risk(m),hp:m.hp})).filter(v=>v.hp>0).sort((a,b)=>a.risk-b.risk)[0];
  const swap=risk(mon)>=2&&best.risk<risk(mon)&&!bot.justSwitched;
  const score=m=>m[2]*towerEffect_(m[1],enemy,chart)*(mon.types.includes(m[1])?1.5:1);
  const move=mon.moves.reduce((a,v,i)=>score(v)>score(mon.moves[a])?i:a,0);
  return {move,swap:swap?best.i:-1,ok:Math.random()<Math.min(.9,.61+(bot.elo-1000)/2000),sec:7+Math.random()*28};
}
function towerTurn_(r,chart){
  const sides=r.sides, turn=r.turn, actions=r.actions.map(a=>a||{swap:-1,move:0,ok:false,sec:45,timeout:true});
  const log={turn,correct:actions.map(a=>a.ok),notes:[],quick:false,strong:false,answer:r.deck[turn-1][1]};
  sides.forEach((s,i)=>{
    const a=actions[i];
    s.missed=a.timeout?(s.missed||0)+1:0;
    s.justSwitched=a.swap>=0;
    if(s.justSwitched){s.slot=a.swap;log.notes.push(s.name+' สลับตัว'+(a.ok?'':' · เกราะลดลง'))}
  });
  const mons=sides.map(s=>s.team[s.slot]);
  const speed=i=>mons[i].speed*(mons[i].status==='PAR'?.5:1)+Math.max(0,30-actions[i].sec)*2;
  const first=actions[0].ok!==actions[1].ok?(actions[0].ok?0:1):speed(0)===speed(1)?turn%2:speed(0)>speed(1)?0:1;
  if(actions.every(a=>!a.ok)){
    mons.forEach(m=>m.hp=Math.max(0,m.hp-Math.ceil(m.max*.1)));
    log.notes.push('พลาดทั้งคู่ · เสีย HP 10%');
  }else for(const i of [first,1-first]){
    const a=actions[i],m=mons[i],foe=mons[1-i],def=actions[1-i];
    if(a.swap>=0||!a.ok||!m.hp||!foe.hp)continue;
    const [name,type,power,kind,status]=m.moves[a.move];
    if(m.status==='SLP'){m.status='';log.notes.push(sides[i].name+' หลับ');continue}
    if(!power){
      if(status)foe.status=status;
      else if(kind==='heal')m.hp=Math.min(m.max,m.hp+Math.ceil(m.max/3));
      else m.boost=true;
      log.notes.push(sides[i].name+' · '+name);continue;
    }
    const eff=towerEffect_(type,foe,chart);
    const special=['Fire','Water','Grass','Electric','Ice','Psychic','Dark','Dragon','Fairy'].includes(type);
    const attack=special?m.spa:m.atk, defense=special?foe.spd:foe.def;
    const bonus=m.item===(special?'choiceSpecs':'choiceBand')?1.5:m.item==='lifeOrb'?1.3:1;
    const quick=a.sec<=12;
    const raw=((2*m.lv/5+2)*power*2*attack/defense/50+2)*eff*bonus*(m.types.includes(type)?1.5:1)*(quick?1.5:1)*(m.boost?1.5:1)*(def.swap>=0&&!def.ok?1.5:1)*(m.status==='BRN'?.8:1);
    let hit=eff?Math.max(1,Math.floor(raw)):0;
    if(foe.item==='focusSash'&&foe.hp===foe.max&&hit>=foe.hp){hit=foe.hp-1;foe.item=''}
    hit=Math.min(foe.hp,hit);foe.hp-=hit;m.boost=false;
    if(m.item==='shellBell')m.hp=Math.min(m.max,m.hp+Math.floor(hit/8));
    if(m.item==='lifeOrb'&&hit)m.hp=Math.max(0,m.hp-Math.ceil(m.max/10));
    log.quick=log.quick||quick&&hit>0;log.strong=log.strong||eff>1;
    log.notes.push(sides[i].name+' · '+name+' −'+hit+' HP'+(eff!==1?' ×'+eff:''));
  }
  mons.forEach((m,i)=>{
    if(m.hp&&['BRN','PSN'].includes(m.status))m.hp=Math.max(0,m.hp-Math.ceil(m.max*.08));
    if(m.hp&&m.item==='leftovers')m.hp=Math.min(m.max,m.hp+Math.ceil(m.max/16));
    if(m.hp&&m.hp<=m.max/2&&['oranBerry','sitrusBerry'].includes(m.item)){m.hp=Math.min(m.max,m.hp+Math.ceil(m.max/4));m.item=''}
    if(!m.hp)sides[i].slot=Math.max(0,sides[i].team.findIndex(p=>p.hp>0));
  });
  r.last=log;r.actions=[null,null];r.turn++;
  const remaining=sides.map(s=>s.missed>=2?0:s.team.reduce((n,m)=>n+m.hp/m.max,0));
  if(remaining.includes(0)||turn>=r.deck.length){
    r.status='finished';r.winner=remaining[0]===remaining[1]?-1:remaining[0]>remaining[1]?0:1;
    if(sides.some(s=>s.missed>=2))r.forfeit=true;
  }else r.start=Date.now()+2400;
}

