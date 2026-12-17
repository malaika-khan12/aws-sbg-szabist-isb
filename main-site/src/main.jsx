import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './lib/auth.jsx';
import { SiteProvider } from './lib/site.jsx';
import { ToastProvider } from './lib/toast.jsx';
import { FxProvider } from './three/quality.jsx';
import { ThemeProvider } from './three/theme.jsx';
import './index.css';
import './immersive.css';
import './hero.css';
import './eightbit/eightbit.css';

// Always open at the top: no jumping back to an old scroll position on reload,
// and no section anchor (#team, #sponsors...) carried in from a shared or bookmarked link.
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
window.scrollTo(0, 0);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <FxProvider><ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <SiteProvider>
              <App />
            </SiteProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider></FxProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
