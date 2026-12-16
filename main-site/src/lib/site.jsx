import { createContext, useContext, useEffect, useMemo } from 'react';
import { useApi } from './hooks.js';

const Ctx = createContext({ settings: {}, loading: true });
export const useSite = () => useContext(Ctx);

export function SiteProvider({ children }) {
  const { data, loading } = useApi('/public/settings');
  const settings = data || {};

  useEffect(() => {
    if (!data) return;
    const title = data.seo?.metaTitle || data.general?.websiteName;
    // document.title is set per page in PublicLayout
    const setMeta = (sel, val, init) => {
      if (!val) return;
      let el = document.head.querySelector(sel);
      if (!el) { el = document.createElement('meta'); init(el); document.head.appendChild(el); }
      el.setAttribute('content', val);
    };
    setMeta('meta[name="description"]', data.seo?.metaDescription, (e) => e.setAttribute('name', 'description'));
    setMeta('meta[property="og:title"]', title, (e) => e.setAttribute('property', 'og:title'));
    setMeta('meta[property="og:image"]', data.seo?.ogImage?.url, (e) => e.setAttribute('property', 'og:image'));
    if (data.general?.favicon?.url) {
      let link = document.head.querySelector('link[rel="icon"]');
      if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
      link.href = data.general.favicon.url;
    }
  }, [data]);

  const value = useMemo(() => ({ settings, loading }), [settings, loading]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
