/* three.js garden engine: scene, instanced foliage and painting tools. It reads its parameters from the store. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PAL, TYPES, RANGE, SP, STC, SB } from './data.js';
import { store, saveJSON, loadJSON, RM } from './store.js';

export function createEngine(view){
let S=store.getState();
let renderer;
renderer=new THREE.WebGLRenderer({antialias:true});
const coarse=matchMedia('(pointer:coarse)').matches;
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
view.appendChild(renderer.domElement);const cvs=renderer.domElement;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(32,1,.1,600);
const controls=new OrbitControls(camera,cvs);
controls.enableDamping=true;controls.maxPolarAngle=1.38;controls.minDistance=5;controls.maxDistance=150;
controls.mouseButtons={LEFT:null,MIDDLE:THREE.MOUSE.PAN,RIGHT:THREE.MOUSE.ROTATE};
controls.touches={ONE:null,TWO:THREE.TOUCH.DOLLY_ROTATE};
let fly=null;
const home=glide=>{const k=innerWidth/innerHeight<.9?1.7:1,p=new THREE.Vector3(24*k,23*k,31*k);if(glide===true&&!RM){fly=p;return;}fly=null;camera.position.copy(p);controls.target.set(0,0,0);controls.update();};home();
controls.addEventListener('start',()=>{fly=null;});
const hemi=new THREE.HemisphereLight(0xffffff,0xe6e2da,1.25);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfffaf2,2.3);sun.castShadow=true;
sun.shadow.mapSize.set(coarse?2048:4096,coarse?2048:4096);Object.assign(sun.shadow.camera,{near:1,far:260});sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
scene.add(sun,sun.target);
const groundMat=new THREE.MeshStandardMaterial({color:'#f2f0eb',roughness:1});
const plane=new THREE.Mesh(new THREE.PlaneGeometry(600,600).rotateX(-Math.PI/2),groundMat);plane.receiveShadow=true;scene.add(plane);
const G={uMinor:{value:new THREE.Color()},uMajor:{value:new THREE.Color()},uGrid:{value:S.grid?1:0}};
groundMat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,G);
 sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
 sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform vec3 uMinor,uMajor;uniform float uGrid;').replace('#include <map_fragment>',`#include <map_fragment>
vec2 gc=vW.xz,f1=abs(fract(gc-.5)-.5)/fwidth(gc),g5=gc/5.,f5=abs(fract(g5-.5)-.5)/fwidth(g5);
float l1=1.-min(min(f1.x,f1.y),1.),l5=1.-min(min(f5.x,f5.y),1.),fd=1.-smoothstep(45.,150.,length(vW.xz-cameraPosition.xz));
diffuseColor.rgb=mix(diffuseColor.rgb,uMinor,l1*.75*fd*uGrid);diffuseColor.rgb=mix(diffuseColor.rgb,uMajor,l5*.9*fd*uGrid);`);};

const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
/* ---------- foliage materials: wind sway, grow-in, leaf cards and a painted light ramp ---------- */
const U={uTime:{value:0},uClock:{value:0},uWind:{value:.6},uPaint:{value:S.style==='paint'?1:0}};
const HASH='fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9898,78.233,37.719)))*43758.5453)';
/* Where a vertex sits before grow and wind. 0: plain instance transform. 1: a leaf card that turns to face
   whoever looks at it (camera, or the sun when drawing shadows) and spins a little in the wind.
   2: an upright tuft that only turns about the vertical axis, pivoting at its base. */
const PLACE=['vec4 mvPosition=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nmvPosition=instanceMatrix*mvPosition;\n#endif',
`vec3 cR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),cU=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
float hs=${HASH},sc=length(instanceMatrix[0].xyz),an=hs*6.2832+uWind*uWM*.16*sin(uTime*2.2+hs*40.);
vec2 pp=mat2(cos(an),sin(an),-sin(an),cos(an))*transformed.xy*sc;
vec4 mvPosition=vec4(instanceMatrix[3].xyz+cR*pp.x+cU*pp.y,1.);`,
`vec3 cR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
float hs=${HASH},sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);
vec3 hr=normalize(vec3(cR.x,0.,cR.z)+vec3(1e-4,0.,0.));
vec4 mvPosition=vec4(instanceMatrix[3].xyz+hr*(transformed.x*sx+(hs-.5)*.5*transformed.y*sy)+vec3(0.,transformed.y*sy,0.),1.);`];
function patch(mat,wm,card=0){
 mat.onBeforeCompile=sh=>{Object.assign(sh.uniforms,U,{uWM:{value:wm}});
  let vs=sh.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime,uClock,uWind,uWM;\nattribute vec4 aGrow;')
  .replace('#include <project_vertex>',PLACE[card]+`
float gt=clamp((uClock-aGrow.z)/.32,0.,1.)-1.;float g=1.+1.9*gt*gt*gt+.9*gt*gt;
mvPosition.xz=aGrow.xy+(mvPosition.xz-aGrow.xy)*g;mvPosition.y*=g;
float hh=max(mvPosition.y,0.);float w=uWind*uWM*.05*hh;float ph=uTime*1.6+mvPosition.x*.35+mvPosition.z*.25;
mvPosition.x+=w*(sin(ph)+.4*sin(ph*2.3+1.));mvPosition.z+=w*.6*cos(ph*.8);
mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`);
  /* pick the atlas tile: aGrow.w 0 means any of the four leaf clusters, 1..4 the second row */
  if(card)vs=vs.replace('#include <uv_vertex>',`#include <uv_vertex>
#ifdef USE_MAP
{float tl=aGrow.w>.5?aGrow.w+3.:floor(${HASH}*4.);vMapUv=vMapUv*vec2(.25,.5)+vec2(mod(tl,4.)*.25,.5*(1.-floor(tl/4.)));}
#endif`);
  sh.vertexShader=vs;
  if(mat.isMeshStandardMaterial){sh.uniforms.uPaint=U.uPaint;
   let fs=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uPaint;');
   /* atlas: red is paint value, green is a per-leaf tilt that breaks the light up stroke by stroke, alpha is the cut.
      Alpha is lifted on distant mips so far crowns keep their body instead of thinning out. */
   if(card)fs=fs.replace('#include <map_fragment>',`float leafN=.5;
vec4 tx=texture2D(map,vMapUv);vec2 dd=fwidth(vMapUv)*vec2(1024.,512.);float mip=max(0.,log2(max(dd.x,dd.y)));
diffuseColor.rgb*=.52+.6*tx.r;diffuseColor.a*=clamp(tx.a*(1.+mip*.3),0.,1.);leafN=tx.g;`);
   else fs=fs.replace('#include <map_fragment>','#include <map_fragment>\nfloat leafN=.5;');
   /* painted ramp: read how lit the surface is, then repaint it from a cool shadow to a warm highlight */
   fs=fs.replace('#include <opaque_fragment>',`{float lD=max(dot(diffuseColor.rgb,vec3(.299,.587,.114)),1e-3);
float s=dot(outgoingLight,vec3(.299,.587,.114))/lD+(leafN-.5)*.5;float t=smoothstep(.22,.84,s);
vec3 shd=diffuseColor.rgb*vec3(.55,.63,.68)+vec3(.012,.025,.045);
vec3 hi=mix(diffuseColor.rgb*1.36,vec3(1.,.85,.4)*lD*2.7,.42);
vec3 pc=mix(shd,diffuseColor.rgb*vec3(1.04,1.03,.93),smoothstep(0.,.5,t));pc=mix(pc,hi,smoothstep(.5,1.,t));
outgoingLight=mix(outgoingLight,pc,uPaint);}
#include <opaque_fragment>`);
   sh.fragmentShader=fs;}};
 mat.customProgramCacheKey=()=>'fol'+wm+'c'+card;return mat;}
const depthFor=(wm,card=0,map=null)=>patch(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map,alphaTest:map?.5:0,side:card?THREE.DoubleSide:THREE.FrontSide}),wm,card);
const lumpy=(geo,amt)=>{const p=geo.attributes.position,v=new THREE.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);const h=Math.sin(v.x*12.9898+v.y*78.233+v.z*37.719)*43758.5453;v.multiplyScalar(1+(h-Math.floor(h)-.5)*amt);p.setXYZ(i,v.x,v.y,v.z);}geo.computeVertexNormals();return geo;};

/* Leaf atlas, painted once on a canvas: four leaf clusters on top; blossom, grass tuft, flower spike and reeds below. */
function makeAtlas(){const T=256,cv=document.createElement('canvas');cv.width=T*4;cv.height=T*2;const g=cv.getContext('2d'),R=rng(11);
 const ink=(v,n)=>`rgb(${Math.round(Math.min(1,v)*255)},${Math.round(Math.min(1,Math.max(0,n))*255)},0)`;
 const leafN=a=>.5-.32*Math.sin(a)+.1*Math.cos(a)+(R()-.5)*.36;
 const leaf=(x,y,a,l,w,v,n)=>{const c=Math.cos(a),s=Math.sin(a),tx=x+c*l,ty=y+s*l,mx=x+c*l*.42,my=y+s*l*.42,gr=g.createLinearGradient(x,y,tx,ty);
  gr.addColorStop(0,ink(v*.72,n));gr.addColorStop(1,ink(v,n));g.fillStyle=gr;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(mx-s*w,my+c*w,tx,ty);g.quadraticCurveTo(mx+s*w,my-c*w,x,y);g.fill();
  g.strokeStyle=ink(v*.62,n);g.lineWidth=1.2;g.beginPath();g.moveTo(x,y);g.lineTo(x+c*l*.8,y+s*l*.8);g.stroke();};
 [[18,.34,.13],[26,.27,.1],[13,.4,.15],[46,.17,.07]].forEach(([n,ls,lw],t)=>{const ox=t*T+T/2,oy=T/2;
  for(let i=0;i<n;i++){const a=R()*6.283,rb=Math.sqrt(R())*T*.16,x=ox+Math.cos(a)*rb,y=oy+Math.sin(a)*rb,d=a+(R()-.5)*1.3,
   l=Math.min(T*ls*(.7+R()*.45),T*.45-rb);leaf(x,y,d,l,T*lw*(.75+R()*.5),.62+R()*.38+i/n*.15,leafN(d));}});
 /* blossoms: a few five-petal florets */
 for(let f=0;f<4;f++){const cx=T*.5+(f?Math.cos(f*2.1)*T*.2:0),cy=T*1.5+(f?Math.sin(f*2.1)*T*.2:0),r=T*(f?.085:.11),ro=R()*6;
  for(let p=0;p<5;p++){const a=ro+p*1.2566;g.fillStyle=ink(.78+R()*.22,.5-.3*Math.sin(a));g.beginPath();g.ellipse(cx+Math.cos(a)*r*.75,cy+Math.sin(a)*r*.75,r*.62,r*.42,a,0,6.283);g.fill();}
  g.fillStyle=ink(.42,.5);g.beginPath();g.arc(cx,cy,r*.3,0,6.283);g.fill();}
 /* grass tuft and reeds: tapered blades fanning up from the bottom edge, dark at the root and bright at the tip */
 const blades=(ox,n,wd,lo)=>{for(let i=0;i<n;i++){const bx=ox+T/2+(R()-.5)*T*.36,by=T*2-3,lean=(R()-.5)*1.15+(bx-ox-T/2)/T*1.4,len=T*(lo+R()*(.97-lo)),
  tx=Math.min(ox+T-8,Math.max(ox+8,bx+Math.sin(lean)*len)),ty=Math.max(T+6,by-Math.cos(lean)*len),w=wd*(.7+R()*.6),cx=(bx+tx)/2+(R()-.5)*14,cy=(by+ty)/2,
  gr=g.createLinearGradient(bx,by,tx,ty),n2=.5+(R()-.5)*.6;gr.addColorStop(0,ink(.32,n2));gr.addColorStop(.55,ink(.78,n2));gr.addColorStop(1,ink(1,n2));g.fillStyle=gr;
  g.beginPath();g.moveTo(bx-w,by);g.quadraticCurveTo(cx,cy,tx,ty);g.quadraticCurveTo(cx,cy,bx+w,by);g.fill();}};
 blades(T,46,5,.4);blades(T*3,30,2.2,.55);
 /* flower spike: dabs stacked up a stem, wide at the base and tapering */
 {const ox=T*2+T/2;g.strokeStyle=ink(.4,.5);g.lineWidth=3;g.beginPath();g.moveTo(ox,T*2-2);g.lineTo(ox,T+14);g.stroke();
  for(let i=0;i<70;i++){const h=Math.pow(R(),.8),y=T*2-10-h*(T-30),sp=(1-h)*T*.13+5,r=(1-h)*9+4;g.fillStyle=ink(.6+R()*.4+h*.1,.5+(R()-.5)*.6);g.beginPath();g.arc(ox+(R()-.5)*2*sp,y,r,0,6.283);g.fill();}}
 const tex=new THREE.CanvasTexture(cv);tex.anisotropy=4;return tex;}
const atlas=makeAtlas();
const leafMat=patch(new THREE.MeshStandardMaterial({flatShading:true,roughness:.92}),1),woodMat=patch(new THREE.MeshStandardMaterial({flatShading:S.style!=='paint',roughness:1}),.3),stoneMat=patch(new THREE.MeshStandardMaterial({flatShading:true,roughness:.95}),0);
const cardMat=patch(new THREE.MeshStandardMaterial({map:atlas,alphaTest:.5,alphaToCoverage:true,roughness:1,shadowSide:THREE.DoubleSide}),1,1),
 tuftMat=patch(new THREE.MeshStandardMaterial({map:atlas,alphaTest:.5,alphaToCoverage:true,roughness:1,side:THREE.DoubleSide,shadowSide:THREE.DoubleSide}),.8,2);
class Pool{
 constructor(geo,mat,wm,dm){this.geo=geo;this.mat=mat;this.dm=dm||depthFor(wm);this.n=0;this.lo=-1;this.make(2048);}
 make(cap){const old=this.mesh,g=this.geo.clone(),gr=new THREE.InstancedBufferAttribute(new Float32Array(cap*4),4);g.setAttribute('aGrow',gr);
  const m=new THREE.InstancedMesh(g,this.mat,cap);m.castShadow=m.receiveShadow=true;m.customDepthMaterial=this.dm;m.frustumCulled=false;
  m.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(cap*3),3);
  if(old){m.instanceMatrix.array.set(old.instanceMatrix.array.subarray(0,this.n*16));m.instanceColor.array.set(old.instanceColor.array.subarray(0,this.n*3));gr.array.set(old.geometry.attributes.aGrow.array.subarray(0,this.n*4));scene.remove(old);old.geometry.dispose();old.dispose();}
  m.count=this.n;this.cap=cap;this.mesh=m;this.lo=0;scene.add(m);}
 add(e,c,bx,bz,birth,w=0){if(this.n>=this.cap)this.make(this.cap*2);const i=this.n++,m=this.mesh;m.instanceMatrix.array.set(e,i*16);m.instanceColor.array.set(c,i*3);m.geometry.attributes.aGrow.array.set([bx,bz,birth,w],i*4);if(this.lo<0||i<this.lo)this.lo=i;}
 reset(){this.n=0;this.lo=0;}
 flush(){if(this.lo<0)return;const m=this.mesh;[[m.instanceMatrix,16],[m.instanceColor,3],[m.geometry.attributes.aGrow,4]].forEach(([a,k])=>{a.clearUpdateRanges();if(this.n>this.lo)a.addUpdateRange(this.lo*k,(this.n-this.lo)*k);a.needsUpdate=true;});m.count=this.n;this.lo=-1;}}
const pools={blob:new Pool(lumpy(new THREE.IcosahedronGeometry(1,1),.28),leafMat,1),bit:new Pool(lumpy(new THREE.IcosahedronGeometry(1,0),.22),leafMat,1),
 cone:new Pool(lumpy(new THREE.ConeGeometry(1,1,7,3).translate(0,.5,0),.14),leafMat,1),trunk:new Pool(new THREE.CylinderGeometry(.6,1,1,6,1).translate(0,.5,0),woodMat,.3),
 stone:new Pool(lumpy(new THREE.DodecahedronGeometry(1,0),.28),stoneMat,0),
 card:new Pool(new THREE.PlaneGeometry(1,1),cardMat,1,depthFor(1,1,atlas)),tuft:new Pool(new THREE.PlaneGeometry(1,1).translate(0,.5,0),tuftMat,.8,depthFor(.8,2,atlas))};

/* ---------- part builders ---------- */
const UP=new THREE.Vector3(0,1,0),_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_p=new THREE.Vector3(),_s=new THREE.Vector3(),_v=new THREE.Vector3(),_o=new THREE.Vector3(),_u=new THREE.Vector3(),_c=new THREE.Color();
const pick=(R,a)=>a[(R()*a.length)|0];
const jc=(R,hex,v)=>_c.set(hex).offsetHSL((R()-.5)*.04*v,(R()-.5)*.16*v,(R()-.5)*.14*v);
const qy=a=>_q.setFromAxisAngle(UP,a), qe=(x,y,z)=>_q.setFromEuler(_e.set(x,y,z));
const ball=(R,o)=>{do o.set(R()*2-1,R()*2-1,R()*2-1);while(o.lengthSq()>1);return o;};
function P(L,pool,x,y,z,sx,sy,sz,q,col,k=1,w=0){L.push({p:pool,e:_m.compose(_p.set(x,y,z),q,_s.set(sx,sy,sz)).toArray(new Float32Array(16)),c:[col.r*k,col.g*k,col.b*k],w});}
const PB={
 shrub(R,it,pa,L){const col=pick(R,pa.shrub),n=3+(R()*3|0);for(let i=0;i<n;i++){const a=R()*6.283,d=R()*it.r*.45,s=it.r*(.72+R()*.3);P(L,'blob',it.x+Math.cos(a)*d,s*.5*it.hs,it.z+Math.sin(a)*d,s,s*.9*it.hs,s,qy(R()*6),jc(R,col,it.v),.85+R()*.25);}},
 flower(R,it,pa,L){const r=it.r,h=it.hs;P(L,'blob',it.x,r*.32*h,it.z,r*.98,r*.6*h,r*.98,qy(R()*6),jc(R,pa.shrub[R()*2|0],it.v),.8);const fc=pick(R,pa.flower),n=7+(R()*7|0);
  for(let i=0;i<n;i++){const a=R()*6.283,d=Math.sqrt(R())*r*.7,b=r*(.24+R()*.13);P(L,'bit',it.x+Math.cos(a)*d,(r*.62+(1-d/r)*r*.28)*h,it.z+Math.sin(a)*d,b,b*.85,b,qy(R()*6),jc(R,fc,it.v),.9+R()*.2);}},
 grass(R,it,pa,L){const r=it.r,h=it.hs,gc=pick(R,pa.grass);P(L,'blob',it.x,r*.25*h,it.z,r*.95,r*.5*h,r*.95,qy(R()*6),jc(R,gc,it.v),.72);const n=12+(R()*10|0);
  for(let i=0;i<n;i++){const a=R()*6.283,d=Math.sqrt(R())*r*.82,t=d/r,b=r*(.27+R()*.13);P(L,'bit',it.x+Math.cos(a)*d,(Math.sqrt(Math.max(0,1-t*t))*r*.62+.06)*h,it.z+Math.sin(a)*d,b,b*.9,b,qy(R()*6),jc(R,gc,it.v),.85+R()*.3);}},
 spire(R,it,pa,L){const r=it.r,h=it.hs;P(L,'blob',it.x,r*.4,it.z,r*.9,r*.7,r*.9,qy(R()*6),jc(R,pa.shrub[0],it.v),.8);const sc=pick(R,pa.spire),k=R()<.4?2:1;
  for(let i=0;i<k;i++)P(L,'cone',it.x+(R()-.5)*r*.6,r*.3,it.z+(R()-.5)*r*.6,r*.5,r*(3.6+R()*2.2)*h,r*.5,qe((R()-.5)*.15,R()*6,(R()-.5)*.15),jc(R,sc,it.v),.95+R()*.15);},
 ground(R,it,pa,L){const r=it.r,gc=pick(R,pa.ground),n=2+(R()*2|0);for(let i=0;i<n;i++){const a=R()*6.283,d=R()*r*.4,s=r*(.75+R()*.3);P(L,'blob',it.x+Math.cos(a)*d,s*.18,it.z+Math.sin(a)*d,s,s*.55*it.hs,s,qy(R()*6),jc(R,gc,it.v),.9+R()*.2);}}};
function leaf(R,L,sp,x,y,z,b,k){const c=sp.acc&&R()<sp.ap?pick(R,sp.acc):pick(R,sp.leaf);P(L,'bit',x,y,z,b,b*.8,b,qe(R()*3,R()*3,R()*3),jc(R,c,.7),k);}
function branch(L,ax,ay,az,bx,by,bz,rad,col){_v.set(bx-ax,by-ay,bz-az);const len=_v.length();_q.setFromUnitVectors(UP,_v.normalize());P(L,'trunk',ax,ay,az,rad,len,rad,_q,col);}
function tree(R,it,L){const sp=SP[it.sp],H=it.h,cw=it.cr,x=it.x,z=it.z,tc=jc(R,'#5a493e',.5).clone(),tr=.05+H*.02,lb=Math.max(1,cw/2.4);
 if(sp.shape==='round'){const th=Math.max(H*.3,H-cw*1.5),cy=th+cw*.72;P(L,'trunk',x,0,z,tr,th+cw*.3,tr,qy(R()*6),tc);
  const nc=Math.round(9+cw*5);for(let i=0;i<nc;i++){ball(R,_u);if(_u.lengthSq()<.01)_u.set(1,0,0);_u.normalize().multiplyScalar(.4+.55*R());
   const cx=x+_u.x*cw,cY=cy+_u.y*cw*.8,cz=z+_u.z*cw;if(R()<.75)branch(L,x,th*(.75+R()*.3),z,cx,cY,cz,tr*.42,tc);
   const nl=Math.round(30+cw*9),cr=cw*(.34+R()*.15);
   for(let j=0;j<nl;j++){ball(R,_o);const lx=cx+_o.x*cr,ly=cY+_o.y*cr*.75,lz=cz+_o.z*cr,up=(ly-cy)/(cw*.8),out=Math.hypot(lx-x,lz-z)/cw;leaf(R,L,sp,lx,ly,lz,(.1+R()*.09)*lb,.6+.22*up+.25*out+R()*.12);}}}
 else{const tier=sp.shape==='tier',y0=H*(tier?.3:.24),nlv=tier?4+Math.min(3,H/4|0):7+Math.min(5,H/2|0);P(L,'trunk',x,0,z,tr,H*.93,tr,qy(R()*6),tc);
  for(let i=0;i<nlv;i++){const t=i/(nlv-1),ly=y0+(H*.97-y0)*t,lr=tier?cw*(1-t*.72)+.25:cw*Math.pow(1-t,.9)+.18,m=Math.round(((tier?18:12)+lr*lr*(tier?9:10))*2.2),rot=R()*6;
   if(tier)for(let b=0;b<4;b++){const a=rot+b*1.57;branch(L,x,ly-.35,z,x+Math.cos(a)*lr*.7,ly,z+Math.sin(a)*lr*.7,tr*.35,tc);}
   for(let j=0;j<m;j++){const a=R()*6.283,d=lr*(tier?Math.sqrt(R()):.35+.65*R());leaf(R,L,sp,x+Math.cos(a)*d,ly+(R()-.5)*(tier?.45:.3)-d*(tier?.08:.25),z+Math.sin(a)*d,(.1+R()*.08)*lb,.6+.32*t+.18*d/lr+R()*.1);}}}}
function stone(R,it,L){const b=SB[it.sz],x=it.x,z=it.z,put=(px,pz,w,h,d,tilt,y)=>P(L,'stone',px,y??h*.42,pz,w,h,d,qe((R()-.5)*tilt,R()*6,(R()-.5)*tilt),jc(R,pick(R,STC),.8));
 if(it.m==='standing')put(x,z,b*.5,b*2,b*.42,.25);
 else if(it.m==='trio'){const hs=[2.1,1.45,.95];for(let i=0;i<3;i++){const a=i*2.1+R()*.6,d=i?b*(.85+R()*.3):0;put(x+Math.cos(a)*d,z+Math.sin(a)*d,b*.48*(1-i*.12),b*hs[i],b*.4,.3);}}
 else if(it.m==='heap'){const n=8+(R()*5|0);for(let i=0;i<n;i++){const a=R()*6.283,top=i>=n-3,d=top?R()*b*.35:b*(.3+R()*.6),s=b*(top?.3+R()*.15:.35+R()*.3);put(x+Math.cos(a)*d,z+Math.sin(a)*d,s,s*.72,s*.9,.6,top?b*.5+s*.3:s*.3);}}
 else{const n=20+(R()*16|0);for(let i=0;i<n;i++){const a=R()*6.283,d=Math.sqrt(R())*b*2.4,s=b*(.07+R()*.12);put(x+Math.cos(a)*d,z+Math.sin(a)*d,s,s*.5,s*.8,.2,s*.18);}}}
/* ---------- painterly builders: leaf cards scattered over soft volumes ---------- */
const _Z=new THREE.Vector3(0,0,1),_n=new THREE.Vector3(),_w=new THREE.Vector3();
/* one card: a square of side s at a point, with its lighting normal n stored as the instance rotation */
function card(L,pool,x,y,z,sx,sy,n,col,k,w=0){_q.setFromUnitVectors(_Z,n);P(L,pool,x,y,z,sx,sy,sx,_q,col,k,w);}
/* fill an ellipsoid with cards, most of them near the skin; normals come from the ellipsoid,
   pulled toward a parent centre (pc, weight pw) so clumps shade as one crown */
function dome(R,L,cx,cy,cz,rx,ry,rz,n,size,colFn,k0,o={}){for(let i=0;i<n;i++){ball(R,_u);if(_u.lengthSq()<.01)_u.set(0,1,0);
 const d=Math.pow(Math.min(1,_u.length()),.45);_u.normalize();if(o.floor!=null&&_u.y<o.floor)_u.y=o.floor+(o.floor-_u.y)*.2;_u.normalize();
 const px=cx+_u.x*rx*d,py=cy+_u.y*ry*d,pz=cz+_u.z*rz*d;_n.set(_u.x/rx,_u.y/ry,_u.z/rz).normalize();
 if(o.pc){_w.set(px-o.pc.x,(py-o.pc.y)*(o.py||1),pz-o.pc.z).normalize();_n.lerp(_w,o.pw).normalize();}
 const k=k0*(.66+.34*d)*(.9+.18*(_n.y*.5+.5)),s=size*(.72+R()*.56);card(L,'card',px,py,pz,s,s,_n,colFn(),k+(R()-.5)*.08,o.w||0);}}
const PP={
 shrub(R,it,pa,L){const r=it.r,h=it.hs,col=pick(R,pa.shrub),c=()=>jc(R,col,it.v*.7),n=Math.round(34+r*50),lumps=1+(R()*2|0),pc={x:it.x,y:r*.75*h,z:it.z};
  for(let i=0;i<lumps;i++){const a=R()*6.283,d=i?r*.35:0,rr=r*(i?.7:1);dome(R,L,it.x+Math.cos(a)*d,rr*.8*h,it.z+Math.sin(a)*d,rr,rr*.85*h,rr,Math.round(n/(i?2:1)),r*.62,c,.95,{floor:-.45,pc,pw:.4});}},
 flower(R,it,pa,L){const r=it.r,h=it.hs,lc=pa.shrub[R()*2|0];dome(R,L,it.x,r*.38*h,it.z,r*.95,r*.5*h,r*.95,Math.round(22+r*34),r*.6,()=>jc(R,lc,it.v*.7),.85,{floor:-.3});
  const fc=pick(R,pa.flower),n=4+(R()*5|0);for(let i=0;i<n;i++){const a=R()*6.283,d=Math.sqrt(R())*r*.7,y=(r*.62+(1-d/r)*r*.28)*h;_n.set(Math.cos(a)*d/r,1.4,Math.sin(a)*d/r).normalize();
   const s=r*(.42+R()*.2);card(L,'card',it.x+Math.cos(a)*d,y,it.z+Math.sin(a)*d,s,s,_n,jc(R,fc,it.v),1.02+R()*.12,1);}},
 grass(R,it,pa,L){const r=it.r,h=it.hs,gc=pick(R,pa.grass),reed=R()<.25,n=3+(R()*3|0);
  for(let i=0;i<n;i++){const a=R()*6.283,d=Math.sqrt(R())*r*.45;_n.set(Math.cos(a)*(d/r+.3),1.1,Math.sin(a)*(d/r+.3)).normalize();
   card(L,'tuft',it.x+Math.cos(a)*d,0,it.z+Math.sin(a)*d,r*(1.1+R()*.5),r*(reed?1.6:1.15)*(.8+R()*.4)*h,_n,jc(R,gc,it.v),.95+R()*.15,reed?4:2);}},
 spire(R,it,pa,L){const r=it.r,h=it.hs;dome(R,L,it.x,r*.45,it.z,r*.9,r*.6,r*.9,Math.round(12+r*26),r*.6,()=>jc(R,pa.shrub[0],it.v*.7),.82,{floor:-.3});
  const sc=pick(R,pa.spire),k=R()<.4?2:1;for(let i=0;i<k;i++){_n.set((R()-.5)*.6,1,(R()-.5)*.6).normalize();
   card(L,'tuft',it.x+(R()-.5)*r*.6,r*.3,it.z+(R()-.5)*r*.6,r*1.5,r*(3.6+R()*2.2)*h,_n,jc(R,sc,it.v),1+R()*.12,3);}},
 ground(R,it,pa,L){const r=it.r,gc=pick(R,pa.ground);dome(R,L,it.x,r*.12,it.z,r*1.1,r*.32*it.hs,r*1.1,Math.round(16+r*36),r*.62,()=>jc(R,gc,it.v*.7),.92,{floor:-.1});
  if(R()<.35){const fc=pick(R,pa.flower);for(let i=0,n=1+(R()*3|0);i<n;i++){const a=R()*6.283,d=R()*r*.7;_n.set(0,1,0);const s=r*(.28+R()*.12);card(L,'card',it.x+Math.cos(a)*d,r*.38*it.hs,it.z+Math.sin(a)*d,s,s,_n,jc(R,fc,it.v),1.05,1);}}}};
function treeP(R,it,L){const sp=SP[it.sp],H=it.h,cw=it.cr,x=it.x,z=it.z,tc=jc(R,sp.bark||'#7a5a4a',.5).clone(),tr=.04+H*.014,
 lc=()=>jc(R,sp.acc&&R()<sp.ap*.5?pick(R,sp.acc):pick(R,sp.leaf),.7),cs=Math.max(.42,cw*.3);
 if(sp.shape==='round'){const th=Math.max(H*.3,H-cw*1.5),cy=th+cw*.72,pc={x,y:cy,z};P(L,'trunk',x,0,z,tr,th+cw*.3,tr,qy(R()*6),tc);
  const nc=Math.round(7+cw*3.2);for(let i=0;i<nc;i++){ball(R,_u);if(_u.lengthSq()<.01)_u.set(1,0,0);_u.normalize().multiplyScalar(.35+.55*R());if(_u.y<-.35)_u.y*=.4;
   const cx=x+_u.x*cw,cY=cy+_u.y*cw*.8,cz=z+_u.z*cw,cr=cw*(.36+R()*.16);branch(L,x,th*(.7+R()*.35),z,cx,cY-cr*.3,cz,tr*.4,tc);
   dome(R,L,cx,cY,cz,cr,cr*.82,cr,Math.round(26+cr*cr*14),cs,lc,.68+.22*(_u.y+.5),{pc,pw:.45,py:1.2});}}
 else{const tier=sp.shape==='tier',y0=H*(tier?.3:.24),nlv=tier?4+Math.min(3,H/4|0):6+Math.min(5,H/2.5|0),pc={x,y:H*.55,z};P(L,'trunk',x,0,z,tr,H*.93,tr,qy(R()*6),tc);
  for(let i=0;i<nlv;i++){const t=i/(nlv-1),ly=y0+(H*.97-y0)*t,lr=tier?cw*(1-t*.72)+.25:cw*Math.pow(1-t,.9)+.2,rot=R()*6;
   if(tier)for(let b=0;b<4;b++){const a=rot+b*1.57;branch(L,x,ly-.35,z,x+Math.cos(a)*lr*.7,ly,z+Math.sin(a)*lr*.7,tr*.35,tc);}
   dome(R,L,x,ly,z,lr,tier?.34+lr*.18:.4+lr*.22,lr,Math.round((tier?28:26)+lr*lr*(tier?18:20)),Math.max(.42,cs*(tier?1.1:1.05)),lc,(tier?.68:.8)+.3*t,{pc,pw:.35,py:.6});}}}
function build(it){const R=rng(it.s),L=[],pt=S.style==='paint';if(it.k==='p')(pt?PP:PB)[it.t](R,it,PAL[it.pa]||PAL.cottage,L);else if(it.k==='tr')(pt?treeP:tree)(R,it,L);else stone(R,it,L);return L;}

/* ---------- garden state ---------- */
let items=[],hist=[],needRebuild=false,saveT=0;
const HS=new Map(),CS=2.5,hk=(i,j)=>i*100003+j;
const hAdd=it=>{if(it.k==='tr'||it.nb)return;const k=hk(Math.floor(it.x/CS),Math.floor(it.z/CS));(HS.get(k)||HS.set(k,[]).get(k)).push(it);};
function free(x,z,r,pack){const i0=Math.floor(x/CS),j0=Math.floor(z/CS);for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++){const a=HS.get(hk(i,j));if(a)for(const o of a){const d=(o.r+r)*pack,dx=o.x-x,dz=o.z-z;if(dx*dx+dz*dz<d*d)return false;}}return true;}
function addParts(it,birth){it._L||=build(it);for(const p of it._L)pools[p.p].add(p.e,p.c,it.x,it.z,birth,p.w);}
function addItem(it,stroke){items.push(it);hAdd(it);addParts(it,RM?-100:U.uClock.value+Math.random()*.12);stroke&&stroke.push(it);}
function rebuildAll(birthFn){for(const p of Object.values(pools))p.reset();HS.clear();for(const it of items){hAdd(it);addParts(it,birthFn&&!RM?birthFn(it):-100);}}
function changed(){const c={p:0,tr:0,st:0};for(const i of items)c[i.k]++;store.setState({stats:c,canUndo:hist.length>0});
 clearTimeout(saveT);saveT=setTimeout(()=>saveJSON('fp-garden-v1',serialize()),500);}

function stampBed(x,z,R,stroke){const W=TYPES.map(t=>Math.max(0,S[t])),tot=W.reduce((a,b)=>a+b,0);if(!tot)return;const tries=Math.ceil(R*R*4.5)+5,pack=1-S.density*.42;
 for(let n=0;n<tries;n++){const a=Math.random()*6.283,d=Math.sqrt(Math.random())*R,px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;let w=Math.random()*tot,ti=0;while(w>W[ti]){w-=W[ti];ti++;}
  const t=TYPES[Math.min(ti,4)],rg=RANGE[t],r=(rg[0]+Math.random()*(rg[1]-rg[0]))*S.size;
  if(free(px,pz,r,pack))addItem({k:'p',t,x:px,z:pz,r,hs:S.height*(.85+Math.random()*.3),v:S.vary,pa:S.pal,s:Math.random()*2e9|0},stroke);}}
function mkTree(x,z,sp,h){const s=SP[sp];return{k:'tr',sp,x,z,h,cr:h*s.cw*S.crown*(.85+Math.random()*.3),r:1,s:Math.random()*2e9|0};}
function placeTree(x,z,stroke){for(const o of items)if(o.k==='tr'&&Math.hypot(o.x-x,o.z-z)<S.spacing)return;const keys=Object.keys(SP),sp=S.sp==='mix'?pick(Math.random,keys):S.sp;
 addItem(mkTree(x,z,sp,(S.tmin+Math.random()*Math.max(0,S.tmax-S.tmin))*SP[sp].hm),stroke);}
const stoneR=(m=S.stone,sz=S.ssize)=>SB[sz]*{standing:.55,trio:1.5,heap:1.2,pebbles:2.4}[m];
function placeStone(x,z,stroke,m=S.stone,sz=S.ssize){const r=stoneR(m,sz),nb=m==='pebbles';for(const o of items)if(o.k==='st'&&Math.hypot(o.x-x,o.z-z)<(o.r+r)*.8)return false;
 addItem({k:'st',m,sz,x,z,r,nb,s:Math.random()*2e9|0},stroke);return true;}
function eraseAt(x,z,del){const R=S.ebrush,keep=[];for(const it of items){const rr=R+(it.k==='tr'?.3:it.r*.3);if((S.ef==='all'||S.ef===it.k)&&Math.hypot(it.x-x,it.z-z)<rr)del.push(it);else keep.push(it);}if(keep.length!==items.length){items=keep;needRebuild=true;}}
function undo(){const u=hist.pop();if(!u)return;if(u.a==='add'){const s=new Set(u.items);items=items.filter(i=>!s.has(i));}else if(u.a==='set')items=u.prev;else items.push(...u.items);needRebuild=true;changed();}

/* ---------- path rings ---------- */
let pts=[],sel=-1;
const lineMat=new THREE.LineBasicMaterial({color:'#2e2b27',depthTest:false,transparent:true}),selMat=new THREE.LineBasicMaterial({color:'#b5662f',depthTest:false,transparent:true});
const unit=new THREE.BufferGeometry().setFromPoints(Array.from({length:72},(_,i)=>new THREE.Vector3(Math.cos(i/72*6.283),0,Math.sin(i/72*6.283))));
const pathG=new THREE.Group();scene.add(pathG);
const curveOf=()=>new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p.x,0,p.z)),false,'centripetal');
function redrawPath(){for(const c of [...pathG.children]){pathG.remove(c);if(c.userData.own)c.geometry.dispose();}
 pts.forEach((p,i)=>{for(const rr of [p.r,.16]){const l=new THREE.LineLoop(unit,i===sel?selMat:lineMat);l.position.set(p.x,.03,p.z);l.scale.setScalar(rr);l.renderOrder=11;pathG.add(l);}});
 if(pts.length>1){const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(curveOf().getPoints(pts.length*24)),lineMat);l.userData.own=true;l.position.y=.03;l.renderOrder=11;pathG.add(l);}
 pathG.visible=S.tool==='path';store.setState({rings:pts.length});}
function fillPath(record=true){if(!pts.length)return;const stroke=[];
 if(pts.length===1)stampBed(pts[0].x,pts[0].z,pts[0].r,stroke);
 else{const c=curveOf(),steps=Math.max(2,Math.ceil(c.getLength()/.35));for(let i=0;i<=steps;i++){const u=i/steps,p=c.getPointAt(u),f=c.getUtoTmapping(u)*(pts.length-1),i0=Math.min(pts.length-2,Math.floor(f)),r=pts[i0].r+(pts[i0+1].r-pts[i0].r)*(f-i0);stampBed(p.x,p.z,r,stroke);}}
 if(record&&stroke.length)hist.push({a:'add',items:stroke});pts=[];sel=-1;redrawPath();changed();}

/* ---------- brush cursor ---------- */
const brush=new THREE.Group(),disc=new THREE.Mesh(new THREE.CircleGeometry(1,72).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#d9b38c',transparent:true,opacity:.42,depthWrite:false}));
disc.position.y=.012;const ring=new THREE.LineLoop(unit,lineMat);ring.position.y=.03;ring.renderOrder=11;brush.add(disc,ring);brush.visible=false;scene.add(brush);
function updateBrush(g){if(!g){brush.visible=false;return;}const t=S.tool;brush.visible=true;brush.position.set(g.x,0,g.z);
 brush.scale.setScalar(t==='tree'?Math.max(.6,S.tbrush):t==='erase'?S.ebrush:t==='stone'?stoneR():S.brush);disc.visible=t==='bed'||t==='erase';disc.material.color.set(t==='erase'?'#e08a76':'#d9b38c');}

/* ---------- pointer input ---------- */
const ndc=new THREE.Vector2(),ray=new THREE.Raycaster(),GP=new THREE.Plane(UP,0),hit=new THREE.Vector3();
function groundAt(e){const r=cvs.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);return ray.ray.intersectPlane(GP,hit)&&Math.abs(hit.x)<120&&Math.abs(hit.z)<120?hit:null;}
let drag=null,spaceDown=false;const touches=new Set();
function startTool(g){const t=S.tool;
 if(t==='bed')stampBed(g.x,g.z,S.brush,drag.stroke);
 else if(t==='path'){let best=-1,bd=1e9;pts.forEach((p,i)=>{const d=Math.hypot(p.x-g.x,p.z-g.z);if(d<Math.max(.5,Math.min(1,p.r*.35))&&d<bd){bd=d;best=i;}});
  if(best<0){pts.push({x:g.x,z:g.z,r:S.brush});best=pts.length-1;}sel=best;drag.pi=best;drag.ox=pts[best].x-g.x;drag.oz=pts[best].z-g.z;redrawPath();}
 else if(t==='tree')placeTree(g.x,g.z,drag.stroke);
 else if(t==='stone')placeStone(g.x,g.z,drag.stroke);
 else eraseAt(g.x,g.z,drag.del);}
function moveTool(g){const t=S.tool,dx=g.x-drag.lx,dz=g.z-drag.lz,dist=Math.hypot(dx,dz);
 if(t==='path'){if(drag.pi>=0){pts[drag.pi].x=g.x+drag.ox;pts[drag.pi].z=g.z+drag.oz;redrawPath();}return;}
 const step=t==='bed'?S.brush*.35:t==='erase'?S.ebrush*.4:t==='tree'?Math.max(1,S.spacing*.5):stoneR()*1.6;
 if(dist<step)return;const n=Math.floor(dist/step);
 for(let i=1;i<=n;i++){const x=drag.lx+dx*i/n,z=drag.lz+dz*i/n;
  if(t==='bed')stampBed(x,z,S.brush,drag.stroke);else if(t==='erase')eraseAt(x,z,drag.del);
  else if(t==='tree'){const a=Math.random()*6.283,d=Math.sqrt(Math.random())*S.tbrush;placeTree(x+Math.cos(a)*d,z+Math.sin(a)*d,drag.stroke);}
  else placeStone(x,z,drag.stroke);}
 drag.lx=g.x;drag.lz=g.z;}
function endStroke(){if(!drag)return;if(drag.stroke.length)hist.push({a:'add',items:drag.stroke});if(drag.del.length)hist.push({a:'del',items:drag.del});drag=null;changed();}
cvs.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'){touches.add(e.pointerId);if(touches.size>1){endStroke();return;}}
 if(e.button!==0||spaceDown)return;const g=groundAt(e);if(!g)return;cvs.setPointerCapture(e.pointerId);drag={id:e.pointerId,lx:g.x,lz:g.z,stroke:[],del:[],pi:-1};startTool(g);updateBrush(g);});
cvs.addEventListener('pointermove',e=>{const g=groundAt(e);updateBrush(g);if(drag&&e.pointerId===drag.id&&g)moveTool(g);});
const up=e=>{touches.delete(e.pointerId);if(drag&&e.pointerId===drag.id)endStroke();};
cvs.addEventListener('pointerup',up);cvs.addEventListener('pointercancel',up);cvs.addEventListener('pointerleave',()=>{if(!drag)brush.visible=false;});
cvs.addEventListener('contextmenu',e=>e.preventDefault());

const serialize=()=>items.map(({_L,...o})=>o);
const valid=a=>(Array.isArray(a)?a:[]).filter(i=>i&&typeof i.x==='number'&&typeof i.z==='number'&&(i.k==='p'&&PB[i.t]||i.k==='tr'&&SP[i.sp]||i.k==='st'&&SB[i.sz]));
const sweep=it=>.15+(it.x+30)/60*.9;

/* ---------- keyboard ---------- */
const TOOLS=['bed','path','tree','stone','erase'];
function onKeyDown(e){const inField=e.target&&e.target.closest&&e.target.closest('input,textarea,[role=slider]');if(inField&&!['[',']'].includes(e.key))return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();undo();return;}
 if(e.code==='Space'&&!spaceDown&&!(e.target.closest&&e.target.closest('button'))){spaceDown=true;controls.mouseButtons.LEFT=THREE.MOUSE.ROTATE;e.preventDefault();return;}
 const k=e.key,st=store.getState();
 if(k==='['||k===']'){const key=S.tool==='tree'?'tbrush':S.tool==='erase'?'ebrush':'brush',lim={brush:[.5,5],tbrush:[0,8],ebrush:[.5,6]}[key],v=Math.min(lim[1],Math.max(lim[0],(S[key]||.5)*(k===']'?1.15:1/1.15)));st.set(key,+v.toFixed(1));}
 else if(k>='1'&&k<='5'&&!e.metaKey&&!e.ctrlKey&&!e.altKey)st.set('tool',TOOLS[k-1]);
 else if(S.tool==='path'){if(k==='Enter'&&!(e.target.closest&&e.target.closest('button'))){e.preventDefault();fillPath();}else if(k==='Escape'){pts=[];sel=-1;redrawPath();}else if((k==='Delete'||k==='Backspace')&&pts[sel]){pts.splice(sel,1);sel=pts.length-1;redrawPath();}}}
function onKeyUp(e){if(e.code==='Space'){spaceDown=false;controls.mouseButtons.LEFT=null;}}
addEventListener('keydown',onKeyDown);addEventListener('keyup',onKeyUp);

/* ---------- theme ---------- */
const mqDark=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){const t=document.documentElement.dataset.theme,dark=t?t==='dark':mqDark.matches;
 const bg=dark?'#1c1e1a':'#f3f1ec';scene.background=new THREE.Color(bg);scene.fog=new THREE.Fog(bg,80,190);groundMat.color.set(dark?'#23261f':'#f6f5f1');
 G.uMinor.value.set(dark?'#2d3029':'#e4e1da');G.uMajor.value.set(dark?'#3d4138':'#cfcbc2');
 hemi.color.set(dark?'#9fb0c8':'#ffffff');hemi.groundColor.set(dark?'#2a2620':'#e6e2da');hemi.intensity=dark?.9:1.5;sun.color.set(dark?'#ffd6aa':'#fffaf2');sun.intensity=dark?1.9:2.4;
 lineMat.color.set(dark?'#e4e0d6':'#2e2b27');}
applyTheme();const mo=new MutationObserver(applyTheme);mo.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});mqDark.addEventListener('change',applyTheme);

/* ---------- store -> scene ---------- */
const unsub=store.subscribe((s,prev)=>{S=s;
 if(s.tool!==prev.tool){pathG.visible=s.tool==='path';brush.visible=false;}
 if(s.brush!==prev.brush&&s.tool==='path'&&pts[sel]){pts[sel].r=s.brush;redrawPath();}
 if(s.shadows!==prev.shadows)sun.castShadow=s.shadows;
 if(s.grid!==prev.grid)G.uGrid.value=s.grid?1:0;
 if(s.style!==prev.style){U.uPaint.value=s.style==='paint'?1:0;woodMat.flatShading=s.style!=='paint';woodMat.needsUpdate=true;for(const it of items)delete it._L;rebuildAll(()=>U.uClock.value+Math.random()*.3);}});
sun.castShadow=S.shadows;

/* ---------- start ---------- */
function demo(){pts=[[-15,5,1.5],[-11,-1,2],[-4,-2.5,1.7],[0,2,1.6],[3.5,7.5,2.2],[9.5,7,1.8],[12.5,1,1.6],[10,-5,1.3]].map(([x,z,r])=>({x,z,r}));fillPath(false);
 for(const [x,z,sp,h] of [[-6,9,'quercus',8.5],[4,-6,'cedrus',7],[-17,-5,'malus',5],[17,9,'pinus',9],[-1,-9,'malus',4.2],[-13,12,'cedrus',6]])addItem(mkTree(x,z,sp,h));
 placeStone(6,1.5,null,'trio','M');placeStone(-8,2.5,null,'pebbles','S');placeStone(15,-6,null,'heap','M');}
const saved=loadJSON('fp-garden-v1');
if(Array.isArray(saved)&&saved.length){items=valid(saved);rebuildAll(sweep);}else demo();
redrawPath();hist=[];changed();

function resize(){const w=view.clientWidth,h=view.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
const ro=new ResizeObserver(resize);ro.observe(view);resize();home();
const clock=new THREE.Clock();let windT=0,lastExt=0;const dir=new THREE.Vector3();
renderer.setAnimationLoop(()=>{const dt=Math.min(clock.getDelta(),.05);U.uClock.value+=dt;if(S.windOn)windT+=dt;U.uTime.value=windT;U.uWind.value=S.wind;
 if(needRebuild){rebuildAll();needRebuild=false;}for(const p of Object.values(pools))p.flush();
 if(fly){const k=1-Math.exp(-dt/.12);camera.position.lerp(fly,k);controls.target.multiplyScalar(1-k);if(camera.position.distanceTo(fly)<.02&&controls.target.length()<.01){camera.position.copy(fly);controls.target.set(0,0,0);fly=null;}}
 controls.update();
 const az=S.sun*Math.PI/180,el=S.elev*Math.PI/180;dir.set(Math.cos(el)*Math.sin(az),Math.sin(el),Math.cos(el)*Math.cos(az));
 sun.target.position.copy(controls.target);sun.position.copy(controls.target).addScaledVector(dir,110);
 const ext=Math.round(Math.min(70,Math.max(22,camera.position.distanceTo(controls.target)*.62)));
 if(ext!==lastExt){lastExt=ext;Object.assign(sun.shadow.camera,{left:-ext,right:ext,top:ext,bottom:-ext});sun.shadow.camera.updateProjectionMatrix();}
 renderer.render(scene,camera);});

/* ---------- API for the panel ---------- */
function snapshot(){renderer.render(scene,camera);const W=cvs.width,H=cvs.height,tw=360,th=240,s=Math.min(W/tw,H/th)*.8,sw=tw*s,sh=th*s;
 const c=document.createElement('canvas');c.width=tw;c.height=th;c.getContext('2d').drawImage(cvs,(W-sw)/2,(H-sh)/2,sw,sh,0,0,tw,th);
 return{thumb:c.toDataURL('image/jpeg',.72),items:serialize()};}
return{
 undo,
 clear(){if(!items.length)return false;hist.push({a:'del',items});items=[];needRebuild=true;changed();return true;},
 home:()=>home(true),
 fillPath:()=>fillPath(),
 clearRings(){pts=[];sel=-1;redrawPath();},
 snapshot,
 load(list){hist.push({a:'set',prev:items});items=valid(list).map(({_L,...o})=>o);rebuildAll(sweep);changed();},
 dispose(){renderer.setAnimationLoop(null);ro.disconnect();mo.disconnect();unsub();mqDark.removeEventListener('change',applyTheme);
  removeEventListener('keydown',onKeyDown);removeEventListener('keyup',onKeyUp);controls.dispose();renderer.dispose();view.removeChild(cvs);clearTimeout(saveT);}
};
}
