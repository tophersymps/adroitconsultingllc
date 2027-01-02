/**
 * /field-notes/categories — category cards link to the topic routes
 * (follow-up to Field Notes UX part 5).
 *
 * The cards used to emit `/field-notes?category=<key>` for every category.
 * Those links still filter, but the canonical landing page for a populated
 * category is now its prerendered `/field-notes/topics/<slug>` route. This file
 * locks the link contract against the REAL post data:
 *
 *   - every category that has posts links to its topic route (never ?category=)
 *   - a category with no posts has no topic page (dynamicParams = false makes
 *     it a 404), so its card keeps the hub's ?category= filter
 *   - every registry topic still has exactly one card
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("@/components/Header", () => ({ default: () => <header /> }));
vi.mock("@/components/Footer", () => ({ default: () => <footer /> }));

import CategoriesPage from "./page";
import { posts } from "@/data/posts";
import {
  FIELD_NOTES_TOPICS,
  topicByKey,
  topicPath,
  topicsWithPosts,
} from "@/lib/field-notes-topics";

async function render(): Promise<string> {
  const { default: R } = await import("react-dom/server");
  return R.renderToString(CategoriesPage() as never);
}

/** hrefs in document order. The first is the "Back to Field Notes" link. */
function hrefs(html: string): string[] {
  return [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'");
}

/** The href of the anchor whose text contains `label`. */
function cardHref(html: string, label: string): string | undefined {
  for (const match of html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const text = decodeEntities(
      match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " "),
    );
    if (text.includes(label)) return match[1];
  }
  return undefined;
}

const POPULATED = topicsWithPosts(posts);
const POPULATED_KEYS = POPULATED.map((topic) => topic.key);
/** Registry topics without a topic page today (no published posts). */
const EMPTY = FIELD_NOTES_TOPICS.filter((topic) => !POPULATED_KEYS.includes(topic.key));

describe("/field-notes/categories — card link targets", () => {
  it("links every populated category to its topic route", async () => {
    const html = await render();
    for (const topic of POPULATED) {
      expect(cardHref(html, topic.label)).toBe(topicPath(topic.slug));
    }
  });

  it("never emits a ?category= link for a populated category", async () => {
    const html = await render();
    const legacy = hrefs(html).filter((href) => href.includes("category="));
    for (const topic of POPULATED) {
      expect(legacy).not.toContain(`/field-notes?category=${topic.key}`);
    }
    // Only a category that has no topic page may fall back to the hub filter.
    for (const href of legacy) {
      const key = new URL(href, "https://adroit.io").searchParams.get("category");
      expect(key).toBeTruthy();
      expect(POPULATED_KEYS).not.toContain(key);
    }
  });

  it("keeps the hub ?category= filter for a category with no topic page", async () => {
    const html = await render();
    for (const topic of EMPTY) {
      expect(topicByKey(topic.key)?.slug).toBe(topic.slug);
      expect(cardHref(html, topic.label)).toBe(`/field-notes?category=${topic.key}`);
    }
  });

  it("accounts for every registry topic exactly once", async () => {
    const html = await render();
    const cardLinks = hrefs(html).filter(
      (href) => href !== "/field-notes" && href.startsWith("/field-notes"),
    );
    expect(cardLinks).toHaveLength(FIELD_NOTES_TOPICS.length);
    expect(new Set(cardLinks).size).toBe(FIELD_NOTES_TOPICS.length);
    for (const topic of POPULATED) {
      expect(cardLinks).toContain(topicPath(topic.slug));
    }
  });
});
