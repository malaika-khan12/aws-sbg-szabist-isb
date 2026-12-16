// Mutable state shared between DOM listeners and the page background (never triggers React renders).
export const store = { progress: 0, scrollY: 0, px: 0, py: 0, warp: 0, readyAt: 0, dayT: 0, section: null };
