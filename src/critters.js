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

const WING = [[0, 0.02], [0.05, 0.17, 0.2, 0.17, 0.19, 0.04], [0.21, -0.04, 0.13, -0.15, 0.02, -0.07], [0, 0.02]];
const BIRD_WING = [[0, 0.07], [0.2, 0.08], [0.36, -0.02], [0.16, -0.03], [0, -0.06], [0, 0.07]];
const BF_COLS = ['#f2c14e', '#f6f2e8', '#e98a3e', '#86a6e6', '#d77fae'];

export function createCritters(scene) {
  const root = new THREE.Group(); scene.add(root);
  const geos = [], mats = [];
  const keep = (g, m) => { geos.push(g); mats.push(m); return new THREE.Mesh(g, m); };
  const wR = flat(WING), wL = flat(WING, true), bwR = flat(BIRD_WING), bwL = flat(BIRD_WING, true), ball = new THREE.SphereGeometry(1, 8, 6);
  const tail = flat([[0, 0], [0.07, -0.16], [-0.07, -0.16], [0, 0]]), beak = new THREE.ConeGeometry(0.022, 0.07, 5).rotateX(Math.PI / 2);
  geos.push(wR, wL, bwR, bwL, ball, tail, beak);
  const bodyMat = lam('#3b3330'); mats.push(bodyMat);

  /* butterflies */
  const flies = BF_COLS.concat(BF_COLS).map((col, i) => {
    const g = new THREE.Group(), m = lam(col); mats.push(m);
    const r = new THREE.Mesh(wR, m), l = new THREE.Mesh(wL, m), b = new THREE.Mesh(ball, bodyMat);
    b.scale.set(0.014, 0.014, 0.07); g.add(r, l, b); g.scale.setScalar(1.5); root.add(shadowy(g));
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
  flocks.forEach((f) => f.birds.forEach((b) => b.g.scale.setScalar(1.05)));
  /* robins on the ground */
  const robins = [0, 1, 2].map((i) => ({ ...mkBird('#7b5b45', '#6a4c3a', true), pos: new THREE.Vector3(i * 2, 0, 3), from: new THREE.Vector3(), to: new THREE.Vector3(), home: null, t: 1, wait: Math.random(), peck: 0, ph: i }));
  /* robins keep their wings folded back along the body */
  robins.forEach((b) => { b.g.scale.setScalar(1.3); b.r.rotation.set(0.1, 1.35, 0.2); b.l.rotation.set(0.1, -1.35, -0.2); b.r.scale.setScalar(0.55); b.l.scale.setScalar(0.55); });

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
        if (!f.tgt || (f.rest <= 0 && f.pos.distanceTo(f.tgt) < 0.12)) {
          const s = spots.length ? spots[(Math.random() * spots.length) | 0] : null;
          f.tgt = s ? new THREE.Vector3(s.x + (Math.random() - 0.5) * 0.3, s.y, s.z + (Math.random() - 0.5) * 0.3) : new THREE.Vector3(centre.x + (Math.random() - 0.5) * 16, 0.8 + Math.random(), centre.z + (Math.random() - 0.5) * 16);
          f.rest = 1.5 + Math.random() * 3.5;
        }
        const dist = f.pos.distanceTo(f.tgt);
        let flap;
        if (dist < 0.12) { f.rest -= dt; f.vel.multiplyScalar(0.8); flap = 0.15 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.4 + f.ph)); }
        else {
          d.subVectors(f.tgt, f.pos).normalize().multiplyScalar(1.5 * Math.min(1, dist / 0.8));
          v.set(Math.sin(t * 1.7 + f.ph), Math.sin(t * 2.3 + f.ph) * 0.5, Math.cos(t * 1.3 + f.ph)).multiplyScalar(Math.min(0.9, dist));
          f.vel.lerp(d.add(v), Math.min(1, dt * 3));
          f.pos.addScaledVector(f.vel, dt);
          flap = -0.25 + 1.4 * (0.5 + 0.5 * Math.sin(t * 24 + f.ph));
        }
        f.g.position.copy(f.pos); f.g.position.y += Math.sin(t * 9 + f.ph) * 0.03;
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
