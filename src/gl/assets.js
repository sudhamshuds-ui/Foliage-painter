/* Builders: turn a placed item into parts (pool, matrix, colour, tile+kind). Seeded, so an item stores
   only its asset id, position, size and seed, and rebuilds the same plant every time. */
import * as THREE from 'three';
import { BY_ID, ROCK } from '../data.js';
import { rng, pick, jc } from './util.js';
import { TL } from './atlas.js';
import { K } from './materials.js';

const UP = new THREE.Vector3(0, 1, 0), _Z = new THREE.Vector3(0, 0, 1), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _u = new THREE.Vector3(), _n = new THREE.Vector3(), _w = new THREE.Vector3();
const qy = (a) => _q.setFromAxisAngle(UP, a), qe = (x, y, z) => _q.setFromEuler(_e.set(x, y, z));
const ball = (R, o) => { do o.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1); while (o.lengthSq() > 1); return o; };

function P(L, pool, x, y, z, sx, sy, sz, q, col, k = 1, w = 0) {
  L.push({ p: pool, e: _m.compose(_p.set(x, y, z), q, _s.set(sx, sy, sz)).toArray(new Float32Array(16)), c: [col.r * k, col.g * k, col.b * k], w });
}
/* a card of width sx and height sy; its lighting normal n rides in the instance rotation */
function card(L, pool, x, y, z, sx, sy, n, col, k, w = 0) { _q.setFromUnitVectors(_Z, n); P(L, pool, x, y, z, sx, sy, sx, _q, col, k, w); }
function branch(L, ax, ay, az, bx, by, bz, rad, col) { _v.set(bx - ax, by - ay, bz - az); const len = _v.length(); _q.setFromUnitVectors(UP, _v.normalize()); P(L, 'trunk', ax, ay, az, rad, len, rad, _q, col); }
/* fill an ellipsoid with cards, most near the skin; normals come from the ellipsoid, pulled toward a
   parent centre (pc, weight pw) so clumps shade as one crown */
function dome(R, L, cx, cy, cz, rx, ry, rz, n, size, colFn, k0, o = {}) {
  for (let i = 0; i < n; i++) {
    ball(R, _u); if (_u.lengthSq() < 0.01) _u.set(0, 1, 0);
    const d = Math.pow(Math.min(1, _u.length()), 0.45); _u.normalize();
    if (o.floor != null && _u.y < o.floor) _u.y = o.floor + (o.floor - _u.y) * 0.2;
    _u.normalize();
    const px = cx + _u.x * rx * d, py = cy + _u.y * ry * d, pz = cz + _u.z * rz * d;
    _n.set(_u.x / rx, _u.y / ry, _u.z / rz).normalize();
    if (o.pc) { _w.set(px - o.pc.x, (py - o.pc.y) * (o.py || 1), pz - o.pc.z).normalize(); _n.lerp(_w, o.pw).normalize(); }
    const k = k0 * (0.66 + 0.34 * d) * (0.9 + 0.18 * (_n.y * 0.5 + 0.5)), s = size * (0.72 + R() * 0.56);
    card(L, 'card', px, py, pz, s, s, _n, colFn(), k + (R() - 0.5) * 0.08, typeof o.w === 'function' ? o.w() : o.w || 0);
  }
}
/* flowers scattered over the top of a mound */
function heads(R, L, it, n, rad, y0, y1, size, cols, w, pool = 'card') {
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, d = Math.sqrt(R()) * rad, y = y0 + (1 - d / rad) * (y1 - y0);
    _n.set(Math.cos(a) * d / rad, 1.4, Math.sin(a) * d / rad).normalize();
    const s = size * (0.8 + R() * 0.4);
    card(L, pool, it.x + Math.cos(a) * d, y, it.z + Math.sin(a) * d, s, s, _n, jc(R, pick(R, cols)), 1.02 + R() * 0.12, w);
  }
}
const leafC = (R, a, v = 0.7) => () => jc(R, pick(R, a.leaf), v);

/* round crowns: clumps of cards around a trunk, branches reaching into each clump */
function roundTree(R, it, L, a, o = {}) {
  const H = it.h, cw = it.cr, x = it.x, z = it.z, tc = jc(R, a.bark, 0.5), tr = (o.tr || 1) * (0.04 + H * 0.014), cs = Math.max(0.42, cw * 0.3) * (o.cs || 1);
  const th = Math.max(H * 0.3, H - cw * 1.5), cy = th + cw * 0.72, pc = { x, y: cy, z };
  P(L, 'trunk', x, 0, z, tr, th + cw * 0.3, tr, qy(R() * 6), tc);
  const lc = o.lc || leafC(R, a), nc = Math.round((7 + cw * 3.2) * (o.nc || 1));
  for (let i = 0; i < nc; i++) {
    ball(R, _u); if (_u.lengthSq() < 0.01) _u.set(1, 0, 0);
    _u.normalize().multiplyScalar(0.35 + 0.55 * R()); if (_u.y < -0.35) _u.y *= 0.4;
    const cx = x + _u.x * cw, cY = cy + _u.y * cw * 0.8 * (o.fy || 1), cz = z + _u.z * cw, cr = cw * (0.36 + R() * 0.16), lit = 0.68 + 0.22 * (_u.y + 0.5);
    branch(L, x, th * (0.7 + R() * 0.35), z, cx, cY - cr * 0.3, cz, tr * 0.4, tc);
    dome(R, L, cx, cY, cz, cr, cr * 0.82, cr, Math.round((16 + cr * cr * 9) * (o.dn || 1)), cs, lc, lit, { pc, pw: 0.45, py: 1.2, w: o.w });
  }
  return { cy, cw, cs };
}
/* stacked layers for cedars and pines */
function layeredTree(R, it, L, a, tier, w) {
  const H = it.h, cw = it.cr, x = it.x, z = it.z, tc = jc(R, a.bark, 0.5), tr = 0.04 + H * 0.014, cs = Math.max(0.42, cw * 0.3);
  const y0 = H * (tier ? 0.3 : 0.24), nlv = tier ? 4 + Math.min(3, (H / 4) | 0) : 6 + Math.min(5, (H / 2.5) | 0), pc = { x, y: H * 0.55, z };
  P(L, 'trunk', x, 0, z, tr, H * 0.93, tr, qy(R() * 6), tc);
  for (let i = 0; i < nlv; i++) {
    const t = i / (nlv - 1), ly = y0 + (H * 0.97 - y0) * t, lr = tier ? cw * (1 - t * 0.72) + 0.25 : cw * Math.pow(1 - t, 0.9) + 0.2, rot = R() * 6;
    if (tier) for (let b = 0; b < 4; b++) { const an = rot + b * 1.57; branch(L, x, ly - 0.35, z, x + Math.cos(an) * lr * 0.7, ly, z + Math.sin(an) * lr * 0.7, tr * 0.35, tc); }
    dome(R, L, x, ly, z, lr, tier ? 0.34 + lr * 0.18 : 0.4 + lr * 0.22, lr, Math.round((tier ? 28 : 26) + lr * lr * (tier ? 18 : 20)), Math.max(0.42, cs * (tier ? 1.1 : 1.05)), leafC(R, a), (tier ? 0.68 : 0.8) + 0.3 * t, { pc, pw: 0.35, py: 0.6, w });
  }
}

const B = {
  oak(R, it, L, a) { roundTree(R, it, L, a); },
  apple(R, it, L, a) {
    const { cy, cw, cs } = roundTree(R, it, L, a, { nc: 0.9 });
    for (let i = 0, n = Math.round(18 + cw * 10); i < n; i++) {
      ball(R, _u); if (_u.lengthSq() < 0.01) _u.set(0, 1, 0); _u.normalize(); if (_u.y < -0.3) _u.y = -_u.y * 0.5; _u.normalize();
      const d = cw * (0.85 + R() * 0.3), s = cs * (0.4 + R() * 0.2);
      card(L, 'card', it.x + _u.x * d, cy + _u.y * d * 0.8, it.z + _u.z * d, s, s, _u, jc(R, pick(R, a.acc)), 1.05, K.bloom + TL.blossom);
    }
  },
  cherry(R, it, L, a) { roundTree(R, it, L, a, { fy: 0.8, nc: 1.1, w: () => (R() < 0.35 ? TL.blossom : 0) }); },
  birch(R, it, L, a) { roundTree(R, it, L, a, { nc: 0.85, cs: 0.8, dn: 0.75, tr: 0.85 }); },
  willow(R, it, L, a) {
    const H = it.h, cw = it.cr, x = it.x, z = it.z, tc = jc(R, a.bark, 0.5), tr = 0.06 + H * 0.016, th = H * 0.5, lean = (R() - 0.5) * 0.3;
    const tx = x + Math.sin(lean) * th * 0.3, cy = H * 0.72, pc = { x: tx, y: cy, z };
    branch(L, x, 0, z, tx, th, z, tr, tc);
    const lc = leafC(R, a), cs = Math.max(0.42, cw * 0.26);
    for (let i = 0; i < 7; i++) { const an = R() * 6.283, d = cw * (0.4 + R() * 0.4); branch(L, tx, th, z, tx + Math.cos(an) * d, cy + R() * cw * 0.3, z + Math.sin(an) * d, tr * 0.45, tc); }
    dome(R, L, tx, cy, z, cw * 0.85, cw * 0.55, cw * 0.85, Math.round(60 + cw * cw * 14), cs, lc, 0.85, { pc, pw: 0.3, floor: -0.2 });
    for (let i = 0, n = Math.round(34 + cw * 16); i < n; i++) {
      const an = R() * 6.283, d = cw * (0.35 + Math.sqrt(R()) * 0.6), ay = cy + cw * 0.5 * (1 - (d / cw) ** 2) - 0.1, len = Math.max(0.6, ay - (0.25 + R() * 1.3));
      _n.set(Math.cos(an), 0.35, Math.sin(an)).normalize();
      card(L, 'tuft', tx + Math.cos(an) * d, ay - len, z + Math.sin(an) * d, cs * (0.9 + R() * 0.5), len, _n, lc(), 0.85 + R() * 0.2, K.leaf + TL.strand);
    }
  },
  cedar(R, it, L, a) { layeredTree(R, it, L, a, true, K.ever); },
  pine(R, it, L, a) { layeredTree(R, it, L, a, false, () => (R() < 0.5 ? K.ever + TL.needle : K.ever)); },
  cypress(R, it, L, a) {
    const H = it.h, x = it.x, z = it.z, rw = Math.max(0.55, H * a.cw), tc = jc(R, a.bark, 0.5), pc = { x, y: H * 0.5, z };
    P(L, 'trunk', x, 0, z, 0.06 + H * 0.01, H * 0.4, 0.06 + H * 0.01, qy(R() * 6), tc);
    dome(R, L, x, H * 0.52, z, rw, H * 0.46, rw, Math.round(90 + H * 22), 0.5, leafC(R, a), 0.82, { pc, pw: 0.25, py: 0.35, w: () => (R() < 0.4 ? K.ever + TL.needle : K.ever) });
    dome(R, L, x, H * 0.88, z, rw * 0.55, H * 0.14, rw * 0.55, 18, 0.42, leafC(R, a), 0.95, { pc, pw: 0.25, py: 0.35, w: K.ever });
  },

  bush(R, it, L, a) {
    const r = it.r, col = pick(R, a.leaf), c = () => jc(R, col, 0.5), n = Math.round(34 + r * 50), lumps = 1 + ((R() * 2) | 0), pc = { x: it.x, y: r * 0.75, z: it.z };
    for (let i = 0; i < lumps; i++) { const an = R() * 6.283, d = i ? r * 0.35 : 0, rr = r * (i ? 0.7 : 1); dome(R, L, it.x + Math.cos(an) * d, rr * 0.8, it.z + Math.sin(an) * d, rr, rr * 0.85, rr, Math.round(n / (i ? 2 : 1)), r * 0.62, c, 0.95, { floor: -0.45, pc, pw: 0.4 }); }
  },
  hedge(R, it, L, a) {
    const len = 1.35, hw = 0.38, hh = 0.95, ca = Math.cos(it.ry), sa = Math.sin(it.ry), col = pick(R, a.leaf);
    for (let i = 0; i < 120; i++) {
      _u.set(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1);
      const ax = Math.abs(_u.x) > Math.abs(_u.y) ? (Math.abs(_u.x) > Math.abs(_u.z) ? 0 : 2) : Math.abs(_u.y) > Math.abs(_u.z) ? 1 : 2;
      if (ax !== 0 || R() < 0.15) _u.setComponent(ax, Math.sign(_u.getComponent(ax)) * (0.85 + R() * 0.2));
      if (_u.y < -0.6) _u.y = -_u.y * 0.5;
      const lx = _u.x * len * 0.5, ly = hh * 0.5 + _u.y * hh * 0.5, lz = _u.z * hw;
      _n.set(Math.pow(_u.x, 5) * 0.3, Math.pow(Math.max(0, _u.y), 3) + 0.15, Math.pow(_u.z, 3)).normalize();
      _n.set(_n.x * ca - _n.z * sa, _n.y, _n.x * sa + _n.z * ca);
      const s = 0.34 * (0.8 + R() * 0.4);
      card(L, 'card', it.x + lx * ca - lz * sa, ly, it.z + lx * sa + lz * ca, s, s, _n, jc(R, col, 0.5), 0.78 + 0.25 * (_u.y * 0.5 + 0.5), K.ever);
    }
  },
  rose(R, it, L, a) {
    const r = it.r; B.bush(R, it, L, a);
    heads(R, L, it, 7 + ((R() * 5) | 0), r * 0.75, r * 0.9, r * 1.45, r * 0.26, [pick(R, a.acc)], K.bloom + TL.rose);
  },
  lavender(R, it, L, a) {
    const r = it.r, col = pick(R, a.acc);
    dome(R, L, it.x, r * 0.3, it.z, r * 0.85, r * 0.45, r * 0.85, 12, r * 0.5, leafC(R, a), 0.9, { floor: -0.2, w: K.bloom });
    for (let i = 0, n = 9 + ((R() * 6) | 0); i < n; i++) {
      const an = R() * 6.283, d = Math.sqrt(R()) * r * 0.55; _n.set(Math.cos(an) * 0.5, 1, Math.sin(an) * 0.5).normalize();
      card(L, 'tuft', it.x + Math.cos(an) * d, r * 0.15, it.z + Math.sin(an) * d, r * 0.4, r * (1.6 + R() * 0.7), _n, jc(R, col, 0.6), 1 + R() * 0.1, K.bloom + TL.spike);
    }
  },
  fern(R, it, L, a) {
    const r = it.r, col = pick(R, a.leaf);
    for (let i = 0, n = 5 + ((R() * 4) | 0); i < n; i++) {
      const an = R() * 6.283, d = R() * r * 0.25; _n.set(Math.cos(an) * 0.6, 1, Math.sin(an) * 0.6).normalize();
      card(L, 'tuft', it.x + Math.cos(an) * d, 0, it.z + Math.sin(an) * d, r * (1.4 + R() * 0.4), r * (1.15 + R() * 0.35), _n, jc(R, col, 0.5), 0.92 + R() * 0.16, K.grass + TL.fern);
    }
  },

  foxglove(R, it, L, a) {
    const r = it.r;
    dome(R, L, it.x, r * 0.45, it.z, r * 0.9, r * 0.6, r * 0.9, Math.round(12 + r * 26), r * 0.6, leafC(R, a), 0.82, { floor: -0.3, w: K.bloom });
    const sc = pick(R, a.acc);
    for (let i = 0, k = R() < 0.4 ? 2 : 1; i < k; i++) {
      _n.set((R() - 0.5) * 0.6, 1, (R() - 0.5) * 0.6).normalize();
      card(L, 'tuft', it.x + (R() - 0.5) * r * 0.6, r * 0.3, it.z + (R() - 0.5) * r * 0.6, r * 1.5, r * (3.6 + R() * 2.2), _n, jc(R, sc), 1 + R() * 0.12, K.bloom + TL.spike);
    }
  },
  sunflower(R, it, L, a) {
    for (let i = 0, n = 1 + ((R() * 3) | 0); i < n; i++) {
      const an = R() * 6.283, d = i ? it.r * 0.5 : 0, x = it.x + Math.cos(an) * d, z = it.z + Math.sin(an) * d, h = 1.5 + R() * 0.8;
      _n.set(Math.cos(an) * 0.3, 1, Math.sin(an) * 0.3).normalize();
      card(L, 'tuft', x, 0, z, 0.55 + R() * 0.15, h, _n, jc(R, pick(R, a.leaf)), 0.95, K.bloom + TL.stalk);
      _n.set(0.2, 0.5, 1).normalize();
      const hd = 0.3 + R() * 0.08; card(L, 'card', x, h * 0.97, z, hd, hd, _n, jc(R, pick(R, a.acc), 0.4), 1.08, K.bloom + TL.sunhead);
    }
  },
  tulip(R, it, L, a) {
    const col = pick(R, a.acc);
    for (let i = 0, n = 5 + ((R() * 5) | 0); i < n; i++) {
      const an = R() * 6.283, d = Math.sqrt(R()) * it.r * 0.6, x = it.x + Math.cos(an) * d, z = it.z + Math.sin(an) * d, h = 0.36 + R() * 0.16;
      _n.set(Math.cos(an) * 0.4, 1, Math.sin(an) * 0.4).normalize();
      card(L, 'tuft', x, 0, z, 0.24, h, _n, jc(R, pick(R, a.leaf)), 0.95, K.bloom + TL.stalk);
      const cs = 0.11 + R() * 0.02; card(L, 'card', x, h * 0.98, z, cs, cs, _n, jc(R, col, 0.4), 1.06, K.bloom + TL.tulip);
    }
  },
  daisy(R, it, L, a) {
    const r = it.r;
    dome(R, L, it.x, r * 0.28, it.z, r, r * 0.42, r, Math.round(14 + r * 30), r * 0.55, leafC(R, a), 0.88, { floor: -0.25, w: K.bloom });
    heads(R, L, it, 12 + ((R() * 8) | 0), r * 0.85, r * 0.45, r * 0.72, r * 0.26, a.acc, K.bloom + TL.daisy);
  },
  wild(R, it, L, a) {
    const r = it.r;
    dome(R, L, it.x, r * 0.15, it.z, r * 1.1, r * 0.38, r * 1.1, Math.round(16 + r * 34), r * 0.6, leafC(R, a), 0.92, { floor: -0.1, w: K.bloom });
    heads(R, L, it, 10 + ((R() * 6) | 0), r * 0.9, r * 0.38, r * 0.55, r * 0.22, a.acc, K.bloom + TL.blossom);
    heads(R, L, it, 3 + ((R() * 3) | 0), r * 0.8, r * 0.38, r * 0.5, r * 0.2, a.acc.slice(-1), K.bloom + TL.daisy);
  },

  grass(R, it, L, a) {
    const r = it.r, gc = pick(R, a.leaf);
    for (let i = 0, n = 3 + ((R() * 3) | 0); i < n; i++) {
      const an = R() * 6.283, d = Math.sqrt(R()) * r * 0.45; _n.set(Math.cos(an) * (d / r + 0.3), 1.1, Math.sin(an) * (d / r + 0.3)).normalize();
      card(L, 'tuft', it.x + Math.cos(an) * d, 0, it.z + Math.sin(an) * d, r * (1.1 + R() * 0.5), r * 1.15 * (0.8 + R() * 0.4), _n, jc(R, gc), 0.95 + R() * 0.15, K.grass + TL.grass);
    }
  },
  reeds(R, it, L, a) {
    const r = it.r, gc = pick(R, a.leaf);
    for (let i = 0, n = 3 + ((R() * 3) | 0); i < n; i++) {
      const an = R() * 6.283, d = Math.sqrt(R()) * r * 0.4; _n.set(Math.cos(an) * 0.5, 1, Math.sin(an) * 0.5).normalize();
      card(L, 'tuft', it.x + Math.cos(an) * d, 0, it.z + Math.sin(an) * d, r * (1 + R() * 0.4), r * (1.7 + R() * 0.6), _n, jc(R, gc), 0.95 + R() * 0.15, K.grass + TL.reed);
    }
  },
  moss(R, it, L, a) {
    const r = it.r, gc = pick(R, a.leaf);
    dome(R, L, it.x, r * 0.12, it.z, r * 1.1, r * 0.3, r * 1.1, Math.round(16 + r * 36), r * 0.62, () => jc(R, gc, 0.5), 0.92, { floor: -0.1, w: K.ever });
  },

  boulders(R, it, L) {
    const pal = pick(R, ROCK), moss = 0.25 + R() * 0.6, x = it.x, z = it.z;
    rock(R, L, pick(R, ['rockA', 'rockB']), x, z, 0.62, 0.58, 0.55, pal, moss, 0.25);
    for (let i = 0, n = 1 + ((R() * 2) | 0); i < n; i++) { const an = R() * 6.283, d = 0.55 + R() * 0.25; rock(R, L, pick(R, ['rockA', 'rockB']), x + Math.cos(an) * d, z + Math.sin(an) * d, 0.34 + R() * 0.12, 0.3 + R() * 0.1, 0.32, pal, moss, 0.3); }
    scatter(R, L, x, z, 0.75, 4 + ((R() * 4) | 0), 0.06, 0.13, pal);
    tufts(R, L, x, z, 0.75, 3 + ((R() * 3) | 0), 0.34);
  },
  standing(R, it, L) {
    const pal = pick(R, ROCK), x = it.x, z = it.z, h = 1.05 + R() * 0.4;
    P(L, 'rockB', x, h * 0.42, z, 0.3, h * 0.55, 0.24, qe((R() - 0.5) * 0.12, R() * 6, (R() - 0.5) * 0.12), jc(R, pick(R, pal), 0.6), 1, 0.35 + R() * 0.4);
    scatter(R, L, x, z, 0.45, 3 + ((R() * 3) | 0), 0.05, 0.1, pal);
    tufts(R, L, x, z, 0.4, 3 + ((R() * 2) | 0), 0.3);
  },
  outcrop(R, it, L, a) {
    const pal = pick(R, ROCK), x = it.x, z = it.z, ry = R() * 6;
    P(L, 'rockC', x, 0.12, z, 1.25, 0.75, 0.9, qe((R() - 0.5) * 0.15, ry, (R() - 0.5) * 0.1), jc(R, pick(R, pal), 0.5), 1, 0.55 + R() * 0.2);
    const an = ry + 1.2 + R(), d = 0.85;
    rock(R, L, 'rockC', x + Math.cos(an) * d, z + Math.sin(an) * d, 0.6, 0.55, 0.5, pal, 0.45, 0.18);
    for (let i = 0, n = 2 + ((R() * 2) | 0); i < n; i++) {
      const b = R() * 6.283, e = 1.1 + R() * 0.3; _n.set(Math.cos(b) * 0.6, 1, Math.sin(b) * 0.6).normalize();
      card(L, 'tuft', x + Math.cos(b) * e, 0, z + Math.sin(b) * e, 0.7, 0.55 + R() * 0.2, _n, jc(R, pick(R, a.leaf), 0.5), 0.95, K.grass + TL.fern);
    }
    scatter(R, L, x, z, 1.3, 5, 0.06, 0.14, pal);
    tufts(R, L, x, z, 1.25, 4, 0.36);
  },
  cairn(R, it, L) {
    const pal = pick(R, ROCK); let y = 0, s = 0.36 + R() * 0.06;
    for (let i = 0, n = 4 + ((R() * 3) | 0); i < n; i++) {
      const h = s * (0.42 + R() * 0.15); y += h * 0.55;
      P(L, 'pebble', it.x + (R() - 0.5) * 0.05, y, it.z + (R() - 0.5) * 0.05, s, h * 1.6, s * (0.85 + R() * 0.2), qe((R() - 0.5) * 0.18, R() * 6, (R() - 0.5) * 0.18), jc(R, pick(R, pal), 0.7), 1, i ? 0 : 0.4);
      y += h * 0.45; s *= 0.78 + R() * 0.08;
    }
    scatter(R, L, it.x, it.z, 0.5, 4, 0.05, 0.1, pal);
    tufts(R, L, it.x, it.z, 0.4, 2, 0.28);
  },
  pebbles(R, it, L) {
    const pal = pick(R, ROCK);
    for (let i = 0, n = 22 + ((R() * 14) | 0); i < n; i++) {
      const an = R() * 6.283, d = Math.pow(R(), 0.7) * it.r, s = (0.05 + R() * 0.1) * (1.2 - (d / it.r) * 0.5);
      P(L, 'pebble', it.x + Math.cos(an) * d, s * 0.2, it.z + Math.sin(an) * d, s, s * (0.7 + R() * 0.4), s * (0.7 + R() * 0.3), qe((R() - 0.5) * 0.2, R() * 6, 0), jc(R, pick(R, pal), 0.9), 0.9 + R() * 0.2);
    }
  },
  stepping(R, it, L) {
    const pal = pick(R, ROCK), s = 0.3 + R() * 0.08, side = (R() - 0.5) * 0.25, px = -Math.sin(it.ry) * side, pz = Math.cos(it.ry) * side;
    P(L, 'pebble', it.x + px, 0.02, it.z + pz, s, 0.09, s * (0.8 + R() * 0.2), qe(0, R() * 6, 0), jc(R, pick(R, pal), 0.6), 1, R() * 0.35);
    tufts(R, L, it.x + px, it.z + pz, s * 1.2, 1 + ((R() * 2) | 0), 0.22);
  },
  log(R, it, L, a) {
    const len = 1.6 + R() * 0.5, rad = 0.17 + R() * 0.05, dx = Math.cos(it.ry), dz = Math.sin(it.ry), bark = jc(R, a.bark, 0.5);
    _v.set(dx, 0, dz); _q.setFromUnitVectors(UP, _v);
    P(L, 'trunk', it.x - dx * len * 0.5, rad, it.z - dz * len * 0.5, rad, len, rad, _q, bark, 1, 0.75);
    const t = (R() - 0.3) * len * 0.5, bx = it.x + dx * t, bz = it.z + dz * t;
    branch(L, bx, rad * 1.3, bz, bx - dz * 0.25, rad * 2.6, bz + dx * 0.25, rad * 0.3, bark);
    for (let i = 0; i < 12; i++) {
      const u = (R() - 0.5) * len * 0.8, s = 0.16 + R() * 0.1; _n.set((R() - 0.5) * 0.4, 1, (R() - 0.5) * 0.4).normalize();
      card(L, 'card', it.x + dx * u, rad * 1.85, it.z + dz * u, s, s, _n, jc(R, pick(R, a.leaf)), 0.95, K.ever);
    }
    const mc = pick(R, a.acc);
    for (let i = 0, n = 2 + ((R() * 3) | 0); i < n; i++) { const u = (R() - 0.5) * len * 0.7, sd = R() < 0.5 ? 1 : -1; shroom(R, L, it.x + dx * u - dz * rad * 1.1 * sd, it.z + dz * u + dx * rad * 1.1 * sd, 0.025 + R() * 0.02, 0.04 + R() * 0.03, mc, 0); }
    tufts(R, L, it.x, it.z, 0.9, 3, 0.3);
  },
  stump(R, it, L, a) {
    const r = 0.26 + R() * 0.08, h = 0.32 + R() * 0.2, bark = jc(R, a.bark, 0.5);
    P(L, 'trunk', it.x, 0, it.z, r, h, r, qy(R() * 6), bark, 1, 0.5);
    for (let i = 0, n = 4 + ((R() * 2) | 0); i < n; i++) { const an = (i / n) * 6.283 + R() * 0.5, d = r * (1.5 + R() * 0.6); branch(L, it.x + Math.cos(an) * r * 0.5, h * 0.3, it.z + Math.sin(an) * r * 0.5, it.x + Math.cos(an) * d, -0.02, it.z + Math.sin(an) * d, r * 0.32, bark); }
    dome(R, L, it.x + r * 0.3, h * 0.55, it.z, r * 0.7, h * 0.4, r * 0.7, 6, 0.16, () => jc(R, pick(R, a.leaf)), 0.9, { floor: 0, w: K.ever });
    const mc = pick(R, a.acc);
    for (let i = 0, n = 2 + ((R() * 3) | 0); i < n; i++) { const an = R() * 6.283, d = r * (1.15 + R() * 0.5); shroom(R, L, it.x + Math.cos(an) * d, it.z + Math.sin(an) * d, 0.03 + R() * 0.025, 0.045 + R() * 0.04, mc, mc === '#c8443a' ? 1 : 0); }
    _n.set(0.4, 1, 0.2).normalize(); card(L, 'tuft', it.x - r * 1.4, 0, it.z + r * 0.6, 0.6, 0.5, _n, jc(R, pick(R, a.leaf)), 0.95, K.grass + TL.fern);
    tufts(R, L, it.x, it.z, 0.6, 3, 0.26);
  },
  mushroom(R, it, L, a) {
    const col = pick(R, a.acc), spots = col === '#c8443a' ? 1 : 0;
    for (let i = 0, n = 3 + ((R() * 4) | 0); i < n; i++) { const an = R() * 6.283, d = i ? 0.05 + R() * 0.12 : 0; shroom(R, L, it.x + Math.cos(an) * d, it.z + Math.sin(an) * d, 0.035 + R() * 0.035, 0.05 + R() * 0.07, col, spots); }
    dome(R, L, it.x, 0.02, it.z, 0.35, 0.06, 0.35, 8, 0.16, () => jc(R, '#7aa462'), 0.9, { floor: 0, w: K.ever });
    tufts(R, L, it.x, it.z, 0.3, 2, 0.2);
  },
};
/* one stone, sunk a little so it sits in the ground; moss rides in w */
function rock(R, L, pool, x, z, sx, sy, sz, pal, moss, tilt) {
  P(L, pool, x, sy * 0.38, z, sx, sy, sz, qe((R() - 0.5) * tilt, R() * 6, (R() - 0.5) * tilt), jc(R, pick(R, pal), 0.6), 0.95 + R() * 0.1, moss * (0.7 + R() * 0.6));
}
/* small stones around a base */
function scatter(R, L, x, z, rad, n, s0, s1, pal) {
  for (let i = 0; i < n; i++) { const an = R() * 6.283, d = rad * (0.85 + R() * 0.5), s = s0 + R() * (s1 - s0); P(L, 'pebble', x + Math.cos(an) * d, s * 0.2, z + Math.sin(an) * d, s, s * 0.8, s * 0.85, qe(0, R() * 6, 0), jc(R, pick(R, pal), 0.8), 0.9 + R() * 0.15); }
}
/* grass at the foot of things, so they sit in the garden rather than on it */
function tufts(R, L, x, z, rad, n, size) {
  const gc = pick(R, ['#a9bd62', '#c2c870', '#8fae55']);
  for (let i = 0; i < n; i++) {
    const an = R() * 6.283, d = rad * (0.8 + R() * 0.4); _n.set(Math.cos(an) * 0.6, 1, Math.sin(an) * 0.6).normalize();
    card(L, 'tuft', x + Math.cos(an) * d, 0, z + Math.sin(an) * d, size * (1 + R() * 0.5), size * (0.8 + R() * 0.5), _n, jc(R, gc), 0.95, K.grass + TL.grass);
  }
}
/* a mushroom: stem and cap; spots is how many pale flecks the cap shader paints */
function shroom(R, L, x, z, cr, h, col, spots) {
  const tilt = (R() - 0.5) * 0.3;
  P(L, 'trunk', x, 0, z, cr * 0.3, h, cr * 0.3, qe(tilt, 0, tilt * 0.5), jc(R, '#efe6d6', 0.4));
  P(L, 'cap', x + tilt * h * 0.5, h * 0.96, z - tilt * h * 0.5, cr, cr * (0.5 + R() * 0.35), cr, qe(tilt, R() * 6, tilt * 0.5), jc(R, col, 0.5), 1, spots);
}

/* A new item for an asset at (x, z). R chooses its size, so the panel thumbnails can ask for a fixed one. */
export function mkItem(id, x, z, R = Math.random, ry) {
  const a = BY_ID[id], it = { a: id, x, z, s: (R() * 2e9) | 0, ry: ry ?? R() * 6.283 };
  if (a.place === 'tree') { it.h = a.h[0] + R() * (a.h[1] - a.h[0]); it.cr = it.h * a.cw * (0.85 + R() * 0.3); it.r = Math.max(0.6, it.cr * 0.6); }
  else it.r = a.r[0] + R() * (a.r[1] - a.r[0]);
  return it;
}
export function build(it) { const R = rng(it.s), L = []; B[it.a](R, it, L, BY_ID[it.a]); return L; }
