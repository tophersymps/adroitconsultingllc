### Field Notes: sticky table of contents and mobile outline on articles

**What** - Added `title` and `ariaLabel` customization props to `LessonOutline` (`src/components/Learn/LessonOutline.tsx`), added `.article-page` anchor-offset support to `src/app/globals.css`, wired heading anchor generation (`headingIds`) and the sticky desktop right-pane + collapsible mobile outline (`"On this article"`) into `src/app/field-notes/[slug]/page.tsx`, and hid the bottom floating pill on desktop (`xl+`) article pages in `src/components/FloatingNav.tsx` where the right-pane outline already surfaces `Back to Field Notes` and `Back to top`; expanded unit tests in `FloatingNav.test.tsx` and `LessonOutline.test.tsx`.

**Why** - Gives every Field Notes article the same scroll-spy section navigation and desktop/mobile outline experience built for Atlas lessons without changing static SSG generation or duplicating bottom navigation.

**Verified** - `npx vitest run src/components/FloatingNav.test.tsx src/components/Learn/LessonOutline.test.tsx src/components/MDX/MDXArticle.test.tsx src/components/MDX/heading-slug-plugins.test.ts src/lib/lesson-outline.test.ts src/proxy.matcher.test.ts`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` (confirming `/field-notes/[slug]` stays SSG).

**Known Issues** - None.
