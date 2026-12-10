const base = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

export const ClipboardIcon = (p) => (
  <svg {...base} {...p}><rect x="3.5" y="3" width="9" height="11" rx="2" /><path d="M6 3V2.5A1 1 0 0 1 7 1.5h2a1 1 0 0 1 1 1V3" /></svg>
);
export const PlusIcon = (p) => (
  <svg {...base} {...p}><path d="M8 3v10M3 8h10" /></svg>
);
export const GridIcon = (p) => (
  <svg {...base} {...p} fill="currentColor" stroke="none"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1.2" /><rect x="9" y="2.5" width="4.5" height="4.5" rx="1.2" /><rect x="2.5" y="9" width="4.5" height="4.5" rx="1.2" /><rect x="9" y="9" width="4.5" height="4.5" rx="1.2" /></svg>
);
export const CloseIcon = (p) => (
  <svg {...base} {...p}><path d="M4 4l8 8M12 4l-8 8" /></svg>
);
export const ChevronIcon = (p) => (
  <svg {...base} {...p}><path d="M4 10l4-4 4 4" /></svg>
);
export const SlidersIcon = (p) => (
  <svg {...base} {...p}><path d="M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6" /><circle cx="10" cy="5" r="1.5" /><circle cx="6" cy="11" r="1.5" /></svg>
);
