### Add personal reading bookmarks, Atlas missed-questions drill, and dynamic Atlas OG cards (feat/phase3-bookmarks-missed-drill-og)

**What** - Added client-persisted reading bookmarks (`src/lib/bookmarks.ts`, `BookmarkButton`, and `SavedReadingList`) surfaced on Field Notes (`MarkAsRead`), Atlas lessons (`LessonCompleteProgress`), and `/profile`, added the authenticated targeted practice route `/atlas/[series]/review` with `buildMissedQuestionDrill` and `MissedDrillWidget` plus a launch card on `/atlas/[series]`, and added dynamic `next/og` `opengraph-image.tsx` cards for `/atlas/[series]` gated by `mayDiscloseSeriesLive`.

**Why** - Readers and certification candidates lacked a lightweight queue to bookmark specific articles/lessons for later review, a targeted way to re-drill only missed quiz questions instead of retaking full tiers, and custom social preview cards for Atlas courses.

**Verified** - Ran `npx vitest run src/lib/bookmarks.test.ts src/components/Bookmarks/BookmarkButton.test.tsx src/components/Bookmarks/SavedReadingList.test.tsx src/lib/missed-questions.test.ts src/components/Progress/MissedDrillWidget.test.tsx src/app/atlas/[series]/page.metadata.test.tsx src/app/profile/page.test.tsx` (7 files passed), `npx next typegen && npx tsc --noEmit` (passed), `npm run lint` (passed), and `npm run build` (passed).

**Known Issues** - None.
