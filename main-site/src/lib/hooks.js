import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

export function useApi(path, params, { skip } = {}) {
  const [state, setState] = useState({ data: null, loading: !skip, error: null });
  const key = JSON.stringify([path, params, !!skip]);
  const load = useCallback(() => {
    if (skip || !path) { setState((s) => ({ ...s, loading: false })); return undefined; }
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    api.get(path, params)
      .then((data) => !cancelled && setState({ data, loading: false, error: null }))
      .catch((error) => !cancelled && setState({ data: null, loading: false, error }));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => load(), [load]);
  const updateData = useCallback((updater) => {
    setState((current) => ({ ...current, data: updater(current.data) }));
  }, []);
  return { ...state, reload: load, updateData };
}

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}
