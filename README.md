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
1. Create D1 database `ukada`; apply `migrations/0001_init.sql`.
2. Create Pages project `ukada` from this GitHub repo, branch `main`,
   build `npm run build`, output `dist`.
3. Bind D1 as `DB`; set secrets `SESSION_SECRET`, `SUPER_ADMIN_SETUP_TOKEN`;
   vars `APP_URL=https://ukada.fidetv.online`, `SUPER_ADMIN_EMAIL=fidetvonline@gmail.com`.
   Optional server-only `GEMINI_API_KEY`.
4. Add custom domain `ukada.fidetv.online`.

## Develop
`npm install`, `npm run dev`, `npm test`, `npm run lint`, `npm run build`.
