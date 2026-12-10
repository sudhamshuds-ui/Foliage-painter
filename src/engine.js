/* three.js garden engine: the scene, placing assets, seasons, weather, wildlife and the panel thumbnails.
   It reads the chosen asset, season and eraser from the store. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ASSETS, BY_ID, SEASONS } from './data.js';
import { store, saveJSON, loadJSON, RM } from './store.js';
import { U, makePools } from './gl/materials.js';
import { build, mkItem } from './gl/assets.js';
import { rng } from './gl/util.js';
import { createWeather } from './weather.js';
import { createCritters } from './critters.js';

const BRUSH = 1.2, ERASE = 1.6, HEDGE_STEP = 1.2;
const kindOf = (it) => { const p = BY_ID[it.a].place; return p === 'tree' ? 'tr' : p === 'single' ? 'st' : 'p'; };

export function createEngine(view) {
  let S = store.getState();
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  const coarse = matchMedia('(pointer:coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  view.appendChild(renderer.domElement);
  const cvs = renderer.domElement, scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 600);
  const controls = new OrbitControls(camera, cvs);
  controls.enableDamping = true; controls.maxPolarAngle = 1.38; controls.minDistance = 4; controls.maxDistance = 150;
  controls.mouseButtons = { LEFT: null, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE };
  controls.touches = { ONE: null, TWO: THREE.TOUCH.DOLLY_ROTATE };
  let fly = null;
  const home = (glide) => {
    const k = innerWidth / innerHeight < 0.9 ? 1.7 : 1, p = new THREE.Vector3(24 * k, 23 * k, 31 * k);
    if (glide === true && !RM) { fly = p; return; }
    fly = null; camera.position.copy(p); controls.target.set(0, 0, 0); controls.update();
  };
  home();
  controls.addEventListener('start', () => { fly = null; });

  const hemi = new THREE.HemisphereLight(0xffffff, 0xe6e2da, 1.5), sun = new THREE.DirectionalLight(0xfffaf2, 2.4);
  sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 2048 : 4096, coarse ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { near: 1, far: 260 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.14;
  scene.add(hemi, sun, sun.target);

  /* ground with a grid drawn in its shader */
  const groundMat = new THREE.MeshStandardMaterial({ color: '#f6f5f1', roughness: 1 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), groundMat);
  plane.receiveShadow = true; scene.add(plane);
  const G = { uMinor: { value: new THREE.Color('#e4e1da') }, uMajor: { value: new THREE.Color('#cfcbc2') }, uGrid: { value: 1 } };
  groundMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, G);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform vec3 uMinor,uMajor;uniform float uGrid;').replace('#include <map_fragment>', `#include <map_fragment>
vec2 gc=vW.xz,f1=abs(fract(gc-.5)-.5)/fwidth(gc),g5=gc/5.,f5=abs(fract(g5-.5)-.5)/fwidth(g5);
float l1=1.-min(min(f1.x,f1.y),1.),l5=1.-min(min(f5.x,f5.y),1.),fd=1.-smoothstep(45.,150.,length(vW.xz-cameraPosition.xz));
diffuseColor.rgb=mix(diffuseColor.rgb,uMinor,l1*.75*fd*uGrid);diffuseColor.rgb=mix(diffuseColor.rgb,uMajor,l5*.9*fd*uGrid);`);
  };
  const pools = makePools(scene);
  const weather = createWeather(scene);
  const critters = createCritters(scene);

  /* ---------- season: every value eases toward the chosen season ---------- */
  const env = { snow: 0, aut: 0, spr: 0, wet: 0, si: 2.4, hi: 1.5, sh: 1, bg: new THREE.Color(), ground: new THREE.Color(), sun: new THREE.Color(), hemi: new THREE.Color() };
  const setEnv = (k) => {
    const t = SEASONS[S.season];
    for (const n of ['snow', 'aut', 'spr', 'wet', 'si', 'hi', 'sh']) env[n] += (t[n] - env[n]) * k;
    for (const n of ['bg', 'ground', 'sun', 'hemi']) env[n].lerp(new THREE.Color(t[n]), k);
    U.uSnow.value = env.snow; U.uAut.value = env.aut; U.uSpr.value = env.spr; U.uWet.value = env.wet;
    scene.background = env.bg; scene.fog = scene.fog || new THREE.Fog(env.bg, 80, 190); scene.fog.color.copy(env.bg);
    groundMat.color.copy(env.ground); G.uGrid.value = 1 - 0.5 * env.snow;
    sun.color.copy(env.sun); sun.intensity = env.si; sun.shadow.intensity = env.sh; hemi.color.copy(env.hemi); hemi.intensity = env.hi;
  };
  setEnv(1);

  /* ---------- garden state ---------- */
  let items = [], hist = [], needRebuild = false, saveT = 0, spots = [];
  const HS = new Map(), CS = 2.5, hk = (i, j) => i * 100003 + j;
  const hAdd = (it) => { if (kindOf(it) !== 'p') return; const k = hk(Math.floor(it.x / CS), Math.floor(it.z / CS)); (HS.get(k) || HS.set(k, []).get(k)).push(it); };
  function free(x, z, r, pack) {
    const i0 = Math.floor(x / CS), j0 = Math.floor(z / CS);
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      const a = HS.get(hk(i, j));
      if (a) for (const o of a) { const d = (o.r + r) * pack, dx = o.x - x, dz = o.z - z; if (dx * dx + dz * dz < d * d) return false; }
    }
    return true;
  }
  function addParts(it, birth) { it._L ||= build(it); for (const p of it._L) pools[p.p].add(p.e, p.c, it.x, it.z, birth, p.w); }
  function addItem(it, stroke) { items.push(it); hAdd(it); addParts(it, RM ? -100 : U.uClock.value + Math.random() * 0.12); stroke && stroke.push(it); }
  function rebuildAll(birthFn) { for (const p of Object.values(pools)) p.reset(); HS.clear(); for (const it of items) { hAdd(it); addParts(it, birthFn && !RM ? birthFn(it) : -100); } }
  /* where butterflies go: the tops of flowering plants */
  const topOf = (it) => ({ sunflower: 2, foxglove: it.r * 4.5, lavender: it.r * 2.4, tulip: 0.5, rose: it.r * 1.6 }[it.a] ?? it.r * 0.9);
  function changed() {
    const c = { p: 0, tr: 0, st: 0 };
    for (const i of items) c[kindOf(i)]++;
    spots = items.filter((i) => BY_ID[i.a].bloom && BY_ID[i.a].place !== 'tree').map((i) => ({ x: i.x, y: topOf(i), z: i.z }));
    store.setState({ stats: c, canUndo: hist.length > 0 });
    clearTimeout(saveT); saveT = setTimeout(() => saveJSON('fp-garden-v2', serialize()), 500);
  }

  /* ---------- placing ---------- */
  function stamp(id, x, z, R, stroke, pack = 0.72) {
    const a = BY_ID[id], tries = Math.ceil(R * R * 3) + 3;
    for (let n = 0; n < tries; n++) {
      const an = Math.random() * 6.283, d = Math.sqrt(Math.random()) * R, it = mkItem(id, x + Math.cos(an) * d, z + Math.sin(an) * d);
      if (free(it.x, it.z, it.r, a.id === 'sunflower' ? 1 : pack)) addItem(it, stroke);
    }
  }
  function placeTree(id, x, z, stroke) {
    const it = mkItem(id, x, z);
    for (const o of items) if (kindOf(o) === 'tr' && Math.hypot(o.x - x, o.z - z) < Math.max(1.6, (it.cr + o.cr) * 0.75)) return;
    addItem(it, stroke);
  }
  function placeSingle(id, x, z, stroke, ry) {
    const it = mkItem(id, x, z, Math.random, ry);
    for (const o of items) if (kindOf(o) === 'st' && Math.hypot(o.x - x, o.z - z) < (o.r + it.r) * 0.8) return;
    addItem(it, stroke);
  }
  function eraseAt(x, z, del) {
    const keep = [];
    for (const it of items) { const rr = ERASE + (kindOf(it) === 'tr' ? 0.4 : it.r * 0.3); if (Math.hypot(it.x - x, it.z - z) < rr) del.push(it); else keep.push(it); }
    if (keep.length !== items.length) { items = keep; needRebuild = true; }
  }
  function undo() {
    const u = hist.pop(); if (!u) return;
    if (u.a === 'add') { const s = new Set(u.items); items = items.filter((i) => !s.has(i)); } else items.push(...u.items);
    needRebuild = true; changed();
  }

  /* ---------- brush cursor ---------- */
  const unit = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 72 }, (_, i) => new THREE.Vector3(Math.cos((i / 72) * 6.283), 0, Math.sin((i / 72) * 6.283))));
  const lineMat = new THREE.LineBasicMaterial({ color: '#2e2b27', depthTest: false, transparent: true });
  const brush = new THREE.Group(), disc = new THREE.Mesh(new THREE.CircleGeometry(1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d9b38c', transparent: true, opacity: 0.42, depthWrite: false }));
  disc.position.y = 0.012; const ring = new THREE.LineLoop(unit, lineMat); ring.position.y = 0.03; ring.renderOrder = 11; brush.add(disc, ring); brush.visible = false; scene.add(brush);
  const cursorR = () => { if (S.erase) return ERASE; const a = BY_ID[S.asset]; return a.place === 'brush' ? BRUSH : a.place === 'tree' ? ((a.h[0] + a.h[1]) / 2) * a.cw : a.place === 'line' ? 0.7 : a.r[1]; };
  function updateBrush(g) {
    if (!g) { brush.visible = false; return; }
    const a = BY_ID[S.asset]; brush.visible = true; brush.position.set(g.x, 0, g.z); brush.scale.setScalar(cursorR());
    disc.visible = S.erase || a.place === 'brush'; disc.material.color.set(S.erase ? '#e08a76' : '#d9b38c');
  }

  /* ---------- pointer input ---------- */
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), GP = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  function groundAt(e) {
    const r = cvs.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(GP, hit) && Math.abs(hit.x) < 120 && Math.abs(hit.z) < 120 ? hit : null;
  }
  let drag = null, spaceDown = false; const touches = new Set();
  function startTool(g) {
    const a = BY_ID[S.asset];
    if (S.erase) eraseAt(g.x, g.z, drag.del);
    else if (a.place === 'brush') stamp(a.id, g.x, g.z, BRUSH, drag.stroke);
    else if (a.place === 'tree') placeTree(a.id, g.x, g.z, drag.stroke);
    else if (a.place === 'single') placeSingle(a.id, g.x, g.z, drag.stroke);
  }
  function moveTool(g) {
    const a = BY_ID[S.asset], dx = g.x - drag.lx, dz = g.z - drag.lz, dist = Math.hypot(dx, dz);
    const step = S.erase ? ERASE * 0.4 : a.place === 'brush' ? BRUSH * 0.35 : a.place === 'tree' ? 2.2 : a.place === 'line' ? a.step || HEDGE_STEP : a.r[1] * 1.6;
    if (dist < step) return;
    if (!S.erase && a.place === 'line') { placeSingleLine(a.id, drag.lx + dx / 2, drag.lz + dz / 2, Math.atan2(dz, dx)); drag.lx = g.x; drag.lz = g.z; return; }
    const n = Math.floor(dist / step);
    for (let i = 1; i <= n; i++) {
      const x = drag.lx + (dx * i) / n, z = drag.lz + (dz * i) / n;
      if (S.erase) eraseAt(x, z, drag.del);
      else if (a.place === 'brush') stamp(a.id, x, z, BRUSH, drag.stroke);
      else if (a.place === 'tree') placeTree(a.id, x, z, drag.stroke);
      else placeSingle(a.id, x, z, drag.stroke);
    }
    drag.lx = g.x; drag.lz = g.z;
  }
  /* hedges: one segment per step along the stroke, turned to follow it */
  function placeSingleLine(id, x, z, ry) { addItem(mkItem(id, x, z, Math.random, ry), drag.stroke); }
  function endStroke() {
    if (!drag) return;
    const a = BY_ID[S.asset];
    if (!S.erase && a.place === 'line' && !drag.stroke.length) { const az = Math.atan2(camera.position.z - controls.target.z, camera.position.x - controls.target.x) + Math.PI / 2; placeSingleLine(a.id, drag.sx, drag.sz, az); }
    if (drag.stroke.length) hist.push({ a: 'add', items: drag.stroke });
    if (drag.del.length) hist.push({ a: 'del', items: drag.del });
    drag = null; changed();
  }
  cvs.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') { touches.add(e.pointerId); if (touches.size > 1) { endStroke(); return; } }
    if (e.button !== 0 || spaceDown) return;
    const g = groundAt(e); if (!g) return;
    cvs.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, lx: g.x, lz: g.z, sx: g.x, sz: g.z, stroke: [], del: [] };
    startTool(g); updateBrush(g);
  });
  cvs.addEventListener('pointermove', (e) => { const g = groundAt(e); updateBrush(g); if (drag && e.pointerId === drag.id && g) moveTool(g); });
  const up = (e) => { touches.delete(e.pointerId); if (drag && e.pointerId === drag.id) endStroke(); };
  cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
  cvs.addEventListener('pointerleave', () => { if (!drag) brush.visible = false; });
  cvs.addEventListener('contextmenu', (e) => e.preventDefault());

  const serialize = () => items.map(({ _L, ...o }) => o);
  const valid = (a) => (Array.isArray(a) ? a : []).filter((i) => i && BY_ID[i.a] && typeof i.x === 'number' && typeof i.z === 'number' && typeof i.r === 'number' && (BY_ID[i.a].place !== 'tree' || (i.h > 0 && i.cr > 0)));
  const sweep = (it) => 0.15 + ((it.x + 30) / 60) * 0.9;

  /* ---------- keyboard: undo, and Space to orbit with the left button ---------- */
  function onKeyDown(e) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
    if (e.code === 'Space' && !spaceDown && !(e.target.closest && e.target.closest('button,input'))) { spaceDown = true; controls.mouseButtons.LEFT = THREE.MOUSE.ROTATE; e.preventDefault(); }
  }
  function onKeyUp(e) { if (e.code === 'Space') { spaceDown = false; controls.mouseButtons.LEFT = null; } }
  addEventListener('keydown', onKeyDown); addEventListener('keyup', onKeyUp);

  /* ---------- thumbnails: each asset rendered alone into a corner of the canvas, then copied out ---------- */
  const studio = new THREE.Scene(), tPools = makePools(studio, 512), tcam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
  const tSun = new THREE.DirectionalLight(0xfffaf2, 2.4), tHemi = new THREE.HemisphereLight(0xffffff, 0xe6e2da, 1.5);
  tSun.castShadow = true; tSun.shadow.mapSize.set(1024, 1024); tSun.shadow.bias = -0.0004; tSun.shadow.normalBias = 0.02;
  const tFloor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.16 }));
  tFloor.receiveShadow = true; studio.add(tSun, tSun.target, tHemi, tFloor);
  const TILE = new THREE.Color('#ecebe6'), TH = 92, box = new THREE.Box3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Color();
  let thumbAt = 0.05;
  function renderThumbs() {
    const pr = renderer.getPixelRatio(), px = Math.round(TH * pr);
    if (cvs.width < px || cvs.height < px) return;
    const out = {}, c = document.createElement('canvas'); c.width = c.height = px; const ctx = c.getContext('2d');
    const size = renderer.getSize(new THREE.Vector2()), cc = renderer.getClearColor(_c).clone(), ca = renderer.getClearAlpha();
    /* thumbnails always show the summer look, so every asset stays recognisable */
    const seasonal = ['uSnow', 'uAut', 'uSpr', 'uWet'].map((k) => [k, U[k].value]);
    for (const [k] of seasonal) U[k].value = 0;
    studio.background = TILE;
    renderer.setScissorTest(true); renderer.setViewport(0, 0, TH, TH); renderer.setScissor(0, 0, TH, TH);
    ASSETS.forEach((a, i) => {
      const R = rng(1000 + i * 77), it = mkItem(a.id, 0, 0, () => 0.5, a.place === 'line' ? 0.5 : 0.6);
      it.s = (R() * 2e9) | 0; if (a.place === 'brush') it.r = a.r[1];
      for (const p of Object.values(tPools)) p.reset();
      box.makeEmpty();
      for (const p of build(it)) {
        tPools[p.p].add(p.e, p.c, 0, 0, -100, p.w);
        /* cards: half their width; tufts and trunks: their width here plus their top point below; stones and caps: their largest axis */
        const e = p.e, w0 = Math.hypot(e[0], e[1], e[2]), s = p.p === 'card' ? w0 * 0.42 : p.p === 'tuft' || p.p === 'trunk' ? w0 * 0.6 : Math.max(w0, Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
        _a.set(e[12], e[13], e[14]); box.expandByPoint(_b.copy(_a).addScalar(s)).expandByPoint(_b.copy(_a).addScalar(-s));
        if (p.p === 'tuft' || p.p === 'trunk') box.expandByPoint(_b.set(e[12] + e[4], e[13] + e[5], e[14] + e[6]));
      }
      for (const p of Object.values(tPools)) p.flush();
      box.min.y = Math.max(0, box.min.y);
      const ctr = box.getCenter(_a), rad = Math.max(0.4, box.getSize(_b).length() * 0.5);
      tcam.position.copy(ctr).addScaledVector(_b.set(1, 0.6, 1.3).normalize(), (rad / Math.sin((15 * Math.PI) / 180)) * 0.74);
      tcam.lookAt(ctr); tcam.near = rad * 0.1; tcam.far = rad * 20; tcam.updateProjectionMatrix();
      tSun.target.position.copy(ctr); tSun.position.copy(ctr).addScaledVector(_b.set(-0.5, 1, 0.6).normalize(), rad * 4);
      Object.assign(tSun.shadow.camera, { left: -rad * 1.5, right: rad * 1.5, top: rad * 1.5, bottom: -rad * 1.5, near: rad, far: rad * 8 }); tSun.shadow.camera.updateProjectionMatrix();
      renderer.render(studio, tcam);
      ctx.drawImage(cvs, 0, cvs.height - px, px, px, 0, 0, px, px); out[a.id] = c.toDataURL('image/png');
    });
    renderer.setScissorTest(false); renderer.setViewport(0, 0, size.x, size.y); renderer.setClearColor(cc, ca);
    for (const [k, v] of seasonal) U[k].value = v;
    store.setState({ thumbs: out });
  }

  /* ---------- store -> scene ---------- */
  const unsub = store.subscribe((s, prev) => {
    S = s;
    if (s.asset !== prev.asset || s.erase !== prev.erase) brush.visible = false;
  });

  /* ---------- start: a demo garden ---------- */
  function demo() {
    const R = rng(4), mix = [['bush', 1], ['rose', 0.6], ['lavender', 0.55], ['fern', 0.4], ['foxglove', 0.45], ['daisy', 0.5], ['wild', 0.6], ['grass', 0.6], ['tulip', 0.4], ['moss', 0.5], ['sunflower', 0.12], ['reeds', 0.2]];
    const tot = mix.reduce((a, b) => a + b[1], 0);
    const curve = new THREE.CatmullRomCurve3([[-15, 5], [-11, -1], [-4, -2.5], [0, 2], [3.5, 7.5], [9.5, 7], [12.5, 1], [10, -5]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    const steps = Math.ceil(curve.getLength() / 0.35);
    for (let i = 0; i <= steps; i++) {
      const p = curve.getPointAt(i / steps), rad = 1.5 + Math.sin(i * 0.21) * 0.4;
      for (let k = 0; k < 4; k++) {
        let w = R() * tot, j = 0; while (w > mix[j][1]) { w -= mix[j][1]; j++; }
        const an = R() * 6.283, d = Math.sqrt(R()) * rad, it = mkItem(mix[j][0], p.x + Math.cos(an) * d, p.z + Math.sin(an) * d, R);
        if (free(it.x, it.z, it.r, 0.72)) addItem(it);
      }
    }
    for (const [id, x, z] of [['oak', -6, 9], ['cedar', 4, -6], ['apple', -17, -5], ['pine', 17, 9], ['cherry', -1, -9.5], ['birch', -13, 12], ['willow', 14, -10], ['cypress', 7, 12.5], ['cypress', 9, 13.5]]) addItem(mkItem(id, x, z, R));
    for (const [id, x, z] of [['boulders', 6, 1.5], ['pebbles', -8, 2.5], ['log', 2, -12], ['mushroom', -4, 7.2], ['standing', -9.5, -6]]) addItem(mkItem(id, x, z, R));
    for (let i = 0; i < 6; i++) addItem(mkItem('hedge', -21 + i * 1.2, -12, R, 0));
  }
  const saved = loadJSON('fp-garden-v2');
  if (Array.isArray(saved) && saved.length) { items = valid(saved); rebuildAll(sweep); } else demo();
  hist = []; changed();

  function resize() { const w = view.clientWidth, h = view.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); weather.setPixelRatio(renderer.getPixelRatio()); }
  const ro = new ResizeObserver(resize); ro.observe(view); resize(); home();

  const clock = new THREE.Clock(), dir = new THREE.Vector3(); let windT = 0, lastExt = 0;
  /* the sun comes in from the camera's left, so crowns show a lit side and a shadow side */
  const SUN_AZ = (318 * Math.PI) / 180, SUN_EL = (38 * Math.PI) / 180;
  renderer.setAnimationLoop(() => {
    const raw = clock.getDelta(), dt = Math.min(raw, 0.05);
    U.uClock.value += dt; if (!RM) windT += dt; U.uTime.value = windT; U.uWind.value = RM ? 0 : 0.6 + env.wet * 0.5;
    setEnv(RM ? 1 : 1 - Math.exp(-Math.min(raw, 0.5) / 0.5));
    if (needRebuild) { rebuildAll(); needRebuild = false; }
    for (const p of Object.values(pools)) p.flush();
    if (fly) {
      const k = 1 - Math.exp(-dt / 0.12); camera.position.lerp(fly, k); controls.target.multiplyScalar(1 - k);
      if (camera.position.distanceTo(fly) < 0.02 && controls.target.length() < 0.01) { camera.position.copy(fly); controls.target.set(0, 0, 0); fly = null; }
    }
    controls.update();
    dir.set(Math.cos(SUN_EL) * Math.sin(SUN_AZ), Math.sin(SUN_EL), Math.cos(SUN_EL) * Math.cos(SUN_AZ));
    sun.target.position.copy(controls.target); sun.position.copy(controls.target).addScaledVector(dir, 110);
    const ext = Math.round(Math.min(70, Math.max(22, camera.position.distanceTo(controls.target) * 0.62)));
    if (ext !== lastExt) { lastExt = ext; Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext }); sun.shadow.camera.updateProjectionMatrix(); }
    const wx = RM ? 0 : 1;
    weather.update(dt, controls.target, { rain: env.wet * wx, snow: env.snow * wx, fall: Math.max(env.aut, env.spr * 0.6) * wx, petals: env.spr / Math.max(1e-3, env.aut + env.spr) });
    const season = S.season;
    critters.update(dt, spots, controls.target, {
      butterflies: { spring: 10, summer: 8, autumn: 4, monsoon: 0, winter: 0 }[season],
      flocks: season === 'monsoon' ? 1 : 2, robins: season === 'monsoon' ? 1 : 3,
    }, RM);
    if (thumbAt && U.uClock.value >= thumbAt) { thumbAt = 0; renderThumbs(); }
    renderer.render(scene, camera);
  });

  return {
    undo,
    clear() { if (!items.length) return false; hist.push({ a: 'del', items }); items = []; needRebuild = true; changed(); return true; },
    home: () => home(true),
    dispose() {
      renderer.setAnimationLoop(null); ro.disconnect(); unsub(); weather.dispose(); critters.dispose();
      removeEventListener('keydown', onKeyDown); removeEventListener('keyup', onKeyUp);
      for (const p of [...Object.values(pools), ...Object.values(tPools)]) p.dispose();
      controls.dispose(); renderer.dispose(); view.removeChild(cvs); clearTimeout(saveT);
    },
  };
}
