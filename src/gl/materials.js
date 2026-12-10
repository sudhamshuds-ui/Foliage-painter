/* Foliage materials and instanced pools.
   Every pool is one InstancedMesh. The shaders add: grow-in, wind sway, leaf cards that face the viewer,
   season recolouring and hiding, snow on upward faces, and a painted light ramp. */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeAtlas } from './atlas.js';
import { rng, fbm } from './util.js';

/* shared uniforms; the engine eases the season values toward the chosen season every frame */
export const U = {
  uTime: { value: 0 }, uClock: { value: 0 }, uWind: { value: 0.6 },
  uSnow: { value: 0 }, uAut: { value: 0 }, uSpr: { value: 0 }, uWet: { value: 0 },
};
/* what a card is, stored above the tile code in aGrow.w: decides how seasons treat it */
export const K = { leaf: 0, ever: 16, bloom: 32, grass: 48 };

const HASH = 'fract(sin(dot(instanceMatrix[3].xyz,vec3(12.9898,78.233,37.719)))*43758.5453)';
/* Seasons thin things out: deciduous cards drop in winter one by one; flowering plants vanish whole
   (hashed on the plant's base, so a flower's head and stalk go together). */
const HIDE = `float kd=floor(aGrow.w/16.+.01);
float hp=fract(sin(dot(aGrow.xy,vec2(12.9898,78.233)))*43758.5453),hc=fract(hs*91.7);
float keep=kd<.5?step(uSnow*.62,hc):kd<1.5?1.:kd<2.5?step(uSnow*.92+uAut*.3,hp):1.;`;
/* where a vertex sits before grow and wind: 0 plain instance, 1 a card facing the viewer (the camera,
   or the sun while drawing shadows) that flutters in the wind, 2 an upright tuft turning about its base */
const PLACE = [
  `float hs=${HASH},kd=4.;vec4 mvPosition=instanceMatrix*vec4(transformed,1.);`,
  `vec3 cR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),cU=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
float hs=${HASH};${HIDE}
float sc=length(instanceMatrix[0].xyz)*keep,an=hs*6.2832+uWind*uWM*.16*sin(uTime*2.2+hs*40.);
vec2 pp=mat2(cos(an),sin(an),-sin(an),cos(an))*transformed.xy*sc;
vec4 mvPosition=vec4(instanceMatrix[3].xyz+cR*pp.x+cU*pp.y,1.);`,
  `vec3 cR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
float hs=${HASH};${HIDE}
float sx=length(instanceMatrix[0].xyz)*keep,sy=length(instanceMatrix[1].xyz)*keep;
vec3 hr=normalize(vec3(cR.x,0.,cR.z)+vec3(1e-4,0.,0.));
vec4 mvPosition=vec4(instanceMatrix[3].xyz+hr*(transformed.x*sx+(hs-.5)*.5*transformed.y*sy)+vec3(0.,transformed.y*sy,0.),1.);`,
];
/* gusts: wide bands of stronger wind rolling across the garden, shared by the lawn and the plants */
export const GUST = `float gust(vec2 p,float t){vec2 D=vec2(.92,.39);float x=dot(p,D)-t*3.,y=dot(p,vec2(-D.y,D.x));
float w=.5+.5*sin(x*.42+sin(y*.16)*1.9);w*=.55+.45*sin(x*.13+y*.06+1.3);return w*w;}`;
const GROW_WIND = `
float gt=clamp((uClock-aGrow.z)/.32,0.,1.)-1.;float g=1.+1.9*gt*gt*gt+.9*gt*gt;
mvPosition.xz=aGrow.xy+(mvPosition.xz-aGrow.xy)*g;mvPosition.y*=g;
float hh=max(mvPosition.y,0.);float w=uWind*uWM*.05*hh*(.55+1.1*gust(mvPosition.xz,uTime));float ph=uTime*1.6+mvPosition.x*.35+mvPosition.z*.25;
mvPosition.x+=w*(sin(ph)+.4*sin(ph*2.3+1.));mvPosition.z+=w*.6*cos(ph*.8);`;
const PROJECT = '\nmvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;';
/* the world normal that snow reads: cards keep theirs in the instance rotation */
const WN = [
  'mat3 fim=mat3(instanceMatrix);vWN=normalize(fim*(objectNormal/vec3(dot(fim[0],fim[0]),dot(fim[1],fim[1]),dot(fim[2],fim[2]))));',
  'vWN=normalize(mat3(instanceMatrix)*vec3(0.,0.,1.));',
  'vWN=normalize(mat3(instanceMatrix)*vec3(0.,0.,1.));',
];
/* season colour, wetness and snow, then the painted ramp from cool shadow to warm highlight */
const SEASON = `{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.59,.11)),h3=fract(vHash*37.3);
if(vKind<.5){vec3 au=h3<.38?vec3(.85,.3,.05):h3<.76?vec3(.9,.56,.07):vec3(.62,.11,.05);
 c=mix(c,au*(.8+.5*fract(vHash*13.1)),uAut*step(.12,fract(vHash*5.3)));
 c=mix(c,c*vec3(1.12,1.32,.72)+vec3(.012,.025,0.),uSpr*step(c.r,c.g));c=mix(c,vec3(.3,.19,.09),uSnow*.55);}
else if(vKind<1.5)c=mix(c,c*vec3(1.05,1.14,.88),uSpr);
else if(vKind>2.5&&vKind<3.5){c=mix(c,vec3(.52,.36,.12),uAut*.7);c=mix(c,vec3(.46,.38,.24),uSnow*.6);}
c=mix(vec3(l),c,1.+.25*uWet)*(1.-.16*uWet);
snowA=smoothstep(-.05,.38,vWN.y+(leafN-.5)*.7+(h3-.5)*.25+snB)*uSnow;
diffuseColor.rgb=mix(c,vec3(.88,.92,.98),snowA);}`;
const VARY = 'varying vec3 vWN,vWP,vLP,vLN;varying float vKind,vHash,vAux;';
const NOISE = `float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/* painted surfaces, chosen by a define on the material; vAux is per instance (moss or spots) */
const SURFACE = `
#ifdef SURF_ROCK
{vec3 q=vWP*2.2;float n1=vn(q),n2=vn(q*4.3+7.),n3=vn(vWP*vec3(1.5,9.,1.5)+3.);
vec3 c=diffuseColor.rgb*(.78+.44*n1);c*=1.-.14*smoothstep(.55,.8,n3);
c=mix(c,c*1.3+.015,smoothstep(.72,.92,n2)*.7);c*=mix(.5,1.,smoothstep(0.,.32,vWP.y));
float ms=smoothstep(.3,.75,vWN.y+(n1-.5)*1.1)*smoothstep(1.05-vAux,1.25-vAux,vn(q*1.3+11.)+n2*.25);c=mix(c,vec3(.2,.32,.09)*(.7+.6*n2),ms);
diffuseColor.rgb=c;leafN=.5+(n2-.5)*.9;snB=-.42;}
#endif
#ifdef SURF_BARK
{float an=atan(vLP.z,vLP.x),n1=vn(vec3(an*1.5,vLP.y*3.,vHash*10.));vec3 c=diffuseColor.rgb;
float pale=step(.5,dot(c,vec3(.3,.59,.11)));
c*=.76+.32*smoothstep(-.4,.7,sin(an*11.+n1*5.))*(1.-pale*.7);
c=mix(c,c*.28,pale*step(.74,vn(vec3(an*2.5,vLP.y*30.,vHash*20.)))*.85);
float cap=smoothstep(.8,.95,abs(vLN.y));
c=mix(c,vec3(.6,.42,.24)*(.82+.18*sin(length(vLP.xz)*36.+n1*3.)),cap);
c=mix(c,vec3(.13,.24,.06)*(.7+.6*n1),smoothstep(.35,.8,vWN.y+(n1-.5))*vAux*(1.-cap));
c*=mix(.6,1.,smoothstep(0.,.25,vWP.y));diffuseColor.rgb=c;leafN=.5+(n1-.5)*.6;snB=-.3;}
#endif
#ifdef SURF_CAP
{vec3 c=diffuseColor.rgb;c=mix(c,vec3(.92,.88,.8),smoothstep(.6,.68,vn(vLP*7.+vHash*31.))*vAux);
c*=mix(.72,1.06,smoothstep(0.,1.,vLP.y));
if(!gl_FrontFacing)c=vec3(.74,.66,.54)*(.8+.2*sin(atan(vLP.z,vLP.x)*70.));diffuseColor.rgb=c;}
#endif
`;
const RAMP = `{float lD=max(dot(diffuseColor.rgb,vec3(.299,.587,.114)),1e-3);
float s=dot(outgoingLight,vec3(.299,.587,.114))/lD+(leafN-.5)*.5;float t=smoothstep(.22,.84,s);
vec3 shd=diffuseColor.rgb*vec3(.55,.63,.68)+vec3(.012,.025,.045);
vec3 hi=mix(diffuseColor.rgb*1.36,vec3(1.,.85,.4)*lD*2.7,.42*(1.-snowA));hi=mix(hi,vec3(1.),snowA*.8);
vec3 pc=mix(shd,diffuseColor.rgb*vec3(1.04,1.03,.93),smoothstep(0.,.5,t));outgoingLight=mix(pc,hi,smoothstep(.5,1.,t));}
#include <opaque_fragment>`;
/* atlas read: alpha is lifted on far mips so distant crowns keep their body */
const CARD_MAP = `float leafN=.5,snowA=0.,snB=0.;
vec4 tx=texture2D(map,vMapUv);vec2 dd=fwidth(vMapUv)*1024.;float mip=max(0.,log2(max(dd.x,dd.y)));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.46,.03),tx.b)*(.52+.6*tx.r);diffuseColor.a*=clamp(tx.a*(1.+mip*.3),0.,1.);leafN=tx.g;`;

export function patch(mat, wm, card = 0, surf = '') {
  const std = !!mat.isMeshStandardMaterial;
  if (std && surf) mat.defines = { ...mat.defines, ['SURF_' + surf]: '' };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uWM: { value: wm } });
    let vs = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime,uClock,uWind,uWM,uSnow,uAut;\nattribute vec4 aGrow;\n${GUST}${std ? '\n' + VARY : ''}`)
      .replace('#include <project_vertex>', PLACE[card] + GROW_WIND + (std ? '\nvWP=mvPosition.xyz;' : '') + PROJECT + (std ? `\nvKind=kd;vHash=hs;vAux=aGrow.w;vLP=transformed;vLN=${card ? 'vec3(0.,0.,1.)' : 'objectNormal'};${WN[card]}` : ''));
    /* pick the tile: code 0 is any of the four leaf clusters, 1..12 the tiles after them */
    if (card) vs = vs.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
{float cd=mod(aGrow.w,16.),tl=cd>.5?cd+3.:floor(${HASH}*4.);vMapUv=vMapUv*.25+vec2(mod(tl,4.)*.25,.25*(3.-floor(tl/4.)));}
#endif`);
    sh.vertexShader = vs;
    if (!std) return;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnow,uAut,uSpr,uWet;' + VARY + NOISE)
      .replace('#include <map_fragment>', card ? CARD_MAP : '#include <map_fragment>\nfloat leafN=.5,snowA=0.,snB=0.;')
      /* after the instance colour is applied, so a season can replace it outright */
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + SURFACE + SEASON)
      .replace('#include <opaque_fragment>', RAMP);
  };
  mat.customProgramCacheKey = () => 'fol' + wm + 'c' + card + surf + (std ? 's' : 'd');
  return mat;
}
const depthFor = (wm, card = 0, map = null) =>
  patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: map ? 0.5 : 0, side: card ? THREE.DoubleSide : THREE.FrontSide }), wm, card);
/* A stylised rock: a noisy sphere with flat cuts sliced off, so it has broad faces and softened edges.
   cuts: how many planes, at what depth; noise: how lumpy; squash: final proportions. */
function rockGeo(seed, { detail = 3, cuts = 8, depth = [0.5, 0.8], noise = 0.2, squash = [1, 1, 1] }) {
  const src = new THREE.IcosahedronGeometry(1, detail);
  src.deleteAttribute('normal'); src.deleteAttribute('uv');
  const g = mergeVertices(src), p = g.attributes.position, v = new THREE.Vector3(), R = rng(seed);
  const planes = Array.from({ length: cuts }, () => [new THREE.Vector3(R() * 2 - 1, R() * 1.6 - 0.4, R() * 2 - 1).normalize(), depth[0] + R() * (depth[1] - depth[0])]);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    v.multiplyScalar(1 + (fbm(v.x * 1.6 + seed, v.y * 1.6, v.z * 1.6) - 0.5) * noise);
    for (const [n, d] of planes) { const k = v.dot(n); if (k > d) v.addScaledVector(n, d - k); }
    if (v.y < -0.55) v.y = -0.55 + (v.y + 0.55) * 0.25;
    p.setXYZ(i, v.x * squash[0], v.y * squash[1], v.z * squash[2]);
  }
  g.computeVertexNormals();
  return g;
}

/* One growable InstancedMesh. add() appends a part; flush() uploads only what changed. */
class Pool {
  constructor(scene, geo, mat, dm, cap) { Object.assign(this, { scene, geo, mat, dm, n: 0, lo: -1 }); this.make(cap); }
  make(cap) {
    const old = this.mesh, g = this.geo.clone(), gr = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    g.setAttribute('aGrow', gr);
    const m = new THREE.InstancedMesh(g, this.mat, cap);
    m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.dm; m.frustumCulled = false;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    if (old) {
      m.instanceMatrix.array.set(old.instanceMatrix.array.subarray(0, this.n * 16));
      m.instanceColor.array.set(old.instanceColor.array.subarray(0, this.n * 3));
      gr.array.set(old.geometry.attributes.aGrow.array.subarray(0, this.n * 4));
      this.scene.remove(old); old.geometry.dispose(); old.dispose();
    }
    m.count = this.n; this.cap = cap; this.mesh = m; this.lo = 0; this.scene.add(m);
  }
  add(e, c, bx, bz, birth, w = 0) {
    if (this.n >= this.cap) this.make(this.cap * 2);
    const i = this.n++, m = this.mesh;
    m.instanceMatrix.array.set(e, i * 16); m.instanceColor.array.set(c, i * 3); m.geometry.attributes.aGrow.array.set([bx, bz, birth, w], i * 4);
    if (this.lo < 0 || i < this.lo) this.lo = i;
  }
  reset() { this.n = 0; this.lo = 0; }
  flush() {
    if (this.lo < 0) return;
    const m = this.mesh;
    [[m.instanceMatrix, 16], [m.instanceColor, 3], [m.geometry.attributes.aGrow, 4]].forEach(([a, k]) => {
      a.clearUpdateRanges(); if (this.n > this.lo) a.addUpdateRange(this.lo * k, (this.n - this.lo) * k); a.needsUpdate = true;
    });
    m.count = this.n; this.lo = -1;
  }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}

let shared = null;
/* materials and geometry are made once and shared by the garden and the thumbnail studio */
function kit() {
  if (shared) return shared;
  const atlas = makeAtlas();
  const card = { mat: patch(new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.5, alphaToCoverage: true, roughness: 1, shadowSide: THREE.DoubleSide }), 1, 1), dm: depthFor(1, 1, atlas) };
  const tuft = { mat: patch(new THREE.MeshStandardMaterial({ map: atlas, alphaTest: 0.5, alphaToCoverage: true, roughness: 1, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }), 0.8, 2), dm: depthFor(0.8, 2, atlas) };
  const rockMat = { mat: patch(new THREE.MeshStandardMaterial({ roughness: 0.95 }), 0, 0, 'ROCK'), dm: depthFor(0) };
  shared = {
    card: [new THREE.PlaneGeometry(1, 1), card],
    tuft: [new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), tuft],
    trunk: [new THREE.CylinderGeometry(0.6, 1, 1, 12, 1).translate(0, 0.5, 0), { mat: patch(new THREE.MeshStandardMaterial({ roughness: 1 }), 0.3, 0, 'BARK'), dm: depthFor(0.3) }],
    cap: [new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), { mat: patch(new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide }), 0.1, 0, 'CAP'), dm: depthFor(0.1) }],
    /* four rock shapes: rounded boulder, chunky block, flat slab, smooth pebble */
    rockA: [rockGeo(3, { cuts: 5, depth: [0.68, 0.9], noise: 0.3 }), rockMat],
    rockB: [rockGeo(17, { cuts: 11, depth: [0.42, 0.74], noise: 0.14 }), rockMat],
    rockC: [rockGeo(29, { cuts: 9, depth: [0.5, 0.8], noise: 0.16, squash: [1.15, 0.5, 1] }), rockMat],
    pebble: [rockGeo(41, { detail: 2, cuts: 2, depth: [0.75, 0.9], noise: 0.12, squash: [1, 0.55, 0.85] }), rockMat],
  };
  return shared;
}
export function makePools(scene, cap = 2048) {
  return Object.fromEntries(Object.entries(kit()).map(([k, [geo, { mat, dm }]]) => [k, new Pool(scene, geo, mat, dm, cap)]));
}
