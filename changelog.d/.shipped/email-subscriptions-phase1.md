### Add Phase 1 schema and server helpers for blog email subscriptions (email-subscriptions-phase1)

**What** - added `supabase/migrations/neon/010_email_subscriptions.sql` (creating `public.email_subscriptions` and `public.email_post_deliveries` with default-deny RLS, zero client policies, and `REVOKE ALL` from `PUBLIC`, `authenticated`, and `anonymous`), applied and verified it idempotently on Neon branch `dev-admin-ux`, and added five server-only parameterized helpers in `src/lib/db/service.ts` (`getEmailSubscription`, `setEmailSubscription`, `unsubscribeByToken`, `listSubscribedRecipientsForPost`, `recordPostEmailDelivery`) with unit tests in `src/lib/db/service.email-subscriptions.test.ts`.

**Why** - establish the data and idempotent delivery foundation for the Settings "Email me new posts" feature without exposing subscriber lists or unsubscribe tokens over client JWTs or leaving an unbacked UI switch live before delivery and unsubscribe routes exist.

**Verified** - `apply-010-dev.mjs` against Neon `dev-admin-ux` (2 idempotent passes, RLS enabled, 0 new policies, 37 total `public` policies unchanged); `npx vitest run src/lib/db/` (9 test files, 89 tests passing); `npx tsc --noEmit` (0 errors); `npm run lint` (0 errors); `npm run build` (0 errors, 1437 static pages generated).

**Known Issues** - `010_email_subscriptions.sql` must be applied to Neon `production` after merge; `/settings` remains marked `COMING SOON` until Phases 2 and 3 add the Resend email builder, unsubscribe route, and live toggle.
