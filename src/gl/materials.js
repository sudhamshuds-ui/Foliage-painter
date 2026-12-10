/* Foliage materials and instanced pools.
   Every pool is one InstancedMesh. The shaders add: grow-in, wind sway, leaf cards that face the viewer,
   season recolouring and hiding, snow on upward faces, and a painted light ramp. */
import * as THREE from 'three';
import { makeAtlas } from './atlas.js';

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
const GROW_WIND = `
float gt=clamp((uClock-aGrow.z)/.32,0.,1.)-1.;float g=1.+1.9*gt*gt*gt+.9*gt*gt;
mvPosition.xz=aGrow.xy+(mvPosition.xz-aGrow.xy)*g;mvPosition.y*=g;
float hh=max(mvPosition.y,0.);float w=uWind*uWM*.05*hh;float ph=uTime*1.6+mvPosition.x*.35+mvPosition.z*.25;
mvPosition.x+=w*(sin(ph)+.4*sin(ph*2.3+1.));mvPosition.z+=w*.6*cos(ph*.8);
mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;`;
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
snowA=smoothstep(-.05,.38,vWN.y+(leafN-.5)*.7+(h3-.5)*.25)*uSnow;
diffuseColor.rgb=mix(c,vec3(.88,.92,.98),snowA);}`;
const RAMP = `{float lD=max(dot(diffuseColor.rgb,vec3(.299,.587,.114)),1e-3);
float s=dot(outgoingLight,vec3(.299,.587,.114))/lD+(leafN-.5)*.5;float t=smoothstep(.22,.84,s);
vec3 shd=diffuseColor.rgb*vec3(.55,.63,.68)+vec3(.012,.025,.045);
vec3 hi=mix(diffuseColor.rgb*1.36,vec3(1.,.85,.4)*lD*2.7,.42*(1.-snowA));hi=mix(hi,vec3(1.),snowA*.8);
vec3 pc=mix(shd,diffuseColor.rgb*vec3(1.04,1.03,.93),smoothstep(0.,.5,t));outgoingLight=mix(pc,hi,smoothstep(.5,1.,t));}
#include <opaque_fragment>`;
/* atlas read: alpha is lifted on far mips so distant crowns keep their body */
const CARD_MAP = `float leafN=.5,snowA=0.;
vec4 tx=texture2D(map,vMapUv);vec2 dd=fwidth(vMapUv)*1024.;float mip=max(0.,log2(max(dd.x,dd.y)));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.46,.03),tx.b)*(.52+.6*tx.r);diffuseColor.a*=clamp(tx.a*(1.+mip*.3),0.,1.);leafN=tx.g;`;

export function patch(mat, wm, card = 0) {
  const std = !!mat.isMeshStandardMaterial;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uWM: { value: wm } });
    let vs = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime,uClock,uWind,uWM,uSnow,uAut;\nattribute vec4 aGrow;${std ? '\nvarying vec3 vWN;varying float vKind,vHash;' : ''}`)
      .replace('#include <project_vertex>', PLACE[card] + GROW_WIND + (std ? `\nvKind=kd;vHash=hs;${WN[card]}` : ''));
    /* pick the tile: code 0 is any of the four leaf clusters, 1..12 the tiles after them */
    if (card) vs = vs.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
{float cd=mod(aGrow.w,16.),tl=cd>.5?cd+3.:floor(${HASH}*4.);vMapUv=vMapUv*.25+vec2(mod(tl,4.)*.25,.25*(3.-floor(tl/4.)));}
#endif`);
    sh.vertexShader = vs;
    if (!std) return;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnow,uAut,uSpr,uWet;varying vec3 vWN;varying float vKind,vHash;')
      .replace('#include <map_fragment>', card ? CARD_MAP : '#include <map_fragment>\nfloat leafN=.5,snowA=0.;')
      /* after the instance colour is applied, so a season can replace it outright */
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + SEASON)
      .replace('#include <opaque_fragment>', RAMP);
  };
  mat.customProgramCacheKey = () => 'fol' + wm + 'c' + card + (std ? 's' : 'd');
  return mat;
}
const depthFor = (wm, card = 0, map = null) =>
  patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: map ? 0.5 : 0, side: card ? THREE.DoubleSide : THREE.FrontSide }), wm, card);
const lumpy = (geo, amt) => {
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453;
    v.multiplyScalar(1 + (h - Math.floor(h) - 0.5) * amt);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
};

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
  shared = {
    card: [new THREE.PlaneGeometry(1, 1), card],
    tuft: [new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), tuft],
    trunk: [new THREE.CylinderGeometry(0.6, 1, 1, 7, 1).translate(0, 0.5, 0), { mat: patch(new THREE.MeshStandardMaterial({ roughness: 1 }), 0.3), dm: depthFor(0.3) }],
    stone: [lumpy(new THREE.DodecahedronGeometry(1, 0), 0.28), { mat: patch(new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95 }), 0), dm: depthFor(0) }],
    cap: [new THREE.SphereGeometry(1, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), { mat: patch(new THREE.MeshStandardMaterial({ roughness: 0.7 }), 0.1), dm: depthFor(0.1) }],
  };
  return shared;
}
export function makePools(scene, cap = 2048) {
  return Object.fromEntries(Object.entries(kit()).map(([k, [geo, { mat, dm }]]) => [k, new Pool(scene, geo, mat, dm, cap)]));
}
