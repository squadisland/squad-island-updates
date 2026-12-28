'use strict';
// Static collision geometry uses real model footprints; player-built defenses retain
// their separate collision rules. One shared flow field per enemy size, not A* per zombie.
const NAV_CELL=34, COLLISION_CELL=96, BASE_MARKER_SIZE=400;
let obstacleShapes=[], obstacleBins=new Map(), navLayers=new Map();
const obstacleKey=(x,y)=>Math.floor(x/COLLISION_CELL)+','+Math.floor(y/COLLISION_CELL);
function obstacleFrom(o){
 const box=(w,d,x=o.x,y=o.y,a=o.a||0)=>({x,y,w,d,angle:a,source:o});
 switch(o.kind){
  case 'tree':return{x:o.x,y:o.y,circle:true,r:o.variant===3?5:Math.max(4,o.w*.12),source:o};
  case 'basalt':return{x:o.x,y:o.y,circle:true,r:(o.r||22)*.86,source:o};
  case 'stone':return o.r>=11?{x:o.x,y:o.y,circle:true,r:o.r*.82,source:o}:null;
  case 'shed':return box(o.w+6,o.d+6);
  case 'hut':return box(o.w,o.d);
  case 'container':return box(o.w+4,o.d+4);
  case 'wreck':return box(85,44);
  case 'barrels':return box(40,34,o.x+8,o.y+7,0);
  case 'crate':return box(34,30);
  case 'tower':return box(46,46);
  case 'crane':return box(52,55);
  case 'roadblock':return box(45,11);
  case 'fence':return box(45,5,o.x+22.5,o.y,0);
  default:return null;
 }
}
function rebuildObstacles(){
 obstacleShapes=[...props,...trees].map(obstacleFrom).filter(Boolean);obstacleBins=new Map();navLayers=new Map();
 for(const o of obstacleShapes){
  const reach=o.circle?o.r:Math.hypot(o.w,o.d)/2,margin=reach+45;
  for(let ix=Math.floor((o.x-margin)/COLLISION_CELL);ix<=Math.floor((o.x+margin)/COLLISION_CELL);ix++)
   for(let iy=Math.floor((o.y-margin)/COLLISION_CELL);iy<=Math.floor((o.y+margin)/COLLISION_CELL);iy++){
    const key=ix+','+iy,arr=obstacleBins.get(key)||[];arr.push(o);obstacleBins.set(key,arr)
   }
 }
}
function obstacleHit(o,x,y,r=0){return o.circle?Math.hypot(x-o.x,y-o.y)<o.r+r:footprint(o,x,y,r)}
function obstacleHeight(o){const s=o.source;return s.kind==='roadblock'?12:s.kind==='crate'?27:s.kind==='barrels'?27:s.kind==='stone'?s.r*.86:Infinity}
function walkSolidAt(x,y,r,z){const list=obstacleBins.get(obstacleKey(x,y))||[];return list.some(o=>obstacleHit(o,x,y,r)&&z<obstacleHeight(o)-.25)}
function stepFloor(x,y,z){const list=obstacleBins.get(obstacleKey(x,y))||[];let floor=0;for(const o of list){const h=obstacleHeight(o);if(Number.isFinite(h)&&h<=z+1&&obstacleHit(o,x,y,10))floor=Math.max(floor,h)}return floor}
function solidAt(x,y,r=0){const arr=obstacleBins.get(obstacleKey(x,y));if(!arr)return false;return arr.some(o=>obstacleHit(o,x,y,r))}
function buildHitsTerrain(b){return obstacleShapes.some(o=>o.circle?footprint(b,o.x,o.y,o.r+3):intersects(b,o))}
function freePoint(x,y,r=14){
 const start=dryPoint(x,y,.88);if(!solidAt(start.x,start.y,r))return start;
 for(let radius=12;radius<=420;radius+=12)for(let k=0;k<16;k++){
  const a=k*TAU/16,q=dryPoint(start.x+Math.cos(a)*radius,start.y+Math.sin(a)*radius,.88);
  if(!solidAt(q.x,q.y,r))return q;
 }
 return {x:CX,y:CY}
}
function moveSolid(x,y,nx,ny,r,limit=.89,z=null,blockWalls=false){
 const blocked=(x,y)=>{
  if(z===null)return solidAt(x,y,r);
  if(walkSolidAt(x,y,r,z))return true;
  return blockWalls&&buildings.some(b=>b.hp>0&&z<wallTop(b)-.25&&footprint(b,x,y,r))
 };
 const count=Math.max(1,Math.ceil(Math.hypot(nx-x,ny-y)/7)),dx=(nx-x)/count,dy=(ny-y)/count;
 for(let i=0;i<count;i++){
  const both=dryPoint(x+dx,y+dy,limit);
  if(!blocked(both.x,both.y)){x=both.x;y=both.y;continue}
  const a=dryPoint(x+dx,y,limit);if(!blocked(a.x,a.y)){x=a.x;y=a.y}
  const b=dryPoint(x,y+dy,limit);if(!blocked(b.x,b.y)){x=b.x;y=b.y}
 }
 return{x,y}
}
function clearSegment(x,y,tx,ty,r){
 const n=Math.max(1,Math.ceil(Math.hypot(tx-x,ty-y)/16));
 for(let i=1;i<=n;i++){const a=i/n;if(solidAt(x+(tx-x)*a,y+(ty-y)*a,r))return false}
 return true
}
function navLayer(rad){
 const r=rad>=30?34:rad>=18?21:15;
 if(navLayers.has(r))return navLayers.get(r);
 const cols=Math.ceil(WIDTH/NAV_CELL),rows=Math.ceil(HEIGHT/NAV_CELL),size=cols*rows,blocked=new Uint8Array(size);
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const px=(x+.5)*NAV_CELL,py=(y+.5)*NAV_CELL;
  if(islandNorm(px,py)>.985||solidAt(px,py,r+3))blocked[y*cols+x]=1;
 }
 const layer={r,cols,rows,blocked,field:new Int32Array(size),queue:new Int32Array(size),goal:-2,stamp:-1};navLayers.set(r,layer);return layer
}
function navIndex(l,x,y){return clamp(Math.floor(y/NAV_CELL),0,l.rows-1)*l.cols+clamp(Math.floor(x/NAV_CELL),0,l.cols-1)}
function navPoint(l,i){return{x:(i%l.cols+.5)*NAV_CELL,y:(Math.floor(i/l.cols)+.5)*NAV_CELL}}
function navNeighbors(l,i){
 const x=i%l.cols,y=Math.floor(i/l.cols),a=[];if(x>0)a.push(i-1);if(x+1<l.cols)a.push(i+1);if(y>0)a.push(i-l.cols);if(y+1<l.rows)a.push(i+l.cols);return a
}
function navGoal(l,x,y){
 const i=navIndex(l,x,y);if(!l.blocked[i])return i;
 let best=-1,dist2=Infinity;const cx=i%l.cols,cy=Math.floor(i/l.cols);
 for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++){
  const xx=cx+k,yy=cy+j;if(xx<0||xx>=l.cols||yy<0||yy>=l.rows)continue;
  const id=yy*l.cols+xx;if(l.blocked[id])continue;const q=navPoint(l,id),d=(q.x-x)**2+(q.y-y)**2;if(d<dist2){dist2=d;best=id}
 }
 return best
}
function ensureFlow(l,tx,ty){
 const goal=navGoal(l,tx,ty);if(goal===l.goal)return;l.goal=goal;l.field.fill(-1);if(goal<0)return;
 let head=0,tail=1;l.queue[0]=goal;l.field[goal]=0;
 while(head<tail){
  const id=l.queue[head++],next=l.field[id]+1;
  for(const n of navNeighbors(l,id))if(!l.blocked[n]&&l.field[n]===-1){l.field[n]=next;l.queue[tail++]=n}
 }
}
function chasePoint(e,target){
 if(clearSegment(e.x,e.y,target.x,target.y,e.rad+1))return target;
 const l=navLayer(e.rad);ensureFlow(l,target.x,target.y);
 const here=navIndex(l,e.x,e.y),at=navPoint(l,here);let best=here,bestValue=l.field[here];
 // If pressed against an obstacle or in a narrow cell, find a reachable neighbor.
 if(bestValue<0)bestValue=Infinity;
 const xx=here%l.cols,yy=Math.floor(here/l.cols);
 for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
  const x=xx+k,y=yy+j;if(x<0||x>=l.cols||y<0||y>=l.rows)continue;
  const i=y*l.cols+x,v=l.field[i];if(v<0||v>=bestValue)continue;const q=navPoint(l,i);
  if(clearSegment(e.x,e.y,q.x,q.y,e.rad)){best=i;bestValue=v}
 }
 if(best!==here)return navPoint(l,best);
 if(l.field[here]>=0&&Math.hypot(e.x-at.x,e.y-at.y)>5&&clearSegment(e.x,e.y,at.x,at.y,e.rad))return at;
 // Fallback for an enclosed or unreachable flow cell: slide along the obstacle.
 const a=Math.atan2(target.y-e.y,target.x-e.x),sign=e.navSign||(e.navSign=e.x%2<1?1:-1);
 for(const offset of [sign*Math.PI/3,-sign*Math.PI/3,sign*Math.PI/2,-sign*Math.PI/2,Math.PI]){
  const q={x:e.x+Math.cos(a+offset)*40,y:e.y+Math.sin(a+offset)*40};if(clearSegment(e.x,e.y,q.x,q.y,e.rad))return q
 }
 return at
}
function enemyWaypoint(e,target,dt){
 e.navTime=(e.navTime||0)-dt;
 if(!e.waypoint||e.navTime<=0||Math.hypot(e.x-e.waypoint.x,e.y-e.waypoint.y)<14||e.lastTarget!==target){
  e.waypoint=chasePoint(e,target);e.navTime=.24+(e.x%7)*.012;e.lastTarget=target;
 }
 return e.waypoint===target?target:e.waypoint;
}
