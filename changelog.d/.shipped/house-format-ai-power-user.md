### Raise ai-power-user to the house lesson format (house-format-ai-power-user)

**What** - upgraded all 30 lessons in `content/learn/ai-power-user/` to the house lesson format: added `<TLDR>` deciding-rule summaries after each opening narrative, inserted `## Deep Dive` with teaching `##` headings demoted to `###`, added 4-6 step `<Steps>` sequences and branded GFM comparison tables inside `## Deep Dive`, added `## Pitfalls to Avoid` wrapped in `<Callout kind="warning">`, and added box-only `<KeyTakeaways>` recaps under `## Key Takeaways` before `## What's next` while preserving all existing prose, diagrams, footnotes, and `## Try it` sections. Also fixed two pre-existing MDX v3 compilation issues (wrapped unbackticked JSON array literal in `structured-output-...` and removed trailing HTML comment artifact in `treating-prompts-like-code-...`).

**Why** - bring the AI Power User track up to the structured reading standard using `## Pitfalls to Avoid` since this is a non-exam course.

**Verified** - compiled all 30 modified `.mdx` files through `next-mdx-remote/serialize` with `remark-gfm` (0 errors, 0 dropped footnotes or diagrams); `npx vitest run src/components/MDX/ src/lib/audio-narration.test.ts src/lib/learn.test.ts src/lib/lesson-sources.test.ts` (10 files, 108 tests passing); `npx tsc --noEmit` (0 errors); `npm run lint` (0 errors); `npm run build` (0 errors, 1435 static pages generated).

**Known Issues** - Lesson narration audio for `ai-power-user` needs regeneration on the Hermes audio host after merge (`node scripts/build-audio.js --learn ai-power-user --force --voice af_heart`).
