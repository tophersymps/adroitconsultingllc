import { describe, it, expect } from "vitest";
import {
  createHeadingSlugger,
  extractLessonOutline,
  slugifyHeading,
  stripInlineMarkdown,
} from "./lesson-outline";

describe("slugifyHeading and createHeadingSlugger", () => {
  it("normalizes headings to URL-safe fragment ids", () => {
    expect(slugifyHeading("Why Agents Fail in Production")).toBe(
      "why-agents-fail-in-production",
    );
    expect(slugifyHeading("Don't Loop Without `maxSteps`")).toBe(
      "dont-loop-without-maxsteps",
    );
    expect(slugifyHeading("???")).toBe("section");
  });

  it("appends deterministic suffixes for duplicate headings", () => {
    const nextId = createHeadingSlugger();
    expect(nextId("Summary")).toBe("summary");
    expect(nextId("Summary")).toBe("summary-2");
    expect(nextId("Summary")).toBe("summary-3");
  });
});

describe("stripInlineMarkdown", () => {
  it("removes footnote refs, links, formatting, and HTML tags cleanly", () => {
    expect(
      stripInlineMarkdown(
        'Using [`callModel()`](/docs) & **Guards**[^1] <span>live</span> ##',
      ),
    ).toBe("Using callModel() & Guards live");
  });
});

describe("extractLessonOutline", () => {
  it("extracts h2/h3 headings, ignores h1/h4 and code fences, and dedupes IDs", () => {
    const mdx = [
      "# Top Title",
      "",
      "## Overview[^1]",
      "",
      "```python",
      "## Not a heading inside code",
      "### Also ignored",
      "```",
      "",
      "### Deep Dive on `ToolUse`",
      "",
      "#### Ignored H4",
      "",
      "~~~bash",
      "## Tilde code fence comment",
      "~~~",
      "",
      "## Deep Dive on ToolUse",
      "",
      "## Overview",
    ].join("\n");

    expect(extractLessonOutline(mdx)).toEqual([
      { id: "overview", text: "Overview", level: 2 },
      { id: "deep-dive-on-tooluse", text: "Deep Dive on ToolUse", level: 3 },
      { id: "deep-dive-on-tooluse-2", text: "Deep Dive on ToolUse", level: 2 },
      { id: "overview-2", text: "Overview", level: 2 },
    ]);
  });
});
