import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from 'react';

const reducedMotion = typeof window === 'undefined' ? null : window.matchMedia?.('(prefers-reduced-motion: reduce)');
const Ctx = createContext({ fx: 'high', lowerForPerformance: () => {} });
export const useFx = () => useContext(Ctx);

function subscribeToReducedMotion(onChange) {
  reducedMotion?.addEventListener?.('change', onChange);
  return () => reducedMotion?.removeEventListener?.('change', onChange);
}

const prefersReducedMotion = () => Boolean(reducedMotion?.matches);
const defaultReducedMotion = () => false;

/** Start high. Reduce effects only for accessibility or measured frame drops. */
export function FxProvider({ children }) {
  const reduce = useSyncExternalStore(subscribeToReducedMotion, prefersReducedMotion, defaultReducedMotion);
  const [performanceLimited, setPerformanceLimited] = useState(false);
  const lowerForPerformance = useCallback(() => setPerformanceLimited(true), []);
  const fx = reduce ? 'off' : performanceLimited ? 'low' : 'high';
  const value = useMemo(() => ({ fx, lowerForPerformance }), [fx, lowerForPerformance]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
