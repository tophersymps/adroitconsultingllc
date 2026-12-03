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
