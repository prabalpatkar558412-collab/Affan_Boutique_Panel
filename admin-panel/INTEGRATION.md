# Shared customer application integration

The admin panel was connected to the existing Supabase project `xjsorzlocpfnvfylgeii` on 4 December 2026. Migrations 001 and 002 were applied after inspecting its empty schema, and the admin health endpoint verifies database, authentication and media storage. Mobile configuration and remote synchronization remain unverified until the customer application uses the same project and completes the acceptance run below.

## Mobile configuration

Create `../mobile/.env` from the parent workspace, with:

```dotenv
EXPO_PUBLIC_DATA_MODE=supabase
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-EXISTING-PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR-PUBLIC-KEY
```

Restart Expo so public environment values are bundled. A real phone cannot use the computer's loopback address for a local backend. Use the existing project's HTTPS URL. `supabase` mode never silently substitutes the sample catalogue when requests fail. Without that mode, the original local development catalogue remains available explicitly.

## Implemented paths

| Workflow | Integration |
| --- | --- |
| Product publishing / price / stock | `storefront_catalog()` projects published product documents with current variant inventory; catalogue hooks refresh periodically and on manual refresh |
| Categories and collections | `storefront_content()` returns active categories/collections and product collection membership |
| Cart and wishlist | Validation reads the fetched catalogue cache; restored remote carts are retained until server data arrives and revalidated before checkout |
| Home content | Remote Home uses published hero banners, ordered sections, announcements, product selections and promotional banners |
| Customer Auth | Email/password sign-in, signup, email verification and reset request call Supabase Auth; tokens are held in memory and refreshed, never saved to AsyncStorage |
| COD order creation | Customer-authenticated `create_checkout()` validates products, variants, exact paisa prices, eligible coupons, city shipping and stock inside one transaction |
| Order status | Customer-scoped RPC returns all supported fulfilment statuses; admin status changes are visible on refresh |
| Customer cancellation | Owner-only RPC checks the expected update time and allowed status; stock is restored once |
| Splash | Validated colour, enable/disable, hanger/golden-line options and shutter duration inputs are supplied to the existing native component; original logo/artwork and timeline are retained |

## Remaining integration limits

- Admin connectivity is verified against the hosted backend. Account creation, authenticated image upload, device behavior and cross-app workflows remain unverified.
- Customer tokens are intentionally memory-only; sign in again after restarting the app. Persistent sessions require a reviewed SecureStore integration. Account/profile UI is still partly local; account deletion, full cross-device order discovery and authenticated address/wishlist synchronization remain to be implemented.
- Cart estimates still use the original local display rules. Before payment review, checkout requests a server quote for the configured city shipping and coupon eligibility. The submitted expected total must still match the transaction's fresh calculation; changed totals are rejected before order creation. Cart display parity with arbitrary configured offers needs further UI work.
- Existing wallet/card choices have no configured provider. Only COD is accepted by the backend. Online charges, webhooks and refunds remain unavailable.
- The native splash uses its existing sequence. Swing duration is not dynamically applied yet; remote shutter colour/duration and other supported options need device QA. Fetch failure preserves the original startup defaults.
- Custom sizes beyond the mobile client's existing size enum require a separate compatibility change.
- Media deletion is unavailable pending reference-safe cleanup. Homepage section types have basic rendering; full parity for every collection/promotion combination needs device review.

## Required live acceptance run

Use a development account in the same project: create category, publish product, upload image, add variant stock, view the product on a device, change price and stock, publish a banner, sign in as a customer, place COD order, verify exactly one reservation, advance status in admin, refresh customer history and verify cancellation only restores once. Test an ordinary customer against admin API endpoints and verify forbidden responses. Confirm settings and promotional animations on Android/iOS before production release.
