### Admin email digest dashboard, code block copy buttons, and clean print mode

**What** - Added `getEmailDigestAdminSummary` (`src/lib/db/service.ts`), `subjectPrefix` support (`src/lib/post-notifications.ts`), admin routes `GET /api/admin/email/digest` and `POST /api/admin/email/preview`, and the `/admin/email` dashboard (`src/app/admin/email/page.tsx`, linked under System in `AdminShell`) for subscriber counts, queued Monday posts, delivery history, and 1-click `[Preview]` Resend sends; added `PreBlock` (`src/components/MDX/PreBlock.tsx`, wired when `headingIds` is enabled in `MDXArticle`) with one-click code copying; added clean `@media print` paper styles (`src/app/globals.css`) and `print:hidden` chrome classes on lessons and Field Notes articles; added unit tests across DB helpers, admin API routes, and `PreBlock`.

**Why** - Lets the admin inspect subscribers and test the live Weekly Digest email directly from `/admin`, while giving readers one-click code copying and clean PDF/paper exports on lessons and articles.

**Verified** - `npx vitest run src/lib/db/service.email-subscriptions.test.ts src/lib/db/server-only-guard.test.ts src/app/api/admin/email/ src/components/MDX/PreBlock.test.tsx src/components/MDX/MDXArticle.test.tsx src/proxy.matcher.test.ts`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` (confirming `/field-notes/[slug]` stays SSG).

**Known Issues** - None.
