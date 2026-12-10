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
