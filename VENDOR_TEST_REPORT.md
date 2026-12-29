# Vendor test report

## Automated checks

- `npm run build` — passed. This runs `tsc` followed by the Vite production build.
- Vite emitted a bundle-size advisory for the main JavaScript chunk (686.70 kB minified); build completed successfully.
- No lint or test script is defined in `package.json`.

## Not run

The end-to-end workflow, cross-vendor access checks against a live Supabase database, browser interaction checks, and desktop/tablet/mobile visual checks were not run. This workspace does not include a local Supabase service or seeded test credentials, and test credentials were not present in the task context. A successful frontend build does not prove backend policies or payment flows.

## Known coverage gaps

- Route aliases for inventory, returns, payments, reports, and profile currently reuse existing dashboard sections.
- Vendor application is not yet a six-step wizard.
- Product variant editing, dedicated order detail/invoice, coupon workflows, full report exports, and detailed inventory history are not implemented.
- Refunds must be verified against the payment provider; the seller UI does not simulate refund completion.

## Recommended live verification

Use two approved vendor accounts and one pending vendor account against a staging Supabase project. Verify each vendor cannot select or mutate the other's products, orders, returns, payouts, documents, or notifications. Verify pending/rejected/suspended accounts are blocked by RLS and server functions, test product visibility only after admin approval, and process a refund/payout only with the authorized staging payment workflow.
