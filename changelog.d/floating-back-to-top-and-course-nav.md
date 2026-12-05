### Navigation: floating back-to-top, course overview, and lesson outline

**What** - Added `FloatingNav` in `src/components/FloatingNav.tsx` (mounted in `src/app/layout.tsx`) for a scroll-revealed bottom-right pill with a "Top" button and a "Course overview" link on `/atlas/<series>/*` pages; added a centered "Back to <Course Name>" link below Prev/Next cards in `src/components/Learn/LessonNavigation.tsx`; added heading anchor generation (`src/lib/lesson-outline.ts`, `src/components/MDX/heading-slug-plugins.ts`, opt-in `headingIds` on `MDXArticle`) and `LessonOutline` (`src/components/Learn/LessonOutline.tsx`) wired into `src/app/atlas/[series]/[slug]/page.tsx` with a sticky right pane on `xl+` screens and a collapsible drawer on mobile/tablet; added unit tests covering FloatingNav, outline extraction, heading IDs, and LessonOutline.

**Why** - Makes navigating long articles and jumping across sections or back to a course syllabus effortless across desktop and mobile without altering existing article/blog renders.

**Verified** - `npx vitest run src/components/FloatingNav.test.tsx src/lib/lesson-outline.test.ts src/components/MDX/heading-slug-plugins.test.ts src/components/MDX/MDXArticle.test.tsx src/components/Learn/LessonOutline.test.tsx src/proxy.matcher.test.ts`, `npx tsc --noEmit`, `npm run lint`, and `npm run build`.

**Known Issues** - None.
