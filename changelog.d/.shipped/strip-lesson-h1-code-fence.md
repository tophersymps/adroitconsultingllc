### Restrict stripLessonTitleH1 to leading body line so code comments survive (strip-lesson-h1-code-fence)

**What** - updated `stripLessonTitleH1()` in `src/lib/learn.ts` to inspect only the first non-empty line of a lesson body instead of searching the entire body, and added three regression tests in `src/lib/learn.test.ts`.

**Why** - previously `stripLessonTitleH1()` scanned all lines without skipping fenced code blocks, so any lesson without a leading `# Lesson N:` title lost its first `# comment` line inside Python, Bash, or Markdown code blocks at render time (affecting 15 `agentic-ai` lessons and `hermes-consultant/packaging-reusable-skills.mdx`). Render-only change with zero effect on `mdxToNarration()` or lesson audio files.

**Verified** - `npx vitest run src/lib/learn.test.ts src/proxy.matcher.test.ts src/lib/audio-narration.test.ts` (3 files, 105 tests passing); `npx tsc --noEmit` (0 errors); `npm run lint` (0 errors).

**Known Issues** - None.
