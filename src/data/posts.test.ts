/**
 * Auto-featured contract for the generated blog dataset (t_d79f8011).
 *
 * The featured hero used to come from a hand-set `featured: true` frontmatter
 * flag, so it never rotated. scripts/build-posts.js now derives it: the newest
 * published post is the one and only featured post.
 */
import { describe, it, expect } from "vitest";
import { posts } from "./posts";
import type { BlogPost } from "./types";

/** Same ordering the generator uses: newest date first, slug ascending on ties. */
function newestFirst(list: BlogPost[]): BlogPost[] {
  return [...list].sort((a, b) => {
    const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (!Number.isNaN(diff) && diff !== 0) return diff;
    return a.slug.localeCompare(b.slug);
  });
}

describe("posts dataset: auto-featured", () => {
  it("marks exactly one post as featured", () => {
    const featured = posts.filter((p) => p.featured);
    expect(featured).toHaveLength(1);
  });

  it("features the newest dated published post", () => {
    const featured = posts.filter((p) => p.featured);
    const newest = newestFirst(posts)[0];
    expect(featured).toHaveLength(1);
    expect(featured[0].slug).toBe(newest.slug);
  });

  it("only features published posts", () => {
    const featured = posts.find((p) => p.featured);
    expect(featured?.status).toBe("published");
  });
});
