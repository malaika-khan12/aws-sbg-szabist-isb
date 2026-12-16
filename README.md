# AWS Student Builder Group · SZABIST Islamabad

The website and executive admin panel for the AWS Student Builder Group chapter at SZABIST Islamabad.

- **Main site**: the public website (home, events, team, sponsors, contact, join the core team).
- **Admin panel**: a separate site where only executives sign in to manage events, registrations, team, sponsors, messages and settings.
- **Backend**: one API and MongoDB database shared by both sites. A change made in the admin panel shows up on the main site.

```
main-site/     React + Vite + Tailwind: public website            http://localhost:5173
admin-panel/   React + Vite + Tailwind: executives-only panel      http://localhost:5174/admin
backend/       Node.js + Express + MongoDB API                     http://localhost:5000
docs/          Setup guides (Google Sheet registrations)
```

## What is on the site

- **Home**: animated cloud-network background, a live terminal in the hero, the next-event bar with countdown, the five teams, events, partners and contact.
- **Events**: event pages, registration with seat limits and a waitlist, calendar links, tickets with a QR code, certificates.
- **Team**: five teams (Operations, Media, Events, Technical, Outreach) plus Leadership. The section starts empty and fills as members are added in the admin panel.
- **Sponsors & partners**: grouped logo walls, with a "partner with us" panel while there are no sponsors yet.
- **Join the core team**: recruitment applications that can be opened and closed from the admin panel.
- **Day and night themes**, and reduced-motion support for the animations.

## Admin panel

Sign-in is limited to executives. There is no public sign-up: a Super Admin creates every account (Users page).

| Role | Can manage |
|---|---|
| `super_admin` | everything, including admin accounts |
| `event_manager` | dashboard, events, registrations, messages, media |
| `content_manager` | dashboard, settings, team, sponsors, messages, media |
| `recruitment_manager` | dashboard, recruitment |

Extra permissions can be added to a single account on top of its role. Passwords are hashed, sessions last 8 hours, and the API re-checks the account on every request.

## Run it on your computer

You need Node.js 18 or newer and a MongoDB database (a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster works).

```powershell
# 1. Backend
cd backend
npm install
copy .env.example .env      # then fill in the values below
npm run dev                 # API on http://localhost:5000

# 2. Main site (new terminal)
cd main-site
npm install
npm run dev                 # http://localhost:5173

# 3. Admin panel (new terminal)
cd admin-panel
npm install
npm run dev                 # http://localhost:5174/admin
```

Both sites send `/api` requests to the backend on port 5000 while you develop.

### Backend `.env`

| Variable | What it is |
|---|---|
| `MONGODB_URI` | Your MongoDB connection string, with the database name, e.g. `...mongodb.net/aws_sbg_szabist?retryWrites=true&w=majority` |
| `JWT_SECRET` | Long random text (32+ characters) used to sign logins |
| `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | The first Super Admin, created on first start when no admin exists yet. Password: 10+ characters |
| `CORS_ORIGINS` | Addresses allowed to call the API (both sites) |
| `FRONTEND_URL` | Public site address, used in password-reset emails |
| `CLOUDINARY_*` | Optional until you upload images (posters, logos, photos) |
| `SMTP_*`, `MAIL_FROM` | Optional until you want emails ("Forgot password", tickets) |
| `WHATSAPP_COMMUNITY_URL` | Optional: a WhatsApp invite to include in registration emails |
| `GOOGLE_SHEET_TEAM_CSV_URL` | Optional: the team sign-up sheet as a CSV address; fills the Team section (see below) |
| `GOOGLE_SHEETS_REGISTRATION_*` | Optional: event form responses into Registrations (see below) |

`backend/.env` is ignored by git. Never commit it.

### Sample content

`npm run seed:demo` (in `backend/`) adds a little starter text, two recruitment positions and one sample event. It is optional.

## Google Form sheets

- **Team sign-up form:** the API reads the response sheet every few minutes and fills the Team section (`GOOGLE_SHEET_TEAM_CSV_URL`). Works from your computer too.
- **Event registration form:** responses can flow into the admin Registrations page (needs the backend deployed).

Steps for both: [docs/GOOGLE_SHEET_SETUP.md](docs/GOOGLE_SHEET_SETUP.md).

## Making it your own

- **Logo**: the chip mark is a placeholder. Replace it with the official AWS Student Builder Group logo: `Mark` and `Wordmark` in `main-site/src/public/shared.jsx` and `admin-panel/src/components/brand.jsx`, and `public/brand/chapter-badge.svg` in both apps.
- **Colours**: purple tones live in `main-site/tailwind.config.js` (the `azure` scale is purple now; the name is left from the older project) and `main-site/src/hero.css`.
- **Background animation**: `main-site/src/public/CloudField.jsx` (one canvas, no libraries).
- **Teams**: `backend/config/constants.js` (`TEAM_CATEGORIES`) and `admin-panel/src/admin/teamGroups.js`. The team descriptions on the home page are in `main-site/src/public/HomeTeams.jsx`.
- **Social links, community link, about text, footer**: the admin panel's Settings page.

## Deploying

The two sites are static builds (`npm run build`, output in `dist/`) and each has a `vercel.json`, so they deploy to Vercel (or any static host) as two separate projects. The backend runs on any Node host (Render, Railway and similar).

1. Deploy the backend, set the same variables as `.env`, and set `CORS_ORIGINS` to the two site addresses.
2. In each site, set `VITE_API_URL` to `https://<your-api>/api` (see each folder's `.env.example`).
3. Set `FRONTEND_URL` on the backend to the public site address.
4. In `main-site/api/og.js`, replace `REPLACE-WITH-YOUR-API-URL` with your API address (link previews for events).

If the sites and the API sit on different domains, read the cookie note in `backend/README.md` (`COOKIE_SAMESITE`).

## Status and known gaps

- The ID-card artwork in the admin panel's Cards page is still the old project's design and needs redesigning for AWS.
- The logo is a placeholder until the official one is added.
- Email, image uploads and the Google Sheet sync are built but need their keys and a deployed backend to run.
- Security basics are in place: login rate limits, input validation, CORS allow-list, hashed passwords, and a secret check on the Google Sheet endpoint.

AWS and the AWS logo are trademarks of Amazon.com, Inc. This is a student community site and is not an official AWS website.
