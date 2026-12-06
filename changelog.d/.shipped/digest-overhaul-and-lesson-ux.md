### Editorial Weekly Digest Overhaul, Admin HTML Preview, Course Progress, and Keyboard Shortcuts

**What** - Replaced the weekly Field Notes digest template in `src/lib/post-notifications.ts` and `scripts/send-weekly-digest.mjs` with an editorial table-based Adroit Consulting HTML design (navy masthead, crimson accent rule, PNG brand mark, dark-mode support, safe lead cover image, hairline-divided numbered items), added `GET /api/admin/email/preview` plus a Desktop/Mobile HTML preview iframe on `/admin/email`, added course progress + keyboard hints to the Atlas desktop `LessonOutline`, added `[` / `]` lesson navigation via `LessonKeyboardNav`, and added `/` / `Ctrl+K` global search shortcuts to `SearchOverlay`.

**Why** - Elevates the weekly email digest to match Adroit Consulting branding, lets admins visually verify email rendering in both viewport widths without requiring a Resend send, and gives learners instant course completion context plus keyboard navigation.

**Verified** - Targeted Vitest suites (`post-notifications`, `/api/admin/email/preview`, `/api/cron/weekly-digest`, `LessonOutline`, `LessonKeyboardNav`, `SearchOverlay`, `MDXArticle`, `server-only-guard`), `npx tsc --noEmit`, `npm run lint`, and `npm run build` passed.

**Known Issues** - None.
