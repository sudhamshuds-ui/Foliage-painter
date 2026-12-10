import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { PAL } from './data.js';

export const loadJSON = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k));
  } catch {
    return null;
  }
};
export const saveJSON = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
    return true;
  } catch {
    return false;
  }
};

export const RM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Every slider in the panel: label, range, step, unit, default. */
export const SLIDERS = {
  brush: { label: 'Brush', min: 0.5, max: 5, step: 0.1, unit: 'm', def: 1.8 },
  density: { label: 'Density', min: 0, max: 1, step: 0.01, unit: '%', def: 0.75 },
  size: { label: 'Plant size', min: 0.6, max: 1.8, step: 0.05, unit: '×', def: 1 },
  height: { label: 'Height', min: 0.5, max: 2, step: 0.05, unit: '×', def: 1 },
  vary: { label: 'Colour vary', min: 0, max: 1, step: 0.01, unit: '%', def: 0.5 },
  shrub: { label: 'Shrubs', min: 0, max: 1.5, step: 0.01, unit: '%', def: PAL.cottage.w.shrub },
  flower: { label: 'Flowers', min: 0, max: 1.5, step: 0.01, unit: '%', def: PAL.cottage.w.flower },
  grass: { label: 'Grasses', min: 0, max: 1.5, step: 0.01, unit: '%', def: PAL.cottage.w.grass },
  spire: { label: 'Spires', min: 0, max: 1.5, step: 0.01, unit: '%', def: PAL.cottage.w.spire },
  ground: { label: 'Groundcover', min: 0, max: 1.5, step: 0.01, unit: '%', def: PAL.cottage.w.ground },
  tmin: { label: 'Height min', min: 2, max: 14, step: 0.1, unit: 'm', def: 4 },
  tmax: { label: 'Height max', min: 2, max: 16, step: 0.1, unit: 'm', def: 8 },
  crown: { label: 'Crown', min: 0.6, max: 1.6, step: 0.01, unit: '×', def: 1 },
  spacing: { label: 'Spacing', min: 1, max: 12, step: 0.25, unit: 'm', def: 4.25 },
  tbrush: { label: 'Scatter', min: 0, max: 8, step: 0.1, unit: 'm', def: 3 },
  ebrush: { label: 'Brush', min: 0.5, max: 6, step: 0.1, unit: 'm', def: 2 },
  sun: { label: 'Sun angle', min: 0, max: 360, step: 1, unit: '°', def: 215 },
  elev: { label: 'Sun height', min: 8, max: 80, step: 1, unit: '°', def: 34 },
  wind: { label: 'Strength', min: 0, max: 2, step: 0.01, unit: '%', def: 0.6 },
};

export const fmt = (v, u) =>
  u === '%' ? Math.round(v * 100) + '%' : u === '°' ? Math.round(v) + '°' : u === '×' ? v.toFixed(2) + '×' : v.toFixed(1) + ' m';

const DEFAULTS = {
  tool: 'bed',
  pal: 'cottage',
  sp: 'mix',
  style: 'paint',
  stone: 'trio',
  ssize: 'M',
  ef: 'all',
  windOn: !RM,
  shadows: true,
  grid: true,
  ...Object.fromEntries(Object.entries(SLIDERS).map(([k, d]) => [k, d.def])),
};
export const PARAM_KEYS = Object.keys(DEFAULTS).filter((k) => k !== 'tool');
export const pickParams = (s) => Object.fromEntries(PARAM_KEYS.map((k) => [k, s[k]]));

function cleanParams(o) {
  const out = {};
  if (!o || typeof o !== 'object') return out;
  for (const k of PARAM_KEYS) {
    const v = o[k];
    if (typeof v === typeof DEFAULTS[k]) out[k] = SLIDERS[k] ? Math.min(SLIDERS[k].max, Math.max(SLIDERS[k].min, v)) : v;
  }
  if (out.pal && !PAL[out.pal]) delete out.pal;
  return out;
}

export const store = createStore((set) => ({
  ...DEFAULTS,
  ...cleanParams(loadJSON('fp-params-v1')),
  stats: { p: 0, tr: 0, st: 0 },
  canUndo: false,
  rings: 0,
  status: 'loading',
  set: (k, v) => set({ [k]: v }),
  setPalette: (p) => set({ pal: p, ...PAL[p].w }),
  applyParams: (o) => set(cleanParams(o)),
}));

let saveT = 0;
store.subscribe((s, prev) => {
  if (PARAM_KEYS.every((k) => s[k] === prev[k])) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => saveJSON('fp-params-v1', pickParams(store.getState())), 400);
});

export const useP = (sel) => useStore(store, sel);
