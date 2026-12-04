### Learn narration speaks GFM tables as tables instead of markup (t_58c81fcf)

**What** - `src/lib/audio-narration.ts` now understands GFM tables. A table delimiter row
(`| --- | :-- |`, `---|---`, `| :---: |`) is recognised as pure markup and never spoken, in
`flattenLine` as well as in `mdxToNarration`. A table block (header row plus delimiter row) is now
narrated as a table: one `Table: <column>, <column>, <column>.` lead-in naming the columns before
the first row, then one `Row <n>: <cell>. <cell>. <cell>.` line per body row, with each cell kept
as its own clause so a listener can tell which value belongs to which column. The header row is not
re-read as a data row, and no pipes, colons, dashes or alignment markers are ever spoken.

**Why** - Two content PRs (#484, #485) add a branded comparison table to every Learn lesson.
Through the renderer they produced a spoken line of raw dashes (`--- --- --- --- ---`) for the
delimiter row, and flattened the header and body rows into unlabelled word runs, so 78 of 78
lessons would have been synthesized with table markup and unattributable values. Measured on main
with the repo renderer: 197 markup lines across 146 files before the fix, every one of them table
markup; 14 across 7 files after it, none of them table markup.

**Verified** - `npx vitest run src/lib/audio-narration.test.ts`: 45 passed (8 new table cases:
separator variants including `| --- | :-- |` and `---|---`, aligned row, header plus 3 body rows,
table inside `## Deep Dive` in lesson mode, table inside a cut `Try It` section). Full suite
`npx vitest run` passes. `npx tsc --noEmit` output is byte-identical to main (the only two errors
are pre-existing `@vercel/analytics` module-resolution errors from the local node_modules, not
touched here). `npm run lint` exits 0. Narration hashes of all 695 lessons and 201 articles were
taken before and after with `AUDIO_HASH_ROOT=<repo> node ~/.hermes/scripts/audio-narration-hash.mjs`:
exactly 130 lessons and 10 articles changed, and those are exactly the 130 lessons and 10 articles
that contain a GFM table, so no narration outside a table moved. A corpus scan of all 696 narration
outputs finds zero lines that are only markup (`/^[\s\-*_|]+$/`); the 14 remaining lines that carry a
literal pipe or `::` are shell/JSON/SQL syntax inside inline code or fenced code (for example
`curl ... | bash`, `listname|#`, `'x'::bytea`), not markdown table markup.

**Known Issues** - Audio is NOT regenerated here: the narration hash of the 130 table-bearing
lessons and 10 articles changed on purpose, and the audio backfill rebuilds them after merge, which
is Kelex's job. Pipes and `::` that are literal code content are still read as-is; neutralizing
them would change the narration hash of 6 more files that contain no table, which this change
deliberately avoids.

### Narrated Learn lessons introduce the TLDR, Step and KeyTakeaways blocks naturally (t_41323d25)

**What** - `src/lib/audio-narration.ts` now frames the three house-format MDX blocks instead of
reading them as bare fragments, in lesson mode and in article mode alike.

`<TLDR>`: one spoken lead-in is emitted before the block's bullets, then the bullets are read as
ordinary prose. A lesson says `The decisions this lesson settles:`. The same block in an article
says `The short version:`, which is the block's own visible title on the page
(`src/components/MDX/TLDR.tsx`), so the narration says what the reader sees. The literal token
"TLDR" is never spoken. Framing is triggered by the opening tag, so a block split by blank lines
gets exactly one lead-in and two TLDR blocks in one document get two.

`<Steps>` with `<Step title="...">`: each step is spoken as `Step one: <title>. <body>`, and the
ordinal advances per step and resets per `<Steps>` block (`Step 13:` and beyond use the numeral).
When the body already opens with the title, which is 1032 of the 1413 steps in the corpus, the
title leaves the cue so it is spoken exactly once and the body's own sentence carries it. Titles
the content generator truncated mid-word (for example `... and verify the conne`) are never the
spoken version; the body's full wording wins. Tag lines and raw attributes are never spoken.

`<KeyTakeaways>`: one spoken recap lead-in, then the items. 282 of the 291 blocks sit directly
under a section cue that already frames the recap (`## What a consultant should walk away with`),
so after a section cue the block says `Here is the recap:` rather than repeating the heading, and
after prose it says `What to walk away with:`. Both forms are one lead-in per block and are
distinguishable from a new section.

New overrides `tldrLeadIn` and `keyTakeawaysLeadIn` on `NarrationOverrides` follow the existing
`tryItBridge` / `knowledgeCheckTransition` pattern. `<Callout>`, tables, headings, figures,
footnotes, and lesson section routing are untouched.

**Why** - PR #488 fixed table narration but left the three blocks reading as fragments. Measured
through `mdxToNarration(sample, { lesson: true })` on that branch: TLDR bullets arrived with no cue,
so a listener heard rules before knowing they were a summary; the `<Step>` bodies arrived with no
sequence cue and their titles were dropped entirely, so a two step build sounded like two unrelated
statements; the KeyTakeaways arrived with no framing at all. The instruction (2026-12-03) is that
these blocks stay in the narration and are introduced naturally, not cut and not read as raw
bullets.

**Verified** - `npx vitest run src/lib/audio-narration.test.ts`: 55 passed, 10 of them new (TLDR
lead-in with no TLDR token, two TLDR blocks give two lead-ins, a 2 step block with ordinal cues and
each title once, the repeated title case, the truncated title case, the recap lead-in after prose,
the recap after an announcing section cue, a lesson carrying all three blocks in order, article
mode framing, and the custom lead-ins). Full suite `npx vitest run`: 2098 tests across 208 files
pass. `npx tsc --noEmit` exits 0 with no output. `npm run lint` exits 0. `npx next build` exits 0
and produces the full route table.

Narration hashes were taken for all 896 content files before and after, importing the branch HEAD
renderer and the new one in the same run. Exactly 291 files changed: 282 lessons and 9 articles,
and every one of them contains at least one house-format block. No file without such a block
changed. A corpus audit over those 896 files finds 291 `<TLDR>` blocks, 291 `<KeyTakeaways>` blocks
and 1413 `<Step title=...>` tags, and the narration emits exactly 291 TLDR lead-ins, 291 recap
lead-ins and 1413 ordinal cues, with zero lines carrying tag markup, zero `title=` attributes, and
zero spoken truncated titles.

**Known Issues** - Audio is NOT regenerated here: the narration hash of the 291 files changed on
purpose, and the audio backfill rebuilds them after merge, which is Kelex's job. Article mode gets
the TLDR cue `The short version:` and lesson mode gets `The decisions this lesson settles:`; that
split is deliberate, since "lesson" would be wrong in an article. The one demo article that
documents the components (`content/blog/field-notes-reading-components-demo.mdx`) still speaks the
word TLDR because its own prose names the components in inline code; that is content, not renderer
behaviour.
