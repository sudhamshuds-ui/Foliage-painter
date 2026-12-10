/* The asset catalogue, its groups, and the five seasons. Colours are hex; the engine jitters them per leaf. */

/* place: 'brush' paints a patch of small plants, 'tree' plants one tree per spot,
   'single' drops one object, 'line' lays pieces along the stroke, one every step metres (default 1.2).
   r: footprint radius range in metres. h: tree height range in metres.
   bloom: butterflies visit it. mow: [radius as a share of r, how much] shortens the lawn underneath. */
export const ASSETS = [
  { id: 'oak', name: 'Oak', group: 'Trees', place: 'tree', h: [6.5, 9], cw: 0.34, bark: '#b493a6', leaf: ['#3d6c33', '#4a7b39', '#588942'] },
  { id: 'apple', name: 'Apple', group: 'Trees', place: 'tree', h: [4, 5.5], cw: 0.38, bark: '#a5462f', leaf: ['#4d7c39', '#5c8b42', '#6a974b'], acc: ['#e7a6ad', '#f4e4e0', '#c9584f'], bloom: true },
  { id: 'cherry', name: 'Cherry', group: 'Trees', place: 'tree', h: [4.5, 6], cw: 0.42, bark: '#7d4b4f', leaf: ['#f0b9c8', '#e8a2b6', '#f6d2db', '#dc8ea6'], bloom: true },
  { id: 'birch', name: 'Birch', group: 'Trees', place: 'tree', h: [7, 9.5], cw: 0.24, bark: '#ece8df', leaf: ['#8fae4a', '#a0bb57', '#7d9f42'] },
  { id: 'willow', name: 'Willow', group: 'Trees', place: 'tree', h: [5, 6.5], cw: 0.5, bark: '#8a6f5a', leaf: ['#86a24c', '#97b158', '#768f42'] },
  { id: 'cedar', name: 'Cedar', group: 'Trees', place: 'tree', h: [6, 8], cw: 0.27, bark: '#9a8ca4', leaf: ['#4b8180', '#5a908e', '#69a099'], ever: true },
  { id: 'pine', name: 'Pine', group: 'Trees', place: 'tree', h: [7, 10], cw: 0.22, bark: '#8a5038', leaf: ['#2e5435', '#38613f', '#3f6b45'], ever: true },
  { id: 'cypress', name: 'Cypress', group: 'Trees', place: 'tree', h: [6, 9], cw: 0.12, bark: '#7a5a48', leaf: ['#3a5e3c', '#456b44', '#507a4b'], ever: true },

  { id: 'bush', name: 'Bush', group: 'Shrubs', place: 'brush', r: [0.42, 0.68], leaf: ['#3e6a35', '#4b7a3b', '#5a8a43', '#6b7d3a'] },
  { id: 'hedge', name: 'Hedge', group: 'Shrubs', place: 'line', r: [0.7, 0.7], leaf: ['#3a6534', '#41703a', '#4a7a40'], ever: true },
  { id: 'rose', name: 'Rose', group: 'Shrubs', place: 'brush', r: [0.38, 0.55], leaf: ['#3e6a35', '#4b7a3b'], acc: ['#c8344a', '#e46d80', '#f1d6d0', '#b02a3c'], bloom: true },
  { id: 'lavender', name: 'Lavender', group: 'Shrubs', place: 'brush', r: [0.3, 0.42], leaf: ['#8a9a7e', '#97a68a'], acc: ['#8f7cc8', '#9d89d4', '#7d69b8'], bloom: true },
  { id: 'fern', name: 'Fern', group: 'Shrubs', place: 'brush', r: [0.4, 0.6], leaf: ['#5d8f3e', '#6a9a45', '#4f8037'] },

  { id: 'foxglove', name: 'Foxglove', group: 'Flowers', place: 'brush', r: [0.22, 0.3], leaf: ['#4b7a3b', '#55843f'], acc: ['#c98fb3', '#e0b8d0', '#b46f9b', '#f0e6c8'], bloom: true },
  { id: 'sunflower', name: 'Sunflower', group: 'Flowers', place: 'brush', r: [0.3, 0.4], leaf: ['#5a8a3a', '#66953f'], acc: ['#f0bd2c', '#e8a91f', '#f5cd45'], bloom: true },
  { id: 'tulip', name: 'Tulips', group: 'Flowers', place: 'brush', r: [0.28, 0.38], leaf: ['#5f9046', '#6c9b4c'], acc: ['#d8423e', '#f0b63a', '#e889a6', '#f6efe4', '#9a4fb0'], bloom: true },
  { id: 'daisy', name: 'Daisies', group: 'Flowers', place: 'brush', r: [0.3, 0.45], leaf: ['#5a8a43', '#679448'], acc: ['#f6f3ea', '#f3e9c4', '#f4f1f6'], bloom: true },
  { id: 'wild', name: 'Wildflowers', group: 'Flowers', place: 'brush', r: [0.3, 0.45], leaf: ['#7aa462', '#8cb56e'], acc: ['#5878d2', '#e8c246', '#d6707c', '#c9a6d6', '#f1eee2'], bloom: true },

  { id: 'grass', name: 'Grass', group: 'Grasses', place: 'brush', r: [0.5, 0.8], leaf: ['#c9cf74', '#d6d07a', '#bcc96c'] },
  { id: 'reeds', name: 'Reeds', group: 'Grasses', place: 'brush', r: [0.45, 0.65], leaf: ['#b5553a', '#c46a43', '#a0472f'] },
  { id: 'moss', name: 'Moss', group: 'Grasses', place: 'brush', r: [0.3, 0.45], leaf: ['#7aa462', '#8fb575', '#a3bf7e'], mow: [1, 0.8] },

  { id: 'boulders', name: 'Boulders', group: 'Stones', place: 'single', r: [0.95, 0.95], mow: [0.85, 1] },
  { id: 'standing', name: 'Tall stone', group: 'Stones', place: 'single', r: [0.5, 0.5], mow: [0.75, 1] },
  { id: 'outcrop', name: 'Outcrop', group: 'Stones', place: 'single', r: [1.3, 1.3], leaf: ['#5d8f3e', '#6a9a45'], mow: [1, 1] },
  { id: 'cairn', name: 'Cairn', group: 'Stones', place: 'single', r: [0.45, 0.45], mow: [1, 1] },
  { id: 'pebbles', name: 'Pebbles', group: 'Stones', place: 'single', r: [1.1, 1.1], mow: [1, 0.75] },
  { id: 'stepping', name: 'Stepping stones', group: 'Stones', place: 'line', step: 0.85, r: [0.36, 0.36], mow: [1.05, 1] },
  { id: 'log', name: 'Log', group: 'Stones', place: 'single', r: [0.95, 0.95], bark: '#7d5a44', leaf: ['#7aa462', '#8fb575'], acc: ['#d9b48a', '#c98a52'], mow: [0.7, 0.85] },
  { id: 'stump', name: 'Stump', group: 'Stones', place: 'single', r: [0.55, 0.55], bark: '#76533f', leaf: ['#5d8f3e', '#7aa462'], acc: ['#e3c9a0', '#c8443a'], mow: [1, 0.85] },
  { id: 'mushroom', name: 'Mushrooms', group: 'Stones', place: 'single', r: [0.35, 0.35], acc: ['#c8443a', '#b8865a', '#e9dccb'], mow: [0.9, 0.6] },
];
export const BY_ID = Object.fromEntries(ASSETS.map((a) => [a.id, a]));
export const GROUPS = [...new Set(ASSETS.map((a) => a.group))];
/* rock tones: one family per placed item, each stone jittered within it */
export const ROCK = [
  ['#b9b0a2', '#a99f91', '#c4bbac'],
  ['#a3a9ab', '#939b9f', '#b4b9ba'],
  ['#c7b394', '#b8a384', '#d0bfa2'],
  ['#8f9498', '#83898d', '#9ca1a4'],
];

/* Look of each season: sky and light colours, sun and sky strength (si, hi), shadow strength (sh).
   snow, aut, spr and wet drive the foliage shaders and the weather. */
export const SEASONS = {
  spring: { n: 'Spring', bg: '#f2f2ec', sun: '#fff8ea', si: 2.4, hemi: '#ffffff', hi: 1.5, sh: 1, snow: 0, aut: 0, spr: 1, wet: 0 },
  summer: { n: 'Summer', bg: '#f3f1ec', sun: '#fffaf2', si: 2.4, hemi: '#ffffff', hi: 1.5, sh: 1, snow: 0, aut: 0, spr: 0, wet: 0 },
  monsoon: { n: 'Monsoon', bg: '#e3e6e5', sun: '#eef2f4', si: 1.05, hemi: '#eef3f5', hi: 1.95, sh: 0.35, snow: 0, aut: 0, spr: 0, wet: 1 },
  autumn: { n: 'Autumn', bg: '#f4f0ea', sun: '#fff1de', si: 2.35, hemi: '#fffaf3', hi: 1.45, sh: 1, snow: 0, aut: 1, spr: 0, wet: 0 },
  winter: { n: 'Winter', bg: '#e8edf1', sun: '#f2f5ff', si: 2.1, hemi: '#f4f8ff', hi: 1.65, sh: 0.8, snow: 1, aut: 0, spr: 0, wet: 0 },
};
