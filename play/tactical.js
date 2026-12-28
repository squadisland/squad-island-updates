/* Aerial construction editor. Uses the same world coordinates, defenses and materials as combat. */
'use strict';
(()=>{
 const screen=$('tacticalScreen'), canvas=$('tacticalCanvas'), g=canvas.getContext('2d',{alpha:false});
 const GRID=20;
 let dragMode=localStorage.getItem('squad-build-drag')==='1';
 const modeButton=document.createElement('button');modeButton.className='tacDirectToggle';modeButton.type='button';function modeLabel(){modeButton.textContent=dragMode?'POSE : ON':'POSE : OFF';modeButton.setAttribute('aria-pressed',String(dragMode))}modeLabel();modeButton.onclick=()=>{dragMode=!dragMode;localStorage.setItem('squad-build-drag',dragMode?'1':'0');modeLabel();};$('tacGrid').after(modeButton);
 let opened=false, cx=CX,cy=CY,scale=1,baseScale=1,minScale=.15,maxScale=2.3,vw=1,vh=1,dpr=1,grid=true,ranges=true;
 let selectedDefense=null,draft=null,demolishing=false,dirty=true,noticeUntil=0,noticeText='',pointers=new Map(),gesture=null;
 function allowed(){return opened&&state==='game'&&phase==='prep'&&!paused}
 function flag(){dirty=true}
 function dimensions(reset=false){
  const r=canvas.getBoundingClientRect(),width=Math.max(1,r.width),height=Math.max(1,r.height),pixelRatio=Math.min(devicePixelRatio||1,1.65);
  if(!reset&&vw===width&&vh===height&&dpr===pixelRatio)return false;
  vw=width;vh=height;dpr=pixelRatio;canvas.width=Math.round(vw*dpr);canvas.height=Math.round(vh*dpr);
  minScale=Math.min(vw/WIDTH,vh/HEIGHT)*.92;
  baseScale=clamp(Math.min(vw,vh)/480,.45,1.15);
  maxScale=Math.max(2.3,baseScale*2);
  scale=reset?baseScale:clamp(scale,minScale,maxScale);boundCamera();flag();return true;
 }
 function boundCamera(){
  const halfX=vw/(2*scale),halfY=vh/(2*scale);
  cx=halfX*2>=WIDTH?CX:clamp(cx,halfX,WIDTH-halfX);
  cy=halfY*2>=HEIGHT?CY:clamp(cy,halfY,HEIGHT-halfY);
 }
 function world(x,y){return {x:cx+(x-vw/2)/scale,y:cy+(y-vh/2)/scale}}
 function point(e){const r=canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
 function zoomTo(z,x=vw/2,y=vh/2,anchor=world(x,y)){
  scale=clamp(z,minScale,maxScale);cx=anchor.x-(x-vw/2)/scale;cy=anchor.y-(y-vh/2)/scale;boundCamera();flag();updateTools();
 }
 function updateTools(){
  $('tacZoomOut').disabled=scale<=minScale+.001;$('tacZoomIn').disabled=scale>=maxScale-.001;
  $('tacZoomReset').textContent=Math.round(scale/baseScale*100)+'%';
  $('tacGrid').setAttribute('aria-pressed',String(grid));$('tacRanges').setAttribute('aria-pressed',String(ranges));
 }
 function clearPointers(){for(const id of pointers.keys()){try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id)}catch(_){}}pointers.clear();gesture=null}
 function open(){
  if(state!=='game'||phase!=='prep'||paused||opened)return false;
  closeDefensePanel();closeDemolition();cancelPlacement();show('buildTray',false);zoomHold=null;resetDualZoom();resetJoystick();resetLook();resetBuildDrag();
  Object.keys(keys).forEach(k=>keys[k]=false);
  opened=true;selectedDefense=null;draft=null;demolishing=false;clearPointers();noticeText='';noticeUntil=0;
  show('hud',false);show('tacticalScreen',true);cx=p.x;cy=p.y;dimensions(true);
  renderCatalog();buildToggles($('tacToggles'),()=>{refresh();flag()});refresh();flag();return true;
 }
 function close(restore=true){
  if(!opened)return false;
  opened=false;clearPointers();draft=null;selectedDefense=null;demolishing=false;noticeText='';noticeUntil=0;
  show('tacticalScreen',false);
  resetJoystick();resetLook();resetBuildDrag();resetDualZoom();Object.keys(keys).forEach(k=>keys[k]=false);
  if(restore&&state==='game'){show('hud',true);show('prep',phase==='prep');updateHud()}
  return true;
 }
 function renderCatalog(){
  $('tacCatalog').innerHTML=BUILDS.map(buildCandidate).map(b=>'<button class="tacBuildCard" data-tac-build="'+b.id+'"><span class="tacBuildGlyph" aria-hidden="true">'+b.icon+'</span><div><b>'+b.name+'</b><small>'+b.cost+' ▥</small></div></button>').join('');
  document.querySelectorAll('[data-tac-build]').forEach(btn=>btn.onclick=()=>choose(btn.dataset.tacBuild));
 }
 function validSelection(){return selectedDefense&&buildings.includes(selectedDefense)&&selectedDefense.hp>0}
 function choose(id){
  if(!allowed())return false;
  const def=BUILDS.find(b=>b.id===id);if(!def||materials<buildPrice(def))return false;
  selectedDefense=null;demolishing=false;draft={def,x:null,y:null,angle:0,original:null};
  refresh();flag();return true;
 }
 function selectDefense(b){if(!allowed()||!buildings.includes(b)||b.hp<=0)return false;draft=null;selectedDefense=b;demolishing=false;refresh();flag();return true}
 function clearChoice(){draft=null;selectedDefense=null;demolishing=false;refresh();flag()}
 function moveSelected(){
  if(!allowed()||!validSelection()||window.coopTest?.active)return false;
  const b=selectedDefense;
  draft={def:b,x:b.x,y:b.y,angle:b.angle||0,original:b};demolishing=false;
  refresh();flag();return true;
 }
 function candidate(){
  if(!draft||draft.x===null||draft.y===null)return null;
  const b=draft.original;
  return snapWall({...draft.def,x:draft.x,y:draft.y,angle:draft.angle,max:b?b.max:draft.def.hp,hp:b?b.hp:draft.def.hp,cost:b?0:buildPrice(draft.def),preview:true},b)
 }
 function reason(){
  const b=candidate();
  if(!b)return 'Choisis un emplacement';
  if(draft.original&&!buildings.includes(draft.original))return 'Aucune construction sélectionnée';
  return placementReason(b,draft.original);
 }
 function setPoint(x,y){
  if(!draft)return false;
  draft.x=grid?Math.round(x/GRID)*GRID:x;draft.y=grid?Math.round(y/GRID)*GRID:y;refreshDraft();flag();return true;
 }
 function setAngle(value){
  if(!draft)return;
  draft.angle=((Number(value)||0)%360+360)%360*Math.PI/180;refreshDraft();flag();
 }
 function getAngle(){return draft?Math.round(((draft.angle*180/Math.PI)%360+360)%360)%360:0}
 function cancelDraft(){
  if(!allowed()||!draft)return;
  selectedDefense=draft.original&&buildings.includes(draft.original)?draft.original:null;
  draft=null;demolishing=false;refresh();flag();
 }
 function confirmDraft(){
  if(!allowed()||!draft||reason())return false;
  const b=candidate();
  if(window.coopTest?.active){
   if(draft.original||!window.coopTest.build({...b,tactical:true}))return false;
   draft=canChain(b,window.coopTest.guest?b.cost:0)?{def:buildDefinition(b.id),x:null,y:null,angle:b.angle,original:null}:null;
   selectedDefense=null;refresh();flag();return true
  }
  if(draft.original){
   const original=draft.original,delta=b.angle-(original.angle||0);
   original.x=b.x;original.y=b.y;original.angle=b.angle;
   if(original.fireAngle!==undefined)original.fireAngle+=delta;
   selectedDefense=original;draft=null;notice('Défense déplacée',true);
  }else{
   if(materials<b.cost)return false;
   materials-=b.cost;const {preview,...built}=b;const placed={...built,hp:b.max,fire:0};
   buildings.push(placed);if(canChain(placed)){draft={def:buildDefinition(placed.id),x:null,y:null,angle:b.angle,original:null};selectedDefense=null}else{selectedDefense=placed;draft=null}notice('Construction validée',true);
  }
  playSound('coin');refresh();flag();return true;
 }
 function refund(b){return defenseRefund(b)}
 function repairPrice(b){return Math.max(0,Math.ceil((b.max-b.hp)/5))}
 function repairSelected(){
  if(!allowed()||!validSelection())return false;
  const price=repairPrice(selectedDefense);if(!price||materials<1)return false;
  repair(selectedDefense);notice('Défense réparée · -'+price+' ▥',true);refresh();flag();return true;
 }
 function promptDemolish(){if(!allowed()||!validSelection())return false;demolishing=true;refresh();return true}
 function demolishSelected(){
  if(!allowed()||!validSelection()||!demolishing)return false;
  if(window.coopTest?.active){window.coopTest.action('demolish',selectedDefense);selectedDefense=null;draft=null;demolishing=false;refresh();return true;}
  const amount=refund(selectedDefense);materials+=amount;buildings=buildings.filter(b=>b!==selectedDefense);
  selectedDefense=null;draft=null;demolishing=false;notice('Défense démontée · +'+amount+' ▥',true);refresh();flag();return true;
 }
 function notice(message,good){
  noticeText=message;noticeUntil=performance.now()+2400;$('tacNotice').textContent=message;
  $('tacNotice').className='tacNotice '+(good?'valid':'invalid');localize($('tacNotice'));
 }
 function refreshDraft(){
  if(!draft)return;
  const b=candidate(),why=b?reason():dragMode?'Glisse le doigt sur la carte pour placer la défense.':'Touche la carte pour choisir un emplacement.';
  $('tacDraftTitle').textContent=draft.def.name;$('tacDraftCost').textContent=draft.original?'Déplacer sans frais':buildPrice(draft.def)+' ▥';
  $('tacDraftStatus').textContent=why||(b?.snapped?'Raccord aimanté':'Emplacement disponible');
  $('tacDraftStatus').className=!b?'':why?'invalid':'valid';
  $('tacAngle').value=String(getAngle());$('tacAngleValue').textContent=getAngle()+'°';
  $('tacConfirm').disabled=!b||!!why;
  $('tacConfirm').textContent=draft.original?'CONFIRMER LE DÉPLACEMENT':'CONFIRMER LA POSE';
  $('tacMapHint').textContent=b?'Glisse la défense ou touche un autre emplacement.':'Touche la carte pour choisir un emplacement.';
  localize($('tacMapHint'));localize($('tacDraft'));
 }
 function refresh(){
  $('tacWave').textContent='VAGUE '+wave;$('tacGold').textContent=save.gold;$('tacBrains').textContent=save.brains;$('tacMaterials').textContent=materials;
  updateTools();
  if(!validSelection())selectedDefense=null;
  document.querySelectorAll('[data-tac-build]').forEach(btn=>{const b=BUILDS.find(x=>x.id===btn.dataset.tacBuild);btn.disabled=materials<buildPrice(b);btn.querySelector('small').textContent=buildPrice(b)+' ▥';btn.classList.toggle('active',!!draft&&!draft.original&&draft.def.id===b.id);btn.setAttribute('aria-pressed',String(!!draft&&!draft.original&&draft.def.id===b.id))});
  show('tacEmpty',!draft&&!selectedDefense);show('tacDraft',!!draft);
  show('tacSelected',!draft&&!!selectedDefense&&!demolishing);show('tacDemolishPrompt',!!selectedDefense&&demolishing);
  if(draft)refreshDraft();
  if(selectedDefense){
   const b=selectedDefense,price=repairPrice(b);$('tacMove').disabled=!!window.coopTest?.active;
   $('tacSelectedTitle').textContent=b.name;
   $('tacSelectedHp').textContent=Math.ceil(b.hp)+' / '+Math.ceil(b.max)+' '+(save.lang==='en'?'HP':'PV');
   $('tacSelectedFill').style.width=100*clamp(b.hp/b.max,0,1)+'%';
   $('tacRepairCost').textContent=price+' ▥';$('tacRepair').disabled=price===0||materials<1;
   if(upgradeEligible(b)&&!draft&&!demolishing){renderDefensePanel($('tacDefenseUpgrade'),b,()=>{ $('tacMaterials').textContent=materials;$('tacSelectedHp').textContent=Math.ceil(b.hp)+' / '+b.max+' PV';$('tacSelectedTitle').textContent=b.name;$('tacSelectedFill').style.width=100*clamp(b.hp/b.max,0,1)+'%';const newPrice=repairPrice(b);$('tacRepairCost').textContent=newPrice+' ▥';$('tacRepair').disabled=newPrice===0||materials<1;$('tacRefund').textContent='+'+refund(b)+' ▥';$('tacRefundConfirm').textContent='+'+refund(b)+' ▥';flag();document.querySelectorAll('[data-tac-build]').forEach(btn=>{const def=buildDefinition(btn.dataset.tacBuild);btn.disabled=materials<buildPrice(def);btn.querySelector('small').textContent=buildPrice(def)+' ▥'})})}else $('tacDefenseUpgrade').innerHTML='';
   $('tacRefund').textContent='+'+refund(b)+' ▥';$('tacRefundConfirm').textContent='+'+refund(b)+' ▥';
  }
  $('tacMapHint').textContent=draft?(candidate()?'Glisse la défense ou touche un autre emplacement.':'Touche la carte pour choisir un emplacement.'):'Glisse pour déplacer la carte · Pince pour zoomer';
  localize(screen);flag();
 }
 function tap(x,y){
  const w=world(x,y);
  if(draft){setPoint(w.x,w.y);return}
  const hit=[...buildings].reverse().find(b=>b.hp>0&&footprint(b,w.x,w.y,Math.max(3,8/scale)));
  if(hit)selectDefense(hit);else clearChoice();
 }
 // Touch interaction: single-finger drag pans the map, except on the ghost;
 // a single tap moves the ghost or selects an existing defense. Two fingers pinch/translate.
 canvas.addEventListener('pointerdown',e=>{
  if(!allowed()||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();const pt=point(e);pointers.set(e.pointerId,pt);try{canvas.setPointerCapture(e.pointerId)}catch(_){}
  if(pointers.size===1){
   const w=world(pt.x,pt.y),b=candidate(),onGhost=b&&footprint(b,w.x,w.y,Math.max(5,10/scale));
   if(dragMode&&draft&&!onGhost){setPoint(w.x,w.y);gesture={mode:'ghost',start:pt,last:pt,moved:false,offset:{x:0,y:0}}}else gesture={mode:onGhost?'ghost':'pan',start:pt,last:pt,moved:false,offset:onGhost?{x:b.x-w.x,y:b.y-w.y}:null}
  }else if(pointers.size===2){
   const [a,b]=[...pointers.values()],mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
   gesture={mode:'pinch',distance:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y)),anchor:world(mx,my),startScale:scale,moved:true}
  }
 });
 canvas.addEventListener('pointermove',e=>{
  if(!allowed()||!pointers.has(e.pointerId)||!gesture)return;
  e.preventDefault();const pt=point(e);pointers.set(e.pointerId,pt);
  if(pointers.size>=2&&gesture.mode==='pinch'){
   const [a,b]=[...pointers.values()],mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
   zoomTo(gesture.startScale*Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))/gesture.distance,mx,my,gesture.anchor);return;
  }
  if(pointers.size!==1)return;
  if(!gesture.moved&&Math.hypot(pt.x-gesture.start.x,pt.y-gesture.start.y)<6)return;
  gesture.moved=true;
  if(gesture.mode==='ghost'&&draft){const w=world(pt.x,pt.y);setPoint(w.x+gesture.offset.x,w.y+gesture.offset.y)}
  else{cx-=(pt.x-gesture.last.x)/scale;cy-=(pt.y-gesture.last.y)/scale;boundCamera();flag()}
  gesture.last=pt;
 });
 function pointerEnd(e,cancel=false){
  if(!pointers.has(e.pointerId))return;const pt=pointers.get(e.pointerId),was=gesture,multiple=pointers.size>1;
  pointers.delete(e.pointerId);try{if(canvas.hasPointerCapture?.(e.pointerId))canvas.releasePointerCapture(e.pointerId)}catch(_){}
  if(multiple&&pointers.size===1){const last=[...pointers.values()][0];gesture={mode:'pan',start:last,last,moved:true};return}
  if(!pointers.size){gesture=null;if(!cancel&&was&&!was.moved&&allowed())tap(pt.x,pt.y)}
 }
 canvas.addEventListener('pointerup',e=>pointerEnd(e));canvas.addEventListener('pointercancel',e=>pointerEnd(e,true));canvas.addEventListener('lostpointercapture',e=>pointerEnd(e,true));
 canvas.addEventListener('wheel',e=>{if(!allowed())return;e.preventDefault();const pt=point(e);zoomTo(scale*Math.exp(-e.deltaY*.0018),pt.x,pt.y)},{passive:false});
 $('tacticalEnter').onclick=open;$('tacticalExit').onclick=()=>close();
 $('tacZoomOut').onclick=()=>zoomTo(scale/1.26);$('tacZoomIn').onclick=()=>zoomTo(scale*1.26);
 $('tacZoomReset').onclick=()=>{cx=CX;cy=CY;zoomTo(minScale,vw/2,vh/2,{x:CX,y:CY})};
 $('tacCenter').onclick=()=>{cx=p.x;cy=p.y;zoomTo(baseScale,vw/2,vh/2,{x:p.x,y:p.y})};
 $('tacGrid').onclick=()=>{grid=!grid;if(grid&&draft&&candidate())setPoint(draft.x,draft.y);updateTools();flag()};
 $('tacRanges').onclick=()=>{ranges=!ranges;updateTools();flag()};
 $('tacAngle').oninput=e=>setAngle(e.target.value);
 $('tacRotateLeft').onclick=()=>setAngle(getAngle()-buildRotationStep(draft?.def));
 $('tacRotateRight').onclick=()=>setAngle(getAngle()+buildRotationStep(draft?.def));
 $('tacCancel').onclick=cancelDraft;$('tacConfirm').onclick=confirmDraft;
 $('tacMove').onclick=moveSelected;$('tacRepair').onclick=repairSelected;$('tacDemolish').onclick=promptDemolish;
 $('tacDemolishCancel').onclick=()=>{demolishing=false;refresh()};$('tacDemolishConfirm').onclick=demolishSelected;
 function key(e){
  if(!allowed())return;
  if(e.key==='Escape'||(save.platform==='pc'&&e.key.toLowerCase()===keyMap().pause)){e.preventDefault();if(demolishing){demolishing=false;refresh()}else if(draft)cancelDraft();else close();return}
  if(e.target?.tagName==='INPUT'||e.target?.tagName==='BUTTON')return;
  if((e.key==='Enter'||(save.platform==='pc'&&e.key.toLowerCase()===keyMap().place))&&draft){e.preventDefault();confirmDraft();return}
  const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]},d=dirs[e.key];
  if(d){e.preventDefault();cx+=d[0]*65/scale;cy+=d[1]*65/scale;boundCamera();flag()}
  else if(e.key==='+'||e.key==='=')zoomTo(scale*1.26);else if(e.key==='-')zoomTo(scale/1.26);
 }
 // The aerial view is an orthographic plan. Terrain and props come from the live map.
 const colors={wall:'#b7a074',sand:'#bab494',turret:'#a3b4a1',miniTurret:'#a9bf75',spike:'#a0a9a0'};
 function near(x,y,margin=300){return Math.abs(x-cx)<vw/(2*scale)+margin&&Math.abs(y-cy)<vh/(2*scale)+margin}
 function rect(x,y,w,h,fill,stroke=null){g.fillStyle=fill;g.fillRect(x,y,w,h);if(stroke){g.strokeStyle=stroke;g.strokeRect(x,y,w,h)}}
 function disk(x,y,r,fill,stroke=null){g.beginPath();g.arc(x,y,r,0,TAU);if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.strokeStyle=stroke;g.stroke()}}
 function drawProp(o){
  if(!near(o.x,o.y,120))return;
  const type=o.kind,r=(o.r||12),w=o.w||({wreck:65,barrels:26,crate:34,crane:45,tower:45,fence:39,boat:83}[type]||38),d=o.d||({wreck:33,barrels:24,crate:34,crane:45,tower:45,fence:8,boat:38}[type]||w*.65);
  if(type==='grass'){disk(o.x,o.y,3,'#b3c18b51');return}
  if(type==='stone'||type==='basalt'){disk(o.x+3,o.y+5,r*.86,'#131d1c55');disk(o.x,o.y,r*.78,type==='basalt'?'#525956':'#81877a','#333b37');return}
  g.save();g.translate(o.x,o.y);g.rotate(o.a||0);
  if(type==='crate'||type==='barrels'){rect(-w/2+4,-d/2+4,w,d,'#111b174f');rect(-w/2,-d/2,w,d,type==='crate'?'#ae936a':'#687f6e','#25392f');g.strokeStyle='#e2d4a875';g.beginPath();g.moveTo(-w/2,-d/2);g.lineTo(w/2,d/2);g.stroke()}
  else if(type==='fence'){rect(-w/2,-d/2,w,d,'#777b66','#35453c');rect(-3,-8,6,16,'#a5a58d')}
  else{
   rect(-w/2+5,-d/2+5,w,d,'#101c1966');
   const c=o.color||({shed:'#8a9788',hut:'#af9167',container:'#a17b60',wreck:'#abad9e',tower:'#819384',crane:'#c0a76e',boat:'#8caaa7'}[type]||'#7c8979');
   rect(-w/2,-d/2,w,d,c,'#25352ea8');
   if(['shed','hut','container'].includes(type)){g.strokeStyle='#263a2e66';g.beginPath();g.moveTo(-w/2,0);g.lineTo(w/2,0);g.stroke();if(type==='container'){for(let x=-w/2+7;x<w/2;x+=9)rect(x,-d/2+3,1,d-6,'#293a2b60')}}
   else if(type==='wreck'){rect(-w*.26,-d*.38,w*.42,d*.76,'#485e5a');rect(w*.1,-d*.32,w*.22,d*.64,'#647471')}
  }
  g.restore();
 }
 function drawTree(o){if(!near(o.x,o.y,60))return;const r=Math.max(12,(o.w||28)*.55);disk(o.x+r*.3,o.y+r*.4,r,'#172a2070');disk(o.x,o.y,r,'#385f3b','#30492f');disk(o.x-r*.3,o.y-r*.3,r*.57,'#668052');disk(o.x+r*.25,o.y+r*.2,r*.46,'#4e7045')}
 function turretRange(b){return b.id==='turret'?turretValue(b,'range'):b.skillTurret?280:0}
 function drawRange(b,strong=false,invalid=false){
  const range=turretRange(b);if(!range)return;
  g.save();g.lineWidth=(strong?2:1)/scale;g.setLineDash([6/scale,5/scale]);disk(b.x,b.y,range,strong?(invalid?'#d3604a18':'#acdc8c13'):'#a6d9a008',strong?(invalid?'#ef8e7c':'#d7f0a8'):'#b0d79a5c');g.restore();
 }
 function drawDefense(b,ghost=false,bad=false,selected=false,old=false){
  if(!near(b.x,b.y,200))return;
  g.save();g.translate(b.x,b.y);g.rotate(b.angle||0);g.lineWidth=1.5/scale;
  const w=b.w,d=b.d,color=ghost?(bad?'#e77b67':'#b6e695'):(isWall(b)?WALL_TIERS[wallTier(b)].color:b.id==='wire'?'#9ca8a3':colors[b.id]||'#b7bda0');
  if(old)g.globalAlpha=.35;
  rect(-w/2+3,-d/2+3,w,d,'#09120fb0');
  rect(-w/2,-d/2,w,d,color,ghost?(bad?'#ffd0bf':'#e6ffd0'):'#243b2c');
  if(isWall(b)){for(let x=-w/2+4;x<w/2;x+=12)rect(x,-d/2+3,2,d-6,'#594e3b7c');rect(-w/2+2,-3,w-4,6,'#6a5a43a0')}
  else if(b.id==='sand'){for(let x=-w/2+10;x<w/2;x+=19)disk(x,0,Math.min(11,d/2-2),'#6b755655','#57604b66')}
  else if(b.id==='wire'){for(let x=-w/2+9;x<w/2;x+=15)for(let y=-d/2+9;y<d/2;y+=16){g.beginPath();g.moveTo(x,y-6);g.lineTo(x-5,y+5);g.lineTo(x+5,y+5);g.closePath();g.fillStyle='#394b40';g.fill()}}
  else{disk(0,0,w*.32,'#43594b','#202f28');rect(-6,-4,w*.7,8,'#28382d','#b0c1a0');if(b.skillTurret)rect(-w*.24,-w*.22,w*.18,w*.18,'#e7c278')}
  if(ghost||selected){g.setLineDash(ghost?[6/scale,3/scale]:[]);g.lineWidth=2.5/scale;g.strokeStyle=ghost?(bad?'#ff9b83':'#caffaa'):'#ffd18a';g.strokeRect(-w/2-4/scale,-d/2-4/scale,w+8/scale,d+8/scale);g.setLineDash([])}
  g.restore();
  if(b.hp<b.max&&!ghost){const bw=Math.max(22/scale,b.w*.7),y=b.y-Math.max(b.d,b.w)*.48-9/scale;rect(b.x-bw/2,y,bw,4/scale,'#17251e');rect(b.x-bw/2,y,bw*clamp(b.hp/b.max,0,1),4/scale,'#c7df9d')}
 }
 function render(){
  if(!opened)return;if(phase!=='prep'||state!=='game'){close();return}dimensions();if(window.coopTest?.active){dirty=true;}
  if(noticeText&&performance.now()>noticeUntil){noticeText='';$('tacNotice').textContent=''}
  if(!dirty)return;dirty=false;
  g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=activeMap().sea;g.fillRect(0,0,vw,vh);g.save();
  g.translate(vw/2-cx*scale,vh/2-cy*scale);g.scale(scale,scale);
  g.drawImage(terrain,0,0,WIDTH,HEIGHT);rect(0,0,WIDTH,HEIGHT,'#0e20192b');
  if(grid){
   const spacing=scale<.32?100:GRID,left=Math.max(0,cx-vw/(2*scale)),right=Math.min(WIDTH,cx+vw/(2*scale)),top=Math.max(0,cy-vh/(2*scale)),bottom=Math.min(HEIGHT,cy+vh/(2*scale));
   g.strokeStyle='#e5ead32e';g.lineWidth=.65/scale;g.beginPath();
   for(let x=Math.ceil(left/spacing)*spacing;x<=right;x+=spacing){g.moveTo(x,top);g.lineTo(x,bottom)}
   for(let y=Math.ceil(top/spacing)*spacing;y<=bottom;y+=spacing){g.moveTo(left,y);g.lineTo(right,y)}g.stroke()
  }
  if(save.baseMarker){g.save();g.strokeStyle='#f0f3dbb0';g.lineWidth=Math.max(1.7/scale,2);g.setLineDash([17,11]);g.strokeRect(CX-BASE_MARKER_SIZE/2,CY-BASE_MARKER_SIZE/2,BASE_MARKER_SIZE,BASE_MARKER_SIZE);g.restore()}
  g.lineWidth=1/scale;for(const c of curbs)if(near(c.x,c.y,20)){g.save();g.translate(c.x,c.y);g.rotate(c.a);rect(-c.w/2,-c.d/2,c.w,c.d,'#a5aca096');g.restore()}for(const o of props)drawProp(o);for(const o of trees)drawTree(o);
  const b=candidate(),bad=b?!!reason():false;
  if(ranges){for(const o of buildings)if(o!==draft?.original)drawRange(o,o===selectedDefense);if(b)drawRange(b,true,bad)}
  for(const o of buildings)if(o.hp>0)drawDefense(o,false,false,o===selectedDefense&&!draft,o===draft?.original);
  if(b)drawDefense(b,true,bad);
  // Marker is the survivor's true position, never a camera or movement target.
  g.lineWidth=2/scale;disk(p.x,p.y,Math.max(15,9/scale),'#274535','#ddf1bf');disk(p.x,p.y,Math.max(5,3/scale),'#bfe4a6');
  const radius=Math.max(15,9/scale);g.beginPath();g.moveTo(p.x,p.y);g.lineTo(p.x+Math.cos(p.angle)*radius,p.y+Math.sin(p.angle)*radius);g.strokeStyle='#e4efca';g.stroke();
  g.restore();
 }
 window.tactical={refreshNetwork:()=>{if(opened)refresh()},active:()=>opened,open,close,render,key,clearPointers};
 // Functions remain inside this module; the global game loop only queries active/render.
})();
