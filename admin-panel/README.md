# Admin panel

The executives-only admin site. React, Vite and Tailwind. Every page lives under `/admin`.

```powershell
npm install
npm run dev      # http://localhost:5174/admin (sends /api requests to the backend on port 5000)
npm run build    # production build in dist/
```

Sign-in needs an account created by a Super Admin. The first Super Admin comes from `SEED_ADMIN_*` in `backend/.env`.
Set `VITE_API_URL` (see `.env.example`) when the API is on another address.
Full project guide: see the README in the repository root.
