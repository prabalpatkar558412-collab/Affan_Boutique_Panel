# Dashboard improvements – handoff

Project: Affan Boutique admin panel (Next.js app router, React, Supabase, recharts, motion, lucide-react).
Repo root is the parent folder; this app lives in `admin-panel/`.
Branch: `feat/dashboard-setup-card` (from `main`). **Nothing is committed yet.**
Read `AGENTS.md` first: this Next.js version differs from older docs; check `node_modules/next/dist/docs/`.

## 1. Blocker: the dev server can't run

Drive C: is full (about 1.5 MB free). `.next/dev/logs/next-development.log` is full of
`Error: ENOSPC: no space left on device, write`, and every route (including `/api/health`) returns 500.
This is **not** caused by the code changes. Free space on C:, restart `npm run dev`, then verify.
Because of this, **none of the changes below have been checked in a browser yet.**
`npx tsc --noEmit` passes and `npx eslint components/dashboard.tsx components/shell.tsx` is clean.

## 2. Files changed

| File | Change |
|---|---|
| `components/dashboard.tsx` | Setup card, section reorder, duplicate removal, symbol fixes (main work) |
| `styles/dashboard.css` | **New.** Styles for setup card, `work-grid`, stock badges, compact mobile header |
| `app/layout.tsx` | Added `import '@/styles/dashboard.css';` after `globals.css` |
| `components/shell.tsx` | Retry button text `'Checking?'` → `'Checking…'` |
| `styles/globals.css` | **Not part of this work.** Pre-existing uncommitted edit by the owner (sidebar logo sizing). Leave it alone. |

## 3. What was done in `components/dashboard.tsx`

### Not-connected state → one setup card
- Previously, with no Supabase keys, ~10 sections each showed "—" or "connect your store".
- Now `connected === false` renders only the page title plus a new `SetupCard` component
  (defined near the bottom of the file). Everything else is wrapped in `{!connected ? <SetupCard error={error} /> : <>…</>}`.
- `SetupCard` shows 3 steps: add `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `APP_URL` to
  `admin-panel/.env.local`; restart `npm run dev`; verify on `/setup`.
  Buttons: "Open setup" (link to `/setup`) and "Check again" (fetches `/api/health`, then `router.refresh()`).
  Right column lists what the dashboard shows once connected.
- If `page.tsx` passes an `error` (data load failed), the card switches to an error variant
  ("We couldn't load your dashboard" + the message). The old separate `error-banner` was removed.
- "Export report" button is hidden until connected (was shown disabled with no explanation).

### Connected state → new section order
1. Title + actions (Export report, Add product)
2. Toolbar (Store overview / Sales analytics tabs, date range)
3. 4 KPI cards (revenue, orders, customers, products)
4. Revenue chart + Order overview donut
5. **Order attention strip** (`.operations-strip.attention-strip`): Pending, To ship
   (confirmed + processing + packed), Delivered, Cancelled. Each links to `/orders` (filtered by status where one status applies).
6. **`work-grid`**: Recent orders (2/3 width) + Quick Actions (1/3). Quick Actions moved up from lower down.
7. `dashboard-detail-grid`: Low Stock Alerts, Best-selling pieces, Category Performance,
   Recent Customers, Recent Activity (`span-all`, full width).

### Duplicates removed
- Deleted the first metrics strip (Average paid order / Revenue growth / Cancelled / Previous period revenue):
  growth and previous revenue were already on the revenue KPI card and chart.
  "Average paid order" moved into the chart summary line.
- Low-stock and out-of-stock counts were removed from the strip; they now appear as badges
  (`.stock-badge.warn` / `.stock-badge.out`) in the Low Stock Alerts heading.

### Broken characters fixed (looked like a lost ₨ / arrow)
- Chart summary: `Current period ? PKR` → `Current period · Avg paid order Rs …`
- Revenue KPI comparison: `? 12.3%` → `▲ 12.3%` / `▼ 4.0%`
- Y-axis ticks: `? 5k` → `Rs 5k`
- `CountValue` no longer treats `?` as a currency marker.
- Removed unused `X` import; added `Database, KeyRound, RefreshCw, ShieldCheck, TriangleAlert, Ban`.

### Mobile (≤560px, in `styles/dashboard.css`)
- Hide "COMMERCE WORKSPACE" eyebrow, h1 24px, tighter subtitle, buttons side by side, so content starts above the fold.
- Setup card and `work-grid` collapse to one column at ≤1050px.

## 4. Verify after freeing disk space
- [ ] `/dashboard` with no `.env.local` keys shows only the title + setup card (desktop 1440px and mobile 375px).
- [ ] "Check again" refreshes without errors; "Open setup" goes to `/setup`.
- [ ] With keys set and data present: section order matches §3, no `?` characters anywhere, ▲/▼ shows correctly,
      stock badges show the right counts, attention-strip links go to the right order lists.
- [ ] Role with restricted access (no `orders` permission) still renders sensibly; KPI cards show "Restricted".
- [ ] No console errors; `npx tsc --noEmit` and `npx eslint .` pass.

## 5. Suggested next improvements (not started)
1. **Remove repeated setup messages.** The header "Setup required" chip, the "Connection required" strip
   (`components/shell.tsx` ~line 351) and the account menu's "Setup Preview" all repeat the setup card. On `/dashboard`, keep one.
2. **Demo/seed data mode** so the layout can be designed and tested without a live Supabase project.
3. **"Updated x min ago" + refresh** button in the toolbar once connected.
4. **Clarify date filter scope**: the date range drives KPIs, chart, donut, strip, recent orders and best sellers,
   but not customers/products/inventory. Label it or show which sections use it.
5. **Chart granularity vs. date range**: "Today" + "Monthly" gives a single point; disable options that don't fit the range.
6. **Order donut**: `onClick` on the pie navigates; add keyboard access or rely on the status list links only.
7. **Unused branches**: inside the connected block some `connected ? … : …` ternaries (e.g. revenue empty text,
   donut center, status-list empty text) are now always true and can be simplified.
8. Accessibility pass: the chart and sparklines have no text alternative beyond `aria-label`; consider a visually hidden summary.

## 6. Constraints
- Don't touch the owner's pending `styles/globals.css` edit; put new styles in `styles/dashboard.css`.
- Never commit `.env.local` or keys.
- Currency comes from `money()` in `lib/domain.ts` (`en-PK`, PKR, minor units ÷ 100).
