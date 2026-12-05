### Remove duplicate body H1s across Learn lessons and fix Windows proxy matcher test (learn-duplicate-h1-and-win-test)

**What** - stripped the duplicate top-of-body `# Lesson ...` H1 heading from all remaining 260 Learn `.mdx` files across 8 series (`ai-at-work`: 30, `hermes-consultant-advanced`: 20, `hermes-consultant-intermediate`: 25, `hermes-consultant`: 30, `omni-studio-cert`: 1, `sf-agentforce-sales-consultant`: 41, `sf-agentforce-specialist`: 61, `sf-data360-consultant`: 52) so every Learn page serves a single `<h1>` from `page.tsx`, and normalized `readdirSync` path separators in `src/proxy.matcher.test.ts` (`collectAppFiles()`) so the test passes on Windows as well as Linux.

**Why** - the lesson page template already renders `<h1>{lesson.title}</h1>`, so body `# ` H1s rendered two `<h1>` elements per lesson (flagged HIGH on PR #490), and `src/proxy.matcher.test.ts` failed locally on Windows because `readdirSync(..., { recursive: true })` returns backslashes while the filter checked `/\/(page|layout)\.tsx$/`. Because `src/lib/audio-narration.ts` skips `# ` H1 lines, stripping them does not alter lesson narration hashes or require audio regeneration.

**Verified** - `verify-h1-sweep.mjs`: 695/695 Learn `.mdx` files have zero remaining body `# ` H1s outside code fences, 260/260 modified files compiled via `next-mdx-remote/serialize` with `remark-gfm` (0 errors), and 0 diffs from `mdxToNarration(..., { lesson: true })`; `npx vitest run` (211 test files, 2118 tests passing on Windows); `npx tsc --noEmit` (0 errors); `npm run lint` (0 errors); `npm run build` (0 errors, 1436 static pages generated).

**Known Issues** - None.
