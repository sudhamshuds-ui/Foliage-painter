/* The lawn: a painted ground colour and a field of short grass blades on top of it.
   Both read one colour field from world position, so the blades and the ground under them agree,
   and far away, where blades are too small to see, the ground alone carries the look.
   The blade field is a fixed grid of clumps that moves with the camera target in whole cells,
   so blades never swim. A mask texture shortens the grass under stones, logs and paths. */
import * as THREE from 'three';
import { U } from './materials.js';
import { BY_ID } from '../data.js';

const MASK_N = 512, MASK_W = 128; // texels across, metres across (centred on the origin)

/* the colour field, in GLSL: big soft patches, darker clumps and rare yellow flecks, then the season */
const FIELD = `
uniform float uSnow,uAut,uSpr,uWet;uniform sampler2D uMask;
float lh(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float ln(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(lh(i),lh(i+vec2(1,0)),f.x),mix(lh(i+vec2(0,1)),lh(i+vec2(1,1)),f.x),f.y);}
float lf(vec2 p){return ln(p)*.55+ln(p*2.13+5.2)*.3+ln(p*4.37+9.1)*.15;}
float mowAt(vec2 p){vec2 uv=p/${MASK_W.toFixed(1)}+.5;return (uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)?0.:texture2D(uMask,uv).r;}
vec3 lawnCol(vec2 p,float jit){
  float big=lf(p*.045),mid=lf(p*.3+3.),fine=ln(p*1.3+7.);
  vec2 sp=mat2(.87,.5,-.5,.87)*p;float st=ln(vec2(sp.x*2.2,sp.y*8.))*.6+ln(vec2(sp.x*4.6,sp.y*15.)+3.)*.4;
  vec3 c=mix(vec3(.42,.63,.22),vec3(.69,.80,.30),smoothstep(.28,.72,big+(mid-.5)*.45+(st-.5)*.25));
  c=mix(c,vec3(.31,.53,.22),smoothstep(.56,.72,mid+(st-.5)*.2)*.75);
  c=mix(c,vec3(.2,.38,.29),smoothstep(.66,.8,lf(p*.42+11.)+(fine-.5)*.25+(st-.5)*.2)*.7);
  c*=.9+.12*fine+.1*st+jit;
  vec2 fc=floor(p*5.),fo=fract(p*5.)-.5-(vec2(lh(fc+2.),lh(fc+9.))-.5)*.5;
  float fl=step(.992,lh(fc))*step(.5,big)*(1.-smoothstep(.14,.2,length(fo)));c=mix(c,vec3(.97,.85,.3),fl*.9);
  float l=dot(c,vec3(.3,.59,.11));
  c=mix(c,c*vec3(1.05,1.08,.86)+vec3(.04,.04,0.),uSpr*.8);
  c=mix(c,mix(vec3(.66,.6,.33),vec3(.55,.56,.3),big)*(.8+.4*l),uAut*.55);
  c=mix(c,c*vec3(.78,.86,.84),uWet);
  c=mix(c,vec3(.93,.95,.98)*(.94+.06*fine),uSnow*.96);
  return c;}`;

export function createLawn(scene, { coarse = false } = {}) {
  /* ---------- mask ---------- */
  const mdata = new Uint8Array(MASK_N * MASK_N);
  const mask = new THREE.DataTexture(mdata, MASK_N, MASK_N, THREE.RedFormat, THREE.UnsignedByteType);
  mask.magFilter = mask.minFilter = THREE.LinearFilter; mask.needsUpdate = true;
  const LU = { uMask: { value: mask }, uCell: { value: new THREE.Vector2() } };

  /* ---------- ground ---------- */
  const groundMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 });
  groundMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, LU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;' + FIELD)
      .replace('#include <map_fragment>', `#include <map_fragment>
vec3 lc=lawnCol(vW.xz,0.);float mw=mowAt(vW.xz);
diffuseColor.rgb=mix(lc*.86,mix(lc,vec3(.62,.55,.42),.35*(1.-uSnow)),mw*.6);`);
  };
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), groundMat);
  plane.receiveShadow = true; scene.add(plane);

  /* ---------- blades ---------- */
  /* one clump: a few thin triangles leaning out from a shared root; y runs 0..1 */
  const BL = 6, pos = [], root = [], tip = [];
  for (let b = 0; b < BL; b++) {
    const a = (b / BL) * 6.283 + Math.random() * 0.8, r = 0.04 + Math.random() * 0.05, ox = Math.cos(a) * r, oz = Math.sin(a) * r;
    const w = 0.016 + Math.random() * 0.012, h = 0.65 + Math.random() * 0.35, lean = 0.08 + Math.random() * 0.14, tw = a + 1.57;
    const px = Math.cos(tw) * w, pz = Math.sin(tw) * w;
    pos.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, ox + Math.cos(a) * lean, h, oz + Math.sin(a) * lean);
    for (let k = 0; k < 3; k++) { root.push(ox, oz, b); tip.push(k === 2 ? 1 : 0); }
  }
  const SP = coarse ? 0.3 : 0.2, RAD = coarse ? 18 : 24, N = Math.ceil((RAD * 2) / SP);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aRoot', new THREE.Float32BufferAttribute(root, 3));
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const ij = new Float32Array(N * N * 2);
  for (let i = 0, k = 0; i < N; i++) for (let j = 0; j < N; j++) { ij[k++] = i - N / 2; ij[k++] = j - N / 2; }
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(ij, 2));
  geo.instanceCount = N * N;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);

  const bladeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, side: THREE.DoubleSide });
  bladeMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, LU, { uRad: { value: RAD }, uSp: { value: SP } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
${FIELD}
uniform float uTime,uWind,uRad,uSp;uniform vec2 uCell;attribute vec3 aRoot;attribute float aTip;attribute vec2 aCell;varying vec3 vBC;`)
      .replace('#include <begin_vertex>', `
vec2 cl=uCell+aCell;vec2 base=(cl+vec2(lh(cl),lh(cl+17.3)))*uSp;
vec2 rp=base+aRoot.xy;float bh=lh(cl+aRoot.z*3.1);
float d=length(base-uCell*uSp)/uRad;
float hgt=(.11+.09*lf(base*.3)+.05*bh)*(1.-smoothstep(.62,1.,d))*(1.-.75*mowAt(rp))*(1.-.96*uSnow)*(1.+.25*uWet);
float wd=(.8+.5*bh)*smoothstep(.0,.04,hgt);vec3 transformed=vec3(position.x*wd+base.x,position.y*hgt,position.z*wd+base.y);
float ph=uTime*1.9+rp.x*.5+rp.y*.35;transformed.xz+=aTip*hgt*uWind*vec2(.35*sin(ph)+.15*sin(ph*2.3),.22*cos(ph*.8));
float h2=lh(cl*1.7+aRoot.z);vBC=lawnCol(rp,(bh-.5)*.26)*mix(.62,1.1,aTip);vBC=mix(vBC,vBC*vec3(.82,1.02,1.12),step(.8,h2)*.6*(1.-uSnow));vBC=mix(vBC,vBC*vec3(1.12,1.06,.8),step(h2,.12)*.6*(1.-uSnow));`)
      ;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBC;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb=vBC;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);');
  };
  bladeMat.customProgramCacheKey = () => 'lawn';
  const blades = new THREE.Mesh(geo, bladeMat);
  blades.frustumCulled = false; blades.receiveShadow = true; scene.add(blades);

  /* ---------- api ---------- */
  function update(target) { LU.uCell.value.set(Math.floor(target.x / SP), Math.floor(target.z / SP)); }
  /* cut the grass under things that sit flat on the ground */
  function setItems(items) {
    mdata.fill(0);
    const px = MASK_N / MASK_W;
    for (const it of items) {
      const mw = BY_ID[it.a]?.mow; if (!mw) continue;
      const R = it.r * mw[0], v = mw[1], cx = (it.x / MASK_W + 0.5) * MASK_N, cz = (it.z / MASK_W + 0.5) * MASK_N, rp = R * px + 1.5;
      for (let y = Math.max(0, (cz - rp) | 0); y <= Math.min(MASK_N - 1, cz + rp); y++)
        for (let x = Math.max(0, (cx - rp) | 0); x <= Math.min(MASK_N - 1, cx + rp); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cz) / px, f = 1 - Math.min(1, Math.max(0, (d - R * 0.7) / (R * 0.3 + 0.15)));
          const i = y * MASK_N + x, nv = Math.round(f * v * 255); if (nv > mdata[i]) mdata[i] = nv;
        }
    }
    mask.needsUpdate = true;
  }
  function dispose() { geo.dispose(); bladeMat.dispose(); groundMat.dispose(); plane.geometry.dispose(); mask.dispose(); scene.remove(plane, blades); }
  return { update, setItems, dispose, plane };
}
