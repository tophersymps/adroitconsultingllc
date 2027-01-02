import { describe, it, expect } from "vitest";
import { tagSlug } from "@/lib/tag-slug";

describe("tagSlug (shared tag URL rule)", () => {
  it("lowercases and hyphenates multi-word tags", () => {
    expect(tagSlug("AI Agents")).toBe("ai-agents");
    expect(tagSlug("Design Systems")).toBe("design-systems");
    expect(tagSlug("Project Management")).toBe("project-management");
  });

  it("collapses punctuation runs into one hyphen (single URL segment)", () => {
    expect(tagSlug("UI/UX")).toBe("ui-ux");
    expect(tagSlug("CI/CD")).toBe("ci-cd");
    expect(tagSlug("React & Web Dev")).toBe("react-web-dev");
    expect(tagSlug("Next.js")).toBe("next-js");
  });

  it("never emits a slash or space", () => {
    for (const tag of ["AI at Work", "A/B testing", "Next.js", "CI/CD"]) {
      expect(tagSlug(tag)).not.toMatch(/[\s/]/);
    }
  });
});
