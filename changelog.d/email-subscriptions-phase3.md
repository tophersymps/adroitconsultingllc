### Settings: live weekly Field Notes digest toggle (Phase 3)

**What** - Added `GET` and `PATCH /api/email/subscription` in `src/app/api/email/subscription/route.ts` (authenticated session, CSRF origin check on `PATCH`, IP rate limiting, backed by `getEmailSubscription` and `setEmailSubscription`); added `EmailUpdatesToggle` in `src/components/Email/EmailUpdatesToggle.tsx`; replaced the `COMING SOON` stub in the Email updates section of `src/app/settings/page.tsx` with the live weekly digest toggle; added unit tests in `src/app/api/email/subscription/route.test.ts` and `src/components/Email/EmailUpdatesToggle.test.tsx`.

**Why** - Completes the three-phase Field Notes weekly email rollout so signed-in members can opt in or out directly from `/settings`.

**Verified** - `npx vitest run src/app/api/email/subscription/route.test.ts src/components/Email/EmailUpdatesToggle.test.tsx src/lib/db/server-only-guard.test.ts src/proxy.matcher.test.ts` (4 files, 62 tests passed), `npx tsc --noEmit`, `npm run lint`, and `npm run build` (1439 static pages built alongside `/api/email/subscription` and `/settings`).

**Known Issues** - None. The Clear reading history control on `/settings` remains marked `COMING SOON`.
