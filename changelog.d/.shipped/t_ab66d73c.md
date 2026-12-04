### Article pages: images render as block `<figure>`, not inside `<p>` (t_ab66d73c)

**What** - Added the rehype plugin `unwrapImageParagraphs`
(`src/components/MDX/image-paragraph-plugins.ts`) and registered it in the shared
`MDXArticle` pipeline (after `renameFootnoteHeading`, before `dropFootnoteSection`).
A paragraph whose children include a markdown image is split at the hast stage: the
image is hoisted to a sibling block element and each inline run around it keeps its
own `<p>`. An image-only paragraph (the form every article in the corpus uses) collapses
to the bare `<figure>` with no empty paragraph left behind.

**Why** - `img` is mapped to `Figure`, which renders a block-level `<figure>`, but
`remark` wraps a standalone markdown image in a paragraph, so article pages served
`<p><figure class="my-8">...</figure></p>`. That is invalid HTML, so React discarded the
server HTML and re-rendered the subtree: on `/field-notes/kv-cache-aware-routing-prefix-reuse-2026`
the dev overlay reported 8 issues, all `In HTML, <figure> cannot be a descendant of <p>.
This will cause a hydration error.` at `src/components/BlogPost/Figure.tsx` (18:5), and the
served HTML contained 4 `<p><figure`. Found during QA of t_900d5c9a, pre-existing and
unrelated to that diff.

**Verified** - `npx vitest run` 2086/2086 passing in 209 files, including 6 new cases in
`src/components/MDX/image-paragraph-plugins.test.ts` and a new end-to-end case in
`MDXArticle.test.tsx` that compiles a real markdown image through the real components map
and asserts `p figure` is absent (with an inline control proving the old pipeline emitted
`<p><figure`). `npx tsc --noEmit` exit 0, `npm run lint` exit 0, `npx next build` exit 0.
Live dev server on :3217, `GET /field-notes/kv-cache-aware-routing-prefix-reuse-2026`
returned 200 with 4 `<figure>` and 0 `<p><figure`, and a console.error hook captured
zero errors across a fresh page load. Bite check: re-disabling the plugin brought the 4
`<p><figure` back and the console hook then captured the hydration errors
(`<figure> cannot be a descendant of <p>`, `<%s> cannot contain a nested %s`, and
`Hydration failed because the server rendered HTML didn't match the client`).

**Known Issues** - An image that shares a paragraph with trailing footnote markers
(`![...](...)[^4]`, 6 occurrences in the corpus) now renders the figure first and the
marker in a small paragraph below it, which is how the invalid nesting already looked in
the browser. Images that share a paragraph with prose text are split into
`<p>text</p><figure><p>text</p>`; no article currently does this, and the alternative was
leaving invalid HTML in place. `MDXSources` was not changed: it keeps only the footnotes
section, so no image survives in that render.
