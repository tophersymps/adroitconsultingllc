import { describe, expect, it } from "vitest";
import { getSeriesProgress, stripLessonTitleH1, toIsoDate } from "@/lib/learn";
import type { LearningSeries } from "@/data/types";

describe("stripLessonTitleH1 (visual title dedup t_<lesson-h1>)", () => {
  it("removes the leading h1 document title, keeping h2+ headings", () => {
    const body = `# Lesson 1: What AI Actually Is

Every department is getting the same pitch right now.

## What AI actually is

Strip away the hype.`;
    const out = stripLessonTitleH1(body);
    expect(out).not.toContain("# Lesson 1: What AI Actually Is");
    expect(out).toContain("Every department is getting the same pitch right now.");
    expect(out).toContain("## What AI actually is");
  });

  it("returns the body unchanged when there is no h1", () => {
    const body = "## Section one\nSome prose.";
    expect(stripLessonTitleH1(body)).toBe(body);
  });

  it("preserves # comments inside fenced code blocks when the body has no leading h1", () => {
    const body = [
      "Intro paragraph.",
      "",
      "```python",
      "# --- Tool implementations ---",
      "def run():",
      "    return True",
      "```",
    ].join("\n");
    expect(stripLessonTitleH1(body)).toBe(body);
  });

  it("strips a leading h1 even after blank lines following frontmatter", () => {
    const body = "\n\n# Lesson 1: Title\n\nOpening paragraph.";
    expect(stripLessonTitleH1(body)).toBe("\n\n\nOpening paragraph.");
  });

  it("does not strip a mid-body # line that appears after prose", () => {
    const body = "Opening paragraph.\n\n# Mid-body note\n\nMore prose.";
    expect(stripLessonTitleH1(body)).toBe(body);
  });
});

describe("toIsoDate (SEO ISO-8601 structured data t_fa2f15c7)", () => {
  it("converts a human-readable 'Month DD, YYYY' lesson date to ISO-8601", () => {
    expect(toIsoDate("August 04, 2026")).toBe("2026-08-04");
  });

  it("passes through 'Date unknown' unchanged", () => {
    expect(toIsoDate("Date unknown")).toBe("Date unknown");
  });

  it("passes through an empty string unchanged", () => {
    expect(toIsoDate("")).toBe("");
  });

  it("passes through any other unparseable string unchanged (no invalid dates)", () => {
    expect(toIsoDate("not a date")).toBe("not a date");
  });

  it("is a valid parseable ISO-8601 full-date for JSON-LD datePublished", () => {
    const iso = toIsoDate("August 04, 2026");
    expect(Number.isNaN(new Date(iso).getTime())).toBe(false);
    // ISO-8601 must not carry the authored human "Month" form.
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("getSeriesProgress (Phase 1 curriculum vs published)", () => {
  const series: LearningSeries = {
    slug: "agentic-ai",
    name: "Agentic AI Path",
    description: "",
    examKind: "course-completion",
    gradient: "",
    lessons: [],
    totalLessons: 33, // highest published lesson number
    curriculumLessons: 90, // final planned count
  };

  it("reports published as the lesson count present", () => {
    expect(getSeriesProgress(series).published).toBe(0);
  });

  it("reports total as the highest published lesson number", () => {
    expect(getSeriesProgress(series).total).toBe(33);
  });

  it("reports curriculum as the final planned count (the real gap driver)", () => {
    const p = getSeriesProgress(series);
    expect(p.curriculum).toBe(90);
    // The constellation gap the syllabus shows is curriculum - published.
    expect(p.curriculum - p.published).toBe(90);
  });

  it("falls back to totalLessons when curriculumLessons is undeclared", () => {
    const undeclared = { ...series } as LearningSeries;
    delete (undeclared as { curriculumLessons?: number }).curriculumLessons;
    expect(getSeriesProgress(undeclared).curriculum).toBe(33);
  });
});
