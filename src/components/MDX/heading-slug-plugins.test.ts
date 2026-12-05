import { describe, expect, it } from "vitest";
import { renderMdx } from "@/test-utils/mdx";
import {
  dropFootnoteSection,
  renameFootnoteHeading,
} from "@/components/MDX/footnote-plugins";
import { addHeadingIds } from "@/components/MDX/heading-slug-plugins";
import { unwrapImageParagraphs } from "@/components/MDX/image-paragraph-plugins";
import { extractLessonOutline } from "@/lib/lesson-outline";

describe("addHeadingIds rehype plugin", () => {
  it("adds deterministic IDs matching extractLessonOutline and skips footnotes", async () => {
    const mdx = [
      "## Overview[^1]",
      "",
      "Body text with citation[^1].",
      "",
      "### Using `ToolCalls` & [Docs](https://example.com)",
      "",
      "## Overview",
      "",
      "[^1]: Reference note.",
    ].join("\n");

    const outline = extractLessonOutline(mdx);
    const html = await renderMdx(mdx, [
      renameFootnoteHeading,
      unwrapImageParagraphs,
      dropFootnoteSection,
      addHeadingIds,
    ]);

    expect(outline).toEqual([
      { id: "overview", text: "Overview", level: 2 },
      {
        id: "using-toolcalls-docs",
        text: "Using ToolCalls & Docs",
        level: 3,
      },
      { id: "overview-2", text: "Overview", level: 2 },
    ]);

    for (const item of outline) {
      expect(html).toContain(`<h${item.level} id="${item.id}"`);
    }

    const fullHtml = await renderMdx(mdx, [renameFootnoteHeading, addHeadingIds]);
    expect(fullHtml).toContain('<h2 class="sr-only" id="footnote-label">Sources</h2>');
  });
});
