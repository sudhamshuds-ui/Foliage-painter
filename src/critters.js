/* Wildlife: butterflies that drift between flowering plants and rest on them, small flocks of birds
   that circle and glide over the garden, and robins that hop and peck on the ground. */
import * as THREE from 'three';

const lam = (c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide, flatShading: true });
/* a flat shape drawn in XY with +y forward, laid flat so forward is +z */
const flat = (pts, mirror) => {
  const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) pts[i].length === 2 ? s.lineTo(...pts[i]) : s.bezierCurveTo(...pts[i]);
  const g = new THREE.ShapeGeometry(s, 6).rotateX(Math.PI / 2);
  return mirror ? g.scale(-1, 1, 1) : g;
};
const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) m.castShadow = true; }); return o; };

const BIRD_WING = [[0, 0.07], [0.2, 0.08], [0.36, -0.02], [0.16, -0.03], [0, -0.06], [0, 0.07]];
/* butterfly species: wing base, the colour near the body, margin, and which markings */
const SPECIES = [
  { base: '#f3d25c', root: '#e9c03e', edge: '#c99a2a', mark: 'brim' },
  { base: '#f7f4ea', root: '#e4e2d8', edge: '#2e2b2a', mark: 'white' },
  { base: '#eb8a33', root: '#d8661f', edge: '#2a201c', mark: 'monarch' },
  { base: '#8cb0ec', root: '#5f86d4', edge: '#3d3f4c', mark: 'blue' },
  { base: '#c9576c', root: '#9f3a4e', edge: '#4a2a30', mark: 'eye' },
];
/* one right wing (fore and hind) painted on a canvas: x runs out from the body, y from head to tail */
function wingTexture(sp) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const fore = new Path2D(), hind = new Path2D();
  fore.moveTo(6, 96); fore.bezierCurveTo(40, 40, 150, 6, 244, 18); fore.bezierCurveTo(250, 60, 226, 112, 196, 134); fore.bezierCurveTo(140, 142, 60, 136, 6, 132); fore.closePath();
  hind.moveTo(6, 128); hind.bezierCurveTo(80, 124, 178, 140, 186, 176); hind.bezierCurveTo(190, 214, 150, 246, 96, 248); hind.bezierCurveTo(48, 248, 18, 214, 6, 176); hind.closePath();
  for (const [path, k] of [[hind, 0.92], [fore, 1]]) {
    g.save(); g.clip(path);
    const gr = g.createRadialGradient(0, 130, 10, 0, 130, 230); gr.addColorStop(0, sp.root); gr.addColorStop(0.55, sp.base); gr.addColorStop(1, sp.base);
    g.fillStyle = gr; g.fillRect(0, 0, S, S); g.globalAlpha = 1 - k; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalAlpha = 1;
    /* veins from the body out to the edge */
    g.strokeStyle = sp.mark === 'monarch' ? 'rgba(30,22,18,0.85)' : 'rgba(40,32,28,0.22)'; g.lineWidth = sp.mark === 'monarch' ? 5 : 2;
    for (let i = 0; i < 7; i++) { const a = (path === fore ? -0.75 : 0.05) + i * (path === fore ? 0.16 : 0.18); g.beginPath(); g.moveTo(6, 130); g.quadraticCurveTo(110 * Math.cos(a) + 6, 130 + 110 * Math.sin(a) * 0.9, 260 * Math.cos(a) + 6, 130 + 260 * Math.sin(a)); g.stroke(); }
    /* the margin, and markings */
    g.strokeStyle = sp.edge; g.lineWidth = sp.mark === 'brim' ? 6 : sp.mark === 'white' ? 0 : 26; if (g.lineWidth) g.stroke(path);
    g.fillStyle = '#fff';
    if (sp.mark === 'monarch') for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(path === fore ? 120 + i * 14 : 60 + i * 13, path === fore ? 22 + i * 2 + (i > 6 ? 30 * (i - 6) : 0) : 236 - i * 8, 3.4, 0, 7); g.fill(); }
    if (sp.mark === 'blue') { g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 5; g.stroke(path); }
    if (sp.mark === 'white' && path === fore) { g.fillStyle = sp.edge; g.beginPath(); g.ellipse(236, 34, 44, 34, -0.4, 0, 7); g.fill(); g.beginPath(); g.arc(150, 92, 11, 0, 7); g.fill(); }
    if (sp.mark === 'brim') { g.fillStyle = '#e3772c'; g.beginPath(); g.arc(path === fore ? 132 : 112, path === fore ? 80 : 190, 7, 0, 7); g.fill(); }
    if (sp.mark === 'eye') { const [ex, ey, r] = path === fore ? [190, 50, 26] : [120, 206, 24];
      for (const [rr, col] of [[1, '#2a1c22'], [0.78, '#e9c95a'], [0.55, '#5d86c8'], [0.3, '#16121a']]) { g.fillStyle = col; g.beginPath(); g.arc(ex, ey, r * rr, 0, 7); g.fill(); } }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function createCritters(scene) {
  const root = new THREE.Group(); scene.add(root);
  const geos = [], mats = [];
  const keep = (g, m) => { geos.push(g); mats.push(m); return new THREE.Mesh(g, m); };
  const bwR = flat(BIRD_WING), bwL = flat(BIRD_WING, true), ball = new THREE.SphereGeometry(1, 8, 6);
  const tail = flat([[0, 0], [0.07, -0.16], [-0.07, -0.16], [0, 0]]), beak = new THREE.ConeGeometry(0.022, 0.07, 5).rotateX(Math.PI / 2);
  geos.push(bwR, bwL, ball, tail, beak);
  const bodyMat = lam('#3b3330'); mats.push(bodyMat);

  /* butterflies: painted wings on a flat quad hinged at the body, a slim body and a small head; about 20 cm across */
  const wingGeo = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2).translate(0.5, 0, 0.02);
  geos.push(wingGeo);
  const flies = SPECIES.concat(SPECIES).map((sp, i) => {
    if (!sp.mat) {
      sp.tex = wingTexture(sp);
      sp.mat = new THREE.MeshLambertMaterial({ map: sp.tex, alphaTest: 0.5, side: THREE.DoubleSide });
      sp.depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: sp.tex, alphaTest: 0.5 });
      mats.push(sp.mat, sp.depth); geos.push(sp.tex);
    }
    const g = new THREE.Group(), r = new THREE.Mesh(wingGeo, sp.mat), l = new THREE.Mesh(wingGeo, sp.mat);
    l.scale.x = -1; r.customDepthMaterial = l.customDepthMaterial = sp.depth;
    const b = new THREE.Mesh(ball, bodyMat), h = new THREE.Mesh(ball, bodyMat);
    b.scale.set(0.07, 0.07, 0.42); b.position.z = -0.08; h.scale.setScalar(0.085); h.position.z = 0.4;
    g.add(r, l, b, h); g.scale.setScalar(0.1); root.add(shadowy(g));
    return { g, r, l, pos: new THREE.Vector3((Math.random() - 0.5) * 20, 1, (Math.random() - 0.5) * 20), vel: new THREE.Vector3(), tgt: null, rest: 0, ph: i * 1.7 };
  });
  /* flying birds, in two flocks of three */
  const mkBird = (body, wing, robin) => {
    const g = new THREE.Group(), bm = lam(body), wm = lam(wing), hm = lam(robin ? '#6d5040' : body); mats.push(bm, wm, hm);
    const b = new THREE.Mesh(ball, bm); b.scale.set(0.085, 0.075, 0.19);
    const h = new THREE.Mesh(ball, hm); h.scale.setScalar(0.062); h.position.set(0, 0.05, 0.16);
    const k = keep(beak, lam('#d99a3a')); k.position.set(0, 0.045, 0.24);
    const t = new THREE.Mesh(tail, wm); t.position.set(0, 0.01, -0.14);
    const r = new THREE.Mesh(bwR, wm), l = new THREE.Mesh(bwL, wm); r.position.y = l.position.y = 0.03;
    g.add(b, h, k, t, r, l);
    if (robin) { const br = keep(ball, lam('#d8693a')); br.scale.set(0.07, 0.06, 0.1); br.position.set(0, -0.01, 0.09); g.add(br); }
    root.add(shadowy(g));
    return { g, r, l, head: h };
  };
  const flocks = [0, 1].map((f) => ({ rad: 14 + f * 9, h: 10 + f * 3, w: f ? -0.3 : 0.24, ph: f * 2,
    birds: [0, 1, 2].map((i) => ({ ...mkBird(f ? '#6a7280' : '#5d6675', f ? '#7c8492' : '#6f7787'), off: new THREE.Vector3((i - 1) * 0.9, (i % 2) * 0.4, -Math.abs(i - 1) * 1.1), ph: i * 0.7 + f })) }));
  flocks.forEach((f) => f.birds.forEach((b) => b.g.scale.setScalar(0.75)));
  /* robins on the ground */
  const robins = [0, 1, 2].map((i) => ({ ...mkBird('#7b5b45', '#6a4c3a', true), pos: new THREE.Vector3(i * 2, 0, 3), from: new THREE.Vector3(), to: new THREE.Vector3(), home: null, t: 1, wait: Math.random(), peck: 0, ph: i }));
  /* robins keep their wings folded back along the body */
  robins.forEach((b) => { b.g.scale.setScalar(0.75); b.r.rotation.set(0.1, 1.35, 0.2); b.l.rotation.set(0.1, -1.35, -0.2); b.r.scale.setScalar(0.55); b.l.scale.setScalar(0.55); });

  let clock = 0;
  const v = new THREE.Vector3(), d = new THREE.Vector3();
  return {
    /* spots: flowering plants as {x, y, z}; counts says how many of each are out in this season */
    update(dt, spots, centre, counts, still) {
      if (!still) clock += dt;
      const t = clock;
      flies.forEach((f, i) => {
        f.g.visible = i < counts.butterflies;
        if (!f.g.visible || still) return;
        if (!f.tgt || (f.rest <= 0 && f.pos.distanceTo(f.tgt) < 0.06)) {
          const s = spots.length ? spots[(Math.random() * spots.length) | 0] : null;
          f.tgt = s ? new THREE.Vector3(s.x + (Math.random() - 0.5) * 0.3, s.y, s.z + (Math.random() - 0.5) * 0.3) : new THREE.Vector3(centre.x + (Math.random() - 0.5) * 16, 0.8 + Math.random(), centre.z + (Math.random() - 0.5) * 16);
          f.rest = 1.5 + Math.random() * 3.5;
        }
        const dist = f.pos.distanceTo(f.tgt);
        let flap;
        if (dist < 0.06) { f.rest -= dt; f.vel.multiplyScalar(0.8); flap = 0.15 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.4 + f.ph)); }
        else {
          d.subVectors(f.tgt, f.pos).normalize().multiplyScalar(1.1 * Math.min(1, dist / 0.6));
          v.set(Math.sin(t * 1.7 + f.ph), Math.sin(t * 2.3 + f.ph) * 0.5, Math.cos(t * 1.3 + f.ph)).multiplyScalar(Math.min(0.6, dist));
          f.vel.lerp(d.add(v), Math.min(1, dt * 3));
          f.pos.addScaledVector(f.vel, dt);
          flap = -0.25 + 1.4 * (0.5 + 0.5 * Math.sin(t * 24 + f.ph));
        }
        f.g.position.copy(f.pos); f.g.position.y += dist < 0.06 ? 0 : Math.sin(t * 9 + f.ph) * 0.025;
        if (f.vel.lengthSq() > 0.01) f.g.rotation.y = Math.atan2(f.vel.x, f.vel.z);
        f.r.rotation.z = flap; f.l.rotation.z = -flap;
      });
      flocks.forEach((fl, fi) => fl.birds.forEach((b) => {
        b.g.visible = fi < counts.flocks;
        if (!b.g.visible) return;
        const th = t * fl.w + fl.ph, cx = Math.cos(th) * fl.rad, cz = Math.sin(th) * fl.rad, dir = Math.sign(fl.w);
        const hx = -Math.sin(th) * dir, hz = Math.cos(th) * dir, yaw = Math.atan2(hx, hz);
        b.g.position.set(centre.x + cx + hz * b.off.x + hx * b.off.z, fl.h + b.off.y + Math.sin(th * 2 + fl.ph) * 1.2, centre.z + cz - hx * b.off.x + hz * b.off.z);
        b.g.rotation.set(0, yaw, -dir * 0.28);
        const cyc = (t + b.ph) % 3, a = still ? 0.1 : cyc < 1.3 ? 0.2 + 0.85 * Math.sin(t * 15 + b.ph) : 0.08;
        b.r.rotation.z = a; b.l.rotation.z = -a;
      }));
      robins.forEach((b, i) => {
        b.g.visible = i < counts.robins;
        if (!b.g.visible) return;
        if (!b.home || !spots.length !== !b.spotted) {
          const s = spots.length ? spots[(i * 7919) % spots.length] : { x: centre.x + i * 1.5, z: centre.z + 2 };
          b.home = new THREE.Vector3(s.x + 0.7, 0, s.z + 0.7); b.pos.copy(b.home); b.spotted = !!spots.length;
        }
        if (still) { b.g.position.copy(b.pos); return; }
        if (b.t < 1) {
          b.t = Math.min(1, b.t + dt / 0.22);
          b.pos.lerpVectors(b.from, b.to, b.t); b.pos.y = Math.sin(b.t * Math.PI) * 0.09;
        } else if ((b.wait -= dt) <= 0) {
          if (Math.random() < 0.35) { b.peck = 0.3; b.wait = 0.4 + Math.random() * 0.6; }
          else {
            const an = Math.random() * 6.283, step = 0.18 + Math.random() * 0.25;
            b.from.copy(b.pos); b.to.set(b.pos.x + Math.cos(an) * step, 0, b.pos.z + Math.sin(an) * step);
            if (b.to.distanceTo(b.home) > 1.6) b.to.lerp(b.home, 0.5);
            b.g.rotation.y = Math.atan2(b.to.x - b.from.x, b.to.z - b.from.z); b.t = 0; b.wait = 0.25 + Math.random() * 1.2;
          }
        }
        b.peck = Math.max(0, b.peck - dt);
        b.g.rotation.x = b.peck > 0 ? Math.sin((b.peck / 0.3) * Math.PI) * 0.6 : 0;
        b.g.position.set(b.pos.x, b.pos.y + 0.075 * 1.3, b.pos.z);
      });
    },
    dispose() { scene.remove(root); geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); },
  };
}
