# Vendor API integration

## Backend in this workspace

There is no conventional REST backend source tree in this project. The application integrates directly with Supabase Auth, PostgREST tables under row-level security, Supabase Storage, and Edge Functions. The reference repository could not be opened with the available GitHub page reader during this pass, so its endpoint compatibility has not been verified. `VITE_API_URL` is used by the public catalog and optional API authentication adapter; seller operations currently use Supabase.

## Existing operations

| Capability | Integration |
| --- | --- |
| Auth/session/profile | `supabase.auth.signInWithPassword`, `authSlice.fetchSessionAndProfile`, and optional `src/lib/apiAuth.ts` adapter |
| Apply as vendor | Inserts `vendors`, `vendor_applications`, `stores`, `vendor_documents`; uploads to `vendor-documents` and `store-assets` |
| Admin approval | `supabase.functions.invoke('vendor-approval')` |
| Dashboard/products/orders/reviews/returns/commissions/payouts | Supabase queries in `src/pages/vendor/VendorDashboard.tsx` with ownership filtering and database RLS |
| Product images | Supabase Storage `product-images` bucket |
| Review replies | Supabase update/delete restricted by moderation migration policies/triggers |
| Payout request/settlement | Vendor inserts own payout request; `process-payout` Edge Function completes/rejects admin actions |
| Notifications | Added user-scoped read, mark-read and mark-all-read calls on `notifications` |
| Storefront order creation and stock | `create-order` Edge Function validates approved products/vendors and stock; payment verification handles paid order fulfillment |

## Backend files

- `supabase/migrations/00001_core_schema.sql` through `00006_remove_placeholder_settings.sql`
- `supabase/migrations/00002_rls_policies.sql` and `00005_marketplace_moderation.sql`
- `supabase/functions/vendor-approval/index.ts`
- `supabase/functions/process-payout/index.ts`
- `supabase/functions/create-order/index.ts`
- `supabase/functions/verify-razorpay-payment/index.ts`

## Required configuration

Use the public Supabase URL and anon key in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Edge Function secrets such as `SUPABASE_SERVICE_ROLE_KEY` and payment-provider secrets stay server-side. The checked-in `.env.example` is a template; this document does not reveal local environment values. In the current workspace configuration, only `VITE_API_URL` is set; Supabase is not configured. That means the live Supabase-backed seller workflow cannot run in this environment until those public Supabase settings are provided and its migrations/functions are deployed. API login alone does not provide the vendor data methods used by the dashboard.

## Gaps

No vendor API endpoints for coupons, consolidated reports, complete inventory history UI, invoice generation, or granular notification preferences exist in this workspace. These should be implemented with server-side validation and RLS/Edge Functions before exposing corresponding complete workflows. The registration flow currently places payout details in the existing application table; protect that table with the existing admin/vendor RLS and consider a dedicated encrypted/PCI-compliant payout onboarding provider before production collection.
