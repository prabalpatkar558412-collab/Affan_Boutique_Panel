# Verification record

## Live connection — 4 December 2026

- Configured the supplied public anon key and matching project URL in ignored `admin-panel/.env.local`. No service-role credential was used. `ADMIN_DEMO_MODE=false`; the local `APP_URL` is `http://127.0.0.1:3001`.
- Inspected the hosted project's public tables/functions and storage buckets through its signed-in SQL Editor. The inspection returned no existing objects. Applied migrations 001 and 002 in order; both returned `Success. No rows returned`.
- Live `storefront_content()` and `storefront_catalog()` requests returned HTTP 200. The catalogue is empty. Supabase Auth settings and the `boutique-media` list check returned HTTP 200.
- An anonymous read of `admin_users` returned HTTP 401 / PostgreSQL `42501` (permission denied), as intended.
- Started the local admin server on port 3001. Its actual `/api/health` returned HTTP 200 with `configured`, `database`, `authentication`, `storage` and `verified` all true. `/login` returned HTTP 200; unauthenticated `/dashboard` redirected to `/login` with HTTP 307.
- All 11 admin tests passed using `node --experimental-strip-types --test --test-isolation=none tests/*.test.mjs`. The normal `npm test` runner was blocked by sandbox `spawn EPERM`; the same test files passed without child-process isolation. This includes the isolated PostgreSQL migration and access-control test.
- The Supabase Authentication page shows no users. The first Auth user and corresponding `admin_users` entry still need to be created. Real administrator login, reset email, authenticated uploads, live record mutations, customer-device synchronization and production deployment have not been verified.

The following results describe the earlier implementation run and do not supersede the live connection checks above.

## Implementation checks — 2 December 2026

### Executed successfully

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

### Not executed / blocked in the original run

- Existing hosted schema inspection, applying migrations, live Supabase connectivity, real admin/customer login, reset-email delivery, authenticated Storage upload and cross-app synchronization: **no Supabase URL/key or live project session was supplied**.
- Browser interaction and responsive visual verification: not completed. The browser automation host was unavailable during the earlier preview attempt; only HTTP checks are claimed here.
- Android/iOS runtime checks and native splash configuration/animation parity: not executed on a device.
- Online payment charging/refunding/webhook processing: no provider integration or credentials configured.
- Full production readiness: not claimed. Remaining product integration limits are listed in INTEGRATION.md, including memory-only customer sessions, some local account/cart display behavior, custom-size compatibility and reference-safe media deletion.

No customer, product, order or inventory data was changed in a hosted project. No database connection success is inferred from environment-variable presence.

## UI refinement verification - 4 December 2026

- Implemented within admin-panel only. Customer mobile source, database migrations and hosted records were not changed by this UI pass.
- TypeScript and ESLint completed successfully. Existing automated suite: 11 passed, including isolated PostgreSQL security and demo isolation checks. Final production build passed after the UI changes. Available C: disk space before building: 46.6 GB.
- All 25 existing page URLs returned HTTP 200 in an isolated local preview with Supabase credentials disabled. No production CRUD or authenticated media upload was exercised.
- Desktop visual inspection covered dashboard, analytics, orders, products, categories, collections, inventory, customers, discounts, homepage, both banner routes, splash, announcements, media, payments, shipping, reports, support, administrators, roles, activity and settings. Login was also inspected.
- At 390px, visually checked analytics, the compact header and the open/closed sidebar. Also inspected the dashboard at a narrower browser width. Full per-page mobile inspection and the full 1920/1440/1366/1024/768/390 viewport matrix remain incomplete: the browser was minimized and user input interrupted the dedicated preview window.
- Observed sidebar state retained during navigation, independent navigation scrolling, a single hamburger control, readable navy revenue card, isolated sample dashboard indicator and disconnected resource states. Sample dashboard records were not inserted into Supabase.
- Fonts are bundled locally under public/fonts with the Inter OFL license. No new application dependency was introduced.
- The optional ADMIN_PREVIEW=true setting uses .next-preview for a separate development build directory. For isolated QA, start a separate process with ADMIN_PREVIEW=true, ADMIN_DEMO_MODE=true, and SUPABASE_URL and SUPABASE_ANON_KEY each set to a single space; environment() trims these to an unconfigured connection. Keep these process overrides separate from .env.local. Demo records remain restricted to development.
- No branch, commit, push or deployment was performed. Existing documentation and environment-example edits were preserved.
