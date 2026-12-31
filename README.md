# UKADA RIDE — Phase 1 (PRD rebuild, 31 Dec 2026)

Bolt/Uber core loop for okada & keke in Ukana, Essien Udim and Ikot Ekpene.
Live: https://ukada.fidetv.online · Cloudflare Pages + D1 (free) · same repo, main.

## Core loop
Book (landmarks, upfront fare ₦250 okada / ₦400 keke base) → driver accepts →
arrived → passenger PIN → trip → pay cash/transfer → rate.
Searching trips expire after 90 seconds. No fake availability: online driver
count is real. Chat, call (tel:), share-trip link, SOS to Control.

Roles: passenger, driver (Control-approved before going online), Control/Super Admin
(driver approvals, live board, manual assign).

Seeded test accounts (change password / go offline when real drivers launch):
- test.driver@ukada.fidetv.online / UkadaTest2027! (approved, online at Poly Gate)
- test.passenger@ukada.fidetv.online / UkadaTest2027!

Old build rollback tag: `pre-prd-rebuild-2026-12-31`.
Phase 2 (commission, parcel, bargaining, scheduled) returns only after the core
loop proves out with real trips. Phase 3: Paystack, WhatsApp booking, APK.

## Develop
npm install · npm run build · npm test
Deploy: push to main (Cloudflare Pages auto-deploy), D1 binding `DB` in wrangler.toml.
