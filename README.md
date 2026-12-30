# UKADA Ride

Hyperlocal Okada & Keke ride-hailing for Ukana, Ikot Ekpene and Akwa Ibom State.
Fares start at ₦250 (Okada) and ₦400 (Keke), cash paid to driver.

## Stack (free tier)
- React + Vite frontend on Cloudflare Pages
- Cloudflare Pages Functions API in `worker/api.js` (`functions/api/[[path]].js`)
- Cloudflare D1 database `ukada` (binding `DB`), schema in `migrations/`
- MapLibre maps, PWA

## Accounts
Passenger, driver (application reviewed by admin), admin/dispatch, and one Super Admin.
Super Admin setup: set `SUPER_ADMIN_SETUP_TOKEN` secret, open the app, Sign in → Super Admin setup,
use fidetvonline@gmail.com, then remove the token secret.

## Cloudflare setup
1. Create D1 database `ukada`; apply `migrations/0001_init.sql`, then `migrations/0002_features.sql`.
   (API also self-applies 0002 DDL if missing, so deploy order cannot break the site.)
   Optional var `WHATSAPP_BOOKING_NUMBER` for WhatsApp booking deep link (no unofficial API).
2. Create Pages project `ukada` from this GitHub repo, branch `main`,
   build `npm run build`, output `dist`.
3. Bind D1 as `DB`; set secrets `SESSION_SECRET`, `SUPER_ADMIN_SETUP_TOKEN`;
   vars `APP_URL=https://ukada.fidetv.online`, `SUPER_ADMIN_EMAIL=fidetvonline@gmail.com`.
   Optional server-only `GEMINI_API_KEY`.
4. Add custom domain `ukada.fidetv.online`.

## Develop
`npm install`, `npm run dev`, `npm test`, `npm run lint`, `npm run build`.

## Features
Fixed upfront fare or propose-your-fare bargaining (driver accept/counter, passenger chooses),
ride PIN start, share-trip live link + WhatsApp share, trusted contacts + auto-share night,
saved places, recent destinations, scheduled rides, multi-stop, parcel/send with recipient PIN
and proof photo, driver safety score (GPS speed, possible/review), helmet checklist, document
expiry, payout requests, no-driver callback queue, admin phone/WhatsApp booking,
female-driver preference, luggage/extra-passenger surcharges. All actions audit-logged.

## Frontend (rebuilt 2026-12-30)
Clean structure, no 3D/demo data: `src/App.tsx` shell + polling, `src/views/`
(Home booking hero + map, Passenger, Driver, Admin, Auth), `src/components/`
(BookingForm, MapLibre/OSM Map with landmark fallback, TripCard chat/ring/PIN/share/SOS),
`src/lib/` (api types, pure fare logic shared with tests), plain CSS blue tokens in
`src/styles.css`. Worker API, D1 schema and migrations unchanged.
