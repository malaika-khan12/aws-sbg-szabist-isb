# AWS SBG SZABIST — Backend API (Express + MongoDB)

## Run it
```bash
npm install
cp .env.example .env        # fill MONGODB_URI, JWT_SECRET, Cloudinary keys, seed admin
npm run seed                # creates the first Super Admin + default settings
npm run dev                 # http://localhost:5000
```
Only Super Admins can create other admins (`POST /api/admin/users`). There is no public registration route.

## Auth & roles
JWT (8h) sent as `Authorization: Bearer <token>` or an httpOnly cookie. Passwords: bcrypt (cost 12). Every request re-checks the admin in the DB, so deactivation / role changes / password resets take effect immediately.

| Role | Permissions |
|---|---|
| super_admin | everything, incl. admin users |
| event_manager | dashboard, events, registrations, messages, media |
| content_manager | dashboard, settings, team, sponsors, messages, media |
| recruitment_manager | dashboard, recruitment |

Extra permissions can be added per account on top of the role.

## Admin API (all under `/api/admin`, auth required)
| Area | Endpoints |
|---|---|
| Auth (`/api/auth`) | `POST /login`, `POST /logout`, `GET /me`, `POST /change-password` |
| Dashboard | `GET /dashboard` (real DB counts + recents) |
| Events | `GET/POST /events`, `GET/PUT/DELETE /events/:id`, `PATCH /:id/publish\|unpublish\|mark-upcoming\|mark-completed`, `PATCH /:id/registration` |
| Registrations | `GET /registrations` (q, event, department, semester, status, sort, page), `GET /summary?event=`, `GET /export` (CSV), `GET/DELETE /:id`, `PATCH /:id/status` |
| Team | CRUD `/team`, `PATCH /team/reorder`, `GET /team/categories` |
| Sponsors | CRUD `/sponsors`, `PATCH /sponsors/reorder`, `GET /sponsors/categories` |
| Settings | `GET /settings`, `PUT /settings/:section` (general, homepage, community, social, seo, recruitment) |
| Recruitment | `GET/PATCH /recruitment/status`, positions CRUD, `GET /applications` (+`/export`), `PATCH /applications/:id` (status, notes) |
| Messages | `GET /messages` (type, status, q), `GET /counts`, `PATCH /:id` {status}, `DELETE /:id` |
| Media | `POST /media/upload?folder=`, `PUT /media/:id/replace`, `GET /media`, `DELETE /media/:id` |
| Admin users | `GET/POST /users`, `PUT /users/:id`, `DELETE /users/:id` |

**Images:** upload via `/media/upload` (multipart field `file`), then put the returned `{ url, publicId }` into any image field (`poster`, `photo`, `logo`, …). Cloudinary caps originals at 2400px; delivery URLs can be optimised with `/upload/f_auto,q_auto,w_800/` (the API returns `thumb` and `optimized` variants). Replaced/deleted images are removed from Cloudinary unless still used elsewhere.

## Public API (`/api/public`, no auth)
`GET /settings` (includes `communityUrl` — single source for every Join Community button) · `GET /events`, `GET /events/:slug` · `POST /events/:slug/register` · `GET /team` (groups + recruitment state/closed message) · `GET /sponsors` · `GET /recruitment` · `POST /recruitment/apply` · `POST /contact`

## Registration engine
Status is computed live: **open / closed / full / upcoming** (enabled flag, open/close dates, capacity, event completed). Seats are reserved atomically, so concurrent sign-ups can't oversell. When full: reject, or join the **waitlist** if enabled. Deleting a registration or raising capacity promotes waitlisted people automatically (oldest first). One registration per email per event.

## Security notes
helmet, CORS allow-list, rate limits (global, login 10/15min, forms 20/hr), zod validation, query-param NoSQL-injection guard, `javascript:` URL rejection, CSV formula-injection guard, honeypot on public forms, image type/size limits.
If frontend and API are on different *sites*, use `COOKIE_SAMESITE=none` (HTTPS) and add CSRF protection, or just use the Bearer token.

## Acceptance test mapping (spec §15)
Login → `/auth/login` · events/poster/publish/edit → `/media/upload`, `/events` · open/close registration → `PATCH /events/:id/registration` · view/export → `/registrations`, `/registrations/export` · team/sponsor CRUD + logo → `/team`, `/sponsors` · WhatsApp link → `PUT /settings/community {whatsappUrl}` · recruitment open/close/applications → `/recruitment/*` · homepage/social → `PUT /settings/homepage|social` · messages → `/messages` · logout → `/auth/logout`.

## Also in the API
- `POST /api/integrations/google-sheets/registrations`: receives Google Form responses from an Apps Script (see `../docs/GOOGLE_SHEET_SETUP.md`). Needs `GOOGLE_SHEETS_REGISTRATION_SECRET` and `GOOGLE_SHEETS_REGISTRATION_EVENT_ID`.
- Team groups: President, Vice President & Executive, then Operations, Media, Events, Technical, Outreach (`config/constants.js`).
- Emails (confirmations, tickets, password reset) need the `SMTP_*` settings; the WhatsApp invite in emails comes from `WHATSAPP_COMMUNITY_URL` and is left out when empty.
