/* The leaf atlas: sixteen 256 px tiles painted once on a canvas.
   Red is the paint value, green a per-stroke tilt that breaks the light up, blue marks a golden accent
   (flower centres), alpha is the cut-out. Upright tiles stand on the bottom edge of their tile. */
import * as THREE from 'three';
import { rng } from './util.js';

/* tile codes as the shaders read them: 0 picks one of the four leaf clusters, the rest are tile index - 3 */
export const TL = { blossom: 1, grass: 2, spike: 3, reed: 4, fern: 5, sunhead: 6, stalk: 7, tulip: 8, rose: 9, daisy: 10, needle: 11, strand: 12 };

export function makeAtlas() {
  const T = 256, cv = document.createElement('canvas');
  cv.width = cv.height = T * 4;
  const g = cv.getContext('2d'), R = rng(11);
  const ink = (v, n, b = 0) => `rgb(${Math.round(Math.min(1, v) * 255)},${Math.round(Math.min(1, Math.max(0, n)) * 255)},${Math.round(b * 255)})`;
  const tilt = (a) => 0.5 - 0.32 * Math.sin(a) + 0.1 * Math.cos(a) + (R() - 0.5) * 0.36;
  const at = (i) => [(i % 4) * T, Math.floor(i / 4) * T];
  /* a pointed leaf from (x,y) along angle a, darker at the stem */
  const leaf = (x, y, a, l, w, v, n, vein = true) => {
    const c = Math.cos(a), s = Math.sin(a), tx = x + c * l, ty = y + s * l, mx = x + c * l * 0.42, my = y + s * l * 0.42, gr = g.createLinearGradient(x, y, tx, ty);
    gr.addColorStop(0, ink(v * 0.72, n)); gr.addColorStop(1, ink(v, n)); g.fillStyle = gr;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx - s * w, my + c * w, tx, ty); g.quadraticCurveTo(mx + s * w, my - c * w, x, y); g.fill();
    if (vein) { g.strokeStyle = ink(v * 0.62, n); g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + c * l * 0.8, y + s * l * 0.8); g.stroke(); }
  };
  const disc = (x, y, r, v, n, b = 0) => { g.fillStyle = ink(v, n, b); g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); };
  const petal = (x, y, a, rl, rw, v, n, b = 0) => { g.fillStyle = ink(v, n, b); g.beginPath(); g.ellipse(x, y, rl, rw, a, 0, 6.283); g.fill(); };

  /* 0-3: leaf clusters, big to small */
  [[18, 0.34, 0.13], [26, 0.27, 0.1], [13, 0.4, 0.15], [46, 0.17, 0.07]].forEach(([n, ls, lw], t) => {
    const [ox, oy] = at(t), cx = ox + T / 2, cy = oy + T / 2;
    for (let i = 0; i < n; i++) {
      const a = R() * 6.283, rb = Math.sqrt(R()) * T * 0.16, x = cx + Math.cos(a) * rb, y = cy + Math.sin(a) * rb, d = a + (R() - 0.5) * 1.3;
      leaf(x, y, d, Math.min(T * ls * (0.7 + R() * 0.45), T * 0.45 - rb), T * lw * (0.75 + R() * 0.5), 0.62 + R() * 0.38 + (i / n) * 0.15, tilt(d));
    }
  });
  /* 4: five-petal florets */
  { const [ox, oy] = at(4);
    for (let f = 0; f < 4; f++) {
      const cx = ox + T * 0.5 + (f ? Math.cos(f * 2.1) * T * 0.2 : 0), cy = oy + T * 0.5 + (f ? Math.sin(f * 2.1) * T * 0.2 : 0), r = T * (f ? 0.085 : 0.11), ro = R() * 6;
      for (let p = 0; p < 5; p++) { const a = ro + p * 1.2566; petal(cx + Math.cos(a) * r * 0.75, cy + Math.sin(a) * r * 0.75, a, r * 0.62, r * 0.42, 0.78 + R() * 0.22, 0.5 - 0.3 * Math.sin(a)); }
      disc(cx, cy, r * 0.3, 0.7, 0.5, 0.9);
    } }
  /* 5 and 7: grass tuft and reeds, tapered blades dark at the root */
  const blades = (i, n, wd, lo, curl) => {
    const [ox, oy] = at(i);
    for (let k = 0; k < n; k++) {
      const bx = ox + T / 2 + (R() - 0.5) * T * 0.36, by = oy + T - 3, lean = (R() - 0.5) * 1.15 + ((bx - ox - T / 2) / T) * 1.4, len = T * (lo + R() * (0.97 - lo));
      const tx = Math.min(ox + T - 8, Math.max(ox + 8, bx + Math.sin(lean) * len)), ty = Math.max(oy + 6, by - Math.cos(lean) * len), w = wd * (0.7 + R() * 0.6);
      const cx = (bx + tx) / 2 + (R() - 0.5) * curl, cy = (by + ty) / 2, gr = g.createLinearGradient(bx, by, tx, ty), n2 = 0.5 + (R() - 0.5) * 0.6;
      gr.addColorStop(0, ink(0.32, n2)); gr.addColorStop(0.55, ink(0.78, n2)); gr.addColorStop(1, ink(1, n2)); g.fillStyle = gr;
      g.beginPath(); g.moveTo(bx - w, by); g.quadraticCurveTo(cx, cy, tx, ty); g.quadraticCurveTo(cx, cy, bx + w, by); g.fill();
    }
  };
  blades(5, 46, 5, 0.4, 14);
  blades(7, 30, 2.2, 0.55, 8);
  /* 6: flower spike, dabs stacked up a stem */
  { const [ox, oy] = at(6), cx = ox + T / 2;
    g.strokeStyle = ink(0.4, 0.5); g.lineWidth = 3; g.beginPath(); g.moveTo(cx, oy + T - 2); g.lineTo(cx, oy + 14); g.stroke();
    for (let k = 0; k < 70; k++) { const h = Math.pow(R(), 0.8), y = oy + T - 10 - h * (T - 30), sp = (1 - h) * T * 0.13 + 5; disc(cx + (R() - 0.5) * 2 * sp, y, (1 - h) * 9 + 4, 0.6 + R() * 0.4 + h * 0.1, 0.5 + (R() - 0.5) * 0.6); } }
  /* 8: fern, arching fronds lined with leaflets */
  { const [ox, oy] = at(8), bx = ox + T / 2, by = oy + T - 4;
    for (let f = 0; f < 7; f++) {
      const ang = -1.15 + (f / 6) * 2.3 + (R() - 0.5) * 0.2, len = T * (0.62 + R() * 0.3), droop = 0.55 + Math.abs(ang) * 0.5, n2 = 0.5 + (R() - 0.5) * 0.5;
      const pt = (t) => [bx + Math.sin(ang) * len * t * (1 + droop * t * 0.4), by - Math.cos(ang) * len * t + droop * len * t * t * 0.35];
      for (let s = 2; s < 24; s++) {
        const t = s / 24, [x, y] = pt(t), [x2, y2] = pt(t + 0.02), dir = Math.atan2(y2 - y, x2 - x), l = T * 0.085 * Math.sin(Math.PI * Math.min(1, t * 1.15)) + 3, v = 0.5 + t * 0.45;
        if (x < ox + 6 || x > ox + T - 6 || y < oy + 6) continue;
        leaf(x, y, dir - 1.1, Math.min(l, x - ox - 2, ox + T - x - 2), 3.2, v, n2, false); leaf(x, y, dir + 1.1, Math.min(l, x - ox - 2, ox + T - x - 2), 3.2, v, n2, false);
      }
    } }
  /* 9: sunflower head, a ring of petals around a dark golden disc */
  { const [ox, oy] = at(9), cx = ox + T / 2, cy = oy + T / 2;
    for (let p = 0; p < 2; p++) for (let k = 0; k < 20; k++) { const a = (k / 20) * 6.283 + p * 0.16; leaf(cx + Math.cos(a) * T * 0.14, cy + Math.sin(a) * T * 0.14, a, T * (0.26 + R() * 0.07), T * 0.05, 0.82 + R() * 0.18 - p * 0.12, tilt(a), false); }
    disc(cx, cy, T * 0.19, 0.3, 0.5, 1);
    for (let k = 0; k < 60; k++) { const a = R() * 6.283, r = Math.sqrt(R()) * T * 0.17; disc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3, 0.16 + R() * 0.2, 0.5, 1); } }
  /* 10: a stalk with big leaves, for sunflowers and tulips */
  { const [ox, oy] = at(10), cx = ox + T / 2;
    g.strokeStyle = ink(0.55, 0.5); g.lineWidth = 7; g.beginPath(); g.moveTo(cx, oy + T - 2); g.quadraticCurveTo(cx + 6, oy + T * 0.5, cx, oy + 6); g.stroke();
    for (let k = 0; k < 5; k++) { const y = oy + T * (0.86 - k * 0.15), side = k % 2 ? 1 : -1, a = side > 0 ? -0.45 : Math.PI + 0.45; leaf(cx, y, a, T * (0.36 - k * 0.04), T * (0.09 - k * 0.008), 0.6 + k * 0.08, side > 0 ? 0.35 : 0.65); } }
  /* 11: tulip cup */
  { const [ox, oy] = at(11), cx = ox + T / 2, cy = oy + T * 0.55;
    petal(cx - T * 0.13, cy - T * 0.02, -0.25, T * 0.2, T * 0.14, 0.72, 0.62); petal(cx + T * 0.13, cy - T * 0.02, 0.25, T * 0.2, T * 0.14, 0.78, 0.4);
    petal(cx, cy + T * 0.04, 0, T * 0.17, T * 0.24, 0.95, 0.55);
    g.fillStyle = ink(0.98, 0.5); g.beginPath(); g.moveTo(cx - T * 0.08, cy - T * 0.2); g.lineTo(cx, cy - T * 0.36); g.lineTo(cx + T * 0.08, cy - T * 0.2); g.fill(); }
  /* 12: rose, outer petals then a tight spiral */
  { const [ox, oy] = at(12), cx = ox + T / 2, cy = oy + T / 2;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283 + 0.3; petal(cx + Math.cos(a) * T * 0.17, cy + Math.sin(a) * T * 0.17, a, T * 0.17, T * 0.13, 0.7 + R() * 0.2, tilt(a)); }
    disc(cx, cy, T * 0.2, 0.85, 0.55);
    g.lineCap = 'round';
    for (let k = 0; k < 5; k++) { g.strokeStyle = ink(0.5 + k * 0.06, 0.45); g.lineWidth = 6 - k * 0.6; g.beginPath(); g.arc(cx + (k % 2) * 4 - 2, cy + (k % 2) * 3 - 1, T * (0.17 - k * 0.03), k * 1.3, k * 1.3 + 4.2); g.stroke(); } }
  /* 13: daisies, thin white petals around a golden centre */
  { const [ox, oy] = at(13);
    for (const [fx, fy, fr] of [[0.5, 0.5, 0.2], [0.24, 0.28, 0.12], [0.76, 0.3, 0.12], [0.28, 0.76, 0.11], [0.74, 0.74, 0.12]]) {
      const cx = ox + T * fx, cy = oy + T * fy, r = T * fr;
      for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.283; petal(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, a, r * 0.5, r * 0.13, 0.85 + R() * 0.15, tilt(a)); }
      disc(cx, cy, r * 0.3, 0.85, 0.55, 1);
    } }
  /* 14: needles radiating from a twig */
  { const [ox, oy] = at(14), cx = ox + T / 2, cy = oy + T / 2;
    for (let k = 0; k < 90; k++) {
      const a = R() * 6.283, r0 = R() * T * 0.08, l = T * (0.18 + R() * 0.2), x = cx + Math.cos(a) * r0, y = cy + Math.sin(a) * r0;
      const gr = g.createLinearGradient(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l), n2 = tilt(a);
      gr.addColorStop(0, ink(0.45, n2)); gr.addColorStop(1, ink(0.95, n2)); g.strokeStyle = gr; g.lineWidth = 2.4; g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    } }
  /* 15: a willow strand, hanging leaves along a thin stem, fuller at the top */
  { const [ox, oy] = at(15), cx = ox + T / 2;
    for (let s = 0; s < 3; s++) {
      const off = (s - 1) * T * 0.14, sway = (R() - 0.5) * 20;
      for (let k = 0; k < 30; k++) {
        const t = k / 30, y = oy + 8 + t * (T - 20), x = cx + off + Math.sin(t * 3) * sway * t, l = T * (0.12 - t * 0.06) + 3, side = k % 2 ? 1 : -1;
        leaf(x, y, Math.PI / 2 + side * 0.55, l, l * 0.3, 0.92 - t * 0.35, side > 0 ? 0.38 : 0.62, false);
      }
    } }
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  return tex;
}
