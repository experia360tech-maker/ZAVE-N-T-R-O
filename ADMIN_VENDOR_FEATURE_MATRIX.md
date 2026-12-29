# Admin and Vendor Feature Matrix

Scope: target Madora marketplace, compared with the BandraStreet feature brief and reference portal/API materials. The target's authoritative backend is its existing Supabase project. The supplied Render URL is documented separately in `API_INTEGRATION_REPORT.md`.

| Feature | Target status | Implementation location / notes |
|---|---|---|
| Role sign-in, persistent session, logout, password recovery | Implemented and Tested (build only) | `src/pages/auth/`, `src/store/slices/authSlice.ts`, `src/components/common/ProtectedRoute.tsx`; runtime account flows not exercised here |
| Admin and vendor route protection | Implemented but Unverified | `src/App.tsx`, `src/components/common/ProtectedRoute.tsx`, Supabase RLS and Edge Functions |
| Vendor application, status and admin approval/rejection | Implemented but Unverified | `src/pages/vendor/VendorRegisterPage.tsx`, `VendorStatusPage.tsx`, `src/pages/admin/AdminDashboard.tsx`, `supabase/functions/vendor-approval/index.ts` |
| Disabled-account and approved-vendor server checks | Implemented but Unverified | `supabase/functions/_shared/supabaseAdmin.ts`, `supabase/migrations/00005_marketplace_moderation.sql`; migration not applied to hosted DB |
| Admin overview, revenue/order/vendor/product/customer metrics, date ranges and trends | Implemented but Unverified | `src/pages/admin/AdminDashboard.tsx`; metrics read from Supabase; revenue uses paid, non-cancelled orders |
| Vendor/product moderation and rejection reasons | Implemented but Unverified | Admin dashboard, vendor dashboard, migration `00005_marketplace_moderation.sql`; edits to listing fields resubmit products as pending |
| Category/subcategory management and dependency-safe deletion | Implemented but Unverified | `src/pages/admin/AdminDashboard.tsx`; categories with product/subcategory dependencies are deactivated instead of deleted |
| Customer lookup, order history and account deactivation | Implemented but Unverified | `src/pages/admin/AdminDashboard.tsx`, active-account policies in migration `00005` |
| Orders and vendor fulfillment | Implemented but Unverified | Admin/vendor dashboards, `supabase/functions/create-order/`, target order/suborder schema |
| Coupons and checkout validation | Implemented but Unverified | Admin dashboard, `src/pages/CartPage.tsx`, `src/pages/CheckoutPage.tsx`, `supabase/functions/create-order/`; coupon eligibility is rechecked server-side |
| Returns and refund records | Implemented but Unverified | Customer/admin/vendor dashboards, `supabase/migrations/00005_marketplace_moderation.sql`; requests require paid, delivered order items; refund transfer is not initiated by the UI |
| Review moderation and vendor replies | Implemented but Unverified | Customer/product/admin/vendor pages and migration `00005_marketplace_moderation.sql` |
| Reports and CSV exports | Blocked | No complete authorized report/export implementation identified in target; API backend compatibility is unavailable |
| Product images and variants | Implemented but Unverified | Existing target product/variant and Supabase storage workflows; no separate live integration verification |
| Vendor earnings, commissions and payout history | Implemented but Unverified | Existing vendor/admin dashboards and `supabase/functions/process-payout/`; payout records require admin-recorded payment reference and are not invented |
| Latest arrivals / marketplace settings | Implemented but Unverified | Existing admin settings; target does not use the reference `/admin/settings/latest-arrivals` API route |
| Payment provider and refund transfer | Blocked for live verification | Target order creation uses existing Supabase Edge Function/provider setup; no credentials or deployed environment access available here |
| Supplied Render `/api/v1` API integration | Blocked | `VITE_API_URL` is configured, but the contract is a separate Laravel-style API and its host could not be resolved from this workspace. It is not used as a second marketplace source of truth. |
| Responsive viewport QA | Implemented but Unverified | Existing responsive Tailwind styles retained; no browser viewport checks were available |

## Comparison checklist

- **Already present:** customer storefront and checkout, role authentication, vendor onboarding, admin/vendor portals, products, multi-vendor orders, inventory, coupons, categories, reviews, returns, payouts/commissions and marketplace settings.
- **Completed in this workspace:** remove fake demo-auth/order/catalog fallbacks; add moderation and active-account enforcement migration; expose review/return workflows; improve admin/vendor views and status controls; configure the requested API origin.
- **Incomplete or blocked:** remote migration application, live external API compatibility, full report exports, payout/refund settlement verification, and browser-based role/responsive QA.
- **Database changes:** migration `supabase/migrations/00005_marketplace_moderation.sql` adds review moderation/replies, protects moderation fields, tightens active-account/vendor policies and validates return requests. It has not been applied to the hosted database.
