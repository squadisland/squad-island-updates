/* Original, articulated 3D survivor models. Shared mesh geometry in preview and combat. */
'use strict';
const HERO_STYLES={
 soldier:{body:'#777b63',pants:'#555b48',dark:'#343b32',trim:'#a99b78',metal:'#71816b',skin:'#c59473',hair:'#44352f',boot:'#313b35',width:1,scale:1.13},
 berserker:{body:'#9c392e',pants:'#353038',dark:'#462a2c',trim:'#e2a35d',metal:'#9d5339',skin:'#ba805d',hair:'#362d32',boot:'#362c2c',width:1.04,scale:1.14},
 shadow:{body:'#27454d',pants:'#263741',dark:'#182a31',trim:'#69c7b9',metal:'#45676d',skin:'#ceb093',hair:'#b9c9ce',boot:'#263a40',width:.86,scale:1.13},
 titan:{body:'#3f5265',pants:'#354652',dark:'#25343d',trim:'#60b8df',metal:'#8da7b7',skin:'#ae836b',hair:'#3b414a',boot:'#35454f',width:1.19,scale:1.17},
 engineer:{body:'#c4873f',pants:'#454e4a',dark:'#303d3b',trim:'#edc878',metal:'#7a8980',skin:'#986d50',hair:'#362c28',boot:'#3c4039',width:1.02,scale:1.12}
};
function drawHeroMesh(api,m,sh,e,preview=false){
 const {coord,cube,tapered,sphere,beam,ring,shadow,tri,vertex,norm,shade}=api;
 const id=e.hero||save.hero||'soldier',c=HERO_STYLES[id]||HERO_STYLES.soldier;
 const titan=id==='titan',shadowHero=id==='shadow',berserker=id==='berserker',eng=id==='engineer',soldier=id==='soldier';
 const scale=c.scale,wide=c.width,angle=e.angle||0,lift=preview?0:e.z||0,detail=e.coopLowDetail?{...graphicsPreset(),segments:5,bands:3}:graphicsPreset(),headScale=1.13;
 const landing=preview||!e.landing?0:Math.sin(Math.PI*(1-.75*clamp(e.landing/LANDING_DURATION,0,1)));
 const origin=coord(e.x,e.y,lift,angle),q=(x,y,z)=>{
  const head=z>=47?headScale:1;
  const bend=4.8*landing*clamp((z-8)/19,0,1);
  return origin(x*scale*head,y*wide*scale*head,((z>=47?47+(z-47)*head:z)-bend)*scale)
 };
 const rnd=(x,y,z,rx,ry,rz,col,segments=12,bands=7)=>sphere(m,...q(x,y,z),rx*scale*(z>=47?headScale:1),ry*wide*scale*(z>=47?headScale:1),rz*scale*(z>=47?headScale:1),angle,col,preview?segments:Math.min(segments,detail.segments),preview?bands:Math.min(bands,detail.bands),true);
 const box=(x,y,z,w,d,h,col,extra=0,top=null)=>cube(m,...q(x,y,z),w*scale,d*wide*scale,h*scale,angle+extra,col,top);
 const seam=(a,b,w,col)=>beam(m,q(...a),q(...b),w*scale,col);
 const limb=(A,B,r1,r2,col,n=10)=>tapered(m,q(...A),q(...B),r1*scale,r2*scale,col,preview?n:Math.min(n,detail.segments));
 // Beveled tactical armor plates with cut corners, inset faces and solid edges.
 function plate(x,y,z,w,h,d,col,edge=c.dark){
  const cut=Math.min(w,h)*.15,outline=[[-w/2+cut,-h/2],[w/2-cut,-h/2],[w/2,-h/2+cut],[w/2,h/2-cut],[w/2-cut,h/2],[-w/2+cut,h/2],[-w/2,h/2-cut],[-w/2,-h/2+cut]];
  for(let i=0;i<8;i++){const a=outline[i],b=outline[(i+1)%8],A=q(x,y+a[0],z+a[1]),B=q(x,y+b[0],z+b[1]),C=q(x+d,y+b[0]*.92,z+b[1]*.92),D=q(x+d,y+a[0]*.92,z+a[1]*.92);tri(m,A,B,C,edge);tri(m,A,C,D,edge);tri(m,q(x+d,y,z),D,C,col)}
 }
 // A rounded elliptical clothing shell with continuous vertex normals.
 function loft(rows,col,n=12){
  if(!preview)n=Math.min(n,detail.segments+1);const ca=Math.cos(angle),sa=Math.sin(angle);
  const at=(r,t)=>q(r[1]+r[3]*Math.cos(t),r[2]+r[4]*Math.sin(t),r[0]);
  const normal=(r,t,slope)=>{const a=Math.cos(t)/r[3],b=Math.sin(t)/(r[4]*wide),v=norm([a,b,slope]);return [v[0]*ca-v[1]*sa,v[0]*sa+v[1]*ca,v[2]]};
  for(let j=0;j<rows.length-1;j++){
   const a=rows[j],b=rows[j+1],height=b[0]-a[0],slope=-(b[3]-a[3])/Math.max(.15,height)/Math.max(a[3],1);
   for(let i=0;i<n;i++){let t=i*TAU/n,u=(i+1)*TAU/n,vs=[at(a,t),at(b,t),at(b,u),at(a,u)],ns=[normal(a,t,slope),normal(b,t,slope),normal(b,u,slope),normal(a,u,slope)];
    for(const k of [0,1,2,0,2,3])vertex(m,vs[k],ns[k],col)}
  }
  for(const [r,sign] of [[rows[0],-1],[rows[rows.length-1],1]])for(let i=0;i<n;i++)tri(m,q(r[1],r[2],r[0]),at(r,i*TAU/n),at(r,(i+1)*TAU/n),col,[0,0,sign]);
 }
 if(!preview){shadow(sh,e.x,e.y,13*scale*(1-lift*.004),9*wide*scale*(1-lift*.004),5+lift*.12,7+lift*.16,.30-lift*.003,angle);ring(sh,e.x,e.y,22,22,.95,[.68,.90,.63,.78],0,2.2);if(e.skillRemaining>0){const r=27+Math.sin(time*5)*2;ring(sh,e.x,e.y,r,r,1.15,c.trim,0,2.1)}}
 const gait=preview?0:Math.sin(e.step||0)*6.5,tuck=e.vz&&lift>0?Math.min(lift*.15,6):0;
 const pelvisZ=27-(!preview&&e.vz<0?Math.max(0,1-lift/10)*2:0);
 // Articulated feet, fitted trousers, armored knees and soles.
 for(const side of [-1,1]){
  const off=preview?(side===1?2.3:-1.6):gait*side, footZ=Math.max(0,off*.36)+tuck*.5,thigh=side*(titan?5:4.5);
  const hip=[-.1,thigh,pelvisZ],knee=[off*.55+tuck+landing*3.5,side*4.5,15+footZ*.4],ankle=[off,side*4.5,5+footZ];
  limb(hip,knee,titan?4.7:4.1,3.0,c.pants,11);rnd(...knee,3.05,3,3.15,c.pants,9,5);limb(knee,ankle,3.2,2.25,c.dark,10);
  // Raised shin guards, knee plates and boot toe.
  rnd(knee[0]+2.35,knee[1],knee[2],1.65,titan?3.5:2.7,2.8,c.metal,9,5);
  rnd(ankle[0]+.5,ankle[1],ankle[2]-1,3.1,2.7,4.0,c.boot,10,5);
  rnd(off+2.35,side*4.5,footZ+2.0,4.8,2.9,1.9,c.boot,11,5);
  box(off+1.6,side*4.5,footZ,8.7,5.7,.85,'#252b29',0);
  for(let k=0;k<2;k++)seam([off+2.5,side*4.5-1.6,footZ+3.1+k*.7],[off+2.5,side*4.5+1.6,footZ+3.1+k*.7],.45,c.trim);
  if(soldier||eng){rnd(-1.3,side*7.0,23,2.25,1.8,4,c.metal,8,5);seam([-1,side*8.15,25],[1,side*8.15,25],.6,c.trim)}
  if(titan){rnd(off*.25+1.8,side*4.5,10+footZ,1.8,3.1,4.1,c.metal,10,5);seam([off*.25+3.35,side*4.5,8+footZ],[off*.25+3.35,side*4.5,12+footZ],.65,c.trim)}
 }
 // Tapered waist, textured shoulders and vest. Human proportions rather than stacked blocks.
 loft([[24,0,0,4.4,7],[28,0,0,4.9,7.8],[32,-.4,0,4.3,6.6]],c.pants);
 loft([[28,0,0,4.2,6.4],[32,-.4,0,4.25,6.4],[36,-.3,0,5.4,7.8],[41,0,0,6.05,titan?10.3:9],[44,-.4,0,4.6,7.7],[46,0,0,2.75,3.0]],c.body,14);
 loft([[27.8,0,0,5.0,8],[30.1,0,0,5.0,8]],c.dark,12);
 rnd(4.95,0,29,1.0,2.0,1.15,c.trim,9,5);
 // Torso plates and straps vary by character; every model has a distinct back.
 if(soldier||titan){
  plate(4.9,0,39.0,titan?17:14.2,9.6,1.85,c.metal);
  for(const side of [-1,1]){
   seam([6.7,side*2.0,42],[6.8,side*4.6,41],.75,c.trim);
   seam([-3.8,side*6.2,44],[5.3,side*6.2,36],1.45,c.dark);
   plate(4.4,side*4.5,32.9,3.7,5.3,1.8,c.dark,c.metal);
   seam([6.0,side*5.7,34.4],[6.0,side*3.7,34.4],.5,c.trim)
  }
  if(titan){plate(6.7,0,38.5,2.3,5.4,.85,c.trim,c.dark);for(let z=32;z<37;z+=2)rnd(5.0,0,z,1.55,5.2,.9,c.metal,10,4)}
  else{box(6.0,-3.3,39,0.65,3.3,1.75,c.trim);seam([6.5,-4.5,40],[6.5,-2.2,40],.45,c.dark)}
  rnd(-5,0,37.5,titan?4.3:3.5,6.4,7.7,c.dark,13,7);rnd(-7.3,0,37.5,2.8,5.4,6.5,c.metal,11,6);
  for(const side of [-1,1]){seam([-8.6,side*3.7,42],[-8.6,side*3.7,33],titan?1.3:1.0,titan?c.trim:c.dark)}
 }else if(eng){
  seam([5.0,0,30.5],[5.5,0,43.5],.95,c.dark);
  for(const side of [-1,1]){plate(5.1,side*3.6,37,4.6,5.7,1.1,c.dark,c.metal);plate(6.2,side*3.6,38.4,3.7,1.2,.3,c.trim);seam([-3.9,side*5.4,44],[5.4,side*5.4,32],1.7,c.dark)}
  rnd(-6.0,0,37,4.4,7.0,8.1,c.dark,12,7);rnd(-8.1,0,37.5,3.2,6.4,6.8,c.body,10,6);
  for(const side of [-1,1]){seam([-9.7,side*4.6,32],[-9.7,side*4.6,43],1.1,c.trim);box(-5.4,side*6.5,31,3.7,3.0,8,c.metal)}
  // Wrench-shaped tool and utility pouches.
  seam([-6.5,7.7,29],[-6.5,7.7,42],1.25,c.metal);seam([-6.5,7.7,42],[-6.5,6.1,44],1.15,c.metal);seam([-6.5,7.7,42],[-6.5,9.3,44],1.15,c.metal)
 }else if(berserker){
  // Open heavy vest, crossed sash and armored lower arms.
  for(const side of [-1,1]){rnd(4.3,side*3.5,39.1,1.5,3.15,4.1,'#a94c3e',11,6);seam([5.9,side*1.1,43],[5.3,side*1.8,33],.8,c.trim);box(-1,side*6.2,27,3,2.7,4,c.dark)}
  rnd(-.1,0,28.6,5.4,8.3,1.8,c.trim,12,5);
  for(const side of [-1,1]){const a=q(-3.2,side*6.2,30),b=q(-6.0,side*7.0,20),d=q(-.0,side*6.5,20);tri(m,a,b,d,c.body);tri(m,b,a,d,shade(c.body,.85))}
  seam([-4.4,-5.7,43],[5.2,5.5,32.0],1.6,c.dark)
 }else{
  // Layered ninja jacket and sash with a narrow scarf tail.
  plate(4.9,0,39.1,12.8,8.0,1.3,c.dark,c.metal);for(const side of [-1,1]){seam([6.2,side*2.0,42.4],[6.2,side*4.8,38],.48,c.trim)}
  seam([5.8,-5.2,43.3],[5.1,5.1,33],1.9,c.metal);
  rnd(-.1,0,29.3,5.2,8.3,1.3,c.metal,10,5);seam([5.0,-3,31],[5.0,1.5,32],1.0,c.trim);
  const sway=preview?0:Math.sin((e.step||0)*.7)*1.6;
  for(let i=0;i<2;i++){let a=q(-3,4-i*5,45),b=q(-9,6-i*5,35+sway),d=q(-9,3-i*5,35+sway);tri(m,a,b,d,c.metal);tri(m,b,a,d,c.metal);tri(m,b,q(-11,5-i*5,27+sway),d,c.dark)}
 }
 // Articulated elbow and hand poses: relaxed presentation stance or weapon-ready combat.
 for(const side of [-1,1]){
  const shoulder=[0,side*(titan?9.5:8.7),42.2],elbow=preview?[side===1?2.5:.4,side*(titan?12:10.4),32.7]:[5.6,side*(titan?10.3:9.5),34.2];
  const hand=preview?[side===1?5.0:1.75,side*(titan?11.8:10.4),24.7]:[14.9,side*(side===1?1.6:3.1),29.5];
  const upper=berserker?c.skin:c.body;
  rnd(...shoulder,titan?4.9:3.9,titan?4.5:3.8,titan?4.7:3.9,upper,11,6);
  limb(shoulder,elbow,titan?4.3:3.55,2.65,upper,11);rnd(...elbow,2.7,2.65,2.7,upper,9,5);
  limb(elbow,hand,titan?3.4:2.95,2.2,berserker?c.skin:c.dark,10);
  if(titan||berserker||eng||shadowHero){
   const mid=elbow.map((v,i)=>v*.37+hand[i]*.63);const end=elbow.map((v,i)=>v*.12+hand[i]*.88);
   limb(mid,end,titan?4.2:3.1,titan?3.6:2.75,c.metal,11);
   rnd(mid[0]+1.9,mid[1],mid[2]+.45,titan?1.7:1.25,2.2,2.1,c.trim,9,5)
  }else rnd(shoulder[0]+.15,shoulder[1]+side*1.55,shoulder[2]+1.5,2.85,2.6,1.8,c.metal,9,5);
  if(titan){rnd(shoulder[0],shoulder[1]+side*1.7,shoulder[2]+2.0,4.3,3.9,2.6,c.metal,12,6);rnd(shoulder[0]+2.85,shoulder[1]+side*1.7,shoulder[2]+2.45,1.4,2.3,.75,c.trim,9,4)}
  if(soldier||eng||shadowHero)rnd(shoulder[0]+1,shoulder[1]+side*2,shoulder[2],2.2,1.8,1.65,c.trim,8,4);
  rnd(...hand,2.8,2.4,2.7,c.dark,10,6);rnd(hand[0]+.35,hand[1]-side*1.25,hand[2]+.3,1.9,1.1,1.5,berserker?c.skin:c.dark,8,4)
 }
 // Face with jaw, ears, brow, eyes, nose, lips and hair / gear.
 limb([0,0,44.5],[0,0,49],2.65,2.75,c.skin,10);
 rnd(.05,0,51.25,4.45,4.7,5.65,c.skin,22,14);rnd(1.0,0,48.5,3.65,3.8,2.6,c.skin,18,9);
 for(const side of [-1,1]){
  rnd(.0,side*4.45,50.9,1.25,.84,1.65,c.skin,8,5);
  rnd(4.0,side*1.92,52.0,.26,1.08,.44,'#886d57',10,5);
  rnd(4.17,side*1.9,52.0,.23,.91,.29,'#c9c6b8',10,5);
  rnd(4.38,side*1.86,52.0,.10,.29,.26,shadowHero?'#416a70':'#39352d',8,5);
  seam([4.32,side*.9,52.67],[4.04,side*2.95,53.05],.40,c.hair);
 }
 rnd(4.38,0,50.9,.92,.72,1.14,c.skin,12,8);
 seam([4.1,-1.15,48.6],[4.18,1.1,48.6],.30,'#80584b');
 if(preview||save.graphics!=='low'){for(const side of [-1,1]){seam([4.03,side*1.1,52.4],[4.10,side*2.62,52.48],.3,c.hair);rnd(2.90,side*3.1,50.2,.46,.88,.69,shade(c.skin,.91),8,4)}}
 if(soldier){
  rnd(-.45,0,54.1,5.4,5.7,4.0,c.dark,15,8);rnd(.1,0,54.4,5.05,5.5,3.65,c.body,15,7);
  box(3.2,0,53.1,5.0,9.7,.85,c.metal);box(4.55,0,54.0,1.0,2.6,1.9,c.trim);
  for(const side of [-1,1]){rnd(-.2,side*5.05,51.5,1.85,1.0,2.2,c.dark,10,5);seam([1,side*5,51],[3,side*3.3,47.5],.75,c.dark)}
  seam([1,-5.3,51],[3.6,-4.4,49],.85,c.dark);seam([3.6,-4.4,49],[5,-2.8,49],.7,c.dark)
 }else if(berserker){
  rnd(-1.5,0,54.4,4.25,4.85,3.6,c.hair,14,7);
  for(let i=0;i<6;i++){const y=-3.8+i*1.48;limb([-2,y,53.7],[-4.8+(i%2),y*.85,58.4+(i%3)*.65],1.65,.18,i%2?'#4c3435':c.hair,8)}
  for(const side of [-1,1])limb([1.5,side*4.15,54.35],[2.5,side*4.1,50.8],1.3,.3,c.hair,8);
  seam([4.35,-3.0,50.7],[4.45,-1.9,49.8],.4,'#a35d50')
 }else if(shadowHero){
  rnd(-1.65,0,54.15,4.7,5.5,4.6,c.dark,15,8);rnd(-2.2,0,51.3,4.2,5.6,3.6,c.dark,12,6);
  rnd(.7,0,54.7,3.9,4.1,2.85,c.hair,13,7);
  for(let i=0;i<5;i++){let y=-3.2+i*1.5;limb([1.1,y,55.8],[4.35,y-1.2,53.1+(i%2)*.7],1.45,.12,i%2?'#dce4e1':c.hair,8)}
  rnd(3.3,0,49.2,1.65,4.1,2.4,c.dark,12,6);
  loft([[44.8,-.4,0,3.8,5.3],[47.4,-.4,0,4.0,5.5],[48.1,-.4,0,3.5,4.9]],c.metal,12)
 }else if(titan){
  rnd(-.35,0,52.4,5.4,5.5,6.65,c.dark,20,12);rnd(-1.55,0,54.7,4.95,5.35,4.9,c.metal,18,10);
  rnd(3.7,0,52.6,1.65,4.6,2.1,'#1a2c3b',14,7);rnd(4.9,0,52.8,.65,4.0,.65,c.trim,12,5);
  plate(3.7,0,48.9,7.8,3.8,1.8,c.metal,c.dark);
  for(const side of [-1,1]){rnd(-.2,side*5.25,51.8,1.5,.85,1.9,c.dark,9,5);seam([2.0,side*4.6,49.5],[3.0,side*4.45,48.3],.65,c.trim)}
 }else{
  rnd(-.8,0,54.5,4.85,5.0,3.6,c.hair,14,7);rnd(-.5,0,54.95,5.25,5.25,2.95,c.body,14,7);
  box(3.2,0,53.2,5.4,9.4,.7,c.dark);
  seam([-3.4,-4.5,53.0],[-3.4,4.5,53.0],1.0,c.dark);
  // Raised protective goggles on the forehead.
  for(const side of [-1,1]){rnd(4.25,side*2.25,53.6,.95,1.85,1.55,c.dark,10,6);rnd(4.95,side*2.25,53.6,.62,1.3,1.0,'#83b1af',10,5)}
  seam([4.2,-1.0,53.7],[4.2,1.0,53.7],.65,c.metal)
 }
 if(!preview){
  const weaponId=e.weapon||gun.id,rank=e.weaponRarity??gun.rarityRank;
  const length=weaponId==='p9'?12:weaponId==='spectre'?36:weaponId==='atlas'?29:24,center=15.5,rankColor=rank>0?RARITIES[rank].color:'#9aa096';
  rnd(center,0,30.9,length*.53,2.15,2.3,'#2d3838',10,5);box(center,0,31.0,length,3.6,2.1,'#45514d',0,rankColor);
  if(rank>0){box(center,2,31.8,length*.67,.6,.75,rankColor);box(center,-2,31.8,length*.67,.6,.75,rankColor)}
  if(weaponId==='famas'){box(center-7,0,29.3,9,4.7,4.6,'#46524a');box(center-6,0,24,3.8,3.1,7.3,'#56635a');box(center,0,35,16,1.7,1.4,'#6e7c70');box(center-7,0,32.4,1.5,1.6,3,'#66776a');box(center+7,0,32.4,1.5,1.6,3,'#66776a')}if(weaponId==='spectre')box(center,0,34,8,2.4,2.5,'#263833');if(weaponId==='atlas')box(center,0,24,7,6,6,'#65705d');
  box(center-4,0,27.0,3.0,2.75,4.7,'#333b37');if(weaponId!=='p9'&&weaponId!=='famas'){box(center+1,0,26,3.0,2.4,5.5,'#555a51');box(center-8.5,0,29.5,5,4.1,3.5,'#3b4541')}
  limb([center+length*.40,0,32.1],[center+length*.57,0,32.1],1.12,1.12,'#293330',8);
  if(e.reload>0&&e.reload/gun.reload>.15&&e.reload/gun.reload<.78&&weaponId!=='p9'){box(center-1,2.3,20+6*Math.sin((e.reload/gun.reload)*Math.PI),3.7,2.5,5.3,'#546158')}if(e.flash>0&&state==='game')rnd(center+length*.72,0,32.4,4.7,2.2,2.1,'#ffcb71',7,4)
 }
}
