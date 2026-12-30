# Frontend performance audit

## Scope inspected

The app is a Vite + React + TypeScript SPA using React Router, Redux Toolkit, Supabase, and a separate REST catalog adapter. Routes cover the public storefront (home, shop, product detail, cart, compare, support/policies), customer account and checkout flows, authentication, vendor registration/status/portal, and the admin portal. Public product/category calls are in `src/lib/catalogApi.ts`; authentication and commerce state are separate in `src/lib/apiAuth.ts` and Redux slices.

## Changes made

- Public REST catalog responses are deduplicated in memory and cached for 5 minutes for products and 30 minutes for categories. Pending requests are shared, errors are not retained, and cache invalidation is available for catalog writes.
- Vendor product create/edit/delete and admin product moderation/deletion plus category changes invalidate the relevant public catalog cache after successful writes.
- Shop search uses React `useDeferredValue` so input remains responsive while filtering the current client catalog. Existing 24-item pagination, memoized filters, query-string filters, and lazy product images were retained.
- The homepage hero image is marked high priority; product images use lazy loading and async decode.
- The Razorpay script is loaded only when checkout uses Razorpay, before an order is created. COD does not load the third-party SDK.
- The local hero and fallback sprite assets were converted from PNG to JPEG. The source PNGs (about 2.2 MB and 2.5 MB) were replaced by JPEGs (about 322 KB and 459 KB), a combined reduction of about 83%. Versioned image URLs and long-lived Vercel asset cache headers were added.
- Existing route-level lazy loading and Suspense fallback were confirmed and retained.

## Build and bundle result

`npm run build` passed. This runs the TypeScript compiler and Vite production build. The emitted entry chunk is 465.23 KB (135.61 KB gzip); admin and vendor dashboards are separate lazy chunks of 54.73 KB (11.43 KB gzip) and 30.01 KB (7.54 KB gzip). The checkout chunk is 13.35 KB (4.06 KB gzip). CSS is 40.54 KB (7.39 KB gzip).

No comparable before measurement was captured for this audit. Lighthouse, LCP, INP, CLS, repeat-visit network counts, and browser workflow measurements were not collected, so no Lighthouse target is claimed as met.

## Existing form inventory reviewed

- Authentication: customer/vendor/admin sign-in, registration, forgot password, and reset password.
- Shopping and support: product PIN check, product review, cart coupon, checkout/address, and contact support.
- Customer account: profile, address, saved payment reference, password change, and return/refund request.
- Vendor: registration, document upload, store settings, payout request, product create/edit, and review reply.
- Admin: product rejection, category/subcategory, brand, coupon, banner, settings, return, and moderation actions.

Native `required` validation exists on a number of these forms, and some fields already show required indicators. A complete field-by-field mandatory-label audit, red asterisk pass, and validation/error-focus pass is still outstanding. Existing API/business constraints were not guessed or changed.

## Verification limits and remaining work

- The repository has no lint, unit-test, integration-test, or end-to-end-test script; only `dev`, `build`, and `preview` are defined.
- Browser control was unavailable in this session. Customer, admin, vendor, payment, and responsive workflows were not manually exercised.
- The API catalog adapter consumes the existing products response and does not fetch subsequent server pagination pages. Loading 1,000–10,000 products efficiently cannot be guaranteed under the brief's restriction against changing request parameters or API contracts. The current shop page limits rendered products to 24 per page, but this does not make a first-page-only API response expose the full catalog.
- The new cache covers only existing public REST product/category calls. Direct Supabase reads for dashboards, customer data, orders, and other private data are not persisted or shared through this cache. This avoids caching sensitive data but leaves those requests uncached.
- Cache refresh is TTL based; cross-tab live updates, focus/reconnect revalidation, and a complete invalidation map for every mutation have not been implemented.
- API-hosted product images cannot be resized/compressed by this frontend without compatible image variants or an image CDN contract.

No backend files, database schemas, API endpoints, request parameters, response contracts, authentication storage, routes, or permissions were changed. No deployment or push was performed.
