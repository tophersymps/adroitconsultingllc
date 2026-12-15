### Add PaymentProvider adapter, Stripe Checkout/webhook engine, and DB payments layer (course-payments-pr2)

**What** - Installed `stripe` and added `src/shared/contracts-payments.ts` (clean public/learner/admin commerce DTOs), `src/lib/payments/types.ts`, `src/lib/payments/pricing.ts` (discount math, $0.50 floor, $0 bypass, formula-safe `escapeCsvCell`), `src/lib/payments/voucher-codes.ts` (unbiased 60-bit generator and HMAC-SHA256 hashing), `src/lib/db/payments.ts` (server-only Neon SQL and PL/pgSQL RPC wrappers plus 90s webhook leases), `src/lib/payments/stripe-provider.ts` (lazy SDK with SEC-17 env/key guard, SEC-12 livemode check, ephemeral coupons, B2B `tax_id_collection`, `invoice_creation`, Portal, and refunds), `src/lib/payments/index.ts`, `src/lib/payments/emails.ts` (idempotent Resend delivery with `dev-admin-ux` safety isolation), `src/lib/payments/fulfillment-service.ts`, `src/lib/payments/checkout-service.ts`, `src/lib/payments/refund-service.ts`, and `src/app/api/webhooks/stripe/route.ts`. Added `sanitizePaymentReturnPath` in `src/lib/redirect.ts`, `checkStrictMutationOrigin` and `canonicalSiteOrigin` in `src/lib/api-security.ts`, `.env.example` variable names, and updated `src/lib/db/server-only-guard.test.ts`.

**Why** - Provides the provider-agnostic payment adapter, idempotent webhook ingestion, atomic checkout/voucher orchestration, Resend delivery safety, and refund locking required by PRs 3 through 5.

**Verified** - Ran `npx vitest run` across the 8 targeted PR 2 test files (101 tests passed), `npx tsc --noEmit`, `npm run lint`, and `npm run build` with zero runtime Stripe secrets configured.

**Known Issues** - Learner `/api/payments/*` routes, Paywall/redeem/billing UI, and the Admin Commerce Console follow in PRs 3 through 5.
