### New-post email notifications: Phase 2 sender, unsubscribe flow, and dispatch script

**What** - Added `src/lib/post-notifications.ts` to render branded text/HTML new-post emails and send via Resend with RFC 8058 `List-Unsubscribe` and `List-Unsubscribe-Post` headers; added public `POST /api/email/unsubscribe` and `/unsubscribe` confirmation UI (`src/components/Email/UnsubscribeClient.tsx`, `src/app/unsubscribe/page.tsx`); added idempotent CLI dispatch script `scripts/send-new-post-emails.mjs` (`--slug`, `--dry-run`, `--to`, `--limit`) with a `dev-admin-ux` broadcast guard; added unit tests in `src/lib/post-notifications.test.ts`, `src/app/api/email/unsubscribe/route.test.ts`, and `src/components/Email/UnsubscribeClient.test.tsx`.

**Why** - Builds the email delivery and one-click opt-out backend ahead of enabling the live `/settings` notification toggle in Phase 3, keeping `/settings` honest until the end-to-end delivery path is ready.

**Verified** - `npx vitest run src/lib/post-notifications.test.ts src/app/api/email/unsubscribe/route.test.ts src/components/Email/UnsubscribeClient.test.tsx src/lib/db/server-only-guard.test.ts src/proxy.matcher.test.ts` (5 files, 66 tests passed), `node scripts/send-new-post-emails.mjs --slug a2a-agent-coordination-2026 --dry-run` against `dev-admin-ux` (`Eligible recipients: 0`, exited 0), `npx tsc --noEmit`, `npm run lint`, and `npm run build` (1439 static pages generated).

**Known Issues** - None. The `/settings` toggle remains marked `COMING SOON` until Phase 3.
