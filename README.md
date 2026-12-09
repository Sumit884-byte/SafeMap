# SafeMap

https://safemap-nine.vercel.app

https://safemap-ynvw.onrender.com/

A personal safety and travel companion. It combines emergency tools, safety guides, trip and route planning, community reports, a built-in safety assistant and an offline mode. It works worldwide and goes deeper for India.

SafeMap labels where every piece of safety information comes from and how far to trust it. It does not invent scores, ratings, incidents or emergency numbers, and it never claims it has called, alerted or messaged anyone.

## The problem

People in unfamiliar places need three things quickly: the right emergency number, a clear next step, and a way to reach someone they trust. Many safety apps hide how reliable their data is or show confident "safety scores" that nobody can check. SafeMap shows its sources, separates verified facts from community reports and general advice, and keeps the essentials usable without internet.

## Features

| Area | What it does | Works offline |
|---|---|---|
| Dashboard | Emergency number, readiness progress, trips, recent reports (with age), guide shortcuts, and a table of where each data set comes from | Yes (reports show a saved copy) |
| Emergency Center | Numbers by country with source and verification status, a message you prepare and send yourself, trusted contacts (add, edit, delete, primary), optional emergency profile, readiness checklist, nearby hospitals and police | Yes, except nearby search |
| Check-in timer | Set a time; if you do not confirm you are safe, SafeMap prompts you and fills in your prepared message. It cannot alert anyone itself and only runs while the app is open or the browser keeps the page alive | Yes |
| Live location sharing | Opt-in, expiring (up to 8 hours) link a trusted person can open to follow your latest position. The server keeps no history and erases the position when sharing ends. Works only while SafeMap is open on your phone | No |
| Fake call | Simulated incoming call with a ringtone, to leave an uncomfortable situation. No real call is made | Yes |
| Quick SOS | One-tap call links, loud alarm, prepared text with your location, and a plain statement of what the app can and cannot do | Yes (location needs a GPS fix) |
| Safety guides | 13 guides (lost, followed, threats, disruptions, lost documents, lost phone, medical, disasters, unsafe accommodation, transport, night travel, scams, digital security), each with priorities, steps, things to avoid, when to call, reminders | Yes |
| Plan: trips | Destination, dates, accommodation, transport, itinerary, a checklist that adapts to the trip (documents, arrival, return), progress | Yes |
| Plan: routes | Real routes (walking, cycling, driving) with alternatives on a map. Per route: distance, estimated time, recorded street lighting (lit, unlit, no data) with a confidence level, nearby hospitals, police and transit, and nearby community reports. Saved routes keep their last result | Saved results only |
| Community reports | Seven categories, location (search, GPS or map), date and time, optional photo, status, duplicate merging, "I saw this too", correction requests, history, guidelines | Reports queue offline and send later |
| Assistant | Answers from SafeMap's guides and emergency records, builds checklists, looks up numbers, refuses to rate a place, says when it has no data. Optional generative answers if the server has an AI key (opt-in per question, labelled unverified) | Built-in assistant: yes |
| Notes | Addresses, accommodation, travel, transport, emergency instructions; categories, search, edit, delete | Yes |
| Search | One search over guides, emergency info, reports, trips and notes, with type filters | Yes |
| Map | The original SafeMap map: world safety index, police and hospitals, street lighting, street audit, official police crime data where published, India city and state figures | No |
| Settings | Account, optional sync, location permission explanation, install, export, import, delete | Yes |
| Admin | Report moderation, feedback, emergency data with sources, data-quality counts, roles, audit log | No |

Languages: the original map and SOS screens keep their six languages (English, Hindi, Spanish, French, Arabic, Portuguese). The new screens are English only.

## Information quality

Every record carries one of these labels (`src/core/quality.js`):

- **Official source**: named source and a verification date.
- **Community report, reviewed** or **unverified**: submitted by people; unverified until a moderator reviews it, and never shown as a confirmed incident.
- **Compiled list**: SafeMap's curated emergency numbers (no verification date) and India NCRB figures compiled in this repository, not re-checked against the original tables.
- **Public list**: numbers taken from Wikipedia's list.
- **OpenStreetMap**: volunteer-mapped; missing data means unknown, not absent.
- **General guidance**, **Estimate**, **Outdated**.

Administrators can add emergency records that override the built-in ones. A record can only be marked verified with a source and a date.

## What was removed

Earlier versions displayed composite "safety scores", risk tiers, route verdicts, dark-spot lux readings and police-booth locations for India with no citation. They could not be verified, so the road hotspots, safety infrastructure, dark spots, preset commute routes and all scores and tiers were deleted. City and state crime counts remain, labelled as compiled.

## Architecture

```
index.html, src/        Vite single-page app, vanilla JS, Leaflet
  main.js, shell.js     boot, hash router, navigation, offline banner
  app.js, map.js        original map controller (map view, SOS dialog)
  views/                dashboard, emergency, guides, plan, routes, reports, notes,
                        assistant, search, settings, feedback, admin (lazy loaded)
  core/                 store (local-first), api, sync, quality labels, html escaping,
                        dialogs, location picker, report data
  content/              guides, checklists, emergency records with provenance
  assistant/engine.js   offline retrieval assistant (pure, tested)
  routing.js            route fetching and lighting analysis (pure parts tested)
  sw-template.js        service worker, built into dist/sw.js
server/                 Node HTTP server, no framework, no runtime dependencies
  app.js                router, CSRF, rate limits, security headers, static files
  handlers/             auth, reports, sync, admin, misc
  db.js                 SQLite schema (built-in node:sqlite)
tests/                  server and unit tests; tests/e2e browser tests
```

Technologies: Vite, Leaflet, Node 22.13+ (built-in SQLite), service worker. Runtime dependencies are unchanged (`leaflet`, `lucide`); `playwright-core` is a dev dependency for browser tests.

## Install and run

```bash
npm install
npm run build
npm start            # server + app on http://localhost:8787
```

For development, run `npm run dev:server` and `npm run dev` in two terminals. Vite on http://localhost:5173 proxies `/api` to the server.

### Public demo on Render (free)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/alwaysalearner1234/SafeMap)

`render.yaml` deploys the full app on Render's free plan in demo mode. Nothing needs to be filled in: Render generates the encryption key and provides the public address.

- Anyone can sign in with the shared demo account: **demo@safemap.app** / **safemap-demo-2026** (shown on the sign-in screen with a one-click button). Sync, password change, two-factor sign-in and account deletion are off for it, so visitors cannot lock each other out or see each other's data.
- Visitors can also create their own accounts, which have every feature.
- Free-plan limits: the service sleeps after 15 minutes without visitors and takes about a minute to wake. Its disk is not kept, so all accounts and reports are wiped on every restart, redeploy or sleep. The demo account is recreated each time.
- For real use, switch to the persistent setup at the bottom of `render.yaml` (paid plan with a disk).
### Deploying the full app (server + frontend)

The server keeps its data in a SQLite file, so it needs a host with a persistent disk. Vercel functions do not have one, which is why the Vercel site runs without the server.

With Docker:

```bash
docker build -t safemap .
docker run -d -p 8787:8787 -v safemap-data:/data \
  -e DATA_ENCRYPTION_KEY="$(node server/cli.js keygen)" \
  -e PUBLIC_URL=https://your-domain.example safemap
```

Keep a copy of the encryption key: without it, synced data cannot be read. The image runs as a non-root user, stores the database in `/data`, and has a health check on `/api/config`.

On Render, `render.yaml` sets up the service and a 1 GB disk (New > Blueprint, then fill in the secret variables). Railway, Fly.io or any VPS also work with the Dockerfile: mount a volume at `/data`.
The frontend also works with no server at all (for example on Vercel as a static site). Then accounts, community reports, feedback, sync and admin are unavailable, and everything saved on the device still works. `vercel.json` sets the security headers for that mode.

## Environment variables

See `.env.example`. Required in production: `NODE_ENV=production` and `DATA_ENCRYPTION_KEY` (generate with `npm run keygen`). Optional: `ADMIN_EMAILS`, `PORT`, `DATA_DIR`, `TRUST_PROXY`, and `LLM_API_KEY` / `LLM_API_URL` / `LLM_MODEL` for any OpenAI-compatible chat API. Secrets stay on the server and are never sent to the browser.

## Database

SQLite, created automatically at `DATA_DIR/safemap.db` (tables: users, sessions, reports, report_confirmations, report_images, feedback, emergency_info, user_data, audit_log). Back up the file and the encryption key together. Grant roles with `npm run grant -- user@example.com admin`.

## API

All writes need the `X-SafeMap-Client: 1` header and a JSON body. Auth uses an HttpOnly session cookie.

| Method and path | Access | Purpose |
|---|---|---|
| GET `/api/config` | public | server capabilities |
| POST `/api/auth/register`, `/login`, `/logout`; GET `/api/auth/me` | public | accounts |
| POST `/api/me/password`; GET `/api/me/export`; DELETE `/api/me` | user | password, data export, account deletion |
| GET `/api/reports?bbox=&category=` | public | reports (never reporter identity; rejected hidden) |
| POST `/api/reports` | public, rate limited | submit (merges duplicates within 60 m and 21 days) |
| GET `/api/reports/mine`, `/api/reports/:id/status`; POST `/api/reports/:id/confirm` | user / public | tracking and confirmations |
| GET `/api/images/:id` | public | report photo (JPEG, metadata stripped) |
| GET, POST `/api/sync` | user | versioned sync with conflict detection |
| GET `/api/emergency` | public | admin-managed emergency records |
| POST `/api/feedback` | public, rate limited | feedback, suggestions, corrections |
| POST `/api/assistant` | public, rate limited | optional generative answer (503 if not configured) |
| `/api/admin/*` | moderator / admin | reports, feedback, stats, emergency CRUD, roles, audit |

## Offline mode

After the first load a service worker caches the app. Offline you can open emergency numbers, contacts, the emergency profile, guides, trips and checklists, notes, search, the built-in assistant and previously saved routes. Reports you write offline are queued (up to 5) and sent when you reconnect. Maps and tiles, route comparison, nearby search, live reports, accounts and the AI answer need internet, and the app says so.

Sync is optional: sign in and turn it on in Settings. Each record has a version. If the server has a newer version, it is kept and your edit is saved as an item marked "(conflicted copy)" so nothing is lost.

## Privacy and security

- Data stays on the device unless you sign in and turn sync on, submit a report or send feedback. Local data is not encrypted on the device.
- Location is read only when you press a button; manual entry is always available.
- Two-factor sign-in (authenticator app, TOTP) is available in Settings; the secret is stored encrypted.
- Passwords: scrypt with per-user salts. Sessions: random tokens stored hashed, HttpOnly SameSite=Lax cookies.
- Synced data: AES-256-GCM at rest. The server can decrypt it (not end-to-end encrypted).
- CSRF custom header, JSON-only bodies, body size limits, rate limits, parameterised SQL, escaped HTML templating, Content-Security-Policy, path-traversal protection.
- Reports: coordinates rounded to about 11 m, phone numbers and emails removed from text, photos re-encoded in the browser and EXIF stripped again on the server, JPEG-only with signature checks.
- Moderators never see reporter identity. Users can export their data and delete their account.

## Tests

```bash
npm test             # 32 server and unit tests
npm run test:e2e     # 21 browser tests (needs Microsoft Edge or Chrome), including an axe accessibility scan
```

## Known limitations

- Emergency numbers are not officially verified until an administrator records a source and date. Check locally.
- Route lighting depends on OpenStreetMap tags; many streets have none, and the app reports that as "no data".
- India figures are compiled, not re-verified against NCRB tables.
- New screens are English only (the original map and SOS screens have six languages). Translating them needs a refactor of the new views and native-speaker review. Guides are general advice, not tailored to local law.
- Live sharing updates only while SafeMap is open (web pages cannot track location in the background), and anyone with the link can see the position until it ends.
- Offline map tiles are not cached. The public routing, search and Overpass services have usage limits.
- The generative assistant was tested against a mock server, not a live provider.
- Password reset and email verification need SMTP settings and PUBLIC_URL; they were tested against a mock SMTP server, not a live mail provider. No push notifications. Two-factor recovery codes are not implemented, so keep your authenticator key safe.
- Rate limiting is in memory, so it resets on restart and is per process.
- Anonymous report submission can be abused; moderation is the control.

## Possible next steps

Two-factor recovery codes, optional on-device encryption, per-language translation of the new screens, offline map regions, scheduled check-in reminders, verified emergency records for more countries, and an automated accessibility audit.

## Data sources

OpenStreetMap contributors (Overpass, Photon, routing.openstreetmap.de), Esri map tiles, data.police.uk, City of Chicago and DataSF open data, Georgetown Institute WPS Index 2025 (Gallup), Wikipedia list of emergency telephone numbers (CC BY-SA 4.0), Natural Earth boundaries, NCRB "Crime in India" (compiled).
