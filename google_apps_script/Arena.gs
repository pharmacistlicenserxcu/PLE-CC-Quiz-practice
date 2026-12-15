
// Persistent changes are a single append per completed match or redemption.
// The private ledger is independent of story saves. Never expose owner ids or tokens.
const ARENA_WEB_BANK_URLS_=[
  'https://pharmacistlicenserxcu.github.io/PLE-CC-Quiz-practice/battle-bank.json',
  'https://raw.githubusercontent.com/pharmacistlicenserxcu/PLE-CC-Quiz-practice/main/battle-bank.json'
];
const ARENA_BANK_CACHE_KEY_='ARENA_WEB_BANK_V1';
const ARENA_BANK_COOL_KEY_='ARENA_WEB_BANK_COOL_V1';

function arenaBankFromString_(bankStr,track){
  const out=[],tracks=['Clinic','Product','SAP'];
  if(typeof bankStr!=='string')return out;
  for(let i=0;i<bankStr.length;i++){
    const ch=bankStr.charCodeAt(i);
    if(ch<65||ch>79)continue;
    const code=ch-65;
    if(track==='ALL'||tracks[Math.floor(code/5)]===track)out.push([i,(code%5)+1]);
  }
  return out;
}

function arenaLiveBank_(expectedBuild){
  const cache=CacheService.getScriptCache();
  let current=null;
  try{
    const raw=cache.get(ARENA_BANK_CACHE_KEY_);
    if(raw){
      const parsed=JSON.parse(raw);
      if(parsed&&typeof parsed.build==='string'&&typeof parsed.bank==='string'&&parsed.bank.length>=100)current=parsed;
    }
  }catch(_){}
  const wantBuild=typeof expectedBuild==='string'?expectedBuild.trim():'';
  const needRefresh=!current||(wantBuild&&current.build!==wantBuild&&!cache.get(ARENA_BANK_COOL_KEY_));
  if(needRefresh){
    cache.put(ARENA_BANK_COOL_KEY_,'1',20);
    let best=null;
    for(const base of ARENA_WEB_BANK_URLS_){
      try{
        const resp=UrlFetchApp.fetch(base+'?v='+Date.now(),{muteHttpExceptions:true,followRedirects:true});
        if(resp.getResponseCode()!==200)continue;
        const parsed=JSON.parse(resp.getContentText('UTF-8'));
        if(parsed&&typeof parsed.build==='string'&&parsed.build&&typeof parsed.bank==='string'&&/^[.A-O]{100,}$/.test(parsed.bank)){
          if(wantBuild&&parsed.build===wantBuild){best={build:parsed.build,bank:parsed.bank};break}
          if(!best||parsed.build>best.build)best={build:parsed.build,bank:parsed.bank};
          if(!wantBuild)break;
        }
      }catch(_){}
    }
    if(best){
      current=best;
      cache.put(ARENA_BANK_CACHE_KEY_,JSON.stringify(current),600);
    }
  }
  if(current)return current;
  const fallback=arenaData_();
  return {build:fallback.build,bank:fallback.bank||''};
}

function towerBook_(){
  const book=pokemonCloudBook_(false);
  let sheet=book.getSheetByName('Battle Tower');
  if(!sheet){
    sheet=book.insertSheet('Battle Tower');
    sheet.appendRow(['Event','Player A','Player B','Result A','Result B','At']);
  }
  const rows=sheet.getLastRow()>1?sheet.getRange(2,1,sheet.getLastRow()-1,5).getValues():[];
  const profiles=new Map(),events=new Map();
  rows.forEach(([id,a,b,x,y])=>{
    const p=JSON.parse(x),q=b?JSON.parse(y):null;
    profiles.set(a,p);if(b)profiles.set(b,q);events.set(id,[p,q]);
  });
  return {book,events,get:id=>profiles.get(id)||{elo:1000,bp:0,wins:0,losses:0,logs:[]},
    append:(id,a,b,x,y)=>{sheet.appendRow([id,a,b||'',JSON.stringify(x),y?JSON.stringify(y):'',new Date().toISOString()]);SpreadsheetApp.flush()}};
}
function towerFinish_(r){
  const db=towerBook_(),[a,b]=r.ids;
  let scores=db.events.get(r.uuid);
  if(!scores){
    scores=[db.get(a),db.get(b)];
    const delta=Math.round(24*((r.winner<0?.5:r.winner===0?1:0)-1/(1+10**((scores[1].elo-scores[0].elo)/400))));
    scores.forEach((s,i)=>{
      const win=r.winner===i,ghost=r.ghost&&i===1;
      s.delta=ghost?0:i===0?delta:-delta;
      s.reward=ghost?(win&&!r.forfeit?10:0):win?25:r.forfeit?0:8;
      if(!ghost&&r.winner>=0)s[win?'wins':'losses']++;
      s.elo+=s.delta;s.bp+=s.reward;
      if(ghost)s.logs=[{at:Date.now(),name:r.sides[0].name,id:arenaId_(a),result:r.winner<0?'เสมอ':win?'ป้องกันสำเร็จ':'พ่ายแพ้',bp:s.reward},...s.logs].slice(0,10);
    });
    db.append(r.uuid,a,b,scores[0],scores[1]);
  }
  r.scores=scores.map(({delta,reward,elo,bp})=>({delta,reward,elo,bp}));
}
function towerSide_(book,id,elo,r,db){
  const raw=pokemonCloudLoad_(book.getSheetByName('Pokemon Saves'),id);
  if(!raw.save)return null;
  const save=JSON.parse(raw.save);
  const team=arenaParty_(save.party,r.flat,r.size,db);
  if(!save.starterChosen||!team.length)return null;
  return {name:String(save.trainerName||'Trainer').slice(0,24),avatar:/^[\w-]{1,32}$/.test(save.trainerAvatar)?save.trainerAvatar:'red',team,slot:0,elo};
}
function towerReply_(r,i){
  return {ok:true,room:{code:r.code,me:i,ghost:r.ghost,status:r.status,size:r.size,flat:r.flat,track:r.track,
    sides:r.sides,locked:r.actions.map(Boolean),turn:r.turn,question:r.deck[r.turn-1]?.[0],
    start:r.start,now:Date.now(),last:r.last,winner:r.winner,score:r.scores?.[i],forfeit:!!r.forfeit}};
}
function towerRequest_(d){
  const id=pokemonCloudReadToken_(PropertiesService.getScriptProperties().getProperty('POKEMON_CLOUD_SECRET'),d.token);
  const err=code=>({ok:false,code});
  if(!id)return err('sign_in');
  const cache=CacheService.getScriptCache(),action=d.action;
  const rateKey='tower_rate:'+id+':'+Math.floor(Date.now()/60000);
  const used=Number(cache.get(rateKey)||0);
  if(used>=85)return err('busy');
  cache.put(rateKey,String(used+1),70);
  const get=code=>JSON.parse(cache.get('PVP_ROOM_'+code)||'null');
  const active=owner=>'PVP_ACTIVE_'+owner;
  const persist=r=>{
    cache.put('PVP_ROOM_'+r.code,JSON.stringify(r),1800);
    r.ids.forEach((owner,i)=>{
      if(i&&r.ghost)return;
      if(r.status==='finished'){if(cache.get(active(owner))===r.code)cache.remove(active(owner))}
      else cache.put(active(owner),r.code,1800);
    });
  };
  const code=String(d.code||'').toUpperCase().replace(/[- ]/g,'');
  const valid=/^[A-Z0-9]{6}$/.test(code);
  if(action==='pvp_room_state'&&valid){
    const hit=get(code),i=hit?.ids.indexOf(id);
    if(!hit||i<0||hit.ghost&&i)return err('room');
    if(hit.status!=='battling'||Date.now()<hit.start+45000)return towerReply_(hit,i);
  }
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(4500))return err('busy');
  try{
    if(action==='pvp_profile'||action==='pvp_shop'){
      const db=towerBook_(),p=db.get(id);
      if(p.pending){
        const snap=pokemonCloudLoad_(db.book.getSheetByName('Pokemon Saves'),id);
        if(snap.save&&JSON.parse(snap.save).towerReceipt===p.pending.receipt){
          delete p.pending;db.append(Utilities.getUuid(),id,null,p);
        }
      }
      if(action==='pvp_shop'&&!p.pending){
        const price=towerStore_[d.item];
        if(!Number.isInteger(price)||p.bp<price)return err('points');
        const save=JSON.parse(pokemonCloudLoad_(db.book.getSheetByName('Pokemon Saves'),id).save||'{}');
        if(!save.starterChosen||Number(save.bag?.[d.item])>=99)return err('full');
        p.bp-=price;p.pending={item:d.item,receipt:Utilities.getUuid()};
        db.append(p.pending.receipt,id,null,p);
      }
      const current=get(cache.get(active(id))||'');
      return {ok:true,profile:p,shop:towerStore_,resume:current?.status!=='finished'&&current?.ids.includes(id)?current.code:null};
    }
    if(action==='pvp_room_create'||action==='pvp_ranked'){
      const existing=get(cache.get(active(id))||'');
      if(existing&&existing.status!=='finished'&&existing.ids.includes(id))return towerReply_(existing,existing.ids.indexOf(id));
      const data=arenaData_(),ghost=action==='pvp_ranked';
      const liveBank=arenaLiveBank_(d.build);
      const scoped=d.build===PVP_SCOPE_.build;
      const scope=[d.topTag||'CC',d.track||'ALL',d.course||'ALL',d.topic||'ALL'];
      if(!scoped&&(scope[0]!=='CC'||scope[2]!=='ALL'||scope[3]!=='ALL'||(d.build&&d.build!==liveBank.build)))return err('bank');
      const db=towerBook_(),rating=db.get(id).elo;
      const track=['Product','SAP','Clinic'].includes(d.track)?d.track:'ALL';
      const pool=scoped?arenaScopePool_(scope):arenaBankFromString_(liveBank.bank,track);
      if(!pool.length)return err('bank');
      const deck=[];
      while(deck.length<60&&pool.length)deck.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
      let key;
      do{key=Utilities.getUuid().replace(/-/g,'').slice(0,6).toUpperCase()}while(get(key));
      const r={uuid:Utilities.getUuid(),code:key,ids:[id],status:'waiting',ghost,track,scope,bankBuild:scoped?d.build:liveBank.build,deck,turn:1,actions:[null,null],sides:[],size:ghost||d.size!==3?6:3,flat:ghost||d.flat!==false};
      const me=towerSide_(db.book,id,rating,r,data);
      if(!me)return err('team');
      r.sides.push(me);
      if(ghost){
        const sheet=db.book.getSheetByName('Pokemon Leaderboard');
        if(!sheet||sheet.getLastRow()<2)return err('opponent');
        const candidates=sheet.getRange(2,1,sheet.getLastRow()-1,1).getValues().flat().filter(x=>x&&x!==id&&(!d.rival||arenaId_(x)===d.rival));
        const ranked=candidates.map(x=>({x,gap:Math.abs(db.get(x).elo-rating),roll:Math.random()})).sort((a,b)=>a.gap-b.gap||a.roll-b.roll);
        for(const {x} of ranked.slice(0,5)){
          const enemy=towerSide_(db.book,x,db.get(x).elo,r,data);
          if(enemy){r.ids.push(x);r.sides.push(enemy);break}
        }
        if(r.ids.length<2)return err('opponent');
        r.status='battling';r.start=Date.now()+3500;
      }
      persist(r);return towerReply_(r,0);
    }
    const r=valid&&get(code);
    if(!r)return err('room');
    let i=r.ids.indexOf(id);
    if(action==='pvp_room_join'&&i<0){
      if(r.status!=='waiting'||r.ghost)return err('full');
      const prev=get(cache.get(active(id))||'');
      if(prev&&prev.status!=='finished')return err('active');
      const data=arenaData_(),liveBank=arenaLiveBank_(d.build);
      if(d.build&&(r.bankBuild?d.build!==r.bankBuild:d.build!==liveBank.build))return err('bank');
      const db=towerBook_(),guest=towerSide_(db.book,id,db.get(id).elo,r,data);
      if(!guest)return err('team');
      r.ids.push(id);r.sides.push(guest);r.status='battling';r.start=Date.now()+5000;
      persist(r);return towerReply_(r,1);
    }
    if(i<0||r.ghost&&i)return err('room');
    if(r.status==='finished')return towerReply_(r,i);
    if(action==='pvp_leave'){
      if(r.status==='waiting'){cache.remove('PVP_ROOM_'+code);cache.remove(active(id));return {ok:true}}
      r.winner=1-i;r.forfeit=true;r.status='finished';
    }else if(r.status==='battling'){
      const now=Date.now(),expired=now>=r.start+45000;
      if(!expired&&['pvp_room_submit_turn','pvp_report_ranked'].includes(action)&&d.turn===r.turn&&!r.actions[i]){
        const side=r.sides[i];
        if(now<r.start)return err('early');
        if(d.question!==r.deck[r.turn-1][0]||!Number.isInteger(d.choice)||d.choice<1||d.choice>5)return err('invalid');
        if(!Number.isInteger(d.swap)||d.swap< -1||!Number.isInteger(d.move)||d.move<0)return err('invalid');
        if(d.swap>=0?(d.swap===side.slot||!side.team[d.swap]?.hp):!side.team[side.slot].moves[d.move])return err('invalid');
        r.actions[i]={ok:d.choice===r.deck[r.turn-1][1],move:d.move,swap:d.swap,sec:(now-r.start)/1000};
      }
      if(r.ghost||expired||r.actions.every(Boolean)){
        const chart=arenaData_().types;
        if(r.ghost)r.actions[1]=towerGhost_(r,chart);
        if(expired||r.actions.every(Boolean))towerTurn_(r,chart);
      }
    }
    if(r.status==='finished')towerFinish_(r);
    persist(r);return towerReply_(r,i);
  }finally{lock.releaseLock()}
}


function arenaScopePool_(scope){
  const result=[];
  for(const [keys,pairs] of PVP_SCOPE_.groups){
    if(keys[0]===scope[0] && keys.every((v,i)=>scope[i]==='ALL'||v===scope[i]))result.push(...pairs);
  }
  return result;
}
