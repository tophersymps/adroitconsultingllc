// @vitest-environment node
/**
 * Route shape: Field Notes topic routes live under the STATIC segment `topics`
 * (/field-notes/topics/<slug>), so no category slug can ever shadow an article
 * slug. The article route owns the single segment /field-notes/<slug>.
 *
 * This resolves real pathnames against the page files in src/app/field-notes
 * (Next's precedence rule: a static segment beats a dynamic one, a dynamic
 * segment matches exactly one segment) and asserts:
 *   - /field-notes/<topic slug> resolves to the article route [slug], i.e. a
 *     post whose slug equals a category slug still resolves there
 *   - /field-notes/topics/<topic slug> resolves to topics/[category]
 *   - every topic pathname matches exactly one route
 *   - the app tree has no top-level directory named after a topic slug
 */
import { describe, it, expect } from "vitest";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FIELD_NOTES_TOPICS } from "@/lib/field-notes-topics";

const FIELD_NOTES_DIR = fileURLToPath(new URL(".", import.meta.url));

/** Every page route under src/app/field-notes, as segment patterns. */
function routePatterns(): string[][] {
  const routes: string[][] = [];
  const walk = (dir: string, segments: string[]) => {
    const entries = readdirSync(dir, { withFileTypes: true });
    if (entries.some((entry) => entry.isFile() && entry.name === "page.tsx")) {
      // Anchored at the /field-notes segment so pathnames compare directly.
      routes.push(["field-notes", ...segments]);
    }
    for (const entry of entries) {
      if (entry.isDirectory() && !entry.name.startsWith("_")) {
        walk(`${dir}/${entry.name}`, [...segments, entry.name]);
      }
    }
  };
  walk(FIELD_NOTES_DIR, []);
  return routes;
}

/** All route patterns matching a pathname. */
function matchingRoutes(pathname: string): string[] {
  const target = pathname.split("/").filter(Boolean);
  return routePatterns()
    .filter(
      (pattern) =>
        pattern.length === target.length &&
        pattern.every((seg, i) => seg.startsWith("[") || seg === target[i]),
    )
    .map((pattern) => pattern.join("/"));
}

/** The route Next would pick (static segment outranks a dynamic one). */
function resolveRoute(pathname: string): string | null {
  const target = pathname.split("/").filter(Boolean);
  let best: { score: number; pattern: string } | null = null;
  for (const pattern of routePatterns()) {
    if (pattern.length !== target.length) continue;
    let score = 0;
    let ok = true;
    for (let i = 0; i < pattern.length; i++) {
      const seg = pattern[i];
      if (seg.startsWith("[")) {
        score += 1;
      } else if (seg === target[i]) {
        score += 2;
      } else {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (!best || score > best.score) best = { score, pattern: pattern.join("/") };
  }
  return best?.pattern ?? null;
}

describe("Field Notes routes — no topic/article slug collision", () => {
  it("has a static topics segment plus the article [slug] route", () => {
    const topLevel = readdirSync(FIELD_NOTES_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(topLevel).toContain("topics");
    expect(topLevel).toContain("[slug]");
    // No category slug is a top-level directory: it could never shadow the
    // article's single dynamic segment.
    for (const topic of FIELD_NOTES_TOPICS) {
      expect(topLevel).not.toContain(topic.slug);
    }
    // The topic route's dynamic segment is [category], not [slug].
    const topicChildren = readdirSync(`${FIELD_NOTES_DIR}/topics`, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect(topicChildren).toEqual(["[category]"]);
  });

  it("resolves /field-notes/<slug> to the article route even when slug is a topic slug", () => {
    for (const topic of FIELD_NOTES_TOPICS) {
      // A post whose slug equals the category slug: single segment, so it
      // resolves at the article route.
      expect(resolveRoute(`/field-notes/${topic.slug}`)).toBe("field-notes/[slug]");
      // The topic landing page lives one segment deeper, under static `topics`.
      expect(resolveRoute(`/field-notes/topics/${topic.slug}`)).toBe(
        "field-notes/topics/[category]",
      );
    }
  });

  it("matches exactly one route for every topic pathname and the hub", () => {
    const topicPaths = [
      ...FIELD_NOTES_TOPICS.map((topic) => `/field-notes/topics/${topic.slug}`),
      ...FIELD_NOTES_TOPICS.map((topic) => `/field-notes/${topic.slug}`),
    ];
    for (const path of [...topicPaths, "/field-notes", "/field-notes/some-article-slug"]) {
      expect(matchingRoutes(path), path).toHaveLength(1);
    }
    // A static child of the article route (categories) matches both patterns;
    // the static segment wins, exactly as Next resolves it.
    expect(resolveRoute("/field-notes/categories")).toBe("field-notes/categories");
  });
});
