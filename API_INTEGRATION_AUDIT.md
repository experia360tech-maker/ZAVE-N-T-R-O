# API integration audit

Date: 2026-12-29

## Result

**The documented Marketplace API is not fully integrated, and live API health could not be confirmed.** `API.md` documents 127 method/path rows. The frontend's REST client has only three operations: `POST /auth/login`, `GET /products`, and `GET /categories`. The login operation is also used for vendor/admin panel selection. The remaining contract is either implemented against a separate Supabase schema/Edge Functions or has no corresponding frontend flow.

The only live request attempted was the safe public health check, `GET /api/v1/health`. It failed during DNS lookup (`Could not resolve host`, HTTP status `000`), before an HTTP response. Therefore there is no evidence from this environment that the API server, database health, CORS, or any endpoint is working. No credentials or mutating requests were used.

## Coverage by API.md group

| Contract area | Documented routes | Frontend status |
| --- | ---: | --- |
| Authentication | 9 | Login only. No REST calls for `/auth/me`, `/auth/logout`, vendor registration, email verification, or password reset. |
| Catalog | 7 | Products and categories are fetched. No API product detail, product reviews, recommendations, arrivals, or image download integration. |
| Customer | 38 | No API client calls. Cart, address, checkout, order, return, review, wishlist, and profile code primarily targets Supabase. |
| Vendor | 17 | No API client calls. Vendor UI targets Supabase tables/Edge Functions instead of the documented `/vendor/*` endpoints. |
| Admin | 54 | No API client calls. Admin UI targets Supabase tables/Edge Functions instead of the documented `/admin/*` endpoints. |
| Health and product image resource | 2 | Health was attempted and DNS failed. Image download endpoint is not integrated. |

Route counts above are taken from the route reference in the supplied `API.md`; they describe contract entries, not successful tests.

## Concrete integration defects

1. **Backend host unavailable from this environment.** The configured `VITE_API_URL` host did not resolve. The three implemented REST operations cannot be considered working until the API origin is reachable.
2. **Catalog/API IDs do not match commerce persistence.** `catalogApi.ts` converts REST IDs to strings, while cart, checkout, favorites, and most detail flows use Supabase UUID tables. API catalog products cannot reliably flow through the current Supabase cart/order backend.
3. **REST product stock and variants are discarded.** The API product mapper does not map `stock` or API variant records into `product_variants`. Product cards consequently treat these products as having no variant stock, and product details cannot select real options.
4. **REST auth stops after login.** `apiAuth.ts` saves the bearer token, but no shared REST client attaches it to later calls. The token is stored in `localStorage`; the supplied frontend instructions show an in-memory token and call for clearing private state on logout/session changes. The app does not call API logout or `/auth/me`.
5. **Vendor API login does not produce vendor portal data.** API auth session hydration sets `vendor` and `store` to `null`. The vendor route is allowed when Supabase is not configured, but the dashboard then reports vendor data is unavailable. Vendor login is therefore not an end-to-end seller session.
6. **Catalog query behavior is client-only and incomplete.** Products/categories are fetched without the documented filters and pagination handling; filtering is then done against the returned page in the browser. This can omit matching records outside that response page.
7. **Homepage API success bypasses Supabase-only content.** When the API catalog fetch succeeds, homepage loading returns early, so Supabase banners, blog posts, and featured-store content are not loaded.
8. **The Supabase backend configuration is absent.** `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not set in the current `.env`, but the majority of customer/vendor/admin operations depend on Supabase. Those flows are not usable in this workspace as currently configured.

## Supplied frontend guide comparison

The supplied `FRONTEND.md` describes authenticated REST flows for customer account/cart/checkout, recommendations and browsing history, seller dashboard/products/images/orders/reviews, and admin workflows. Those flows are not present as REST integrations in this repository. It also references a Postman collection/environment, but no Postman files are present in this workspace, so its collection-based acceptance checks could not be run. The instruction in that guide not to run the whole destructive Postman collection was respected.

## Evidence and scope

- REST calls found in source: `src/lib/apiAuth.ts` login and `src/lib/catalogApi.ts` catalog reads.
- Commerce, vendor, and admin code found using Supabase directly: `src/store/slices/*`, `src/pages/CheckoutPage.tsx`, `src/pages/vendor/*`, and `src/pages/admin/AdminDashboard.tsx`.
- Live check: public health GET only; DNS failed before HTTP.
- No browser CORS check, authenticated endpoint check, database query, Postman run, or write operation was performed.

## Recommended next step

Choose one backend as the source of truth. To follow the supplied API docs, implement a shared REST client with bearer session lifecycle and migrate catalog IDs, cart, checkout, orders, vendor, and admin screens together. Or configure Supabase and treat the API docs as a different contract, then stop presenting the two data models as interchangeable. After the chosen backend is reachable, run the documented Postman requests selectively with staging users and verify browser CORS and ownership boundaries.
