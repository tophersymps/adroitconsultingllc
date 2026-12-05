### Weekly Field Notes digest, Monday cron, and CLI dispatcher

**What** - Switched email notifications from single-post blasts to a weekly Field Notes digest: added `listDigestRecipientsForPosts` and `recordPostEmailDeliveries` in `src/lib/db/service.ts`; added UTC date-window filtering (`parsePostDateUtcDay`, `selectRecentPublishedPosts`) and weekly digest text/HTML Resend templates (`sendWeeklyDigestEmail`) in `src/lib/post-notifications.ts`; added `GET /api/cron/weekly-digest` authenticated via `CRON_SECRET` and scheduled every Monday at 14:00 UTC in `vercel.json`; replaced `scripts/send-new-post-emails.mjs` with `scripts/send-weekly-digest.mjs` (`--days`, `--dry-run`, `--to`, `--limit`); updated `/unsubscribe` copy for the weekly digest; added unit tests covering DB helpers, date selection, digest rendering, and the cron handler.

**Why** - Sends subscribers one Monday roundup of recent Field Notes instead of separate emails for each post, while preserving per-post deduplication in `email_post_deliveries`.

**Verified** - `npx vitest run src/lib/post-notifications.test.ts src/lib/db/service.email-subscriptions.test.ts src/app/api/email/unsubscribe/route.test.ts src/app/api/cron/weekly-digest/route.test.ts src/components/Email/UnsubscribeClient.test.tsx src/lib/db/server-only-guard.test.ts src/proxy.matcher.test.ts` (7 files, 78 tests passed), `node scripts/send-weekly-digest.mjs --days 7 --dry-run` on `dev-admin-ux` (5 posts in the 7-day window, `Eligible recipients: 0`, exited 0), `npx tsc --noEmit`, `npm run lint`, and `npm run build` (1439 static pages generated).

**Known Issues** - None. Requires `CRON_SECRET` configured in Vercel Production environment variables before scheduled runs. The `/settings` toggle remains marked `COMING SOON` until Phase 3.
