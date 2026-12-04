### Raise salesforce-architect to the house lesson format (house-format-salesforce-architect)

**What** - upgraded all 90 lessons in `content/learn/salesforce-architect/` to the house lesson format: removed duplicate body title headings, added `<TLDR>` deciding-rule summaries after each opening narrative and before any opening diagram, added `## Deep Dive` with demoted `###`/`####` subsections, added 4-6 step `<Steps>` sequences and grounded GFM comparison tables, normalized all pitfall and `## Exam traps` sections to `## Pitfalls to Avoid` wrapped in `<Callout kind="warning">`, removed uncited orphan footnote definitions where present, and added box-only `<KeyTakeaways>` recaps under `## What an architect should walk away with` before `## What's next` while keeping all `## Try it` sections, diagrams, and cited footnotes intact.

**Why** - bring the 90-lesson Salesforce Architect course up to the same structured reading standard as the other house-format courses, with non-exam pitfall framing and audio-safe headings.

**Verified** - compiled and structurally verified all 90 modified `.mdx` files through `next-mdx-remote/serialize` with `remark-gfm` (90/90 passing, 0 dropped diagrams or cited footnotes, 0 added em/en-dashes); `npx vitest run src/components/MDX/ src/lib/audio-narration.test.ts src/lib/learn.test.ts src/lib/lesson-sources.test.ts` (11 files, 134 tests passing); `npx tsc --noEmit` (0 errors); `npm run lint` (0 errors); `npm run build` (0 errors, 1435 static pages generated).

**Known Issues** - Lesson narration audio for `salesforce-architect` needs regeneration on the Hermes audio host after merge (`node scripts/build-audio.js --learn salesforce-architect --force --voice af_heart`).
