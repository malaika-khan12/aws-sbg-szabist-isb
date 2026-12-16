# AWS SBG SZABIST — Website + Admin Panel

```
backend/    Express + MongoDB API (auth, roles, events, registrations, CMS, recruitment, media)
frontend/   React + Vite + Tailwind — public website AND admin panel (/admin)
```

## 1. Prerequisites
- Node.js 18+
- A MongoDB database (local, or free MongoDB Atlas cluster)
- A free Cloudinary account (image uploads)

## 2. Backend
```bash
cd backend
npm install
cp .env.example .env     # set MONGODB_URI, JWT_SECRET (32+ chars), Cloudinary keys, SEED_ADMIN_*
npm run seed             # creates the first Super Admin
npm run seed:demo        # optional: starter copy, 2 positions, 1 sample event
npm run dev              # http://localhost:5000
```

## 3. Frontend
```bash
cd frontend
npm install
npm run dev              # http://localhost:5173  (proxies /api to the backend)
```
- Public site: http://localhost:5173
- Admin panel: http://localhost:5173/admin (sign in with the seeded admin)

## 4. Deploy
- **Backend** (Render / Railway / Fly): set the same env vars; set `NODE_ENV=production` and `CORS_ORIGINS=https://your-site.com`.
- **Frontend** (Vercel / Netlify): build `npm run build`, output `dist`. Set `VITE_API_URL=https://your-api.com/api`. SPA rewrites are included (`vercel.json`, `public/_redirects`).
- Cross-domain cookies are optional — the admin app uses a Bearer token, so no extra cookie setup is needed.

## 5. First-day checklist (matches the acceptance test)
1. Sign in → **Settings → Community**: paste the WhatsApp invite link (every Join button updates).
2. **Settings → General / Homepage / Social / SEO**: fill in your content.
3. **Team**, **Sponsors**: add people and logos.
4. **Events → Add event**: upload a poster, enable registration, **Publish**.
5. **Recruitment**: add positions, open recruitment — the Apply button appears on the Team page.
6. Register for your event on the public site, then see it in **Registrations**, export CSV.

## Notes
- No public admin sign-up exists. Super Admins create accounts in **Admin users**.
- Nothing is hardcoded: team, sponsors, events, homepage text, social links and recruitment state all come from MongoDB.
- Verified in development: both apps compile and the API loads; I could not run them against a live MongoDB/Cloudinary here, so do the checklist above once after setup.

## Immersive 3D website (public site only)
The public site is a dark, glass-panel UI floating over one live WebGL world (three.js via react-three-fiber), inspired by console home-screen UIs:
- **Particle wave tunnel** (custom GLSL shader, floor + ceiling) that flows continuously, changes colour per page, and surges on every page change ("hyperspace" dolly).
- **Scroll-driven camera:** scrolling flies the camera through the scene. Smooth inertial scrolling via Lenis.
- **A different 3D scene per page:** Home = the AWS SBG mark assembling + shapes you fly past; Events = ring of glowing tickets; Team = living network of people; Sponsors = floating crystals; Community = globe with orbiting satellites; Contact/Apply = portal rings. Scenes animate in/out when you navigate.
- **Bloom + vignette** post-processing, glass cards with 3D hover tilt and glare, PS5-style focus glow, splash intro, scroll reveals, count-up stats, sponsor marquee.
- **Day / Night mode:** a switch in the header (remembers your choice, follows the device's light/dark setting the first time). Night has a glowing moon, bloom and additive particle waves; Day has a bright gradient sky with a sun, softer particles and light glass panels. Every 3D scene has a day palette, and the switch plays a circular reveal where the browser supports it. Admin panel is not affected.
- **FX switch** in the header cycles High → Lite → Off. It auto-detects (weak devices / small screens start on Lite; "reduce motion" starts Off), auto-downgrades if the frame rate drops, and Off uses a CSS-only animated background — no WebGL at all.
- Code: `frontend/src/three/Experience.jsx` (scenes), `three/quality.jsx` (FX levels), `public/fx.jsx` (UI motion), `immersive.css` (dark glass theme). The admin panel is deliberately flat and fast (no 3D).
