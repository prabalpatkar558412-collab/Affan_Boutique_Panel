# Verification record — 2 December 2026

## Executed successfully

| Check | Actual result |
| --- | --- |
| Admin `npm run typecheck` | Passed |
| Admin `npm run lint` | Passed with zero warnings |
| Admin `npm test` | 9 tests passed |
| Admin `npm run build` | Passed, Next.js 16.4.6 production bundle and session proxy generated |
| Mobile `npm run typecheck` | Passed |
| Mobile `npm run lint` | Passed with zero warnings |
| Mobile `npm test` | 110 tests passed |
| Local HTTP page smoke test | All 25 checked pages returned HTTP 200 |
| Local `/api/health` | HTTP 503, correctly reports configured/database/authentication/storage/verified as false |

HTTP page checks covered dashboard, products, categories, collections, inventory, orders, customers, coupons, homepage, hero banners, promotional banners, splash, announcements, media, payments, shipping, reports, analytics, support, admin users, roles, activity, settings, setup and login. HTTP 200 verifies server rendering, not interactive browser or live CRUD behavior.

The nine admin tests include an isolated PostgreSQL integration test using PGlite. Its assertions exercise both migrations, real SQL policies/functions, permitted and forbidden reads/writes, category create/update/delete, stock version checks, negative-stock rejection, protected product deletion, last-admin protection, audit history, paid revenue calculations, quote-without-order behavior, COD creation, unchanged retries, changed retries, overselling, owner-scoped cancellation, once-only restoration, draft/published hero visibility, coupon redemption limits and COD receipt recording. Auth and Storage schemas are stubbed for that database test.

The mobile suite runs with the existing local development defaults. It protects the original application behavior and expanded order status filters. It does not prove that remote synchronization works on a device.

## Not executed / blocked

- Existing hosted schema inspection, applying migrations, live Supabase connectivity, real admin/customer login, reset-email delivery, authenticated Storage upload and cross-app synchronization: **no Supabase URL/key or live project session was supplied**.
- Browser interaction and responsive visual verification: not completed. The browser automation host was unavailable during the earlier preview attempt; only HTTP checks are claimed here.
- Android/iOS runtime checks and native splash configuration/animation parity: not executed on a device.
- Online payment charging/refunding/webhook processing: no provider integration or credentials configured.
- Full production readiness: not claimed. Remaining product integration limits are listed in INTEGRATION.md, including memory-only customer sessions, some local account/cart display behavior, custom-size compatibility and reference-safe media deletion.

No customer, product, order or inventory data was changed in a hosted project. No database connection success is inferred from environment-variable presence.
