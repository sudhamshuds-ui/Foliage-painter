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

export const CheckIcon = (p) => (
  <svg {...base} {...p}><path d="M3.5 8.5l3 3 6-7" /></svg>
);
