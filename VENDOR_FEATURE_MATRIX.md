# Vendor feature matrix

This matrix describes the code in this repository as of the implementation pass. Supabase is the application's backend; a running/configured Supabase project is required for live data.

| Area | Current implementation | State |
| --- | --- | --- |
| Vendor auth and route protection | Supabase/API login; vendor role gate; approved-vendor gate on seller routes; status page for pending/rejected/suspended applicants | Implemented, uses existing auth stack |
| Vendor application | Personal, business, address, tax, bank, document, logo and banner fields submitted to Supabase | Implemented as a single page; requested 6-step wizard and confirm-password check remain |
| Admin application review | Admin vendor list/detail, approve/reject/info request via `vendor-approval` Edge Function; rejection reason and vendor notification | Implemented in existing admin panel |
| Product approval | Product ownership and approval status enforced in SQL/RLS; admin moderation; storefront requires approved published products | Implemented |
| Product CRUD and images | Vendor product form, edit/delete, variant stock and private authenticated uploads | Implemented; variant editor, image management and richer filters/bulk actions remain |
| Inventory | Variant stock and inventory log schema; stock updates through product form/order backend | Partial; dedicated SKU history/adjustment/export workflow remains |
| Orders | Vendor suborders, line items, fulfillment status and shipping information; scoped by RLS | Partial; no dedicated order detail page, invoice, or report export |
| Returns and refunds | Return records and vendor-scoped policies; admin/payment backend owns refund processing | Partial; visible in orders view, no separate complete returns workspace |
| Earnings and settlements | Actual commissions and payouts; payout request; admin settlement through `process-payout`; report CSV | Implemented for current schema |
| Reviews | Published reviews for owned products; vendor reply update/delete guarded by SQL trigger/policy | Implemented |
| Notifications | Added `/vendor/notifications` page with history and mark-read actions against Supabase notifications | Implemented for notifications addressed directly to the vendor user |
| Store/profile/settings | Store profile edit and password change | Partial; profile photo, sensitive bank editing, preferences and document management UI remain |
| Coupons, analytics, advanced reports | Schema supports coupons, but there is no vendor-facing promotion API/UI or full reporting API | Not implemented |

## Routes

- `/vendor/login`, `/vendor/register`, `/vendor/status`
- `/vendor/dashboard`, `/vendor/store`, `/vendor/products`, `/vendor/inventory`
- `/vendor/orders`, `/vendor/returns`, `/vendor/reviews`
- `/vendor/earnings`, `/vendor/payments`, `/vendor/reports`, `/vendor/notifications`
- `/vendor/profile`, `/vendor/settings`

Dashboard-backed routes reuse the existing authenticated vendor data view with the relevant section selected. Notifications has its own page. Several aliases currently point to shared sections; they are route entry points, not independent complete workflows.

## Security boundary

The UI is not the authorization boundary. Existing migrations use Supabase RLS and helper functions to enforce vendor ownership, approval state, customer/vendor data visibility, product moderation, and review reply restrictions. Admin-only state changes and payout completion use Edge Functions with server credentials. Do not expose service-role or payment secrets in frontend environment variables.
