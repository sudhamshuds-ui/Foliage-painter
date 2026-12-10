/* Small shared helpers: a seeded random generator and colour jitter. */
import * as THREE from 'three';

/* mulberry32: the same seed always rebuilds the same plant */
export const rng = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const pick = (R, a) => a[(R() * a.length) | 0];
const _c = new THREE.Color();
/* a fresh colour near hex, varied in hue, saturation and lightness by v */
export const jc = (R, hex, v = 0.7) => _c.set(hex).offsetHSL((R() - 0.5) * 0.04 * v, (R() - 0.5) * 0.16 * v, (R() - 0.5) * 0.14 * v).clone();

/* smooth 3D value noise in 0..1, and a few octaves of it */
const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
const sm = (t) => t * t * (3 - 2 * t);
export function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), u = sm(x - xi), v = sm(y - yi), w = sm(z - zi);
  const l = (a, b, t) => a + (b - a) * t, c = (i, j, k) => h3(xi + i, yi + j, zi + k);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v), l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z) => vnoise(x, y, z) * 0.57 + vnoise(x * 2.1, y * 2.1, z * 2.1) * 0.29 + vnoise(x * 4.3, y * 4.3, z * 4.3) * 0.14;
