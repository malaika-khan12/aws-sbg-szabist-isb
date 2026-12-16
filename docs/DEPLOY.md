# Deploying AWS SBG SZABIST

Three pieces, three free projects. Do them in this order, because each needs the address of the one before.

| Piece | Host | Gets |
|---|---|---|
| Backend API | Render | `https://aws-sbg-szabist-api.onrender.com` |
| Main website | Vercel | `https://<name>.vercel.app` |
| Admin panel | Vercel | `https://<name>-admin.vercel.app/admin` |

## 0. Before you start
- MongoDB Atlas > **Network Access** > Add IP address > **Allow access from anywhere** (`0.0.0.0/0`). The hosts have no fixed address.
- The code is on GitHub (`malaika-khan12/aws-sbg-szabist-isb`). Both hosts read it from there.

## 1. Backend on Render
1. render.com > sign in with GitHub > **New > Blueprint** > choose this repository. It reads `render.yaml`.
2. Fill in the values it asks for:
   - `MONGODB_URI`: same as your local `backend/.env`
   - `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD`: the Super Admin sign-in (the account already exists in your database, so these only matter on a new database)
   - `CORS_ORIGINS` and `FRONTEND_URL`: put `https://x` for now; you set the real ones in step 4
3. Deploy. When it is live, open `https://<your-api>.onrender.com/api/health`. It should answer `ok`.

Free Render services sleep after 15 minutes without visits, so the first visit afterwards takes about a minute to wake.

## 2. Main website on Vercel
1. vercel.com > **Add New > Project** > import the repository.
2. **Root Directory:** `main-site`. Framework: Vite (auto). 
3. **Environment variables:**
   - `VITE_API_URL` = `https://<your-api>.onrender.com/api`
   - `API_URL` = the same value (used for link previews)
4. Deploy.

## 3. Admin panel on Vercel
Same as step 2 but a second project: **Root Directory:** `admin-panel`, and only `VITE_API_URL` = `https://<your-api>.onrender.com/api`.

## 4. Tell the backend where the sites are
In Render > the API > **Environment**:
- `CORS_ORIGINS` = `https://<main-site>.vercel.app,https://<admin-site>.vercel.app` (no spaces, no trailing slash)
- `FRONTEND_URL` = `https://<main-site>.vercel.app`

Save; Render redeploys. Then open the admin address, sign in, and check Team, Events and Settings.

## 5. After it is live
- In `main-site/index.html` and `main-site/src/cards/site.js`, replace `www.aws-sbg-szabist.vercel.app` with your real main-site address (link previews and card QR codes).
- Optional later: a custom domain (Vercel > Settings > Domains), Cloudinary keys for image uploads, SMTP details for emails.
- The Google Form registration link (`docs/GOOGLE_SHEET_SETUP.md`) now has a public API address to use.
