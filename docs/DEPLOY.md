# Deploying AWS SBG SZABIST on Vercel

Three Vercel projects from the one GitHub repository (`malaika-khan12/aws-sbg-szabist-isb`). Do them in this order, because each needs the address of the one before.

| Project | Root Directory | Address |
|---|---|---|
| Backend API | `backend` | `https://<name>-api.vercel.app` |
| Main website | `main-site` | `https://<name>.vercel.app` |
| Admin panel | `admin-panel` | `https://<name>-admin.vercel.app/admin` |

## 0. Before you start
MongoDB Atlas > **Network Access** > Add IP address > **Allow access from anywhere** (`0.0.0.0/0`). Vercel has no fixed address.

For each project: vercel.com > **Add New > Project** > import the repository > set **Root Directory** > add the environment variables > **Deploy**.

## 1. Backend (Root Directory `backend`)
Environment variables:

| Name | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | same as your local `backend/.env` |
| `JWT_SECRET` | a new long random text (not the local one) |
| `COOKIE_SAMESITE` | `none` |
| `CORS_ORIGINS` | `https://x` for now (set properly in step 4) |
| `FRONTEND_URL` | `https://x` for now (step 4) |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | your Super Admin (the account already exists in the database) |
| `GOOGLE_SHEET_TEAM_CSV_URL` | `https://docs.google.com/spreadsheets/d/19dNsMbHijVVYa7fO8m30bXrurOjt6GqiHyygQfRauAM/export?format=csv&gid=19949692` |

When it is live, open `https://<name>-api.vercel.app/api/health`. It should show `"ok": true`.

Vercel can't run a timer, so the team sheet is checked when someone opens the Team page (at most every 5 minutes).

## 2. Main website (Root Directory `main-site`)
- `VITE_API_URL` = `https://<name>-api.vercel.app/api`
- `API_URL` = the same value (used for link previews)

## 3. Admin panel (Root Directory `admin-panel`)
- `VITE_API_URL` = `https://<name>-api.vercel.app/api`

## 4. Tell the backend where the sites are
Backend project > Settings > Environment Variables:
- `CORS_ORIGINS` = `https://<main-site>.vercel.app,https://<admin-site>.vercel.app` (no spaces, no trailing slash)
- `FRONTEND_URL` = `https://<main-site>.vercel.app`

Then **Deployments > Redeploy** the backend. Open the admin address, sign in, and check Team, Events and Settings.

## 5. After it is live
- In `main-site/index.html` and `main-site/src/cards/site.js`, replace `www.aws-sbg-szabist.vercel.app` with the real main-site address (link previews and card QR codes).
- Optional later: a custom domain (Settings > Domains), Cloudinary keys for image uploads, SMTP details for emails.
- The event registration sheet (`docs/GOOGLE_SHEET_SETUP.md`) now has a public API address to use.
