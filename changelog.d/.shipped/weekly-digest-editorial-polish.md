### Weekly Digest Editorial Polish, Atlas Spotlight, MSO Hardening, and Dark Preview

**What** - Consolidated weekly Field Notes email generation into shared `src/lib/weekly-digest-template.mjs` (used by both `src/lib/post-notifications.ts` and `scripts/send-weekly-digest.mjs`), switched multi-post subject lines to lead with the top story, added `reply_to` headers and a reply prompt, added issue date and reading-time rollup, matched lead posts to a public Adroit Atlas spotlight card, added optional compact thumbnails on secondary stories, hardened Outlook MSO table wrappers and mobile masthead stacking, appended weekly digest UTM parameters on outbound content links, and added a Light / Dark toggle to `/admin/email` and `GET /api/admin/email/preview`.

**Why** - Improves open-rate clarity, reader reply conversion, cross-navigation to Atlas courses, Outlook/iPhone Mail layout reliability, campaign attribution, and eliminates template duplication between Next.js routes and the CLI script.

**Verified** - `node scripts/send-weekly-digest.mjs --preview-to preview@example.com --dry-run`, Vitest (`post-notifications`, `/api/admin/email/preview`, `/api/cron/weekly-digest`, `atlas-launch`, `server-only-guard`), `npx tsc --noEmit`, `npm run lint`, and `npm run build` passed.

**Known Issues** - None.
