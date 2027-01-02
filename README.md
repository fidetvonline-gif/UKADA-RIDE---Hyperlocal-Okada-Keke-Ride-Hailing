# UKADA RIDE: Phase 1 (PRD rebuild, 31 Dec 2026)

Bolt/Uber core loop for okada & keke in Ukana, Essien Udim and Ikot Ekpene.
Live: https://ukada.fidetv.online · Cloudflare Pages + D1 (free) · same repo, main.

## Core loop
Book (landmarks, upfront fare ₦250 okada / ₦400 keke base) → driver accepts →
arrived → passenger PIN → trip → pay cash/transfer → rate.
Searching trips expire after 90 seconds. No fake availability: online driver
count is real. Chat, call (tel:), share-trip link, SOS to Control.

Roles: passenger, driver (Control-approved before going online), Control/Super Admin
(driver approvals, live board, manual assign).

Launch state: seeded test accounts are disabled before public launch so the online
driver count is never fake. Real drivers register, UKADA Control approves them,
then they go online with live GPS. Passengers can use a landmark or current
location, see the upfront fare, share the trip, use SOS, pay cash or transfer,
confirm payment and rate the driver.

Old build rollback tag: `pre-prd-rebuild-2026-12-31`.
Full free feature set: sequential nearest-driver dispatch, scheduled rides,
one or two stops, parcel delivery, book for someone else, fixed or negotiated
fare with driver offers, luggage and extra passengers, promo codes, saved
places, trusted contacts, support tickets, notifications inbox, driver
preferences and document expiry, earnings and commission ledger, Control
analytics, announcements, fare and promo controls, SOS handling, place search
(Photon) and route estimates (OSRM) with local fallback. Cash and transfer
remain the payment methods until Paystack documents are complete.

## Develop
npm install · npm run build · npm test
Deploy: push to main (Cloudflare Pages auto-deploy), D1 binding `DB` in wrangler.toml.
