(()=>{'use strict';
let peer,conn,remote=null,target=null,active=false,last=0,role='',timer,ping=null,lastPing=0,frame=0,attempt=0,seq=0,received=-1,dropped=0,rate=0,rateAt=0,rx=0,ice="";
let ally=null,lastWorld=0,lastFire=0,worldSeq=0,worldReceived=-1,ended=false;
let shared=true,guestMat=120,buildId=0,applying=false,creditRole="host",lastAction=0;
let hostBerryTenths=0,guestBerryTenths=0,guestBerryPaid=0,hostBerryPaid=0;
function creditBerry(n){if(n<=0)return;save.gold+=n;runGold+=n;persist()}
let replayLocal=false,replayRemote=false;
function replayStatus(){const el=$c('retry');if(el)el.textContent=replayLocal?'En attente du partenaire…':replayRemote?'Partenaire prêt · REJOUER ENSEMBLE':'REJOUER ENSEMBLE'}
function replayCheck(){if(role==='host'&&ended&&replayLocal&&replayRemote){conn.send({t:'restart'});restartRun()}}
function restartRun(){ended=false;replayLocal=replayRemote=false;worldReceived=-1;worldSeq=0;lastWorld=lastFire=0;enter()}
let hostReady=false,guestReady=false,healPending=0;function checkReady(){if(hostReady&&guestReady&&phase==='prep'){window.tactical?.close?.();launch();}}let hostVote=false,guestVote=false,guestMeds=1;function syncAuto(){const next=hostVote&&guestVote;if(next!==autoWave)autoRemaining=5;autoWave=next;}
let hostDown=0,guestDown=0,reviveTime=0;
function lifeTick(dt){if(!active||role!=='host'||ended)return;ally.skillRemaining=Math.max(0,(ally.skillRemaining||0)-dt);ally.skillCooldown=Math.max(0,(ally.skillCooldown||0)-dt);if(p.hp<=0){p.hp=0;hostDown+=dt}else hostDown=0;if(ally.hp<=0){ally.hp=0;guestDown+=dt}else guestDown=0;if(hostDown&&guestDown){window.coopTest.finish();return}const fallen=hostDown? p:guestDown?ally:null;const survivor=hostDown?ally:p;const elapsed=hostDown||guestDown;if(fallen&&elapsed<30&&dist(fallen,survivor)<55){reviveTime+=dt;if(reviveTime>=4){fallen.hp=50;hostDown=guestDown=reviveTime=0;displayToast('Partenaire réanimé')}}else reviveTime=0;}
let samples=[],fps=0,frames=0,frameAt=0;
let waitingRoom=null,guestDefenseDeltas=false,lastDefenseAt=-Infinity,previousStructure='';
const $c=id=>document.getElementById(id),panel=$c('coopPanel'),status=$c('coopStatus'),badge=$c('coopBadge'),codeInput=$c('coopCode');
function msg(s){status.textContent=s;badge.textContent=s;localize(status)}
function close(){clearTimeout(timer);active=false;document.body.classList.remove('coopActive','coopGuest');ally=null;lastWorld=lastFire=worldSeq=0;worldReceived=-1;ended=false;remote=target=null;samples=[];fps=frames=frameAt=0;ping=null;last=lastPing=frame=seq=rx=rate=rateAt=dropped=0;received=-1;ice="";const c=conn;conn=peer=null;c?.close();waitingRoom=null;$c('coopInviteLink').disabled=true;badge.hidden=true;msg('Déconnecté');window.squadFriends?.presence()}
function fail(s){close();if(state==='game'||state==='over')menu();panel.hidden=false;syncStartup();msg(s)}
function deadline(q,ms=60000){clearTimeout(timer);timer=setTimeout(()=>{if(peer===q)fail('Délai dépassé · '+'serveur WebSocket')},ms)}
function enter(){
 selectMap(0);begin();
 const offset=role==='host'?-45:45;
 const partnerStart={x:p.x-offset,y:p.y};
 p.x+=offset;
 active=true;document.body.classList.add('coopActive');
 hostVote=guestVote=hostReady=guestReady=false;healPending=0;guestMeds=1;hostDown=guestDown=reviveTime=0;
 hostBerryTenths=guestBerryTenths=guestBerryPaid=hostBerryPaid=0;guestMat=120;buildId=0;creditRole='host';lastAction=-Infinity;
 guestDefenseDeltas=false;previousStructure='';lastDefenseAt=-Infinity;
 document.body.classList.toggle('coopGuest',role==='guest');
 ally={...partnerStart,z:0,hp:100,hero:'soldier',skillRemaining:0,skillCooldown:0};p.nickname=identity().name;
 badge.hidden=!save.networkStats;panel.hidden=true;syncStartup();msg('COOP · connecté');
 if(role==='guest')conn.send({t:'playerAction',op:'hero',...identity(),defenseDeltas:true});
 window.squadFriends?.presence()
}
function setup(host){
 const code=codeInput.value.trim();
 close();
 if(!host&&!/^\d{4}$/.test(code)){msg('Entre un code de 4 chiffres');return}
 role=host?'host':'guest';
 msg('Connexion serveur…');
 let q;
 try{q=new WebSocket('wss://squad-island-server.onrender.com/')}
 catch{msg('Serveur inaccessible');return}
 peer=q;
 conn={
  get open(){return q.readyState===WebSocket.OPEN},
  get dataChannel(){return q},
  send(message){q.send(JSON.stringify(message))},
  close(){q.close()}
 };
 deadline(q,90000);
 q.onopen=()=>{
  if(peer===q)conn.send(host?{t:'host',v:25,shared:$c('coopShared').checked}:{t:'join',code,v:25})
 };
 q.onmessage=e=>{
  if(peer!==q)return;
  let d;
  try{d=JSON.parse(e.data)}catch{return}
  if(d&&typeof d==='object')receive(d)
 };
 q.onerror=()=>{if(peer===q)fail('Serveur inaccessible')};
 q.onclose=()=>{if(peer===q)fail('Connexion serveur fermée')}
}
function identity(){
 return {hero:p.hero,name:window.squadFriends?.name||'',weapon:gun.id,rarity:gun.rarityRank}
}
function receiveIdentity(player,value){
 player.hero=heroData(value.hero).id;
 player.nickname=window.squadFriends?.cleanName(value.name)||'';
 player.weapon=GUNS.some(g=>g.id===value.weapon)?value.weapon:'p9';
 player.weaponRarity=clamp(Number.isInteger(value.rarity)?value.rarity:0,0,RARITIES.length-1)
}
function receivePose(d){
 if(!Number.isSafeInteger(d.seq)||d.seq<=received||![d.x,d.y,d.z,d.angle,d.step].every(Number.isFinite))return;
 received=d.seq;rx++;
 const at=performance.now(),z=clamp(d.z,0,155),delta=target?z-target.z:0;
 const vz=target&&Math.abs(delta)>.15?clamp(delta*1000/clamp(at-target.at,30,180),-400,400):0;
 const landedAt=target&&target.vz<0&&!vz?at:target?.landedAt??-Infinity;
 target={x:clamp(d.x,0,WIDTH),y:clamp(d.y,0,HEIGHT),z,angle:d.angle,step:d.step,vz,landedAt,at};
 if(ally.hp>0)Object.assign(ally,{x:target.x,y:target.y,z:target.z});
 samples.push(target);if(samples.length>12)samples.shift()
}
function receiveDefenses(d){
 if(Array.isArray(d.b)){
  const previous=new Map(buildings.map(b=>[b.netId,b]));
  buildings=d.b.flatMap(b=>{
   const def=b&&buildDefinition(b.id);
   if(!def||!Number.isSafeInteger(b.netId)||![b.x,b.y,b.angle,b.max].every(Number.isFinite))return [];
   const prior=previous.get(b.netId);
   const heading=Number.isFinite(b.fireAngle)?b.fireAngle:b.angle;
   const priorAngle=prior?.fireAngle;
   const item=Object.assign(prior||{},def,{
    netId:b.netId,x:b.x,y:b.y,angle:b.angle,max:Math.max(1,b.max),
    hp:Number.isFinite(b.hp)?clamp(b.hp,0,b.max):b.max,
    cost:Number.isFinite(b.cost)?b.cost:def.cost,owner:b.owner,
    up:b.up&&Object.fromEntries(TURRET_UP.map(({key})=>[key,turretLevel(b,key)])),
    targetFireAngle:heading,fireAngle:priorAngle??heading
   });
   return [item]
  })
 }
 if(Array.isArray(d.defenseState)){
  const states=new Map(d.defenseState.filter(Array.isArray).map(row=>[row[0],row]));
  for(const b of buildings){
   const status=states.get(b.netId);
   b.hp=status&&Number.isFinite(status[1])?clamp(status[1],0,b.max):b.max;
   b.targetFireAngle=status&&Number.isFinite(status[2])?status[2]:b.angle
  }
 }
}
function receiveWorld(d){
 if(!Number.isSafeInteger(d.seq)||d.seq<=worldReceived||!Array.isArray(d.e)||
    !Number.isSafeInteger(d.wave)||d.wave<1||!['prep','fight'].includes(d.phase)||
    !Number.isFinite(d.hp)||!Number.isFinite(d.mat))return;
 worldReceived=d.seq;
 if(d.player&&typeof d.player==='object')receiveIdentity(ally,d.player);
 if(Number.isFinite(d.hostHp))ally.hp=clamp(d.hostHp,0,100);
 if(Number.isSafeInteger(d.berry)&&d.berry>=guestBerryPaid){creditBerry(d.berry-guestBerryPaid);guestBerryPaid=d.berry}
 hostReady=d.hostReady===true;guestReady=d.guestReady===true;
 if(d.meds<meds)healPending=0;
 hostVote=d.hostVote===true;guestVote=d.guestVote===true;meds=d.meds??meds;
 p.skillCooldown=d.skillCooldown??p.skillCooldown;p.skillRemaining=d.skillRemaining??p.skillRemaining;
 autoWave=d.auto===true;autoRemaining=Number.isFinite(d.remaining)?d.remaining:5;
 const constructionChanged=Array.isArray(d.b)||materials!==d.mat;
 materials=d.mat;receiveDefenses(d);
 const previous=new Map(enemies.map(e=>[e.netId,e]));
 enemies=d.e.flatMap(row=>{
  if(!Array.isArray(row))return [];
  const [netId,type,x,y,hp,max,rad,angle,step,name,hit]=row;
  if(![netId,x,y,hp,max,rad,angle,step].every(Number.isFinite)||typeof type!=='string')return [];
  const e=previous.get(netId)||{netId,x,y,angle,step};
  return [Object.assign(e,{type,tx:x,ty:y,hp,max,rad,targetAngle:angle,targetStep:step,name,hit})]
 });
 if(Number.isInteger(d.wave)&&d.wave>wave&&d.wave<=wave+100){
  for(let n=wave;n<d.wave;n++)grantCompletedWave(n);
  p.ammo=gun.mag;p.reload=0
 }
 const phaseChanged=phase!==d.phase;
 wave=d.wave;phase=d.phase;p.hp=d.hp;guestDown=d.down||0;hostDown=d.partnerDown||0;reviveTime=d.revive||0;kills=d.kills;
 if(phaseChanged&&phase!=='prep')window.tactical?.close?.();
 show('prep',phase==='prep'&&!window.tactical?.active());
 if(constructionChanged)window.tactical?.refreshNetwork()
}
function playerAction(d){
 if(d.op==='ready'&&phase==='prep'&&d.wave===wave){guestReady=d.on===true;checkReady()}
 if(d.op==='auto'){guestVote=d.on===true;syncAuto()}
 if(d.op==='hero'){receiveIdentity(ally,d);guestDefenseDeltas=d.defenseDeltas===true}
 if(d.op==='heal'&&ally.hp>0&&ally.hp<100&&guestMeds>0){
  ally.hp=Math.min(100,ally.hp+50);guestMeds--;conn.send({t:'notice',message:'+50 points de vie'})
 }
 if(d.op==='skill'&&ally.hp>0&&ally.skillCooldown<=0){
  const a=heroData(ally.hero).active;
  if(!a.deployTurret&&(!a.repairBurst||emergencyRepair(ally,buildings))){
   ally.skillRemaining=a.duration;ally.skillCooldown=a.duration+a.cooldown
  }
 }
}
function receive(d){
 if(d.t==='room'){
  clearTimeout(timer);codeInput.value=d.code;waitingRoom=d.code;
  $c('coopInviteLink').disabled=false;
  msg('Code : '+d.code+' · en attente du partenaire');return
 }
 if(d.t==='start'){shared=d.shared!==false;clearTimeout(timer);enter();return}
 if(d.t==='error'||d.t==='left'){fail(d.message||'Partenaire déconnecté');return}
 if(!active)return;
 if(d.t==='playerAction'&&role==='host'&&!ended){playerAction(d);return}
 if(d.t==='replay'&&ended){replayRemote=true;replayStatus();replayCheck();return}
 if(d.t==='restart'&&role==='guest'&&ended&&replayLocal){restartRun();return}
 if(d.t==='pong'){
  const r=performance.now()-d.at;
  if(r>=0&&r<60000)ping=ping===null?r:ping*.7+r*.3;
  return
 }
 if(d.t==='buildAction'&&role==='host'){
  const now=performance.now();
  if(now-lastAction>70){lastAction=now;applyAction(d,'guest')}
  return
 }
 if(d.t==='notice'){displayToast(String(d.message));return}
 if(d.t==='world'&&role==='guest'){receiveWorld(d);return}
 if(d.t==='fire'&&role==='host'&&ally.hp>0&&performance.now()-lastFire>95){
  const e=enemies.find(e=>e.netId===d.id&&e.hp>0);
  if(e&&dist(ally,e)<gun.range+30){lastFire=performance.now();fireAt(ally,e,gun,heroDamage(gun.damage,ally))}
  return
 }
 if(d.t==='end'&&role==='guest'){
  if(Number.isSafeInteger(d.berry)&&d.berry>=guestBerryPaid){creditBerry(d.berry-guestBerryPaid);guestBerryPaid=d.berry}
  ended=true;replayLocal=replayRemote=false;gameOver();return
 }
 if(d.t==='pos')receivePose(d)
}
function openCoop(){
 panel.hidden=false;
 syncStartup();
 msg('Crée un salon ou rejoins un partenaire avec son code.');
}
function hideCoop(){
 close();panel.hidden=true;syncStartup();$c('coopOpen').focus({preventScroll:true})
}
function joinFromCode(){codeInput.blur();setup(false)}
$c('coopOpen').onclick=openCoop;
$c('coopHost').onclick=()=>setup(true);
$c('coopJoin').onclick=joinFromCode;
codeInput.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();e.stopPropagation();joinFromCode()}});
$c('coopClose').onclick=hideCoop;
panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();hideCoop()}});
$c('coopExit').onclick=()=>{close();menu()};
$c('coopCopy').onclick=async()=>{
 if(!/^\d{4}$/.test(codeInput.value))return;
 try{await navigator.clipboard.writeText(codeInput.value);msg('Code copié : '+codeInput.value)}
 catch{codeInput.select();msg('Sélectionne et copie le code')}
};
$c('coopInviteLink').onclick=async()=>{
 if(!waitingRoom||active)return;
 const url=new URL(location.pathname,location.origin);
 url.searchParams.set('salon',waitingRoom);
 try{
  if(navigator.share){await navigator.share({title:'SQUAD ISLAND',url:url.href});return}
  await navigator.clipboard.writeText(url.href);
  msg('Lien du salon copié')
 }catch(error){if(error.name!=='AbortError'){codeInput.select();msg('Copie et partage le code du salon')}}
};
const invitation=new URLSearchParams(location.search).get('salon');
if(invitation&&/^\d{4}$/.test(invitation)){$c('coopCode').value=invitation;openCoop()}
function applyAction(d,owner){
 if(state!=='game'||ended||(owner==='guest'?ally?.hp<=0:p.hp<=0))return false;
 const original=materials; if(owner==='guest'&&!shared)materials=guestMat;
 let ok=false;try{
 if(d.op==='build'){
 const def=buildDefinition(d.id);if(!def||buildings.length>=150||![d.x,d.y,d.angle].every(Number.isFinite))return false;
 const b={...buildCandidate(def),x:d.x,y:d.y,angle:d.angle,max:def.hp};const actor=owner==='guest'?ally:p;
 if(!actor||materials<b.cost||(d.tactical===true?phase!=='prep':dist(actor,b)>220)||placementReason(b,null,actor))return false;
 if(b.skillTurret){buildings=buildings.filter(o=>!o.skillTurret||o.owner!==owner);actor.skillCooldown=heroData(actor.hero).active.cooldown;}materials-=b.cost;buildings.push({...b,hp:b.max,fire:0,netId:++buildId,owner});ok=true;
 }else{const b=buildings.find(b=>b.netId===d.id&&b.hp>0);if(!b)return false;
 if(d.op==='repair'){const cost=Math.ceil((b.max-b.hp)/5);const paid=Math.min(cost,Math.floor(materials));if(paid>0){materials-=paid;b.hp=Math.min(b.max,b.hp+paid*5);ok=true}}
 if(d.op==='demolish'){materials+=defenseRefund(b);buildings=buildings.filter(x=>x!==b);ok=true}
 if(d.op==='upgrade'){if(b.id==='turret'&&!TURRET_UP.some(x=>x.key===d.key))return false;applying=true;ok=applyDefenseUpgrade(b,d.all===true,d.key,d.target);applying=false}
 }return ok;
 }finally{applying=false;if(owner==='guest'&&!shared){guestMat=materials;materials=original}if(owner==='guest')conn?.send({t:'notice',message:ok?'Construction mise à jour':'Action refusée · coût ou emplacement'});else displayToast(ok?'Construction mise à jour':'Action refusée · coût ou emplacement');updateHud()}
}
function request(d){if(role==='guest'){if(!conn?.open)return false;conn.send({t:'buildAction',...d});return true}return applyAction(d,'host')}
window.coopTest={lifeTick,readyWave(){if(phase!=='prep')return;if(role==='host'){hostReady=!hostReady;checkReady()}else{guestReady=!guestReady;conn?.send({t:'playerAction',op:'ready',on:guestReady,wave})}updateHud()},resetReady(){hostReady=guestReady=false},get readyLocal(){return role==='host'?hostReady:guestReady},get readyCount(){return Number(hostReady)+Number(guestReady)},addMed(){guestMeds++},heal(){if(p.hp>0&&p.hp<100&&meds>0&&performance.now()>=healPending){healPending=performance.now()+800;conn?.send({t:'playerAction',op:'heal'});displayToast('Soin demandé…')}},skill(){conn?.send({t:'playerAction',op:'skill'})},toggleAuto(){if(role==='host'){hostVote=!hostVote;syncAuto()}else{guestVote=!guestVote;conn?.send({t:'playerAction',op:'auto',on:guestVote})}updateHud()},get autoVote(){return role==='host'?hostVote:guestVote},get autoCount(){return Number(hostVote)+Number(guestVote)},respawn(){if(p.hp<=0)p.hp=50;if(ally&&ally.hp<=0)ally.hp=50;hostDown=guestDown=reviveTime=0},get down(){return role==='host'?hostDown:guestDown},get partnerDown(){return role==='host'?guestDown:hostDown},get reviveProgress(){return reviveTime},get partner(){return active?(role==='host'?ally:remote):null},get applying(){return applying},build(b){return request({op:'build',id:b.id,x:b.x,y:b.y,angle:b.angle,tactical:b.tactical===true})},action(op,b,extra={}){return request({op,id:b.netId,...extra})},credit(from){creditRole=from===ally||from.owner==='guest'?'guest':'host'},reward(n,type){const value=type==="boss"?25:type==="tank"?6:type==="armored"?5:type==="spitter"?4:(type==="explosive"||type==="bomber")?3:type==="fast"||type==="dog"?2:1;hostBerryTenths+=value*(creditRole==="host"?7:3);guestBerryTenths+=value*(creditRole==="guest"?7:3);const earned=Math.floor(hostBerryTenths/10);creditBerry(earned-hostBerryPaid);hostBerryPaid=earned;if(shared){materials+=n;return}const a=Math.round(n*.7);materials+=creditRole==='host'?a:n-a;guestMat+=creditRole==='guest'?a:n-a},waveReward(n){materials+=n;if(!shared)guestMat+=n},get active(){return active},get guest(){return active&&role==='guest'},get ally(){return active&&role==='host'?ally:null},fire(e){if(conn?.open)conn.send({t:'fire',id:e.netId})},replay(){if(!ended||!conn?.open)return;replayLocal=true;conn.send({t:'replay'});replayStatus();replayCheck()},finish(){if(ended)return;ended=true;replayLocal=replayRemote=false;conn?.send({t:'end',berry:Math.floor(guestBerryTenths/10)});gameOver()},get remote(){return active&&remote&&target&&performance.now()-target.at<3000?remote:null},tick:tickNetwork};
function smoothAngle(current,next,weight){
 return current+Math.atan2(Math.sin(next-current),Math.cos(next-current))*weight
}
function animateRemote(now,dt){
 const weight=1-Math.exp(-dt/45);
 if(samples.length){
  const viewAt=now-105;
  while(samples.length>2&&samples[1].at<=viewAt)samples.shift();
  const a=samples[0],b=samples[1]||a;
  const fraction=a===b?0:clamp((viewAt-a.at)/Math.max(1,b.at-a.at),0,1);
  const pose=viewAt>=b.at?b:a;
  remote=remote||{...a};
  for(const key of ['x','y','z','step']){
   const next=a[key]+(b[key]-a[key])*fraction;
   remote[key]+=(next-remote[key])*weight
  }
  remote.angle=smoothAngle(remote.angle,smoothAngle(a.angle,b.angle,fraction),weight);
  Object.assign(remote,{hero:ally.hero,nickname:ally.nickname,weapon:ally.weapon,weaponRarity:ally.weaponRarity,
   hp:ally.hp,vz:pose.vz,landing:Math.max(0,LANDING_DURATION-Math.max(0,viewAt-pose.landedAt)/1000)})
 }
 if(role!=='guest')return;
 const speed=1-Math.exp(-dt/65);
 for(const e of enemies){
  e.x+=(e.tx-e.x)*speed;e.y+=(e.ty-e.y)*speed;
  e.angle=smoothAngle(e.angle,e.targetAngle,speed);e.step+=(e.targetStep-e.step)*speed
 }
 for(const b of buildings){
  if(!b.skillTurret&&b.id!=='turret')continue;
  const heading=b.targetFireAngle??b.angle;
  b.fireAngle=smoothAngle(b.fireAngle??heading,heading,speed)
 }
}
function sendWorld(now){
 const frame={t:'world',seq:++worldSeq,wave,phase,berry:Math.floor(guestBerryTenths/10),
  hostReady,guestReady,hostVote,guestVote,meds:guestMeds,skillCooldown:ally.skillCooldown,
  skillRemaining:ally.skillRemaining,auto:autoWave,remaining:autoRemaining,hp:Math.max(0,ally.hp),
  hostHp:p.hp,player:identity(),down:guestDown,partnerDown:hostDown,revive:reviveTime,kills,mat:shared?materials:guestMat,
  e:enemies.map(e=>[e.netId,e.type,Math.round(e.x),Math.round(e.y),Math.round(e.hp),e.max,e.rad,
   +e.angle.toFixed(2),+e.step.toFixed(2),e.name,e.hit])};
 if(guestDefenseDeltas){
  const structure=buildings.map(({netId,id,x,y,angle,max,cost,up,owner})=>({netId,id,x,y,angle,max,cost,up,owner}));
  const signature=JSON.stringify(structure);
  if(signature!==previousStructure||now-lastDefenseAt>=1000){
   frame.b=structure;previousStructure=signature;lastDefenseAt=now
  }
  frame.defenseState=buildings.filter(b=>b.hp<b.max||b.fireAngle!==undefined)
   .map(b=>[b.netId,Math.max(.1,Math.round(b.hp*10)/10),b.fireAngle===undefined?null:+b.fireAngle.toFixed(3)])
 }else{
  frame.b=buildings
 }
 conn.send(frame)
}
function tickNetwork(now){
 if(!active)return;
 badge.hidden=!save.networkStats||state!=='game';
 if(state!=='game'){if(!ended||state==='menu')close();return}
 const dt=frame?Math.min(100,now-frame):16;frame=now;frames++;
 if(!frameAt)frameAt=now;
 if(now-frameAt>=1000){fps=Math.round(frames*1000/(now-frameAt));frames=0;frameAt=now}
 animateRemote(now,dt);
 if(!conn?.open)return;
 try{
  const pending=conn.dataChannel.bufferedAmount||0;
  if(role==='host'&&now-lastWorld>=100&&pending<8192){lastWorld=now;sendWorld(now)}
  if(now-rateAt>=1000){
   rate=Math.round(rx*1000/Math.max(1,now-rateAt));rx=0;rateAt=now;
   badge.textContent='COOP · '+(ping===null?'ping…':Math.round(ping)+' ms')+' · '+rate+' pos/s · WSS · '+dropped+' ignorées'
  }
  if(now-lastPing>2000&&pending<4096){lastPing=now;conn.send({t:'ping',at:now})}
  if(now-last>=50){
   last=now;
   if(pending>4096){dropped++;return}
   conn.send({t:'pos',seq:++seq,x:p.x,y:p.y,z:p.z||0,angle:p.angle||0,step:p.step||0})
  }
 }catch{fail('Connexion interrompue')}
}
})();
