import { createStore } from 'zustand/vanilla';
import { useStore } from 'zustand';
import { BY_ID, SEASONS } from './data.js';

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

const saved = loadJSON('fp-ui-v2') || {};

/* asset: what a click or stroke places. erase: strokes remove instead. thumbs: asset id -> image URL. */
export const store = createStore(() => ({
  asset: BY_ID[saved.asset] ? saved.asset : 'bush',
  season: SEASONS[saved.season] ? saved.season : 'summer',
  erase: false,
  thumbs: {},
  stats: { p: 0, tr: 0, st: 0 },
  canUndo: false,
  status: 'loading',
}));

store.subscribe((s, prev) => {
  if (s.asset !== prev.asset || s.season !== prev.season) saveJSON('fp-ui-v2', { asset: s.asset, season: s.season });
});

export const useP = (sel) => useStore(store, sel);
