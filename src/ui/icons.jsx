const base = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

export const CloseIcon = (p) => (
  <svg {...base} {...p}><path d="M4 4l8 8M12 4l-8 8" /></svg>
);
export const ChevronIcon = (p) => (
  <svg {...base} {...p}><path d="M4 10l4-4 4 4" /></svg>
);
export const LeafIcon = (p) => (
  <svg {...base} {...p}><path d="M3 13c0-6 4-10 10-10 0 6-4 10-10 10z" /><path d="M3 13l6-6" /></svg>
);
export const EraserIcon = (p) => (
  <svg {...base} {...p}><path d="M9.5 2.5l4 4-6.5 6.5H4.5l-2-2a1 1 0 0 1 0-1.4z" /><path d="M6 6l4 4M8 13h5.5" /></svg>
);

/* seasons, drawn on a 20px grid */
const s20 = { ...base, width: 20, height: 20, viewBox: '0 0 20 20' };
export const SEASON_ICONS = {
  spring: (p) => (
    <svg {...s20} {...p}><path d="M10 17v-6" /><path d="M10 11c0-3 2-5 5-5 0 3-2 5-5 5z" /><path d="M10 13c0-2.5-1.7-4-4-4 0 2.5 1.7 4 4 4z" /></svg>
  ),
  summer: (p) => (
    <svg {...s20} {...p}><circle cx="10" cy="10" r="3.2" /><path d="M10 2.5v1.8M10 15.7v1.8M2.5 10h1.8M15.7 10h1.8M4.7 4.7l1.3 1.3M14 14l1.3 1.3M4.7 15.3L6 14M14 6l1.3-1.3" /></svg>
  ),
  monsoon: (p) => (
    <svg {...s20} {...p}><path d="M6 12.5a3.5 3.5 0 0 1-.3-7 4.5 4.5 0 0 1 8.6 1A3 3 0 0 1 14 12.5z" /><path d="M7 15l-.8 2M10.5 15l-.8 2M14 15l-.8 2" /></svg>
  ),
  autumn: (p) => (
    <svg {...s20} {...p}><path d="M4 16c0-7 5-12 12-12 0 7-5 12-12 12z" /><path d="M4 16l7-7M8.5 11.5H6M11 9V6.5" /></svg>
  ),
  winter: (p) => (
    <svg {...s20} {...p}><path d="M10 2.5v15M3.5 6.25l13 7.5M3.5 13.75l13-7.5" /><path d="M8.2 3.8L10 5.5l1.8-1.7M8.2 16.2L10 14.5l1.8 1.7" /></svg>
  ),
};
