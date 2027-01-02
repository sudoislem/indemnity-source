# Indemnity

Indemnity is a mobile-responsive full-stack web platform for forest fire compensation claims in Algeria. It moves a paper-based process into one trackable digital flow: a citizen files a claim with photos, a location on the map, and an estimated value in DA; staff review, resolve, or refuse it with a reason; every action is recorded in the claim timeline and the audit log; and every claim code can be verified publicly without exposing private citizen data.

The interface is minimal and themeable: pure white background, pure black text, and fire orange accents by default, with a persisted dark theme toggle. It uses French by default, with English and Arabic available with full RTL support, native scrolling with GSAP motion, and clean JavaScript and JSX.

## Stack

- Client: React 19, Vite, React Router, Mantine UI, GSAP with ScrollTrigger, MapLibre GL JS with OpenFreeMap tiles, Recharts, i18next, Firebase Web SDK, Google Sans Flex, Google Sans Code, and IBM Plex Sans Arabic.
- Data and identity: Firebase Auth, Firestore, and Cloud Storage, with local Firebase Emulators for development.
- Input protection: built-in image captcha generated and verified server-side, with one-time tokens and expiry.
- Server: Node.js ESM, Express, Zod validation, Helmet, CORS, express-rate-limit, multer, sharp, Firebase Admin SDK.

## Repository layout

- `client/` contains the Vite React app: public pages, auth pages, citizen portal, staff pages, i18n locales, shared components, and the design system in `src/base.css` and `src/design.css`.
- `server/` contains the Express API, Firebase Admin setup, validation schemas, security middleware, services, routes, seed fixtures, and the syntax check script.
- `firebase.json`, `firestore.rules`, `firestore.indexes.json`, and `storage.rules` hold Firebase configuration and security rules.
- `client/.env.example` and `server/.env.example` list the environment variables for both apps.

## Prerequisites

- Node.js 20 or newer and npm.
- Java 11 or newer for the Firebase Emulators.
- Firebase CLI is installed as a root dev dependency.

## Local setup

1. Install all dependencies:

   ```bash
   npm run install:all
   ```

2. Create local environment files from the examples:

   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```

   The examples use the Firebase project `indemnity-2ab82` and local emulator hosts. The checked-in examples are safe for local emulator work.

3. Start the Firebase Emulators in one terminal:

   ```bash
   npm run emulators
   ```

   Auth runs on port `9099`, Firestore on `8080`, Storage on `9199`, and the Emulator UI on `http://127.0.0.1:4000`.

4. Seed the emulators in a second terminal:

   ```bash
   npm run seed
   ```

   Alternatively, `npm run emulators:seed` starts emulators, runs the seed, and exits. The seed script clears emulator data first and refuses to run when emulators are disabled.

5. Start the API and client in a third terminal:

   ```bash
   npm run dev
   ```

   Or run them separately with `npm run dev:server` and `npm run dev:client`.

Local URLs:

- Client: `http://127.0.0.1:5173`
- API health check: `http://127.0.0.1:5050/api/health`
- Emulator UI: `http://127.0.0.1:4000`

## Demo accounts

The seed creates 9 accounts: one super admin, one employee, and seven citizens.

| Role | Email | Password |
| --- | --- | --- |
| Super admin | `admin@indemnity.dz` | `Admin#2026` |
| Employee | `employee@indemnity.dz` | `Employee#2026` |
| Citizen | `citizen@indemnity.dz` | `Citizen#2026` |

Additional seeded citizens use `Citizen#2026`: `yacine@indemnity.dz`, `lila@indemnity.dz`, `mourad@indemnity.dz`, `samira@indemnity.dz`, `walid@indemnity.dz`, and `naima@indemnity.dz`.

The seed also creates 64 claims across 17 wilayas: 15 queued, 33 resolved, and 16 refused, plus history entries, internal and citizen-visible notes, notifications, audit logs, claim codes, and two contact messages.

## Environment variables

Server variables in `server/.env`:

| Variable | Purpose |
| --- | --- |
| `PORT` | API port, default `5050` |
| `NODE_ENV` | `development` or `production` |
| `CLIENT_ORIGIN` | Comma-separated allowed browser origins for CORS |
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIREBASE_API_KEY` | Web API key used for Identity Toolkit calls |
| `FIREBASE_STORAGE_BUCKET` | Storage bucket name |
| `FIREBASE_SERVICE_ACCOUNT` | Service account JSON or base64 JSON for production; leave empty to use Application Default Credentials |
| `USE_FIREBASE_EMULATORS` | `true` to use local Auth, Firestore, and Storage emulators |
| `FIREBASE_AUTH_EMULATOR_HOST` | Auth emulator host, default `127.0.0.1:9099` |
| `FIRESTORE_EMULATOR_HOST` | Firestore emulator host, default `127.0.0.1:8080` |
| `FIREBASE_STORAGE_EMULATOR_HOST` | Storage emulator host, default `127.0.0.1:9199` |
| `CLUSTER_RADIUS_KM` | Radius for duplicate and proximity warnings, default `25` |
| `CLUSTER_WINDOW_DAYS` | Time window for duplicate and proximity warnings, default `14` |

Client variables in `client/.env`:

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API base URL; leave empty to use the Vite `/api` proxy |
| `VITE_FIREBASE_API_KEY` | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Storage bucket name |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase Web app ID |
| `VITE_FIREBASE_MEASUREMENT_ID` | Firebase measurement ID |
| `VITE_USE_FIREBASE_EMULATORS` | `true` to connect the Web SDK to local emulators |
| `VITE_AUTH_EMULATOR_URL` | Auth emulator URL, default `http://127.0.0.1:9099` |

## Scripts

Root scripts:

| Command | Description |
| --- | --- |
| `npm run install:all` | Install root, server, and client dependencies |
| `npm run emulators` | Start Auth, Firestore, and Storage emulators |
| `npm run emulators:seed` | Start emulators, run the seed, and exit |
| `npm run seed` | Seed already running emulators |
| `npm run dev` | Run API and client together |
| `npm run dev:server` | Run the API with Node watch mode |
| `npm run dev:client` | Run the Vite development server |
| `npm run build` | Build the client for production |
| `npm run check` | Build the client and syntax-check the server |

Package scripts:

- `server`: `dev`, `start`, `seed`, and `check` (syntax check for server and seed files).
- `client`: `dev`, `build`, and `preview` on `http://127.0.0.1:4173`.

## How the app works

### Public area

- `/` is the landing page with a minimal wordmark curtain, large editorial hero, animated text ticker, scroll-driven statement, live registry totals from `/api/public/stats` (People compensated and Undergoing compensations), a four-step process, QR verification section, and footer.
- The header stays hidden while scrolling down and slides back in when scrolling up. On small screens the hamburger opens a full-screen menu that slides down from the top with staggered navigation links, language options, the theme toggle, and account actions.
- `/about` explains the mission, verification steps, and terms.
- `/faq` has searchable FAQ groups and a contact form protected by the image captcha and rate limiting. Messages are stored in `contactMessages`, audited, and create a notification for every active employee and super admin account.
- `/verify` and `/verify/:claimCode` verify a claim code and show masked public metadata only: status, wilaya, commune, dates, and a masked amount. No names, contact details, descriptions, or photos are exposed.

### Authentication

- `/signin`, `/signup`, `/forgot-password`, and `/verify-email` cover the account flow.
- Sign-up and sign-in go through the Express API, which verifies the image captcha, enforces validation and rate limits, and returns a Firebase custom token. The client signs in with `signInWithCustomToken`.
- `GET /api/public/captcha` returns a distorted PNG code drawn from vector blocks with no font dependency, plus a signed challenge id. The client sends `id:answer`; the server checks the signature and the five-minute expiry.
- Verification delivery is environment-aware. With the local Auth emulator no real email can be delivered, so sign-up and `GET /api/auth/verification-link` return an emulator verification link and `POST /api/auth/resend-verification` prepares a new one. The verify-email page shows that link in a local-development box. With hosted Firebase the server sends the verification email through Identity Toolkit (`sendOobCode`), and resend calls the same route.
- Citizens declare their date of birth and must be 18 or older. The server enforces the same rule.
- New accounts receive the `citizen` role in custom claims and in Firestore. Employee accounts are created only by a super admin.

### Citizen portal

- `/portal/claims` lists only the signed-in citizen's claims with search, status filter, pagination, claim details, QR code, printable receipt, edit, and appeal actions.
- `/portal/new` creates a claim with a category, description, wilaya and commune from the 69 wilayas and 1,541 communes dataset, a map-click location constrained to Algeria, compressed proof photos, and an estimated money value in DA. Drafts are saved locally in the browser.
- `/portal/claims/:claimId/edit` allows edits while a claim is queued.
- `/portal/claims/:claimId/receipt` renders a printable receipt with a QR code that opens the public verification page.
- `/portal/settings` and `/staff/settings` share Account Settings: edit first name, last name, username, phone, and email; change password; disable the account; or delete it. Email changes start a new verification flow, disabling signs the account out, and deletion removes the profile, username reservation, and Auth user.
- Citizens can appeal a queued claim after refusal and add or remove photos. Appeals return the claim to the review queue and appear in the timeline.

### Staff area

Staff routes require an `employee` or `super_admin` role.

- `/staff/claims` is the review queue with search, status, category, wilaya, and date filters. Opening a claim shows its details, photos with a lightbox, duplicate and proximity warnings, review notes, timeline, and resolve or refuse actions. Refusal requires a reason.
- `/staff/map` displays clustered claims on a MapLibre map with the full Algeria border and fill highlighted. Clusters expand on click, markers are color-coded by status, hovering shows a tooltip, and clicking a marker opens the review drawer.
- `/staff/dashboard` shows KPI totals, claims over time, status, category, and wilaya charts from Recharts.
- `/staff/citizens` lets staff list, create, edit, enable, disable, reset the password of, and delete citizen accounts. A citizen cannot act on their own account from this route.
- `/staff/employees` is restricted to super admins and manages employee accounts only.
- `/staff/audit` is restricted to super admins and shows the read-only audit log with actor, action, date range filters, target, and metadata.

### Roles and security

- Roles are `citizen`, `employee`, and `super_admin`. The server reads the role from the Firestore user profile and compares it with the verified Firebase custom claim on every protected request. Client-side roles and user IDs are never trusted.
- Disabled accounts and unverified email addresses are blocked server-side.
- Helmet sets security headers, CORS allows only configured origins, Zod validates input, and rate limiters protect the API, auth, signup, and contact endpoints.
- Uploaded photos are limited to four per claim, checked for type and dimensions, re-encoded to WebP with sharp, and served through an authenticated API route that checks claim access.
- Audit logs record auth, claim, account, contact, and appeal actions. Claim history and notes are stored as subcollections.

## API overview

All responses are JSON unless a photo is requested. Errors use one envelope with `error.code`, `error.message`, and optional `error.details`.

- `GET /api/health` returns API status.
- `GET /api/public/stats` returns public registry totals: total claims, requested and disbursed amounts, people compensated, and ongoing (queued) compensations.
- `GET /api/public/verify/:claimCode` returns masked claim verification metadata.
- `GET /api/public/captcha` returns an image captcha challenge with a one-time id for sign-in, sign-up, and contact forms.
- `POST /api/public/contact` stores a contact message.
- `POST /api/auth/sign-up`, `POST /api/auth/sign-in`, `GET /api/auth/me`, `GET /api/auth/verification-link`, and `POST /api/auth/resend-verification` handle registration, sign-in token exchange, current profile, and email verification.
- `GET /api/claims/mine`, `POST /api/claims`, `GET /api/claims/:claimId`, `PUT /api/claims/:claimId`, and `POST /api/claims/:claimId/appeal` handle citizen claims.
- `GET /api/claims/:claimId/photos/:photoId` serves an authorized claim photo.
- `GET /api/account`, `PATCH /api/account`, `POST /api/account/password`, `POST /api/account/disable`, and `DELETE /api/account` let a signed-in user manage their own profile, password, and account access.
- `GET /api/notifications`, `PATCH /api/notifications/:notificationId/read`, and `POST /api/notifications/read-all` handle notifications.
- `GET /api/staff/claims`, `GET /api/staff/claims/:claimId`, `GET /api/staff/claims/:claimId/clusters`, `POST /api/staff/claims/:claimId/resolve`, `POST /api/staff/claims/:claimId/refuse`, `POST /api/staff/claims/:claimId/notes`, `GET /api/staff/map`, and `GET /api/staff/dashboard` power the staff workspace.
- `GET|POST /api/staff/citizens`, `PATCH /api/staff/citizens/:uid`, `POST /api/staff/citizens/:uid/disable|enable|reset-password`, and `DELETE /api/staff/citizens/:uid` manage citizen accounts.
- `GET|POST /api/super-admin/employees`, `PATCH /api/super-admin/employees/:uid`, `POST /api/super-admin/employees/:uid/disable|enable|reset-password`, and `DELETE /api/super-admin/employees/:uid` manage employee accounts.
- `GET /api/super-admin/audit` lists audit logs.

## Firestore data model

- `users/{uid}`: role, names, username, email, phone, date of birth, wilaya and commune codes and names, disabled flag, and timestamps.
- `usernames/{username}`: username reservation document that points to the owning UID.
- `claims/{claimId}`: claim code, owner UID and citizen snapshot, category, description, wilaya and commune, GeoPoint location, requested and approved amounts, status, refusal reason, appeal message and count, photo metadata, search text, and timestamps.
- `claims/{claimId}/history/{entryId}`: submitted, edited, appealed, resolved, and refused events.
- `claims/{claimId}/notes/{noteId}`: internal or citizen-visible review notes.
- `claimCodes/{claimCode}`: unique claim code reservation.
- `notifications/{notificationId}`: per-user notifications for status changes and notes.
- `auditLogs/{logId}`: actor, action, target, metadata, IP, user agent, and timestamp.
- `contactMessages/{messageId}`: public contact form submissions.

## Localization and design

- Locales live in `client/src/i18n/locales/en.js`, `fr.js`, and `ar.js` with matching key sets.
- The selected language is stored in the browser, all three languages are available from the header and mobile drawer, and Arabic sets `dir="rtl"` and mirrors drawers, controls, and directional arrows.
- The default light theme uses background `#FFFFFF`, text `#000000`, and fire orange accent `#FF5A1F`. The dark theme uses `#000000` background, `#FFFFFF` text, and a slightly brighter fire orange. `ThemeToggle` syncs the `data-theme` attribute, `color-scheme`, Mantine's color scheme, and `localStorage`.
- Scrolling is native, so dragging the scrollbar stays stable while GSAP ScrollTrigger drives the motion. Page transitions, hash links, scroll restoration, the intro curtain, hero line reveals, scrub statement, stats, steps, verification band, and the full-page slide curtain on route changes animate on screen. Reduced-motion preferences disable the animations.
- The map uses the accurate Natural Earth Algeria outline with a small border tolerance so coastal and border communes are accepted, and every map view fills and outlines the whole country in fire orange.
- Page titles are simply `Indemnity`. The logo is a pure wordmark, the landing page has no background canvas, and the footer has no oversized wordmark.
- Amounts, counters, dates, coordinates, and tables use tabular numerals.
- Mobile layouts use the full-screen top-sliding menu, stack filters and forms, align the registration grid, and keep one primary task visible at a time.

## Verification

Checks run during development:

- Client production build: `npm --prefix client run build`.
- Server syntax check: `npm --prefix server run check`.
- Locale parity and static key audit: all keys present in all three locales with zero missing static keys.
- Comment audit across client and server source files: zero code comments.
- API flow test against the local emulators covering auth, role guards, claim creation with photo upload, edit, public verification masking, staff notes, resolve, refuse, appeal, dashboard, map, account lifecycle, audit filters, contact, and age validation: 68 checks passed.
- Browser checks for landing, sign-in, citizen claims, QR modal, receipt, new claim map, public verification, staff claims and detail drawer, staff map clusters, dashboard charts, citizen and employee accounts, audit log, mobile drawer, Arabic RTL pages, and the 404 page.

## Inspecting data and the Firebase Console

The app now runs against the hosted Firebase project `indemnity-2ab82` (`USE_FIREBASE_EMULATORS=false` in `server/.env` and `VITE_USE_FIREBASE_EMULATORS=false` in `client/.env`). Data changes appear in the web Firebase Console:

- Authentication users: `https://console.firebase.google.com/project/indemnity-2ab82/authentication/users`
- Firestore data: `https://console.firebase.google.com/project/indemnity-2ab82/firestore/databases/-default-/data`

The hosted project contains the 9 demo accounts and 64 claim fixtures. To reseed the hosted project without clearing existing data, run `SEED_CLOUD=true npm --prefix server run seed`. The script refuses to touch the cloud project unless `SEED_CLOUD=true` is set.

## Verification email delivery

The hosted Auth project sends verification emails through Identity Toolkit (`sendOobCode`) when Email/Password is enabled and the sending domain is authorized. The verify-email page asks the user to open the link in their inbox; resend calls the API route again. In emulator mode no real email can be delivered, so the page shows an **Open verification link** button with the emulator link.

## Deployment

- Source code: `https://github.com/sudoislem/indemnity-source`.
- Vercel project: `indemnity` under the `islemamrani's projects` team.
- `vercel.json` uses Vercel Services: the Vite client is served at `/`, and the Express API is served at `/api/*` from the same deployment. Set the variables from `client/.env` and `server/.env` in the Vercel project for Production and Preview.

## Production Firebase notes

To run against a different hosted Firebase project:

1. Enable Email/Password in Firebase Authentication.
2. Create a Web app and copy its config into `client/.env`. Set `VITE_USE_FIREBASE_EMULATORS=false` and leave `VITE_AUTH_EMULATOR_URL` unused.
3. Create a service account with Firebase Admin, Auth, and Storage permissions. Set `FIREBASE_SERVICE_ACCOUNT` to its JSON or base64-encoded JSON, or provide Application Default Credentials.
4. Set `USE_FIREBASE_EMULATORS=false` in `server/.env`, set the real `FIREBASE_PROJECT_ID`, `FIREBASE_API_KEY`, and `FIREBASE_STORAGE_BUCKET`, and set `CLIENT_ORIGIN` to the deployed client origin. Remove or comment out any `FIREBASE_*_EMULATOR_HOST` variables; firebase-admin uses them even when emulators are off.
5. Deploy `firestore.rules`, `firestore.indexes.json`, and `storage.rules` with the Firebase CLI. The client reads and writes application data through the Express API, so rules should keep direct client access closed.
6. Seed the hosted project with `SEED_CLOUD=true npm --prefix server run seed` (demo accounts) or create the first super admin manually in Firebase Auth and Firestore, set the `super_admin` custom claim, and use the account screens for the rest.

Current hosted project status (`indemnity-2ab82`):

- Production URL: `https://indemnity-pfe.vercel.app`, built with Vercel Services (`client` as the Vite frontend and `server` as the Express API).
- Firestore database `(default)` exists in `europe-west9` (Paris) in production mode with the closed `firestore.rules`; `firestore.indexes.json` is deployed.
- Email/Password is enabled in Firebase Authentication, and the Web app config is in `client/.env`.
- A Firebase Admin service account key is stored base64-encoded in `server/.env` as `FIREBASE_SERVICE_ACCOUNT`.
- Hosted data is reset to accounts only: Firestore keeps the `users` and `usernames` collections, while claims, claim codes, notifications, audit logs, contact messages, and other operational collections are empty.
- Firebase Storage is not enabled because the Spark plan requires Blaze. Claim photos fall back to compressed WebP chunks in the `claimPhotoChunks` Firestore collection; upload, download, and cleanup were tested against the hosted project.
- The Windows clock must match real UTC time. If it drifts by hours, firebase-admin fails with `invalid_grant: Invalid JWT ... Check your iat and exp values`; sync Windows time before starting the API.
- Captcha challenges are stateless HMAC tokens (no in-memory store), so they survive API restarts and multiple instances. The server dev script watches only `src/` to avoid restarts from `node_modules` changes.
