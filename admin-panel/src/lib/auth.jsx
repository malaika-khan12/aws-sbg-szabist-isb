import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken, setToken, setUnauthorizedHandler } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());
  const [offline, setOffline] = useState(false); // the sign-in check couldn't reach the server; retrying

  const clear = useCallback(() => { setToken(null); setUser(null); }, []);

  useEffect(() => {
    setUnauthorizedHandler(clear);
    if (!getToken()) return undefined;
    // Only a real "not signed in" answer (401/403) signs you out. If the server can't be reached or has a hiccup,
    // keep the sign-in and try again, so a brief outage or a bad connection doesn't log anyone out.
    let timer;
    let stopped = false;
    const check = (wait) => api.get('/auth/me')
      .then((r) => { setUser(r.admin); setOffline(false); setLoading(false); })
      .catch((e) => {
        if (stopped) return;
        if (e?.status === 401 || e?.status === 403) { clear(); setOffline(false); setLoading(false); return; }
        setOffline(true);
        timer = setTimeout(() => check(Math.min(wait * 2, 30000)), wait);
      });
    check(3000);
    return () => { stopped = true; clearTimeout(timer); };
  }, [clear]);

  const value = useMemo(() => ({
    user, loading, offline,
    login: async (email, password) => { const r = await api.post('/auth/login', { email, password }); setToken(r.token); setUser(r.admin); },
    logout: async () => { try { await api.post('/auth/logout'); } catch { /* ignore */ } clear(); },
    // Admin users: Super Admins fully, Admins only to see accounts and add ones below Super Admin
    can: (perm) => !!user && (user.role === 'super_admin' || (perm === 'users' ? user.role === 'admin' : (user.effectivePermissions || []).includes(perm))),
  }), [user, loading, offline, clear]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
