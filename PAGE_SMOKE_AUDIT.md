# Page smoke audit

Date: 2026-12-29

## Result

The production build passes. All 25 listed URLs returned HTTP 200 from the local Vite server, which confirms the server returns the SPA entry document for these paths. It does **not** confirm that React rendered each page or that the page's backend-dependent actions work.

Browser verification was inconclusive: the browser automation host was unavailable, and the native browser showed a blank content area when pointed at the temporary local server. No sign-in, form submission, purchase, vendor action, or admin mutation was attempted.

## Routes returning the SPA shell (HTTP 200)

| Area | Routes |
| --- | --- |
| Storefront | `/`, `/shop`, `/cart`, `/checkout` |
| Public/auth | `/login`, `/forgot-password`, `/reset-password` |
| Vendor | `/vendor/login`, `/vendor/register`, `/vendor/status`, `/vendor/dashboard`, `/vendor/store`, `/vendor/products`, `/vendor/inventory`, `/vendor/orders`, `/vendor/returns`, `/vendor/reviews`, `/vendor/earnings`, `/vendor/payments`, `/vendor/reports`, `/vendor/profile`, `/vendor/settings`, `/vendor/notifications` |
| Customer/admin | `/dashboard`, `/admin` |

Dynamic paths and policy routes not in this list were not manually rendered. The test request used the app base path `/ZAVE-N-T-R-O/`; Vite's history fallback returned the same HTML for each request.

## Build

- `npm run build` — passed (`tsc` and Vite production build).
- Existing advisory: main JS chunk is 686.70 kB minified, above Vite's 500 kB warning threshold.

## Runtime blockers

- The REST API is now reachable and its health endpoint reports the database connected. However, the Vercel production origin receives no `Access-Control-Allow-Origin` response header, so browser catalog requests are blocked.
- Vercel has no production environment variables, including `VITE_API_URL`; the hosted app does not call the live catalog API.
- Supabase URL and anon key are absent from the current `.env`; many customer, admin, and seller pages require Supabase.
- Protected pages need real role-specific sessions. The API login adapter does not hydrate the vendor/store records required by the seller dashboard.
- This environment lacks the browser automation host and configured backend credentials, so rendered UI, responsive layouts, API-backed data, and submit flows remain unverified.

## Conclusion

The app compiles and Vite serves the SPA shell for the route list above. This is not a pass for “all pages working”: rendered page checks and authenticated workflows remain blocked by browser/backend availability and missing Supabase configuration.
