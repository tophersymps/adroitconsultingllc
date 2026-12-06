### MDX: heading copy-link buttons and weekly digest preview mode

**What** - Added `HeadingAnchor` (`HeadingH2`, `HeadingH3`) in `src/components/MDX/HeadingAnchor.tsx` to render a hover/focus-visible `#` button on anchored headings that copies the direct `#section` deep link and updates the URL hash; wired `HeadingH2`/`HeadingH3` into `src/components/MDX/MDXArticle.tsx` when `headingIds` is enabled and into `Check your understanding` in `src/components/Progress/LessonQuiz.tsx`; added `--preview-to <email>` to `scripts/send-weekly-digest.mjs` so one-off `[Preview]` digest emails can be tested without touching Neon; added unit tests in `src/components/MDX/HeadingAnchor.test.tsx`.

**Why** - Pairs the Table of Contents with one-click shareable section links and enables safe end-to-end inbox testing of the Weekly Field Notes digest before Monday's scheduled cron run.

**Verified** - `npx vitest run src/components/MDX/HeadingAnchor.test.tsx src/components/MDX/MDXArticle.test.tsx src/components/MDX/heading-slug-plugins.test.ts src/components/Learn/LessonOutline.test.tsx src/components/Progress/GuestCTA.test.tsx`, `node scripts/send-weekly-digest.mjs --days 7 --dry-run`, `node scripts/send-weekly-digest.mjs --days 7 --preview-to preview@example.com --dry-run`, `npx tsc --noEmit`, `npm run lint`, and `npm run build`.

**Known Issues** - None.
