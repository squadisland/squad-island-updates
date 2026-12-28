'use strict';
// Shared construction rules for both editors.
const WALL_TIERS=[
 {id:'wall',name:'Bois',cost:30,hp:255,height:44,color:'#b39a69'},
 {id:'stonewall',name:'Pierre',cost:75,hp:525,height:46,color:'#969e96'},
 {id:'concretewall',name:'Béton',cost:145,hp:975,height:48,color:'#b1b8ae'},
 {id:'steelwall',name:'Acier',cost:245,hp:1650,height:50,color:'#788d99'},
 {id:'armoredwall',name:'Acier blindé',cost:410,hp:2700,height:53,color:'#525e6b'},
 {id:'titaniumwall',name:'Titane',cost:700,hp:4500,height:56,color:'#a2c6d6'}
];
function wallTier(b){return WALL_TIERS.findIndex(t=>t.id===b.id)}
function isWall(b){return wallTier(b)>=0}
function wallTop(b){return b?WALL_TIERS[wallTier(b)]?.height||0:0}
function wallDef(t){return {...t,name:'Barricade · '+t.name,rad:49,w:94,d:24,icon:'▤',desc:t.hp+' PV'}}
function buildPrice(b){return b.id==='turret'?70+5*buildings.filter(o=>o.id==='turret'&&o.hp>0).length:b.cost}
function buildCandidate(b){return {...b,cost:buildPrice(b)}}
function endPoints(b){const a=b.angle||0,x=Math.cos(a)*b.w/2,y=Math.sin(a)*b.w/2;return [{x:b.x-x,y:b.y-y},{x:b.x+x,y:b.y+y}]}
function squareAngle(angle,reference=0){return reference+Math.round((angle-reference)/(Math.PI/2))*Math.PI/2}
function joinedWalls(a,b){
 if(!isWall(a)||!isWall(b))return false;
 const ea=endPoints(a),eb=endPoints(b);
 for(let i=0;i<2;i++)for(let j=0;j<2;j++)if(dist(ea[i],eb[j])<2.1){
  const u={x:ea[1-i].x-ea[i].x,y:ea[1-i].y-ea[i].y},v={x:eb[1-j].x-eb[j].x,y:eb[1-j].y-eb[j].y};
  if((u.x*v.x+u.y*v.y)/(a.w*b.w)<.51)return true
 }
 return false
}
function snapWall(b,exclude=null){
 if(!save.snapWalls||!isWall(b))return b;
 let best={...b,angle:squareAngle(b.angle)},dd=29;
 for(const o of buildings){if(o===exclude||o.hp<=0||!isWall(o))continue;
  const aligned={...b,angle:squareAngle(b.angle,o.angle||0)};
  const own=endPoints(aligned);
  for(const ep of endPoints(o)){
   if(buildings.some(k=>k!==o&&k!==exclude&&k.hp>0&&isWall(k)&&endPoints(k).some(e=>dist(e,ep)<2.1)))continue;
   for(const e of own){const d=dist(ep,e);if(d>=dd)continue;const q={...aligned,x:b.x+ep.x-e.x,y:b.y+ep.y-e.y,snapped:true};if(joinedWalls(q,o)){dd=d;best=q}}
  }
 }
 return best
}
function canChain(b,pendingCost=0){return save.chainBuild&&!b.skillTurret&&materials-pendingCost>=buildPrice(buildDefinition(b.id))}
function buildRotationStep(b){return save.snapWalls&&b&&isWall(b)?90:45}
const TURRET_UP=[
 {key:'damage',name:'Dégâts',base:30},
 {key:'rate',name:'Cadence',base:35},
 {key:'range',name:'Portée',base:25},
 {key:'hp',name:'Résistance',base:20}
];
function turretLevel(b,k){return clamp(Number(b.up?.[k])||0,0,10)}
function turretValue(b,k,level=turretLevel(b,k)){return k==='damage'?15+4*level:k==='rate'?2.3+.23*level:k==='range'?320+25*level:165+45*level}
function turretCost(b,k){const a=TURRET_UP.find(t=>t.key===k),l=turretLevel(b,k);return a&&l<10?Math.ceil(a.base*Math.pow(1.35,l)):Infinity}
function upgradeEligible(b){return b&&b.hp>0&&buildings.includes(b)&&(b.id==='turret'||isWall(b))}
function upgradeTargets(b,all){return all?buildings.filter(x=>upgradeEligible(x)&&(b.id==='turret'?x.id==='turret':isWall(x))):upgradeEligible(b)?[b]:[]}
function defensePlan(b,all,key,target){
 const rows=upgradeTargets(b,all).map(o=>{
  if(o.id==='turret'){const n=turretLevel(o,key);return n<10?{o,cost:turretCost(o,key),from:turretValue(o,key,n),to:turretValue(o,key,n+1)}:null}
  const i=wallTier(o),t=WALL_TIERS[target];return t&&target>i?{o,cost:t.cost-WALL_TIERS[i].cost,from:o.max,to:t.hp,t}:null
 }).filter(Boolean);
 return {rows,cost:rows.reduce((n,r)=>n+r.cost,0)}
}
function applyDefenseUpgrade(b,all,key,target){if(window.coopTest?.active&&!window.coopTest.applying)return window.coopTest.action('upgrade',b,{all,key,target});
 if(state!=='game'||phase!=='prep'||paused||!upgradeEligible(b))return false;
 const plan=defensePlan(b,all,key,target);if(!plan.rows.length||!Number.isFinite(plan.cost)||materials<plan.cost)return false;
 materials-=plan.cost;
 for(const {o,cost,t,to} of plan.rows){
  const oldMax=o.max,hpRatio=o.hp/oldMax;
  if(t){const d=wallDef(t);Object.assign(o,d,{max:t.hp,hp:t.hp*hpRatio,cost:(o.cost||0)+cost})}
  else {o.up=o.up||{};o.up[key]=turretLevel(o,key)+1;o.cost=(o.cost||0)+cost;if(key==='hp'){o.max=to;o.hp=to*hpRatio}}
 }
 return true
}
let normalDefense=null;
function closeDefensePanel(){normalDefense=null;show('defenseUpgrade',false)}
function openDefensePanel(b){if(phase!=='prep'||!upgradeEligible(b))return false;cancelPlacement();closeDemolition();show('buildTray',false);normalDefense=b;show('defenseUpgrade');renderDefensePanel($('defenseUpgrade'),b,()=>{updateHud()},closeDefensePanel);return true}
function renderDefensePanel(host,b,after,close=null){
 if(!upgradeEligible(b)){host.innerHTML='';return}
 let all=false;
 function draw(){
  const turret=b.id==='turret',items=turret?TURRET_UP.map(a=>({key:a.key,name:a.name,target:null})):WALL_TIERS.map((t,i)=>({key:'wall',name:t.name,target:i})).filter(a=>all||a.target>wallTier(b));
  const price=repairPrice18(b);
  host.innerHTML='<div class="defUpHead"><strong>'+b.name+'</strong><span>'+Math.ceil(b.hp)+' / '+b.max+' PV</span>'+(close?'<button data-def-close>✕</button>':'')+'</div><div class="defUpTabs"><button data-def-one class="'+(!all?'chosen':'')+'">Sélectionnée</button><button data-def-all class="'+(all?'chosen':'')+'">Toutes ('+upgradeTargets(b,true).length+')</button></div><div class="defUpRows">'+items.map(a=>{
    const plan=defensePlan(b,all,a.key,a.target);const row=plan.rows.find(r=>r.o===b)||plan.rows[0];const fmt=v=>Math.round(v*10)/10;
    return '<div class="defUpRow"><div><b>'+a.name+'</b><small>'+(row?(all?plan.rows.length+' × · ':'')+fmt(row.from)+' → '+fmt(row.to)+(turret?' · Niv. '+turretLevel(row.o,a.key)+'/10':' PV'):'MAX')+'</small></div><button data-def-key="'+a.key+'" data-def-target="'+(a.target??'')+'" '+(!plan.rows.length||plan.cost>materials?'disabled':'')+'>'+(!plan.rows.length?'MAX':plan.cost+' ▥')+'</button></div>'
  }).join('')+'</div>'+(close?'<button data-def-repair class="secondary" '+(!price||price>materials?'disabled':'')+'>RÉPARER · '+price+' ▥</button>':'');
  host.querySelector('[data-def-one]').onclick=()=>{all=false;draw()};host.querySelector('[data-def-all]').onclick=()=>{all=true;draw()};
  if(close){host.querySelector('[data-def-close]').onclick=close;host.querySelector('[data-def-repair]').onclick=()=>{repair(b);after();draw()}}
  host.querySelectorAll('[data-def-key]').forEach(btn=>btn.onclick=()=>{if(applyDefenseUpgrade(b,all,btn.dataset.defKey,Number(btn.dataset.defTarget))){playSound('coin');after();draw()}});
  localize(host)
 }
 draw()
}
function repairPrice18(b){return Math.max(0,Math.ceil((b.max-b.hp)/5))}
function buildToggles(host,refresh){
 host.innerHTML='<label><input type="checkbox" data-chain '+(save.chainBuild?'checked':'')+'> Pose en série</label><label><input type="checkbox" data-snap '+(save.snapWalls?'checked':'')+'> Aimantation</label>';
 host.querySelector('[data-chain]').onchange=e=>{save.chainBuild=e.target.checked;persist();refresh?.()};
 host.querySelector('[data-snap]').onchange=e=>{save.snapWalls=e.target.checked;persist();refresh?.()};
 localize(host)
}
function bulkWeaponPlan(id,key,count=Infinity){
 const a=UP.find(u=>u.key===key);if(!a||!save.owned.includes(id))return{count:0,cost:0};
 let level=localUpgrade(id,key),cost=0,n=0;while(level+n<LEVELS_PER_RARITY&&n<count){const price=Math.floor(a.base*Math.pow(1.45,level+n)*Math.pow(1.22,rarityIndex(id)));if(cost+price>save.gold)break;cost+=price;n++}
 return {count:n,cost}
}
function bulkWeaponBuy(id,key,count){const plan=bulkWeaponPlan(id,key,count);if(plan.count!==count||count<1)return false;save.gold-=plan.cost;(save.upgrades[id]||(save.upgrades[id]={}))[key]=localUpgrade(id,key)+count;persist();return true}
function statLabel(g,k){return ({damage:g.damage+(g.pellets?' × '+g.pellets:''),rate:g.rate.toFixed(1)+' tirs/s',mag:g.mag+' balles',reload:g.reload.toFixed(2)+' s',crit:Math.round(g.crit*100)+' %',pierce:g.pierce+' + '+Math.round(g.pierceChance*100)+' %'})[k]}
let bulkKey=null,bulkCount=1;
function renderBulkWeapon(id,key){
 const host=$('bulkWeapon');if(!host)return;bulkKey=key;const max=bulkWeaponPlan(id,key).count;bulkCount=clamp(bulkCount,1,Math.max(1,max));const plan=bulkWeaponPlan(id,key,bulkCount),level=localUpgrade(id,key),g=stats(id),future=stats(id,{[key]:level+plan.count});
 host.classList.remove('hidden');
 host.innerHTML='<div class="bulkStat"><small>'+UP.find(a=>a.key===key).name+' · Niv. '+level+'/5</small><b>'+statLabel(g,key)+'</b></div><div class="bulkNum"><button id="bulkMinus" '+(bulkCount<=1?'disabled':'')+'>−</button><b>'+plan.count+' / '+max+'</b><button id="bulkPlus" '+(bulkCount>=max?'disabled':'')+'>+</button><button id="bulkMax" '+(!max?'disabled':'')+'>MAX</button></div><div class="bulkStat bulkFuture"><small>Niv. '+(level+plan.count)+'/5</small><b>'+statLabel(future,key)+'</b></div><div class="bulkStat"><small>Coût total</small><b>'+plan.cost+' ●</b></div><button class="primary" id="bulkBuy" '+(!plan.count?'disabled':'')+'>VALIDER</button><button id="bulkClose" aria-label="Fermer">✕</button>';
 $('bulkMinus').onclick=()=>{bulkCount--;renderBulkWeapon(id,key)};$('bulkPlus').onclick=()=>{bulkCount++;renderBulkWeapon(id,key)};$('bulkMax').onclick=()=>{bulkCount=max;renderBulkWeapon(id,key)};$('bulkClose').onclick=()=>{host.classList.add('hidden');bulkKey=null};$('bulkBuy').onclick=()=>{if(bulkWeaponBuy(id,key,plan.count)){playSound('coin');bulkKey=null;renderArmory()}};localize(host)
}
// Local test rewards: one redemption per saved profile, not server-side authentication.
const TEST_CODES={FRED:{gold:200000,brains:300}};
function redeemCode(code){const key=String(code).trim().toUpperCase(),reward=TEST_CODES[key];if(!Object.hasOwn(TEST_CODES,key))return 'Code invalide';if(save.redeemedCodes.includes(key))return 'Code déjà utilisé';save.gold+=reward.gold;save.brains+=reward.brains;save.redeemedCodes.push(key);persist();return '+'+reward.gold+' Berry · +'+reward.brains+' cerveaux'}
const KEY_ACTIONS={up:'Avancer',down:'Reculer',left:'Gauche',right:'Droite',jump:'Sauter',reload:'Recharger',skill:'Compétence',build:'Construire',place:'Poser',rotateLeft:'Pivoter à gauche',rotateRight:'Pivoter à droite',tactical:'Mode tactique',wave:'Lancer la vague',heal:'Soin',pause:'Pause'};
const AZERTY_KEYS={up:'z',down:'s',left:'q',right:'d',jump:' ',reload:'r',skill:'a',build:'b',place:'enter',rotateLeft:'x',rotateRight:'e',tactical:'t',wave:'g',heal:'h',pause:'escape'};
const QWERTY_KEYS={...AZERTY_KEYS,up:'w',left:'a',skill:'c'};
function keyMap(){return {...(save.keyboardLayout==='qwerty'?QWERTY_KEYS:AZERTY_KEYS),...save.bindings}}
function downAction(a){return !!keys[keyMap()[a]]}
function keyboardSettings(){
 const k=keyMap(),options=[' ','enter','escape','arrowup','arrowdown','arrowleft','arrowright',...Array.from('abcdefghijklmnopqrstuvwxyz0123456789')];
 return '<label class="languageSetting"><span>Plateforme</span><select id="platformSelect"><option value="mobile" '+(save.platform==='mobile'?'selected':'')+'>Téléphone</option><option value="pc" '+(save.platform==='pc'?'selected':'')+'>PC</option></select></label><div id="keyboardSettings" '+(save.platform==='pc'?'':'class="hidden"')+'><label class="languageSetting"><span>Clavier</span><select id="keyboardLayout"><option value="azerty" '+(save.keyboardLayout!=='qwerty'?'selected':'')+'>AZERTY (ZQSD)</option><option value="qwerty" '+(save.keyboardLayout==='qwerty'?'selected':'')+'>QWERTY (WASD)</option></select></label><div class="keyGrid">'+Object.entries(KEY_ACTIONS).map(([id,label])=>'<label>'+label+'<select data-keybind="'+id+'">'+options.map(v=>'<option value="'+v+'" '+(v===k[id]?'selected':'')+'>'+(v===' '?'ESPACE':v.toUpperCase())+'</option>').join('')+'</select></label>').join('')+'</div><small>Clic droit : caméra · Molette : zoom · Clic gauche : poser</small></div>'
}
function setPlatform(v){save.platform=v==='pc'?'pc':'mobile';document.documentElement.classList.toggle('pcMode',save.platform==='pc');persist();Object.keys(keys).forEach(k=>keys[k]=false);resetJoystick();resetLook();if(typeof syncStartup==='function')syncStartup()}
function bindKeyboardSettings(inGame){
 $('platformSelect').onchange=e=>{setPlatform(e.target.value);settingsPanel(inGame)};
 $('keyboardLayout').onchange=e=>{save.keyboardLayout=e.target.value;save.bindings={};persist();settingsPanel(inGame)};
 document.querySelectorAll('[data-keybind]').forEach(x=>x.onchange=()=>{const id=x.dataset.keybind,old=keyMap()[id],v=x.value,conflict=Object.keys(KEY_ACTIONS).find(a=>a!==id&&keyMap()[a]===v);if(conflict)save.bindings[conflict]=old;save.bindings[id]=v;persist();settingsPanel(inGame)})
}
function keyboardAction(e){
 if(state!=='game'||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
 const k=e.key.toLowerCase(),map=keyMap();
 if(k===map.pause){e.preventDefault();if(e.repeat)return;if(normalDefense){closeDefensePanel();return}if(demolitionMode&&!paused){closeDemolition();return}if(placement&&!paused){cancelPlacement();return}if(paused){paused=false;show('modal',false)}else pause();return}
 if(paused)return;
 keys[k]=true;
 if(Object.values(map).includes(k)||k.startsWith('arrow'))e.preventDefault();
 if(e.repeat)return;
 const actions={jump, reload,skill:activateSkill,build:()=>{closeDefensePanel();closeDemolition();if(!$('buildTray').classList.contains('hidden'))show('buildTray',false);else{cancelPlacement();renderBuild();show('buildTray')}},place:confirmPlacement,rotateLeft:()=>rotatePlacement(-Math.PI/4),rotateRight:()=>rotatePlacement(Math.PI/4),tactical:()=>window.tactical?.open(),wave:launch,heal};
 for(const [a,f] of Object.entries(actions))if(k===map[a]){f();break}
}
const BASE_TARGET={x:1260,y:924};
const ENEMY_TYPES={
 normal:{hp:63,rad:15,speed:71,damage:9},runner:{hp:38,rad:12,speed:122,damage:7},tank:{hp:147,rad:21,speed:48,damage:12},
 dog:{hp:32,rad:11,speed:151,damage:8},bomber:{hp:94,rad:18,speed:65,damage:20},armored:{hp:195,rad:21,speed:49,damage:14},spitter:{hp:82,rad:15,speed:64,damage:10},boss:{hp:544,rad:34,speed:50,damage:18}
};
function chooseEnemyType(n,r=Math.random()){
 if(n>=8&&r<.10)return 'spitter';if(n>=6&&r<.22)return 'armored';if(n>=4&&r<.34)return 'bomber';if(n>=2&&r<.48)return 'dog';if(r>.85&&n>=2)return 'tank';if(r>.65)return 'runner';return 'normal'
}
function shoreSpawn(rad){
 const a0=rand(0,TAU);
 for(let i=0;i<96;i++){
  const a=a0+i*2.39996323,n=.955+(i%3)*.008,x=CX+Math.cos(a)*WIDTH,y=CY+Math.sin(a)*HEIGHT,n0=islandNorm(x,y);
  const q={x:CX+(x-CX)*n/n0,y:CY+(y-CY)*n/n0};
  if(dist(q,p)>320&&!solidAt(q.x,q.y,rad+3))return q
 }
 // No fallback into the base; scan the entire coastal band.
 for(let i=0;i<360;i++){const a=i*TAU/360,x=CX+Math.cos(a)*WIDTH,y=CY+Math.sin(a)*HEIGHT,n0=islandNorm(x,y),q={x:CX+(x-CX)*.98/n0,y:CY+(y-CY)*.98/n0};if(!solidAt(q.x,q.y,rad)&&dist(q,p)>220)return q}
 return null
}
function enemyBlast(e){
 if(e.exploded)return;e.exploded=true;
 for(const b of buildings)if(b.hp>0&&dist(e,b)<95)b.hp-=e.damage*1.35;
 if(dist(e,p)<95&&p.inv<=0){p.hp-=heroIncomingDamage(e.damage,p);p.inv=.28}
 for(let i=0;i<14;i++)particles.push({x:e.x,y:e.y,z:8,vx:rand(-105,105),vy:rand(-105,105),vz:rand(20,65),life:.5,color:'#cf9858',size:rand(3,6)});
 hitEnemy(e,e.hp+1)
}
function spitAttack(e,target){
 if(target===p){if(p.inv<=0){p.hp-=heroIncomingDamage(e.damage,p);p.inv=.28}}
 else target.hp-=e.damage;
 shots.push({a:{x:e.x,y:e.y,z:35},b:{x:target.x,y:target.y,z:18},life:.21,max:.21,acid:true});
 e.attack=1.6;
}

// Preview and purchase all stat upgrades within the current rarity, atomically.
function globalWeaponPlan(id,mode='all',budget=save.gold){
 const levels=Object.fromEntries(UP.map(a=>[a.key,localUpgrade(id,a.key)])),next={...levels};
 const result={id,mode,levels,next,count:0,cost:0};
 if(!save.owned.includes(id))return result;
 const tier=rarityIndex(id),limit=Math.max(0,Math.floor(Math.min(Number(budget)||0,save.gold)));
 const weights={p9:[1.35,1.3,1.08,1.18,.92,.75],viper:[1.4,1.18,1.18,1.32,.82,1],marauder:[1.28,1.15,.98,1.4,.85,1.10],falcon:[1.35,1.2,1.05,1.22,.92,1.08],famas:[1.4,1.15,1.15,1.28,.9,1.04],spectre:[1.15,1.25,1.02,1.2,1.05,1.38],atlas:[1.37,1.05,1.15,1.42,.84,1.12]}[id]||[1,1,1,1,1,1];
 while(true){
  const options=UP.map((a,i)=>{const level=next[a.key],price=Math.floor(a.base*Math.pow(1.45,level)*Math.pow(1.22,tier));return {key:a.key,level,price,i,score:weights[i]/((1+.24*level)*Math.sqrt(price))}}).filter(a=>a.level<LEVELS_PER_RARITY&&a.price<=limit-result.cost);
  if(!options.length)break;
  options.sort(mode==='recommended'?(a,b)=>b.score-a.score||a.price-b.price||a.i-b.i:(a,b)=>a.price-b.price||a.level-b.level||a.i-b.i);
  const a=options[0];next[a.key]++;result.cost+=a.price;result.count++;
 }
 return result
}
function globalWeaponBuy(plan){
 if(!plan||!plan.count)return false;
 const valid=globalWeaponPlan(plan.id,plan.mode);
 if(valid.cost!==plan.cost||valid.count!==plan.count||UP.some(a=>valid.levels[a.key]!==plan.levels[a.key]||valid.next[a.key]!==plan.next[a.key]))return false;
 save.gold-=valid.cost;save.upgrades[plan.id]={...(save.upgrades[plan.id]||{}),...valid.next};persist();return true
}
function renderGlobalWeapon(id,mode){
 const host=$('bulkWeapon');if(!host||!save.owned.includes(id))return;bulkKey=null;
 const plan=globalWeaponPlan(id,mode),g=stats(id),future=stats(id,plan.next);
 host.classList.remove('hidden');
 host.innerHTML='<div class="globalWeaponPanel"><div class="globalWeaponTop"><strong>AMÉLIORATION GLOBALE</strong><div class="globalWeaponTabs"><button id="globalAll" class="'+(mode==='all'?'chosen':'')+'" aria-pressed="'+(mode==='all')+'">Tout améliorer</button><button id="globalRecommended" class="'+(mode==='recommended'?'chosen':'')+'" aria-pressed="'+(mode==='recommended')+'">Conseillé</button></div><button id="bulkClose" aria-label="Fermer">✕</button></div><div class="globalPreview">'+UP.map(a=>'<div class="globalStat"><small>'+a.name+'</small><div><span>'+statLabel(g,a.key)+'</span><span class="globalFuture">'+(plan.next[a.key]===plan.levels[a.key]?' —':' → '+statLabel(future,a.key))+'</span></div><small>Niv. '+plan.levels[a.key]+' → '+plan.next[a.key]+'/5</small></div>').join('')+'</div><div class="globalWeaponBottom"><div><small>Niveaux prévus</small><b>'+plan.count+'</b></div><div><small>Coût total</small><b>'+plan.cost+' ●</b></div><div><small>Solde restant</small><b>'+(save.gold-plan.cost)+' ●</b></div><button class="primary" id="globalBuy" '+(!plan.count?'disabled':'')+'>VALIDER</button></div>'+(!plan.count?'<small>Aucune amélioration disponible</small>':'')+'</div>';
 $('globalAll').onclick=()=>renderGlobalWeapon(id,'all');$('globalRecommended').onclick=()=>renderGlobalWeapon(id,'recommended');$('bulkClose').onclick=()=>host.classList.add('hidden');
 $('globalBuy').onclick=()=>{if(globalWeaponBuy(plan)){playSound('coin');renderArmory()}else renderGlobalWeapon(id,mode)};
 localize(host)
}

// Bosses spawn on cardinal lanes, only in a reachable navigation cell.
function bossAxisSpawn(rad){
 const l=navLayer(rad);ensureFlow(l,p.x,p.y);const candidates=[];
 for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])for(const n of [.86,.78,.70,.62,.54]){
  const x=CX+Math.cos(a)*WIDTH,y=CY+Math.sin(a)*HEIGHT,n0=islandNorm(x,y);
  const q={x:CX+(x-CX)*n/n0,y:CY+(y-CY)*n/n0};
  if(dist(q,p)>220&&!solidAt(q.x,q.y,rad+3)&&l.field[navIndex(l,q.x,q.y)]>=0)candidates.push(q);
 }
 return candidates.length?candidates[Math.floor(Math.random()*candidates.length)]:null;
}
