/* SQUAD ISLAND: native WebGL geometry and perspective rendering. */
(()=>{'use strict';
const canvas=document.getElementById('world3d');
const actualGL=canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,powerPreference:'high-performance'});
const software=!actualGL;const cpu=software?canvas.getContext('2d',{alpha:false}):null;
const gl=actualGL||new Proxy({}, {get:(_,key)=>typeof key==='string'&&key===key.toUpperCase()?0:()=>true});
canvas.dataset.renderer=software?'3d-software':'webgl';
try{
const vert=`
attribute vec3 a_pos; attribute vec3 a_normal; attribute vec4 a_color;
uniform vec3 u_eye; uniform vec3 u_right; uniform vec3 u_up; uniform vec3 u_forward; uniform float u_aspect; uniform float u_focal;
varying vec3 v_world; varying vec3 v_normal; varying vec4 v_color; varying float v_depth;
void main(){
 vec3 d=a_pos-u_eye;float depth=dot(d,u_forward);
 float near=8.0,far=4000.0;
 gl_Position=vec4(dot(d,u_right)*u_focal/u_aspect,dot(d,u_up)*u_focal,(far+near)/(far-near)*depth-2.0*far*near/(far-near),depth);
 v_world=a_pos;v_normal=a_normal;v_color=a_color;v_depth=depth;
}`;
const frag=`
precision mediump float;
uniform sampler2D u_texture;uniform bool u_ground;uniform bool u_unlit;uniform bool u_volcanic;
varying vec3 v_world;varying vec3 v_normal;varying vec4 v_color;varying float v_depth;
void main(){
 vec4 col=v_color;
 if(u_ground){col=texture2D(u_texture,v_world.xy/vec2(${WIDTH.toFixed(1)},${HEIGHT.toFixed(1)}));col.rgb=col.rgb*1.14+vec3(0.013,0.015,0.009);}
 vec3 n=normalize(v_normal); float sun=max(dot(n,normalize(vec3(-0.4,-0.65,0.85))),0.0);
 float hemi=0.11*(n.z+1.0)*0.5;
 vec3 light=vec3(0.57,0.61,0.59)+vec3(0.46,0.41,0.34)*sun+hemi;
 if(u_volcanic){light=vec3(.46,.43,.40)+vec3(.67,.57,.45)*sun+hemi; if(u_ground){vec2 uv=v_world.xy/vec2(${WIDTH.toFixed(1)},${HEIGHT.toFixed(1)});float a=dot(texture2D(u_texture,uv+vec2(.0015,.002)).rgb,vec3(.299,.587,.114));float b=dot(texture2D(u_texture,uv-vec2(.0015,.002)).rgb,vec3(.299,.587,.114));light*=clamp(1.0+(a-b)*1.5,.76,1.24);}}
 vec3 rgb=u_unlit?col.rgb:col.rgb*light;
 float fog=smoothstep(730.0,1400.0,v_depth)*0.39;
 if(col.a>0.95&&!u_unlit)rgb=mix(rgb,(u_volcanic?vec3(.39,.30,.25):vec3(.36,.43,.37)),fog);
 gl_FragColor=vec4(rgb,col.a);
}`;
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
const A={pos:gl.getAttribLocation(program,'a_pos'),normal:gl.getAttribLocation(program,'a_normal'),color:gl.getAttribLocation(program,'a_color')};
const U={};for(const k of ['eye','right','up','forward','aspect','focal','ground','texture','unlit','volcanic'])U[k]=gl.getUniformLocation(program,'u_'+k);
const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,terrain);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.uniform1i(U.texture,0);
gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(.30,.37,.31,1);
const len=a=>Math.hypot(...a),norm=a=>{let l=len(a)||1;return a.map(x=>x/l)},sub=(a,b)=>a.map((x,i)=>x-b[i]),add=(a,b)=>a.map((x,i)=>x+b[i]),mul=(a,k)=>a.map(x=>x*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((r,x,i)=>r+x*b[i],0);
const colors={};function C(c){if(Array.isArray(c))return c;if(!colors[c]){const n=parseInt(c.replace('#',''),16);colors[c]=[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255,1]}return colors[c]}
function shade(c,a){const v=C(c);return [v[0]*a,v[1]*a,v[2]*a,v[3]]}
let tint=null;
function vertex(m,v,n,c){let col=C(c);if(tint){col=[col[0]*.15+tint[0]*.85,col[1]*.15+tint[1]*.85,col[2]*.15+tint[2]*.85,tint[3]]}m.push(v[0],v[1],v[2],n[0],n[1],n[2],col[0],col[1],col[2],col[3])}
function tri(m,a,b,c,color,normal=null){let n=normal||norm(cross(sub(b,a),sub(c,a)));vertex(m,a,n,color);vertex(m,b,n,color);vertex(m,c,n,color)}
function quad(m,a,b,c,d,col,normal=null){tri(m,a,b,c,col,normal);tri(m,a,c,d,col,normal)}
function coord(x,y,z,a=0){const c=Math.cos(a),s=Math.sin(a);return (lx,ly,lz)=>[x+c*lx-s*ly,y+s*lx+c*ly,z+lz]}
function cube(m,x,y,z,w,d,h,a,color,top=null){const q=coord(x,y,z,a),X=w/2,Y=d/2;const v=[q(-X,-Y,0),q(X,-Y,0),q(X,Y,0),q(-X,Y,0),q(-X,-Y,h),q(X,-Y,h),q(X,Y,h),q(-X,Y,h)];const sides=[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]];sides.forEach((f,i)=>quad(m,...f.map(i=>v[i]),shade(color,[.9,.98,.91,.94][i])));quad(m,v[4],v[5],v[6],v[7],top||color,[0,0,1]);quad(m,v[3],v[2],v[1],v[0],shade(color,.7),[0,0,-1])}
function tapered(m,A,B,r1,r2,color,segments=8){const axis=norm(sub(B,A)),ref=Math.abs(axis[2])>.94?[1,0,0]:[0,0,1],u=norm(cross(ref,axis)),v=norm(cross(axis,u));const r=(O,rr,k)=>add(O,add(mul(u,Math.cos(k)*rr),mul(v,Math.sin(k)*rr)));for(let i=0;i<segments;i++){let k=i*Math.PI*2/segments,l=(i+1)*Math.PI*2/segments,a=r(A,r1,k),b=r(A,r1,l),c=r(B,r2,l),d=r(B,r2,k);quad(m,a,b,c,d,shade(color,.91+.08*(i%3)/2));if(r1>0)tri(m,A,b,a,shade(color,.8),mul(axis,-1));if(r2>0)tri(m,B,d,c,color,axis)}}
function sphere(m,x,y,z,rx,ry,rz,a,col,seg=9,bands=6,smooth=true){const fn=coord(x,y,z,a),q=(theta,phi)=>fn(rx*Math.cos(theta)*Math.sin(phi),ry*Math.sin(theta)*Math.sin(phi),rz*Math.cos(phi)),N=(theta,phi)=>norm([Math.cos(theta+a)*Math.sin(phi),Math.sin(theta+a)*Math.sin(phi),Math.cos(phi)]);for(let j=0;j<bands;j++){let p=j*Math.PI/bands,r=(j+1)*Math.PI/bands;for(let i=0;i<seg;i++){let t=i*TAU/seg,u=(i+1)*TAU/seg,v0=q(t,p),v1=q(t,r),v2=q(u,r),v3=q(u,p);if(smooth){let n0=N(t,p),n1=N(t,r),n2=N(u,r),n3=N(u,p);vertex(m,v0,n0,col);vertex(m,v1,n1,col);vertex(m,v2,n2,col);vertex(m,v0,n0,col);vertex(m,v2,n2,col);vertex(m,v3,n3,col)}else{quad(m,v0,v1,v2,v3,shade(col,.85+.15*((i+j)%3)/2));}}}}
function beam(m,a,b,w,col){tapered(m,a,b,w/2,w/2,col,5)}
function slab(m,x,y,w,d,z,col){quad(m,[x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z],col,[0,0,1])}
function ring(m,x,y,rx,ry,z,col,a=0,thick=2,segments=32){const f=coord(x,y,z,a);for(let i=0;i<segments;i++){let s=i*TAU/segments,e=(i+1)*TAU/segments;quad(m,f(Math.cos(s)*rx,Math.sin(s)*ry,0),f(Math.cos(e)*rx,Math.sin(e)*ry,0),f(Math.cos(e)*(rx-thick),Math.sin(e)*(ry-thick),0),f(Math.cos(s)*(rx-thick),Math.sin(s)*(ry-thick),0),col,[0,0,1])}}
function shadow(m,x,y,rx,ry,offsetX=3,offsetY=4,alpha=.27,a=0){const f=coord(x+offsetX,y+offsetY,.6,a);const count=graphicsPreset().shadows;for(let i=0;i<count;i++){let s=i*TAU/count,e=(i+1)*TAU/count;tri(m,f(0,0,0),f(Math.cos(s)*rx,Math.sin(s)*ry,0),f(Math.cos(e)*rx,Math.sin(e)*ry,0),[.055,.084,.063,alpha],[0,0,1])}}
function footprintMesh(m,b,color){let f=coord(b.x,b.y,.95,b.angle||0),hx=b.w/2,hy=b.d/2;const outline=(a,b,c,d)=>quad(m,f(...a),f(...b),f(...c),f(...d),color,[0,0,1]);outline([-hx,-hy,0],[hx,-hy,0],[hx,-hy+3,0],[-hx,-hy+3,0]);outline([-hx,hy-3,0],[hx,hy-3,0],[hx,hy,0],[-hx,hy,0]);outline([-hx,-hy,0],[-hx+3,-hy,0],[-hx+3,hy,0],[-hx,hy,0]);outline([hx-3,-hy,0],[hx,-hy,0],[hx,hy,0],[hx-3,hy,0])}
const staticMesh=[],staticShadows=[],groundMesh=[];
slab(groundMesh,CX,CY,WIDTH,HEIGHT,0,'#ffffff');
const edgeMesh=[];slab(edgeMesh,CX,CY,6000,6000,-1,'#295967');
function treeModel(o){const {x,y,h,w}=o;
 if(o.variant===3){shadow(staticShadows,x,y,w*1.1,w*.62,17,14,.22);const a=(x+y)*.017,dx=Math.cos(a)*12,dy=Math.sin(a)*12;tapered(staticMesh,[x,y,0],[x+dx*.5,y+dy*.5,h*.58],4.6,3.8,'#9b7954',7);tapered(staticMesh,[x+dx*.5,y+dy*.5,h*.58],[x+dx,y+dy,h],3.8,2.4,'#a78d65',7);
  for(let i=0;i<8;i++){const a=i*TAU/8+x*.011,c=Math.cos(a),sn=Math.sin(a),l=w*1.27,base=[x+dx,y+dy,h],mid=[base[0]+c*l*.55,base[1]+sn*l*.55,h+8],tip=[base[0]+c*l,base[1]+sn*l,h-12],side=[-sn*w*.18,c*w*.18,0],col=i%2?'#4b7843':'#6a8b48';tri(staticMesh,base,add(mid,side),mid,col,[0,0,1]);tri(staticMesh,base,mid,sub(mid,side),'#385b37',[0,0,1]);tri(staticMesh,mid,add(mid,side),tip,col,[0,0,1]);tri(staticMesh,sub(mid,side),mid,tip,'#456b3d',[0,0,1])}
  if(save.graphics!=='low'){
   for(let i=0;i<8;i++){const a=i*TAU/8+x*.011,c=Math.cos(a),sn=Math.sin(a),l=w*1.27;const origin=[x+dx,y+dy,h];
    for(let k=1;k<=4;k++){const t=k/5,xx=origin[0]+c*l*t,yy=origin[1]+sn*l*t,zz=h+Math.sin(t*Math.PI)*8-t*12;
     for(const side of [-1,1]){const spread=w*(.15+.09*Math.sin(t*Math.PI))*side;tri(staticMesh,[xx-c*4,yy-sn*4,zz],[xx-sn*spread+c*7,yy+c*spread+sn*7,zz-4],[xx+c*5,yy+sn*5,zz-1],side===1?'#83a55c':'#426e40',[0,0,1])}
    }
   }
  }
  sphere(staticMesh,x+dx,y+dy,h-2,7,7,7,0,'#8e7751',6,4,false);return}
 shadow(staticShadows,x,y,w*.78,w*.63,16,15,.20);tapered(staticMesh,[x,y,0],[x,y,h*.88],w*.12,w*.033,'#655346',7);
 if(o.variant===0){sphere(staticMesh,x-5,y,h*.62,w*.61,w*.57,h*.36,.2,'#445b40',8,5,false);sphere(staticMesh,x+w*.25,y+3,h*.82,w*.45,w*.47,h*.28,.5,'#527147',8,5,false);sphere(staticMesh,x-w*.31,y-4,h*.75,w*.43,w*.46,h*.28,.0,'#3f5a3b',8,5,false)}
 else {let color=o.variant===1?'#456348':'#3e5b42';for(let i=0;i<4;i++){let z=h*(.18+i*.19),r=w*(.73-i*.13);tapered(staticMesh,[x,y,z],[x,y,z+h*.38],r,.4,shade(color,.82+i*.075),9)}
 if(save.graphics!=='low'){for(let i=0;i<4;i++){let a=i*TAU/4+x*.03;const z=h*(.48+i*.09),r=w*.22; sphere(staticMesh,x+Math.cos(a)*w*.36,y+Math.sin(a)*w*.36,z,r,r,r*1.1,a,shade(color,1.08+i*.035),6,4,false)}}
 }}
function propModel(o){let {x,y}=o;const m=staticMesh,s=staticShadows;switch(o.kind){
 case 'basalt':{let r=o.r||22;shadow(s,x,y,r*1.12,r*.88,5,4,.34);if(activeMap().id!=='base'){sphere(m,x,y,r*.25,r,r*.8,r*.75,.6,'#3f4544',7,4,false);break}const phase=Math.sin(x*.019+y*.027)*6.28, rings=[],N=12;for(let j=0;j<4;j++){let ring=[];for(let i=0;i<N;i++){const a=i*TAU/N+phase,noise=1+.15*Math.sin(i*7.31+x*.03)+.09*Math.cos(j*4+i*2.7+y*.04),rr=r*[.72,1,.76,.32][j]*noise;ring.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr*.78,r*[0,.24,.68,.91][j]+(j?Math.sin(i*2.9+j)*r*.09:0)])}rings.push(ring)}for(let j=0;j<3;j++)for(let i=0;i<N;i++){const k=(i+1)%N,c=shade('#413936',.70+.48*(.5+.5*Math.sin(i*4.9+j*2.7+x)));tri(m,rings[j][i],rings[j][k],rings[j+1][k],c);tri(m,rings[j][i],rings[j+1][k],rings[j+1][i],shade(c,1.08))}for(let i=0;i<N;i++)tri(m,rings[3][i],rings[3][(i+1)%N],[x,y,r*.98],'#685247');break}
 case 'hut':{const w=o.w,d=o.d,h=o.h,col=o.color||'#c6b28b',l=-w/2,r=w/2,k=-d/2,f=d/2,at=coord(x,y,0);
 shadow(s,x,y,w*.73,d*.75,16,14,.28);
 quad(m,at(l,k,0),at(r,k,0),at(r,k,h),at(l,k,h),shade(col,.83),[0,-1,0]);
 quad(m,at(l,f,0),at(l,k,0),at(l,k,h),at(l,f,h),shade(col,.95),[-1,0,0]);
 quad(m,at(r,k,0),at(r,f,0),at(r,f,h),at(r,k,h),shade(col,.75),[1,0,0]);
 // Build the front face in panels instead of overlapping window geometry.
 const xs=[l,l+w*.12,l+w*.31,l+w*.44,l+w*.62,l+w*.73,l+w*.92,r],zs=[0,h*.30,h*.69,h];
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){let c=col;if(i===3&&j<2)c='#42514b';else if((i===1||i===5)&&j===1)c='#34514f';quad(m,at(xs[i],f,zs[j]),at(xs[i+1],f,zs[j]),at(xs[i+1],f,zs[j+1]),at(xs[i],f,zs[j+1]),c,[0,1,0])}
 let q=coord(x,y,h,0),roof='#91634d';
 quad(m,q(l-5,k-5,0),q(r+5,k-5,0),q(r+5,0,20),q(l-5,0,20),roof,[0,-.45,.89]);
 quad(m,q(l-5,0,20),q(r+5,0,20),q(r+5,f+5,0),q(l-5,f+5,0),'#744d41',[0,.45,.89]);
 tri(m,q(l-5,k-5,0),q(l-5,0,20),q(l-5,f+5,0),'#986b4f',[-1,0,0]);tri(m,q(r+5,k-5,0),q(r+5,f+5,0),q(r+5,0,20),'#986b4f',[1,0,0]);
 if(save.graphics!=='low'){for(let xx=l;xx<r;xx+=13){beam(m,q(xx,k-4,1),q(xx,0,21),1.2,'#ae8264');beam(m,q(xx,0,21),q(xx,f+4,1),1.2,'#674c40')}
  for(const xx of [l+w*.22,l+w*.82]){cube(m,x+xx,y+f+1,h*.31,w*.22,1.6,2,0,'#e1c8a4');cube(m,x+xx,y+f+2,h*.67,w*.22,2,2,0,'#d7c6a9')}
 }break}
 case 'tower':{shadow(s,x,y,40,38,10,8,.28);for(let dx of [-20,20])for(let dy of [-20,20]){beam(m,[x+dx,y+dy,0],[x+dx*.78,y+dy*.78,78],5,'#758575');beam(m,[x+dx,y+dy,15],[x-dx*.78,y+dy*.78,78],2.5,'#5d6e5f')}cube(m,x,y,77,50,50,6,0,'#92998b');cube(m,x,y,83,47,47,32,0,'#69766c');cube(m,x,y,115,53,53,6,0,'#a0a698');cube(m,x,y+24,94,32,2,12,0,'#2c5351');break}
 case 'crane':{shadow(s,x,y,45,38,10,8,.25);cube(m,x,y,0,52,55,7,0,'#535e59');for(const dx of [-19,19])for(const dy of [-19,19])beam(m,[x+dx,y+dy,7],[x+dx,y+dy,129],5,'#a78a4d');for(let z=18;z<125;z+=26){beam(m,[x-19,y+19,z],[x+19,y+19,z+26],3,'#b19b60');beam(m,[x+19,y-19,z],[x-19,y-19,z+26],3,'#b19b60')}cube(m,x,y,129,58,50,8,0,'#a68c54');beam(m,[x-15,y,134],[x-114,y,160],8,'#c6a45e');beam(m,[x,y,134],[x-114,y,160],4,'#a98c53');beam(m,[x-114,y,160],[x-114,y,55],2,'#4e5950');cube(m,x-114,y,50,13,9,7,0,'#665c4b');break}
 case 'boat':{let a=o.a||0;const q=coord(x,y,-.4,a);cube(m,...q(0,0,1),66,22,10,a,'#638484');tri(m,q(33,-11,11),q(51,0,11),q(33,11,11),'#9daba2');cube(m,...q(-8,0,11),27,18,9,a,'#9daaa4');cube(m,...q(-11,0,20),16,15,12,a,'#788982');break}
 case 'stone':shadow(s,x,y,o.r, o.r*.76,2,1,.22);sphere(m,x,y,o.r*.24,o.r,o.r*.76,o.r*.62,.5,'#828b7d',6,4,false);break;
 case 'grass':for(let i=0;i<5;i++){let dx=i*2.7-5;tri(m,[x+dx-1.6,y-2,0],[x+dx+1.6,y+1,0],[x+dx*2,y-2,o.r*.8+(i%3)*2],i%2?'#8a9b70':'#687f52')};break;
 case 'shed':{shadow(s,x,y,o.w*.75,o.d*.75,20,20,.29);cube(m,x,y,0,o.w+9,o.d+9,3,0,'#657268');cube(m,x,y,3,o.w,o.d,o.h,0,'#78847b','#939a8c');let q=coord(x,y,o.h+3,0);quad(m,q(-o.w/2-5,-o.d/2-5,0),q(o.w/2+5,-o.d/2-5,0),q(o.w/2+5,0,18),q(-o.w/2-5,0,18),'#87938a');quad(m,q(-o.w/2-5,0,18),q(o.w/2+5,0,18),q(o.w/2+5,o.d/2+5,0),q(-o.w/2-5,o.d/2+5,0),'#64766e');tri(m,q(-o.w/2-5,-o.d/2-5,0),q(-o.w/2-5,0,18),q(-o.w/2-5,o.d/2+5,0),'#626f67');tri(m,q(o.w/2+5,-o.d/2-5,0),q(o.w/2+5,o.d/2+5,0),q(o.w/2+5,0,18),'#626e66');for(let i=-o.w/2;i<=o.w/2;i+=9){beam(m,q(i,-o.d/2-5,1.5),q(i,0,19.5),2,'#a1aaa0');beam(m,q(i,0,19.5),q(i,o.d/2+5,1.5),2,'#53645d')}
 cube(m,x+o.w*.20,y+o.d/2+1,2,o.w*.30,3,o.h*.68,0,'#344942');for(let h=8;h<o.h*.65;h+=7)cube(m,x+o.w*.20,y+o.d/2+3,h,o.w*.29,2,1.5,0,'#69776c');cube(m,x-o.w*.27,y+o.d/2+1,o.h*.42,o.w*.24,3,o.h*.24,0,'#304d4f');cube(m,x-o.w*.27,y+o.d/2+3,o.h*.42,2,1,o.h*.24,0,'#a3a99a');for(let i=-o.w/2+7;i<=o.w/2-7;i+=18)cube(m,x+i,y+o.d/2+1,0,2,2,o.h,0,'#657269');break}
 case 'container':shadow(s,x,y,o.w*.65,o.d*.77,15,12,.23);cube(m,x,y,0,o.w,o.d,o.h,0,o.color||'#637e67',o.color?shade(o.color,1.15):'#8c9a82');for(let i=-o.w/2+5;i<o.w/2;i+=8){cube(m,x+i,y+o.d/2+1,3,3,3,o.h-6,0,'#4e6956');cube(m,x+i,y-o.d/2-1,3,3,3,o.h-6,0,'#4e6956')}for(let i of [-1,1])cube(m,x+i*o.w/2,y,0,4,o.d+4,o.h,0,'#344d41');
 if(save.graphics!=='low'){for(const side of [-1,1]){cube(m,x+side*(o.w/2+2.3),y,3,1.7,o.d-9,o.h-9,0,shade(o.color||'#637e67',.85));for(const off of [-o.d*.23,o.d*.23]){cube(m,x+side*(o.w/2+3.3),y+off,6,2,2.1,o.h-12,0,'#b5b1a0');cube(m,x+side*(o.w/2+4),y+off,10,2,8,2,0,'#3f5048')}}
  for(let i=0;i<4;i++){const xx=x-o.w*.40+(i*.23)*o.w;cube(m,xx,y+o.d/2+2.2,3,2,1.0,12+(i%3)*6,0,'#84573d')}
 }break;
 case 'wreck':{let a=o.a||0,f=coord(x,y,0,a);shadow(s,x,y,54,24,8,7,.28,a);let pos=f(0,0,0);cube(m,...pos,82,35,10,a,'#777c70');pos=f(0,0,10);cube(m,...pos,78,33,12,a,'#929485','#a9aa93');pos=f(-7,0,22);cube(m,...pos,43,29,17,a,'#405958','#566f6d');pos=f(-7,0,39);cube(m,...pos,42,30,3,a,'#8e9287');for(let k of [-1,1])for(let t of [-1,1]){let A=f(k*26,t*17,8),B=f(k*26,t*21,8);tapered(m,A,B,10,10,'#242b27',12);tapered(m,B,f(k*26,t*22,8),5,5,'#7a8178',9)}for(let sy of [-1,1]){pos=f(39,sy*11,14);cube(m,...pos,3,8,6,a,'#c7c39c');pos=f(-41,sy*11,14);cube(m,...pos,3,7,5,a,'#98594a')}pos=f(42,0,7);cube(m,...pos,5,35,5,a,'#434a43');break}
 case 'barrels':for(let i=0;i<3;i++){let xx=x+(i%2)*18,yy=y+Math.floor(i/2)*15;shadow(s,xx,yy,12,10,3,2,.22);tapered(m,[xx,yy,0],[xx,yy,25],9,9,'#817553',12);for(let z of [3,20,25])tapered(m,[xx,yy,z],[xx,yy,z+1.8],10,10,'#474e3e',12);tapered(m,[xx+3,yy,26],[xx+3,yy,27],2.3,2.3,'#b3a68a',8)}break;
 case 'crate':shadow(s,x,y,20,17,5,4,.23);cube(m,x,y,0,33,29,27,0,'#948263','#b19c76');for(let z of [1,22])cube(m,x,y+15,z,34,3,4,0,'#c1a97b');beam(m,[x-15,y+16,3],[x+15,y+16,24],4,'#c0aa7c');break;
 case 'roadblock':cube(m,x,y,0,45,11,12,o.a||0,'#8b9284','#a0a397');shadow(s,x,y,28,8,3,5,.25,o.a||0);break;
 case 'fence':cube(m,x,y,0,4,4,43,0,'#889486');for(let z of [9,40])beam(m,[x,y,z],[x+45,y,z],2,'#68796e');for(let i=0;i<5;i++){beam(m,[x+i*9,y,9],[x+(i+1)*9,y,40],.9,'#829185');beam(m,[x+i*9,y,40],[x+(i+1)*9,y,9],.9,'#829185')}break;
}}
function rebuildStatic(){
 staticMesh.length=0;staticShadows.length=0;edgeMesh.length=0;slab(edgeMesh,CX,CY,7000,7000,-1,activeMap().sea);
 if(activeMap().id==='base'){
 // Decorative mountain ridges beyond the playable rectangle; no collision or navigation changes.
 for(let side=0;side<4;side++)for(let k=0;k<8;k++){
 const horizontal=side<2, t=k/7, x=horizontal?(-180+t*(WIDTH+360)):(side===2?-240:WIDTH+240),y=horizontal?(side===0?-240:HEIGHT+240):(-180+t*(HEIGHT+360));
 const r=145+65*Math.sin(k*2.7+side), h=85+100*(.5+.5*Math.sin(k*3.1+side*2));
 const rings=[];for(let j=0;j<4;j++){const ring=[];for(let i=0;i<16;i++){const a=i*TAU/16,rr=r*[1,.79,.43,.12][j]*(1+.16*Math.sin(i*3.8+k+j));ring.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr,h*[0,.29,.71,1][j]+(j?Math.sin(i*2.7+k)*h*.07:0)])}rings.push(ring)}
 for(let j=0;j<3;j++)for(let i=0;i<16;i++){let n=(i+1)%16;quad(edgeMesh,rings[j][i],rings[j][n],rings[j+1][n],rings[j+1][i],shade(j===0?'#67463a':'#533a32',.83+.24*(.5+.5*Math.sin(i*2.1+k))))}for(let i=0;i<16;i++)tri(edgeMesh,rings[3][i],rings[3][(i+1)%16],[x,y,h*1.04],'#715044');
 }}
 for(const o of trees)treeModel(o);for(const o of props)propModel(o);
 for(let i=0;i<curbs.length;i++){const c=curbs[i];cube(staticMesh,c.x,c.y,0,c.w,c.d,3.8,c.a,i%4===0?'#aaa99e':'#8c938b','#b9bab0');if(save.graphics!=='low'&&i%19===0){const f=coord(c.x,c.y,0,c.a);cube(staticMesh,...f(0,0,3.9),9,10,.5,c.a,'#525e59');for(let j=-3;j<=3;j+=2)cube(staticMesh,...f(j,0,4.4),.65,8,.35,c.a,'#a4aaa0')}}
 // Small street furniture, outside the road on discontinuous sections; no tall invisible blockers.
 if(save.graphics!=='low')for(let i=4;i<curbs.length;i+=39){const c=curbs[i],f=coord(c.x,c.y,0,c.a);cube(staticMesh,...f(0,0,3.8),4.5,4.5,35,c.a,'#58635d');cube(staticMesh,...f(0,6,37),4,16,3,c.a,'#69766e');cube(staticMesh,...f(0,13,35.8),8,8,2,c.a,'#cfccb0')}


}
rebuildStatic();
function baseMarkerMesh(m){
 const h=BASE_MARKER_SIZE/2,col=[.91,.95,.87,.49],dash=18,gap=12,thick=2.6;
 for(let q=-h;q<h;q+=dash+gap){const len=Math.min(dash,h-q),mid=q+len/2;slab(m,CX+mid,CY-h,len,thick,1.05,col);slab(m,CX+mid,CY+h,len,thick,1.05,col);slab(m,CX-h,CY+mid,thick,len,1.05,col);slab(m,CX+h,CY+mid,thick,len,1.05,col)}
}
function buildModel(m,sh,b,preview=false){let {x,y,id}=b,a=b.angle||0,f=coord(x,y,0,a);if(!preview)shadow(sh,x,y,b.w*.64,b.d*.66,7,7,.25,a);
 function local(lx,ly,z,w,d,h,col,extra=0,top=null){const pos=f(lx,ly,z);cube(m,...pos,w,d,h,a+extra,col,top)}
 if(id==='wall'){
  const h=wallTop(b);
  local(0,0,0,94,22,4,'#604b34');
  for(let i=-3;i<=3;i++)local(i*13,0,4,12.5,16,h-8,i%2?'#9a774e':'#8c6b45',0,'#bf9c68');
  for(const side of [-1,1]){
   local(0,side*9,8,94,5,6,'#ac8a5c');
   local(0,side*9,h-14,94,5,6,'#a78052');
   beam(m,f(-42,side*11,12),f(42,side*11,h-11),4,'#705435')
  }
  for(const i of [-1,1])local(i*43,0,0,8,24,h,'#80613e',0,'#b6905c');
  local(0,0,h-4,94,20,4,'#a58257',0,'#c29e70')
 }
 else if(isWall(b)){
  const tier=wallTier(b),col=WALL_TIERS[tier].color,h=wallTop(b);
  if(tier===1){
   local(0,0,0,94,22,h-4,'#65706a');
   const blockHeight=(h-4)/4;
   for(let row=0;row<4;row++){
    const edges=row%2?[-46,-35,-12,12,35,46]:[-46,-23,0,23,46];
    for(let i=1;i<edges.length;i++){
     const start=edges[i-1],end=edges[i];
     local((start+end)/2,0,row*blockHeight,end-start-1,24,blockHeight-1,
           shade(col,.79+((row+i)%3)*.10),0,shade(col,1.08))
    }
   }
   local(0,0,h-4,94,24,4,'#89938b',0,'#9da59c')
  }else if(tier===3){
   local(0,0,0,94,24,4,'#34434a');
   local(0,0,4,92,16,h-7,'#465961');
   for(let i=-2;i<=2;i++){
    local(i*18,0,6,16.5,20,h-12,i%2?'#617984':'#6d8792',0,'#a5bac1');
    for(const side of [-1,1])local(i*18,side*11,h-13,12,2.4,2,'#9fb5bd')
   }
   for(const i of [-1,1]){
    local(i*43,0,2,7.5,24,h-2,'#3a4b55',0,'#8199a4');
    for(const side of [-1,1])local(i*41,side*12,12,3,1.4,3,'#b7c8cd')
   }
   local(0,0,h-3,94,24,3,'#5e737e',0,'#a3b7be')
  }else{
   local(0,0,0,94,24,4,shade(col,.66));
   local(0,0,4,94,21,h-7,col,0,shade(col,1.13));
   for(let i=-1;i<=1;i++)local(i*31,0,5,tier===2?1.7:4,24,h-10,shade(col,.72));
   if(tier>=4){
    for(const side of [-1,1]){
     local(0,side*11,12,94,2,3,shade(col,1.25));
     local(0,side*11,h-11,94,2,5,shade(col,.7));
     for(let k=-3;k<=3;k++)local(k*13,side*12,h-10,2.4,1.8,2.4,'#c7c9c4')
    }
   }
   local(0,0,h-3,94,24,3,shade(col,1.14))
  }
 }
 else if(id==='wire'){for(const side of [-1,1])local(side*29,0,0,3,3,14,'#738078');const loops=8;for(let i=0;i<loops;i++){let x=-29+i*8.3;for(let k=0;k<7;k++){let a1=k*TAU/7,a2=(k+1)*TAU/7;beam(m,f(x+1.5*Math.sin(a1),Math.cos(a1)*8,8+Math.sin(a1)*8),f(x+1.5*Math.sin(a2),Math.cos(a2)*8,8+Math.sin(a2)*8),1.2,'#9aa9a5')}}beam(m,f(-31,-7,7),f(31,7,9),1.1,'#a6b0a7');beam(m,f(-31,7,9),f(31,-7,7),1.1,'#a6b0a7')}
 else if(id==='sand'){for(let z=0;z<4;z++){for(let i=-2;i<=2;i++){let xx=i*21+(z%2?4:0);let q=f(xx,0,4+z*9);sphere(m,q[0],q[1],q[2],12.5,15,6,a,'#9b9b7c',9,5,true);beam(m,f(xx-8,-10,5+z*9),f(xx+8,-10,5+z*9),1,'#797e65')}}local(0,0,0,110,35,3,'#777968')}
 else if(id==='spike'){local(0,0,0,64,58,4,'#74684a');for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){let q=f(i*12,j*18,3),r=f(i*12+2,j*18,29);tapered(m,q,r,5,0.2,'#b3b8aa',5)}}
 else if(b.skillTurret){
  local(0,0,0,33,33,4,'#596a52',0,'#a6b68d');for(const i of [-1,1])for(const j of [-1,1])local(i*13,j*13,1,6,6,6,'#38463b');
  tapered(m,f(0,0,4),f(0,0,17),11,7,'#738368',10);tapered(m,f(0,0,17),f(0,0,22),11,11,'#899982',10);
  let ra=preview?a:(b.fireAngle??a),r=coord(x,y,22,ra);
  cube(m,...r(0,0,0),17,14,9,ra,'#6a805f','#a6b88a');cube(m,...r(-6,0,9),9,7,3,ra,'#e1b45e');tapered(m,r(7,0,7),r(26,0,7),3.1,2.4,'#303a32',8);tapered(m,r(24,0,7),r(28,0,7),3.6,3.6,'#65745c',8);
  if(!preview)ring(sh,x,y,18,18,.75,[.74,.86,.54,.67],0,1.3,25);
 }
 else{local(0,0,0,47,45,6,'#7e8773',0,'#a9b297');for(let i of [-1,1])for(let j of [-1,1])local(i*19,j*19,1,8,8,9,'#414d42');let q=f(0,0,6);tapered(m,q,f(0,0,19),16,10,'#6e7869',12);tapered(m,f(0,0,19),f(0,0,28),16,16,'#7e877b',12);let ra=preview?a:(b.fireAngle??a),r=coord(x,y,28,ra);cube(m,...r(0,0,0),22,20,12,ra,'#56665b','#8b998b');cube(m,...r(17,0,8),21,9,9,ra,'#737d6d');tapered(m,r(21,0,13),r(43,0,13),4.4,3.8,'#303a32',9);tapered(m,r(40,0,13),r(45,0,13),5.4,5.4,'#687268',9);cube(m,...r(-8,0,10),10,10,5,ra,'#9eac94');const rank=Math.floor(TURRET_UP.reduce((n,k)=>n+turretLevel(b,k.key),0)/8);if(rank>0){for(let i=0;i<Math.min(5,rank);i++)cube(m,...r(-5+i*2.7,-10.4,8),1.8,1.2,3,ra,'#dfb96e');cube(m,...r(0,0,12),19,15,2,ra,rank>=4?'#aabfcb':'#809383')}if(rank>=3)cube(m,...r(20,0,7),19,14,9,ra,'#52645e')}
 if(b.hp<b.max&&!preview){/* HP bars drawn in the screen overlay. */}
}
const heroMeshAPI={coord,cube,tapered,sphere,beam,ring,shadow,tri,vertex,norm,shade};
function dogModel(m,sh,e,detail=false){const a=e.angle||0,q=coord(e.x,e.y,0,a),walk=Math.sin(e.step*1.6)*6,skin=e.hit>0?'#ae8581':'#596e50';shadow(sh,e.x,e.y,19,10,4,4,.27,a);
 sphere(m,...q(-2,0,17),16,7,8,a,'#424e43',8,5,true);sphere(m,...q(12,0,20),7,6,7,a,skin,8,5,true);cube(m,...q(19,0,16),10,7,6,a,'#3e4b40');for(const side of [-1,1]){for(const front of [-1,1]){const off=walk*side*front;tapered(m,q(front*10,side*5,15),q(front*10+off,side*5,5),2.7,1.8,skin,5);cube(m,...q(front*10+off,side*5,1),5,4,4,a,'#323e34')}tri(m,q(10,side*5,23),q(10,side*6,33),q(17,side*4,24),'#465846');sphere(m,...q(17,side*3.6,22),1.15,1.15,1.2,a,'#dfc052',5,3)}
 beam(m,q(-16,0,18),q(-25,Math.sin(e.step)*5,24),2.2,'#465447');
 if(detail)beam(m,q(4,-5,20),q(4,5,20),2,'#986d54')
}
function zombieLOD(m,sh,e){if(e.type==='dog'){dogModel(m,sh,e);return}
 const boss=e.type==='boss',tank=e.type==='tank'||e.type==='armored'||e.type==='bomber',fast=e.type==='runner',s=boss?2.08:tank?1.50:fast?1.08:1.26,a=e.angle||0,q0=coord(e.x,e.y,0,a),q=(x,y,z)=>q0(x*s,y*s,z*s),w=Math.sin(e.step||0)*6;
 const shirt=e.type==='armored'?'#435462':e.type==='bomber'?'#a38551':e.type==='spitter'?'#567a4b':boss?'#896655':tank?'#706e59':fast?'#78694f':'#766956',skin=e.hit>0?'#d5a89a':'#a7b48b';
 shadow(sh,e.x,e.y,13*s,9*s,5,7,.25,a);
 for(const side of [-1,1]){
  const off=w*side;tapered(m,q(0,side*4.4,23),q(off,side*4.4,4),4.6*s,3.8*s,'#4d5446',5);
  cube(m,...q(off+2,side*4.4,0),10*s,6.6*s,5*s,a,'#343c34');
  tapered(m,q(0,side*9.3,36),q(10+w*.35,side*11,25),4*s,2.5*s,shirt,5);
  tapered(m,q(10+w*.35,side*11,25),q(14+w*.35,side*11,23),2.5*s,2.3*s,skin,5)
 }
 tapered(m,q(0,0,22),q(0,0,38),7.8*s,10.3*s,shirt,6);
 sphere(m,...q(.4,0,46),6.3*s,6.1*s,7.1*s,a,skin,6,4,true);
 sphere(m,...q(-.6,0,49),5.6*s,5.7*s,3.7*s,a,'#465343',6,3,true);
}
function characterModel(m,sh,e,player){if(player){drawHeroMesh(heroMeshAPI,m,sh,e,false);return}if(e.type==='dog'){dogModel(m,sh,e,true);return}const boss=e.type==='boss',tank=e.type==='tank'||e.type==='armored'||e.type==='bomber',fast=e.type==='runner',scale=(boss?2.08:tank?1.50:fast?1.08:1.26),angle=e.angle||0;const lift=player?(e.z||0):0,xyz=coord(e.x,e.y,lift,angle),q=(x,y,z)=>xyz(x*scale,y*scale,z*scale),g=(x,y,z)=>[x*scale,y*scale,z*scale];const pelvis=player?'#52604f':boss?'#4c443f':'#585b4e',shirt=e.type==='armored'?'#435462':e.type==='bomber'?'#a38551':e.type==='spitter'?'#567a4b':player?'#8b937b':boss?'#897263':tank?'#706e59':fast?'#756650':'#766956',skin=player?'#c5aa92':boss?'#b0a688':'#a7b48b',boots='#333d35',vest='#4c5a49',shadeSkin=e.hit>0&&!player?'#d5a89a':skin;
 shadow(sh,e.x,e.y,14*scale*(1-lift*.004),9*scale*(1-lift*.004),6*scale+lift*.12,8*scale+lift*.16,.30-lift*.003,angle);
 if(player)ring(sh,e.x,e.y,22,22,.95,[.68,.90,.63,.78],0,2.2);
 const swing=lift>0?3:Math.sin(e.step||0)*6,legSize=player?4.7:boss?5.8:4.7;
 for(let side of [-1,1]){let off=swing*side,tuck=lift>0?Math.min(lift*.13,4):0,knee=q(off*.45+tuck,side*4.6,13+tuck),ankle=q(off,side*4.6,4+tuck*.4),hip=q(0,side*4.6,23);tapered(m,hip,knee,legSize*scale,4.0*scale,pelvis,7);tapered(m,knee,ankle,3.6*scale,3.3*scale,player?pelvis:'#4d5446',7);let pos=q(off+2.6,side*4.6,tuck*.4);cube(m,...pos,...g(10,6.6,5),angle,boots,'#50594d')}
 // Body proportions, armor plates, functional equipment and smooth shoulders.
 let shoulders=boss?12:9.6;let pos=q(0,0,18);cube(m,...pos,...g(12,13,7),angle,pelvis);tapered(m,q(0,0,23),q(0,0,38),8.0*scale,shoulders*scale,shirt,8);
 if(player){pos=q(2,0,23);cube(m,...pos,...g(9.2,17.1,14.4),angle,vest,'#71806a');for(let j of [-1,0,1]){pos=q(7,j*5,25);cube(m,...pos,...g(3,4,7),angle,'#839078')}pos=q(-7,0,23);cube(m,...pos,...g(7.7,14,16),angle,'#67755d','#829075');for(let side of [-1,1]){beam(m,q(4,side*6,39),q(6,side*6,24),2.6*scale,'#2d3e31');beam(m,q(-5,side*6,39),q(-7,side*6,24),2.6*scale,'#2d3e31')}}else{
 pos=q(5,0,25);cube(m,...pos,...g(5.2,13,10),angle,shade(shirt,.82));beam(m,q(7,-3,34),q(7,4,26),2*scale,'#584b41');}
 for(let side of [-1,1]){let shoulder=q(0,side*shoulders,35);let elbow=player?q(7,side*(shoulders+1.1),29):q(6+swing*.4,side*(shoulders+1.4),27);let hand=player?q(16,side*3.1,31):q(14+swing*.25,side*(shoulders+2.5),24);sphere(m,...shoulder,4.5*scale,4.4*scale,4.7*scale,angle,shirt,7,5);tapered(m,shoulder,elbow,4.0*scale,3.3*scale,shirt,7);tapered(m,elbow,hand,3.1*scale,2.55*scale,shadeSkin,7);sphere(m,...hand,2.7*scale,2.8*scale,2.9*scale,angle,player?'#655e4e':shadeSkin,6,4)}
 tapered(m,q(0,0,37),q(0,0,41),3.7*scale,3.7*scale,shadeSkin,8);sphere(m,...q(.4,0,45.8),6.7*scale,6.3*scale,7.6*scale,angle,shadeSkin,10,7);
 if(player){sphere(m,...q(-.2,0,49),7.1*scale,6.9*scale,5.8*scale,angle,'#626e59',10,6);pos=q(4.5,0,47.3);cube(m,...pos,...g(6.7,12.4,2),angle,'#4c584a');beam(m,q(4,-5.7,46.6),q(5,5.7,46.6),1.6*scale,'#a4aa95');let length=gun.id==='p9'?16:gun.id==='spectre'?36:gun.id==='atlas'?30:26;pos=q(16,0,29);cube(m,...pos,...g(length,gun.id==='atlas'?7:4.5,gun.id==='atlas'?8:5.5),angle,'#303b33','#8f9b8e');if(gun.id==='spectre'){cube(m,...q(17,0,34),...g(9,3,3),angle,'#26322c')}if(gun.id==='atlas'){cube(m,...q(14,0,23),...g(10,9,10),angle,'#68725b')}pos=q(13,-.1,24);cube(m,...pos,...g(6,3.7,6),angle,'#454e45');tapered(m,q(16+length*.35,0,32),q(18+length*.5,0,32),1.5*scale,1.5*scale,'#26322c',7);if(p.flash>0&&state==='game'){sphere(m,...q(19+length*.5,0,32),6*scale,3*scale,3*scale,angle,[1,.86,.49,1],7,4)}}else{sphere(m,...q(-.5,0,49),5.7*scale,5.4*scale,3.7*scale,angle,boss?'#746457':'#5b6350',8,5);for(let side of [-1,1])sphere(m,...q(5.45,side*2.0,46.5),.9*scale,1.2*scale,.9*scale,angle,'#e1dd92',5,3);beam(m,q(5.5,-1.7,42.8),q(5.5,1.7,42.8),.9*scale,'#665a49');
 for(const side of [-1,1]){cube(m,...q(5.7,side*2.7,48.2),1.5*scale,2.4*scale,.9*scale,angle,'#374d3c');cube(m,...q(1,side*6.4,45.2),2.7*scale,1.5*scale,3.4*scale,angle,shadeSkin)}
 if(e.type==='armored'){cube(m,...q(5,0,24),7*scale,17*scale,14*scale,angle,'#3e505e','#637987');sphere(m,...q(0,0,49),7.8*scale,7.8*scale,5.6*scale,angle,'#4e646f',8,5,true)}
 if(e.type==='bomber'){sphere(m,...q(5,0,29),8*scale,9*scale,9*scale,angle,'#a7a267',8,6,true);for(const i of [-1,1])sphere(m,...q(10,i*3,34),2.0*scale,2.0*scale,2.0*scale,angle,'#e1ba54',6,3)}
 if(e.type==='spitter'){sphere(m,...q(5,0,42),4.1*scale,4.7*scale,3.6*scale,angle,'#8dae4b',7,4,true)}
 const patch=e.type==='boss'?'#51443e':e.type==='tank'?'#4f5748':'#655140';
 cube(m,...q(6,3.2,27),1.1*scale,5*scale,6.8*scale,angle,patch);
 if(e.type==='boss'){for(const side of [-1,1])sphere(m,...q(0,side*10.2,36.8),5.2*scale,4.4*scale,4.2*scale,angle,'#756251',7,4,true)}
 }
}
function gpuBuffer(data,usage){if(software)return {buf:null,count:data.length/10};const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),usage);return {buf:b,count:data.length/10}}
let staticBuf=gpuBuffer(staticMesh,gl.STATIC_DRAW),staticShadowBuf=gpuBuffer(staticShadows,gl.STATIC_DRAW),edgeBuf=gpuBuffer(edgeMesh,gl.STATIC_DRAW);const groundBuf=gpuBuffer(groundMesh,gl.STATIC_DRAW);
function makeStaticChunks(){
 if(software)return [];
 const chunk=320,groups=new Map();
 for(let i=0;i<staticMesh.length;i+=30){const x=(staticMesh[i]+staticMesh[i+10]+staticMesh[i+20])/3,y=(staticMesh[i+1]+staticMesh[i+11]+staticMesh[i+21])/3,ix=Math.floor(x/chunk),iy=Math.floor(y/chunk),k=ix+','+iy;
  if(!groups.has(k))groups.set(k,{x:ix*chunk,y:iy*chunk,data:[]});const v=groups.get(k).data;for(let j=i;j<i+30;j++)v.push(staticMesh[j])
 }
 return [...groups.values()].map(q=>({x:q.x,y:q.y,buffer:gpuBuffer(q.data,gl.STATIC_DRAW)}))
}
let staticChunks=makeStaticChunks();
const dynamicBuf=gl.createBuffer(),shadowBuf=gl.createBuffer(),effectsBuf=gl.createBuffer(),ghostBuf=gl.createBuffer();
function upload(buf,data){gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW);return {buf,count:data.length/10}}
function drawMesh(b,ground=false,unlit=false){if(!b.count)return;gl.bindBuffer(gl.ARRAY_BUFFER,b.buf);gl.enableVertexAttribArray(A.pos);gl.vertexAttribPointer(A.pos,3,gl.FLOAT,false,40,0);gl.enableVertexAttribArray(A.normal);gl.vertexAttribPointer(A.normal,3,gl.FLOAT,false,40,12);gl.enableVertexAttribArray(A.color);gl.vertexAttribPointer(A.color,4,gl.FLOAT,false,40,24);gl.uniform1i(U.volcanic,activeMap().id==='base'?1:0);gl.uniform1i(U.ground,ground?1:0);gl.uniform1i(U.unlit,unlit?1:0);gl.drawArrays(gl.TRIANGLES,0,b.count)}
let cam3={eye:[0,0,0],target:[0,0,0],right:[1,0,0],down:[0,1,0],up:[0,0,1],forward:[0,-1,0],focal:1,aspect:1};
function setCamera(lobby){
 const distance=(H>W?510:485)*(lobby?.94:1/viewZoom),elev=lobby?52*Math.PI/180:viewElev,yaw=lobby?0:viewYaw,cy=lobby?CY+30:cam.y,cx=lobby?(W>H?CX-15:CX+120):cam.x;
 const target=[cx,cy,8],s=Math.sin(elev),c=Math.cos(elev),right=[Math.cos(yaw),Math.sin(yaw),0],down=[-Math.sin(yaw),Math.cos(yaw),0];
 cam3={eye:[cx+down[0]*c*distance,cy+down[1]*c*distance,8+s*distance],target,right,down,up:[-down[0]*s,-down[1]*s,c],forward:[-down[0]*c,-down[1]*c,-s],focal:1/Math.tan(24*Math.PI/180),aspect:W/H};
 gl.uniform3fv(U.eye,cam3.eye);gl.uniform3fv(U.right,cam3.right);gl.uniform3fv(U.up,cam3.up);gl.uniform3fv(U.forward,cam3.forward);gl.uniform1f(U.focal,cam3.focal);gl.uniform1f(U.aspect,cam3.aspect);
}
function project(x,y,z=0){let d=sub([x,y,z],cam3.eye),depth=dot(d,cam3.forward);if(depth<=8)return null;return {x:W*.5+dot(d,cam3.right)*cam3.focal/cam3.aspect/depth*W*.5,y:H*.5-dot(d,cam3.up)*cam3.focal/depth*H*.5,depth}}
function ground(sx,sy){let x=(sx/W*2-1)*cam3.aspect/cam3.focal,y=(1-sy/H*2)/cam3.focal,ray=add(cam3.forward,add(mul(cam3.right,x),mul(cam3.up,y)));if(ray[2]>=-.001)return null;let pnt=add(cam3.eye,mul(ray,-cam3.eye[2]/ray[2]));return {x:pnt[0],y:pnt[1]}}
function drawRotationRing(){
 const b=currentPreview();if(!b)return;const r=placementRingRadius(b);let segments=48;ctx.beginPath();
 for(let i=0;i<=segments;i++){let a=i*TAU/segments,v=project(b.x+Math.cos(a)*r,b.y+Math.sin(a)*r,3);if(!v)continue;i?ctx.lineTo(v.x,v.y):ctx.moveTo(v.x,v.y)}
 ctx.closePath();ctx.setLineDash([6,4]);ctx.strokeStyle='#121e19b8';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#f3c96cec';ctx.lineWidth=2.4;ctx.stroke();ctx.setLineDash([]);
 for(const a of [b.angle,b.angle+Math.PI]){let pt=project(b.x+Math.cos(a)*r,b.y+Math.sin(a)*r,5);if(!pt)continue;ctx.fillStyle='#19291ee8';ctx.strokeStyle='#f3c96c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(pt.x,pt.y,12,0,TAU);ctx.fill();ctx.stroke();ctx.font='bold 17px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffe0a2';ctx.fillText('↻',pt.x,pt.y)}
 ctx.textBaseline='alphabetic';
}
function health(e,z,w,col){const pp=project(e.x,e.y,z);if(!pp)return;const x=pp.x,y=pp.y;ctx.fillStyle='#18261cf0';ctx.fillRect(x-w/2-1,y-1,w+2,6);ctx.fillStyle=col;ctx.fillRect(x-w/2,y,w*clamp(e.hp/e.max,0,1),4);if(e.type==='boss'){ctx.save();ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=3;ctx.strokeStyle='#101812';ctx.fillStyle='#fff7e6';ctx.strokeText(bossHpText(e),x,y-4);ctx.fillText(bossHpText(e),x,y-4);ctx.restore()}}
// A perspective triangle rasterizer is used on browsers without WebGL.
// It shares the very same 3D meshes, lights, camera and placement geometry.
const sun=norm([-.4,-.65,.85]);let cpuStaticGrid=null;
function gridStatic(){const grid=new Map();for(let i=0;i<staticMesh.length;i+=30){const x=(staticMesh[i]+staticMesh[i+10]+staticMesh[i+20])/3,y=(staticMesh[i+1]+staticMesh[i+11]+staticMesh[i+21])/3;const k=Math.floor(x/180)+','+Math.floor(y/180);let list=grid.get(k);if(!list)grid.set(k,list=[]);list.push(i)}return grid}
function cpuTriangles(data,arr,indices=null,unlit=false){const ex=cam3.eye,fw=cam3.forward,up=cam3.up,right=cam3.right,fx=W*.5*cam3.focal/cam3.aspect,fy=H*.5*cam3.focal;const halfW=W*.5,halfH=H*.5;
 function append(i){let ax=data[i]-ex[0],ay=data[i+1]-ex[1],az=data[i+2]-ex[2],bx=data[i+10]-ex[0],by=data[i+11]-ex[1],bz=data[i+12]-ex[2],cx=data[i+20]-ex[0],cy=data[i+21]-ex[1],cz=data[i+22]-ex[2];let da=ax*fw[0]+ay*fw[1]+az*fw[2],db=bx*fw[0]+by*fw[1]+bz*fw[2],dc=cx*fw[0]+cy*fw[1]+cz*fw[2];if(da<8||db<8||dc<8)return;let nx=(data[i+3]+data[i+13]+data[i+23])/3,ny=(data[i+4]+data[i+14]+data[i+24])/3,nz=(data[i+5]+data[i+15]+data[i+25])/3;let midx=(ax+bx+cx)/3,midy=(ay+by+cy)/3,midz=(az+bz+cz)/3;if(!unlit&&nx*midx+ny*midy+nz*midz>1)return;
 let x1=halfW+(ax*right[0]+ay*right[1])*fx/da,x2=halfW+(bx*right[0]+by*right[1])*fx/db,x3=halfW+(cx*right[0]+cy*right[1])*fx/dc,y1=halfH-(ax*up[0]+ay*up[1]+az*up[2])*fy/da,y2=halfH-(bx*up[0]+by*up[1]+bz*up[2])*fy/db,y3=halfH-(cx*up[0]+cy*up[1]+cz*up[2])*fy/dc;
 if(Math.max(x1,x2,x3)<-3||Math.min(x1,x2,x3)>W+3||Math.max(y1,y2,y3)<-3||Math.min(y1,y2,y3)>H+3)return;
 let l=Math.max(0,nx*sun[0]+ny*sun[1]+nz*sun[2]),hemi=.055*(nz+1),df=(da+db+dc)/3,fog=unlit?0:clamp((df-730)/670,0,1)*.39;let r=clamp(Math.round(255*(data[i+6]*(unlit?1:.57+.46*l+hemi)*(1-fog)+.36*fog)),0,255),g=clamp(Math.round(255*(data[i+7]*(unlit?1:.61+.41*l+hemi)*(1-fog)+.43*fog)),0,255),b=clamp(Math.round(255*(data[i+8]*(unlit?1:.59+.34*l+hemi)*(1-fog)+.37*fog)),0,255),a=data[i+9];arr.push([df,x1,y1,x2,y2,x3,y3,r,g,b,a]);
 }if(indices){for(const i of indices)append(i)}else for(let i=0;i<data.length;i+=30)append(i)
}
function paintCPU(tris){tris.sort((a,b)=>b[0]-a[0]);for(const a of tris){cpu.beginPath();cpu.moveTo(a[1],a[2]);cpu.lineTo(a[3],a[4]);cpu.lineTo(a[5],a[6]);cpu.closePath();cpu.fillStyle='rgba('+a[7]+','+a[8]+','+a[9]+','+a[10]+')';cpu.fill();if(a[10]>.96){cpu.strokeStyle=cpu.fillStyle;cpu.lineWidth=.35;cpu.stroke()}}}
let cpuGroundCanvas=null,cpuGroundKey='',cpuStaticKey='',cpuStaticFaces=[];
function drawCPU(cw,ch,ratio,dyn,sh,fx,ghost){
 cpu.setTransform(ratio,0,0,ratio,0,0);
 const key=[cw,ch,cam3.eye.join(','),cam3.forward.join(','),cam3.right.join(','),save.graphics].join('|');
 if(!cpuGroundCanvas)cpuGroundCanvas=document.createElement('canvas');
 if(cpuGroundKey!==key){
  cpuGroundKey=key;
  if(cpuGroundCanvas.width!==cw||cpuGroundCanvas.height!==ch){cpuGroundCanvas.width=cw;cpuGroundCanvas.height=ch;}
  const gc=cpuGroundCanvas.getContext('2d',{alpha:false});
  gc.setTransform(ratio,0,0,ratio,0,0);gc.fillStyle=activeMap().sea;gc.fillRect(0,0,W,H);
 // The texture is mapped to camera-aligned perspective scan strips, also after a 360° turn.
 const right=cam3.right,down=cam3.down,strip=Math.max(graphicsPreset().strip,Math.ceil(H/85)),focalPx=H*.5*cam3.focal;
 for(let row=0;row<H;row+=strip){
  const mid=Math.min(H-.5,row+strip*.5),q=ground(W*.5,mid);if(!q)continue;
  const near=project(q.x,q.y),end=project(q.x+down[0],q.y+down[1]);if(!near||!end)continue;
  const sx=focalPx/near.depth,sy=end.y-near.y;
  if(sx<=0||sy<=0)continue;
  const tx=W*.5-sx*(q.x*right[0]+q.y*right[1]),ty=mid-sy*(q.x*down[0]+q.y*down[1]);
  gc.save();gc.beginPath();gc.rect(0,row,W,Math.min(strip+.4,H-row));gc.clip();
  gc.setTransform(ratio*sx*right[0],ratio*sy*down[0],ratio*sx*right[1],ratio*sy*down[1],ratio*tx,ratio*ty);
  gc.drawImage(terrain,0,0,WIDTH,HEIGHT);gc.restore();
 }
 }
 cpu.drawImage(cpuGroundCanvas,0,0,W,H);
 const shadows=[];cpuTriangles(staticShadows,shadows,null,true);cpuTriangles(sh,shadows,null,true);paintCPU(shadows);
 if(!cpuStaticGrid)cpuStaticGrid=gridStatic();
 if(cpuStaticKey!==key){cpuStaticKey=key;
 let indices=[],corners=[[0,0],[W,0],[0,H],[W,H]].map(v=>ground(...v)).filter(Boolean);
 let minX=Math.min(...corners.map(v=>v.x),cam3.target[0])-190,maxX=Math.max(...corners.map(v=>v.x),cam3.target[0])+190,minY=Math.min(...corners.map(v=>v.y),cam3.target[1])-190,maxY=Math.max(...corners.map(v=>v.y),cam3.target[1])+190;
 for(let a=Math.floor(Math.max(-180,minX)/180);a<=Math.floor(Math.min(WIDTH+180,maxX)/180);a++)for(let b=Math.floor(Math.max(-180,minY)/180);b<=Math.floor(Math.min(HEIGHT+180,maxY)/180);b++){const v=cpuStaticGrid.get(a+','+b);if(v)for(const i of v)indices.push(i)}
 cpuStaticFaces=[];cpuTriangles(staticMesh,cpuStaticFaces,indices);}
 const shapes=cpuStaticFaces.slice();cpuTriangles(dyn,shapes);cpuTriangles(fx,shapes,null,true);cpuTriangles(ghost,shapes,null,true);paintCPU(shapes);
}
function setHeroCamera(){
 const angle=-2.28,elev=.135,distance=126,ca=Math.cos(angle),sa=Math.sin(angle),target=[0,0,30.5],right=[-sa,ca,0],eye=[ca*Math.cos(elev)*distance,sa*Math.cos(elev)*distance,target[2]+Math.sin(elev)*distance],forward=norm(sub(target,eye)),up=norm(cross(right,forward));
 cam3={eye,target,right,down:[ca,sa,0],up,forward,focal:1/Math.tan(24*Math.PI/180),aspect:W/H};
 gl.uniform3fv(U.eye,eye);gl.uniform3fv(U.right,right);gl.uniform3fv(U.up,up);gl.uniform3fv(U.forward,forward);gl.uniform1f(U.focal,cam3.focal);gl.uniform1f(U.aspect,cam3.aspect)
}
let heroStageKey="";
// Studio-only depth buffer with interpolated lighting. Avoids intersecting plates
// showing through one another on browsers which use the software 3D renderer.
function paintStudioHero(data,ratio){
 const ww=canvas.width,hh=canvas.height,x0=Math.max(0,Math.floor(ww*.18)),y0=Math.max(0,Math.floor(hh*.07)),w=Math.min(ww-x0,Math.ceil(ww*.64)),h=Math.min(hh-y0,Math.ceil(hh*.84));
 const img=cpu.getImageData(x0,y0,w,h),pixels=img.data,zbuf=new Float32Array(w*h),fill=norm([.8,-.25,.4]);
 const pts=[];
 for(let i=0;i<data.length;i+=10){
  const pp=project(data[i],data[i+1],data[i+2]);
  if(!pp){pts.push(null);continue}
  const nx=data[i+3],ny=data[i+4],nz=data[i+5];
  const lit=.47+.49*Math.max(0,nx*sun[0]+ny*sun[1]+nz*sun[2])+.19*Math.max(0,nx*fill[0]+ny*fill[1]+nz*fill[2])+.06*(nz+1);
  pts.push([pp.x*ratio-x0,pp.y*ratio-y0,1/pp.depth,Math.min(255,255*data[i+6]*lit),Math.min(255,255*data[i+7]*lit),Math.min(255,255*data[i+8]*lit)])
 }
 for(let i=0;i<pts.length;i+=3){
  const a=pts[i],b=pts[i+1],c=pts[i+2];if(!a||!b||!c)continue;
  const den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(den)<.001)continue;
  const xa=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),xb=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0]))),ya=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),yb=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
  for(let y=ya;y<=yb;y++)for(let x=xa;x<=xb;x++){
   const u=((b[1]-c[1])*(x+.5-c[0])+(c[0]-b[0])*(y+.5-c[1]))/den,v=((c[1]-a[1])*(x+.5-c[0])+(a[0]-c[0])*(y+.5-c[1]))/den,t=1-u-v;
   if(u<-.00001||v<-.00001||t<-.00001)continue;
   const d=u*a[2]+v*b[2]+t*c[2],ind=y*w+x;if(d<=zbuf[ind])continue;zbuf[ind]=d;const k=4*ind;
   pixels[k]=u*a[3]+v*b[3]+t*c[3];pixels[k+1]=u*a[4]+v*b[4]+t*c[4];pixels[k+2]=u*a[5]+v*b[5]+t*c[5];pixels[k+3]=255;
  }
 }
 cpu.putImageData(img,x0,y0)
}
function drawHeroStage(ratio){
 const key=[heroPreview,heroAngle,W,H,ratio,save.graphics].join("|");if(heroStageKey===key)return;heroStageKey=key;
 setHeroCamera();const dyn=[],sh=[],stage=[];
 const h=heroData(heroPreview);tapered(stage,[0,0,-3],[0,0,-.8],23.5,23.5,'#30453c',48);tapered(stage,[0,0,-.8],[0,0,0],22.5,21.5,'#60786c',48);
 ring(stage,0,0,21,21,.14,h.accent,0,.65,48);ring(stage,0,0,18.8,18.8,.10,'#38554a',0,.35,48);
 shadow(sh,0,0,14,9,1,1,.42);drawHeroMesh(heroMeshAPI,dyn,sh,{x:0,y:0,hero:heroPreview,step:0,angle:heroAngle},true);
 if(software){
  cpu.setTransform(ratio,0,0,ratio,0,0);
  const grad=cpu.createRadialGradient(W/2,H*.49,5,W/2,H*.49,Math.max(W*.43,H*.7));grad.addColorStop(0,'#375547');grad.addColorStop(.55,'#1a2b26');grad.addColorStop(1,'#101917');cpu.fillStyle=grad;cpu.fillRect(0,0,W,H);
  let faces=[];cpuTriangles(stage,faces);paintCPU(faces);faces=[];cpuTriangles(sh,faces,null,true);paintCPU(faces);paintStudioHero(dyn,ratio)
 }else{
  gl.clearColor(.115,.17,.145,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);gl.depthMask(true);drawMesh(upload(effectsBuf,stage));gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);drawMesh(upload(shadowBuf,sh),false,true);gl.disable(gl.BLEND);gl.depthMask(true);drawMesh(upload(dynamicBuf,dyn))
 }
 ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H)
}
function visibleModel(o,z=40,margin=100){
 const pt=project(o.x,o.y,z);return !!pt&&pt.x>=-margin&&pt.x<=W+margin&&pt.y>=-margin&&pt.y<=H+margin;
}
function drawStaticVisible(){
 const corners=[[0,0],[W,0],[0,H],[W,H]].map(v=>ground(...v)).filter(Boolean);
 if(corners.length<3){drawMesh(staticBuf);return}
 const left=Math.min(...corners.map(v=>v.x))-230,right=Math.max(...corners.map(v=>v.x))+230,top=Math.min(...corners.map(v=>v.y))-230,bottom=Math.max(...corners.map(v=>v.y))+230;
 for(const c of staticChunks)if(c.x<right&&c.x+320>left&&c.y<bottom&&c.y+320>top)drawMesh(c.buffer)
}
let adaptiveScale=1,adaptiveAt=0;
function draw(){const preset=graphicsPreset();if(state==='game'&&performance.now()-adaptiveAt>1500&&fpsValue>0){adaptiveAt=performance.now();adaptiveScale=clamp(adaptiveScale+(fpsValue<28?-.12:fpsValue>48?.06:0),.55,1)}else if(state!=='game')adaptiveScale=1;const ratio=Math.min(devicePixelRatio||1,software?Math.min(preset.ratio,1.25):preset.ratio)*adaptiveScale,cw=Math.round(W*ratio),ch=Math.round(H*ratio);if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}gl.viewport(0,0,cw,ch);gl.useProgram(program);if(state==='heroes'){drawHeroStage(ratio);return}heroStageKey="";gl.clearColor(.30,.37,.31,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const lobby=state==='menu'||state==='armory';setCamera(lobby);
 const dyn=[],sh=[],fx=[],ghost=[];
 if(lobby){const lp={hero:save.hero,x:CX+150,y:CY+(50),angle:-.35,step:0};characterModel(dyn,sh,lp,true);for(const e of [{x:CX+240,y:CY+(-25),angle:1.9,step:time*2,type:'normal'},{x:CX+340,y:CY+(-80),angle:2.2,step:time*1.3,type:'tank'},{x:CX+295,y:CY+(110),angle:2.8,step:time*2,type:'runner'}])characterModel(dyn,sh,e,false);buildModel(dyn,sh,{...BUILDS[0],x:CX+240,y:CY+(30),angle:Math.PI/2,max:BUILDS[0].hp})}
 else{
 if(save.baseMarker)baseMarkerMesh(sh);
 for(const b of buildings)if(visibleModel(b,24,150))buildModel(dyn,sh,b);
 characterModel(dyn,sh,p,true);const ally=window.coopTest?.remote;if(ally&&visibleModel(ally,35,100)){characterModel(dyn,sh,{...ally,coopLowDetail:true},true);}
 let detailed=0;const detailedLimit=Math.max(2,Math.floor((software?Math.min(preset.detail,7):preset.detail)*adaptiveScale*adaptiveScale));
 const seen=enemies.filter(e=>visibleModel(e,e.type==='boss'?75:45,e.type==='boss'?150:90)).sort((a,b)=>dist(a,p)-dist(b,p));
 for(const e of seen){const near=dist(e,p)<preset.near;if(e.type==='boss'||near&&detailed<detailedLimit){characterModel(dyn,sh,e,false);detailed++}else zombieLOD(dyn,sh,e)}

 for(const s of shots)tapered(fx,[s.a.x,s.a.y,s.a.z||31],[s.b.x,s.b.y,s.b.z||25],s.acid?2.4:1.2,s.acid?1.7:.6,s.acid?[.53,.91,.20,.88]:[1,.83,.44,.8],4);for(const o of particles.slice(-Math.max(1,Math.floor(preset.particles*adaptiveScale))))if(visibleModel(o,o.z,20))sphere(fx,o.x,o.y,o.z,o.size,o.size,o.size,0,o.color,4,3,false);
 if(demolitionTarget&&buildings.includes(demolitionTarget))footprintMesh(sh,demolitionTarget,[1,.27,.15,.95]);
 if(placement){const b=currentPreview(),bad=!!placementReason(b);tint=bad?[.95,.28,.18,.65]:[.45,.95,.43,.70];buildModel(ghost,sh,b,true);tint=null;footprintMesh(sh,b,bad?[1,.24,.14,.95]:[.54,1,.38,.95])}}
 if(software){drawCPU(cw,ch,ratio,dyn,sh,fx,ghost)}else{gl.disable(gl.BLEND);gl.depthMask(true);drawMesh(edgeBuf);drawMesh(groundBuf,true);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);drawMesh(staticShadowBuf,false,true);drawMesh(upload(shadowBuf,sh),false,true);gl.depthMask(true);gl.disable(gl.BLEND);drawStaticVisible();drawMesh(upload(dynamicBuf,dyn));drawMesh(upload(effectsBuf,fx),false,true);if(ghost.length){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);drawMesh(upload(ghostBuf,ghost),false,true);gl.depthMask(true);gl.disable(gl.BLEND)}}
 // Floating damage and building health stay crisp on the screen overlay.
 ctx.setTransform(DPR,0,0,DPR,0,0);ctx.clearRect(0,0,W,H);if(!lobby){for(const e of enemies)if((e.hp<e.max||e.type==='boss')&&visibleModel(e,45,100))health(e,e.type==='boss'?120:e.type==='tank'?85:74,e.type==='boss'?72:30,e.type==='boss'?'#d46a52':'#c3d48f');for(const b of buildings)if(b.hp<b.max&&visibleModel(b,35,100))health(b,wallTop(b)?wallTop(b)+8:b.skillTurret?35:46,38,'#dbbd7b');for(const f of floaters){let pt=project(f.x,f.y,f.z+20);if(!pt)continue;ctx.globalAlpha=Math.min(1,f.life*4);ctx.font='bold 15px Arial';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#172319';ctx.strokeText(f.text,pt.x,pt.y);ctx.fillStyle=f.color;ctx.fillText(f.text,pt.x,pt.y);ctx.globalAlpha=1}
 if(window.coopTest?.active){
  const teammate=window.coopTest.remote;
  for(const actor of [p,teammate]){
   if(!actor)continue;
   const pt=project(actor.x,actor.y,75+(actor.z||0));
   if(pt)drawPlayerName(actor,pt.x,pt.y,actor!==p)
  }
 }
 if(placement)drawRotationRing();
 if(phase==='fight'){const arrows=new Set();for(const e of enemies){if(visibleModel(e,25,0))continue;const a=Math.atan2(e.y-p.y,e.x-p.x)-viewYaw,sector=Math.round(a/(TAU/8));if(arrows.has(sector)||arrows.size>=4)continue;arrows.add(sector);const dx=Math.cos(a),dy=Math.sin(a),s=Math.min((W*.46)/Math.max(.01,Math.abs(dx)),(H*.39)/Math.max(.01,Math.abs(dy))),x=W/2+dx*s,y=H/2+dy*s;ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle='#e7ae65a0';ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-5,-6);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore()}}

 if(demolitionTarget&&buildings.includes(demolitionTarget)){
  const b=demolitionTarget,rad=Math.hypot(b.w/2,b.d/2)+11;ctx.beginPath();
  for(let i=0;i<=40;i++){const a=i*TAU/40,pt=project(b.x+Math.cos(a)*rad,b.y+Math.sin(a)*rad,4);if(!pt)continue;i?ctx.lineTo(pt.x,pt.y):ctx.moveTo(pt.x,pt.y)}
  ctx.closePath();ctx.strokeStyle='#ff856f';ctx.lineWidth=3;ctx.stroke();
 }
 if(p.inv>0){let grd=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.24,W/2,H/2,Math.max(W,H)*.65);grd.addColorStop(0,'#a7332800');grd.addColorStop(1,'#b13c3369');ctx.fillStyle=grd;ctx.fillRect(0,0,W,H)}
 }
}
function reloadMap(){rebuildStatic();cpuStaticGrid=null;cpuGroundKey='';cpuStaticKey='';if(!software){gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,terrain);for(const b of [staticBuf,staticShadowBuf,edgeBuf,...staticChunks.map(c=>c.buffer)])gl.deleteBuffer(b.buf)}staticBuf=gpuBuffer(staticMesh,gl.STATIC_DRAW);staticShadowBuf=gpuBuffer(staticShadows,gl.STATIC_DRAW);edgeBuf=gpuBuffer(edgeMesh,gl.STATIC_DRAW);staticChunks=makeStaticChunks()}
window.zone3D={ready:true,draw,ground,project,reloadMap};canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();window.zone3D.ready=false});canvas.addEventListener('webglcontextrestored',()=>location.reload());
}catch(e){console.error('Rendu 3D indisponible',e);window.zone3D={ready:false};}
})();
