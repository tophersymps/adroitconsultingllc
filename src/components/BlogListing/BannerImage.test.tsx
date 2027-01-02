/**
 * Banner alt text (Field Notes UX pass, part 1).
 *
 * Listing cards already name the post in the adjacent link text, so their
 * banner is decorative (`alt=""`). The article hero is the only content of its
 * media block and keeps the descriptive alt. Both sides are asserted here so a
 * future edit to BannerImage's default cannot silently blank the hero (or
 * re-announce the banner on every card).
 */
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import type { BlogPost } from "@/data/types";
import BannerImage from "./BannerImage";
import PostCard from "./PostCard";
import FeaturedPost from "./FeaturedPost";

function makePost(overrides: Partial<BlogPost> = {}): BlogPost {
  return {
    slug: "banner-post",
    title: "Banner post title",
    excerpt: "Excerpt for the banner post.",
    category: "Salesforce",
    categoryColor: "sf",
    categoryGradient: "from-sky to-blue-600",
    date: "September 1, 2026",
    author: "Adroit Consulting",
    authorInitials: "AC",
    readTime: "5 min read",
    featured: false,
    tags: [],
    status: "published",
    bannerImage: "/images/blog/banner-post.png",
    ...overrides,
  };
}

function imgAlt(container: HTMLElement): string | null {
  const img = container.querySelector("img");
  expect(img, "the banner image must render").not.toBeNull();
  return img!.getAttribute("alt");
}

describe("BannerImage alt text", () => {
  it("keeps the descriptive alt by default (article hero and other callers)", () => {
    const { container } = render(<BannerImage post={makePost()} />);
    expect(imgAlt(container)).toBe("Banner image for Banner post title");
  });

  it("renders alt=\"\" when decorative is passed", () => {
    const { container } = render(<BannerImage post={makePost()} decorative />);
    expect(imgAlt(container)).toBe("");
  });
});

describe("listing cards render decorative banners", () => {
  it("PostCard banner is alt=\"\"", () => {
    const { container } = render(<PostCard post={makePost()} />);
    expect(imgAlt(container)).toBe("");
  });

  it("PostCard keeps the empty alt for a read post too", () => {
    const { container } = render(<PostCard post={makePost()} read />);
    expect(imgAlt(container)).toBe("");
  });

  it("FeaturedPost banner is alt=\"\"", () => {
    const { container } = render(
      <FeaturedPost post={makePost({ featured: true })} />,
    );
    expect(imgAlt(container)).toBe("");
  });
});

describe("article hero keeps the descriptive alt", () => {
  it("the hero props render alt=\"Banner image for <title>\"", () => {
    // Same props the article page passes (post, className, watermark) — no
    // `decorative`, so the descriptive alt is kept.
    const { container } = render(
      <BannerImage
        post={makePost()}
        className="h-[220px] md:h-[380px]"
        watermark
      />,
    );
    expect(imgAlt(container)).toBe("Banner image for Banner post title");
  });

  it("no article-page BannerImage call site opts into decorative", async () => {
    const { readFile } = await import("node:fs/promises");
    const pageFiles = [
      "src/app/field-notes/[slug]/page.tsx",
      "src/app/preview/field-notes/[slug]/page.tsx",
    ];
    for (const relative of pageFiles) {
      const source = await readFile(
        new URL(relative, `file://${process.cwd()}/`),
        "utf8",
      );
      const calls = [...source.matchAll(/<BannerImage[\s\S]*?\/>/g)].map(
        (match) => match[0],
      );
      expect(calls.length, `${relative} should render a BannerImage`).toBeGreaterThan(0);
      for (const call of calls) {
        expect(call, `${relative} must keep the descriptive alt`).not.toMatch(
          /\bdecorative\b/,
        );
      }
    }
  });
});
