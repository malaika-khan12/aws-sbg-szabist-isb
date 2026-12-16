import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';

const KEY = 'mlsa_theme';
const Ctx = createContext({ theme: 'night', toggle: () => {} });
export const useTheme = () => useContext(Ctx);

function initial() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'day' || saved === 'night') return saved;
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'day' : 'night';
  } catch { return 'night'; }
}

/** 'night' | 'day'. toggle(event) expands a circular reveal from the clicked button where the browser supports View Transitions. */
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(initial);
  const toggle = useCallback((e) => {
    const next = theme === 'day' ? 'night' : 'day';
    const apply = () => { setTheme(next); try { localStorage.setItem(KEY, next); } catch { /* ignore */ } };
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!document.startViewTransition || reduce) { apply(); return; }
    const r = e?.currentTarget?.getBoundingClientRect();
    const x = r ? r.left + r.width / 2 : window.innerWidth - 60; const y = r ? r.top + r.height / 2 : 30;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const t = document.startViewTransition(() => flushSync(apply));
    t.ready.then(() => document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 700, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' },
    )).catch(() => {});
  }, [theme]);
  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
