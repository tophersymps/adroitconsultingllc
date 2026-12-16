### Add learner payment APIs and zero-card voucher redemption (course-payments-pr3)

**What** - Extended `src/shared/contracts-payments.ts` (`resolvedTarget` auto-resolution on coupon validation), `src/lib/db/payments.ts` (user eligibility, coupon target/usage lookups, and learner billing history snapshot), and added `src/lib/payments/route-guards.ts` (kill switch, persistent Neon rate limiting, commercial target validation, and uniform batch-voucher error mapping; registered in `src/lib/db/server-only-guard.test.ts`). Implemented all 7 learner endpoints: `GET /api/payments/catalog`, `POST /api/payments/coupons/validate`, `POST /api/payments/vouchers/redeem`, `POST /api/payments/checkout`, `GET /api/payments/checkout-status`, `GET /api/payments/billing`, and `POST /api/payments/portal`, along with unit tests for every route.

**Why** - Exposes authenticated, CSRF-hardened, rate-limited API endpoints for catalog discovery, coupon pricing checks, atomic zero-card 100%-off voucher unlocks, Stripe Checkout initiation, throttled post-checkout status polling, and learner billing history/portal access.

**Verified** - Ran `npx vitest run` across the 9 PR 3 route and guard test files (73 tests passed), executed a live 8-way `Promise.all` concurrency race test against `redeem_voucher_atomic` on Neon `dev-admin-ux` (1 winner, 7 uniform `CODE_INVALID` losers, temporary test rows cleaned up), and ran `npx tsc --noEmit`, `npm run lint`, and `npm run build` cleanly.

**Known Issues** - Learner UI (`Paywall.tsx`, `/atlas/redeem`, `/atlas/checkout/return`, `/atlas/bundles/[slug]`, `/settings#billing`) and the Admin Commerce Console (`/admin/offers`) follow in PRs 4 and 5.
