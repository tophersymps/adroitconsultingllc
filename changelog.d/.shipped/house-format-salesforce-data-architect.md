### Raise salesforce-data-architect to the house lesson format (house-format-salesforce-data-architect)

**What** - upgraded all 42 lessons in `content/learn/salesforce-data-architect/` to the house lesson format: added `<TLDR>` deciding-rule summaries after each opening narrative, normalized `## Deep Dive` hierarchy across all 42 lessons, added 4-6 step `<Steps>` build/decision sequences and branded GFM comparison tables inside `## Deep Dive`, wrapped `## Exam Traps` in `<Callout kind="warning">`, and added box-only `<KeyTakeaways>` recaps before `## What's next` while preserving all existing prose, diagrams, footnotes, walkthrough headings, and Try It sections.

**Why** - bring the Platform Data Architect certification course up to the same structured reading standard already shipped on the other Salesforce certification courses.

**Verified** - compiled all 42 modified `.mdx` files through `next-mdx-remote/serialize` with `remark-gfm` (0 errors, 0 dropped footnotes or diagrams); `npx vitest run src/components/MDX/ src/lib/audio-narration.test.ts src/lib/learn.test.ts src/lib/lesson-sources.test.ts` (10 files, 108 tests passing); `npx tsc --noEmit` (0 errors); `npm run lint` (0 errors); `npm run build` (0 errors, 1435 static pages generated).

**Known Issues** - Lesson narration audio for `salesforce-data-architect` needs regeneration on the Hermes audio host after merge (`node scripts/build-audio.js --learn salesforce-data-architect --force --voice af_heart`).
