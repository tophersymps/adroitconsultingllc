/**
 * RSS autodiscovery metadata (Field Notes UX pass part 4, option 10a).
 *
 * The visible "RSS Feed" link left the /field-notes hero, so feed discovery now
 * rests on the document head. Every page built through `buildMetadata` must
 * carry an <link rel="alternate" type="application/rss+xml"> pointing at
 * /feed.xml, without losing the canonical link it already emitted.
 */
import { describe, it, expect } from "vitest";
import { buildMetadata, FEED_AUTODISCOVERY, siteConfig } from "./seo";

describe("buildMetadata — RSS autodiscovery link", () => {
  const meta = buildMetadata({
    title: "Field Notes",
    description: "Salesforce, React and AI field notes.",
    path: siteConfig.blogPath,
  });

  it("describes the Field Notes feed", () => {
    expect(FEED_AUTODISCOVERY).toEqual({
      type: "application/rss+xml",
      url: "/feed.xml",
      title: "Adroit Field Notes",
    });
  });

  it("emits the feed under alternates.types as application/rss+xml with its title", () => {
    const links = meta.alternates.types["application/rss+xml"];
    expect(links).toEqual([{ url: "/feed.xml", title: "Adroit Field Notes" }]);
  });

  it("keeps the canonical URL unchanged", () => {
    expect(meta.alternates.canonical).toBe(`${siteConfig.url}/field-notes`);
  });

  it("only advertises the one feed type (no stray alternates)", () => {
    expect(Object.keys(meta.alternates.types)).toEqual(["application/rss+xml"]);
  });
});
