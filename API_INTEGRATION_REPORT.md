# API Integration Report

## Configured endpoint

The requested origin is present as `VITE_API_URL=https://modora-api.onrender.com` in `.env.example` and the local ignored `.env`. `src/vite-env.d.ts` declares the optional variable. The frontend currently uses Supabase via `src/lib/supabase.ts`; it does **not** call the Render URL.

## Compatibility finding

The supplied API reference describes a `/api/v1` contract with routes such as `/admin/dashboard`, `/admin/vendors`, `/vendor/products` and `/auth/vendor/register`. The target has a Supabase/Postgres schema, Supabase Auth, RLS and Edge Functions. No API client/auth adapter, shared session, schema mapping, or verified contract was available to safely connect the Render service. Using both as writeable systems would split orders, vendor status, products and inventory across two sources of truth.

An attempt to reach the supplied host from this workspace failed at DNS resolution. This only means the endpoint could not be checked from this environment; it does not establish that the service is down.

## Current target integrations

| Operation | Method / target integration | Data behavior |
|---|---|---|
| Session/profile | Supabase Auth session plus profile/vendor queries | Persisted session; role/profile loaded from target database |
| Vendor onboarding and moderation | Supabase table operations and `vendor-approval` Edge Function | Persisted application/status; admin approval is server-side |
| Product/catalog | Supabase product/variant/storage operations and RLS | Product listing changes require moderation under migration `00005` |
| Order creation | `supabase.functions.invoke('create-order', ...)` | Server-side checkout validation and multi-vendor order creation |
| Payout processing | `process-payout` Edge Function | Admin transition with payment reference required to mark paid |
| Reports | No complete report endpoint/export integration | Blocked/incomplete |
| Render service | `VITE_API_URL` only; no request methods or response parsing wired | Blocked pending reachable API contract and shared identity/data design |

## Required backend changes and deployment state

`00005_marketplace_moderation.sql` is a local migration and must be applied to the target Supabase database before its new policies, triggers and columns are active in production. This workspace has no Supabase deployment credentials and no production migration was run. No remote API credentials were added. The existing API origin is public configuration, not a credential.
