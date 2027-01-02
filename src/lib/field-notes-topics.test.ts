/**
 * Field Notes topic registry (UX pass part 5, option 6a).
 *
 * The registry is the single source for the category pills, the topic routes
 * and the sitemap. These tests pin the invariants those three consumers rely
 * on: unique keys and slugs, slugs that can never collide with "all" or with an
 * article shape, the empty-category filter, and the lastmod derivation.
 */
import { describe, it, expect } from "vitest";
import {
  ALL_POSTS_KEY,
  categoryHref,
  FIELD_NOTES_HUB_PATH,
  FIELD_NOTES_TOPIC_BASE,
  FIELD_NOTES_TOPICS,
  topicByKey,
  topicBySlug,
  topicLastModified,
  topicPath,
  topicPostCount,
  topicPosts,
  topicsWithPosts,
} from "@/lib/field-notes-topics";

interface P {
  slug: string;
  categoryColor: string;
  date: string;
}

const sample: P[] = [
  // Deliberately NOT date-ordered: the newest sf post sits second, so a
  // "first match wins" implementation would return the wrong date.
  { slug: "a", categoryColor: "sf", date: "December 15, 2026" },
  { slug: "b", categoryColor: "sf", date: "January 02, 2027" },
  { slug: "c", categoryColor: "react", date: "November 01, 2026" },
  { slug: "d", categoryColor: "react", date: "Date unknown" },
];

describe("field-notes topics registry", () => {
  it("has six topics with unique keys and unique route slugs", () => {
    expect(FIELD_NOTES_TOPICS).toHaveLength(6);
    expect(new Set(FIELD_NOTES_TOPICS.map((t) => t.key)).size).toBe(6);
    expect(new Set(FIELD_NOTES_TOPICS.map((t) => t.slug)).size).toBe(6);
    for (const topic of FIELD_NOTES_TOPICS) {
      expect(topic.label.length).toBeGreaterThan(0);
      expect(topic.description.length).toBeGreaterThan(0);
      // The slug is a URL segment, never the pill key and never "all".
      expect(topic.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(topic.slug).not.toBe(topic.key);
      expect(topic.slug).not.toBe(ALL_POSTS_KEY);
      expect(topic.slug).not.toContain("/");
    }
  });

  it("builds paths under the static topics segment", () => {
    expect(FIELD_NOTES_HUB_PATH).toBe("/field-notes");
    expect(FIELD_NOTES_TOPIC_BASE).toBe("/field-notes/topics");
    for (const topic of FIELD_NOTES_TOPICS) {
      expect(topicPath(topic.slug)).toBe(`/field-notes/topics/${topic.slug}`);
    }
  });

  it("looks a topic up by slug or key, and returns undefined otherwise", () => {
    expect(topicBySlug("salesforce")?.key).toBe("sf");
    expect(topicByKey("sf")?.slug).toBe("salesforce");
    expect(topicBySlug("all")).toBeUndefined();
    expect(topicBySlug("nope")).toBeUndefined();
    expect(topicByKey("nope")).toBeUndefined();
  });

  it("filters posts by category key", () => {
    expect(topicPosts(sample, "sf").map((p) => p.slug)).toEqual(["a", "b"]);
    expect(topicPostCount(sample, "sf")).toBe(2);
    expect(topicPosts(sample, "mkt")).toEqual([]);
  });

  it("keeps only topics that have posts (an empty category has no page)", () => {
    const withPosts = topicsWithPosts(sample).map((t) => t.key);
    expect(withPosts).toEqual(["sf", "react"]);
    expect(withPosts).not.toContain("mkt");
  });

  it("links a populated category to its topic route, an empty one to the hub filter", () => {
    // sf and react have posts in the sample -> their prerendered topic route.
    expect(categoryHref("sf", sample)).toBe("/field-notes/topics/salesforce");
    expect(categoryHref("react", sample)).toBe("/field-notes/topics/react-web-dev");
    // mkt has no posts, so it has no topic page (dynamicParams = false -> 404);
    // it keeps the hub's legacy filter, which the island still applies.
    expect(categoryHref("mkt", sample)).toBe("/field-notes?category=mkt");
    // A key outside the registry has no topic either -> hub fallback.
    expect(categoryHref("nope", sample)).toBe("/field-notes?category=nope");
    // The choice follows the data: the first mkt post flips the card.
    expect(categoryHref("mkt", [...sample, { slug: "m", categoryColor: "mkt", date: "January 02, 2027" }])).toBe(
      "/field-notes/topics/marketing",
    );
  });

  it("derives lastmod from the newest parsable post date", () => {
    expect(topicLastModified(sample, "sf")).toBe("January 02, 2027");
    // "Date unknown" is skipped: the parsable November post wins.
    expect(topicLastModified(sample, "react")).toBe("November 01, 2026");
    // No posts at all -> no date (the sitemap omits lastmod).
    expect(topicLastModified(sample, "mkt")).toBeUndefined();
    // Only unparsable dates -> no date either.
    expect(
      topicLastModified([{ categoryColor: "ai", date: "Date unknown" }], "ai"),
    ).toBeUndefined();
  });
});
