/**
 * /field-notes/topics/[category] — prerendered category landing pages
 * (Field Notes UX pass part 5, option 6a).
 *
 * Locks the route contract:
 *   1. prerender wiring: force-static + revalidate 3600 + dynamicParams false,
 *      and no request-time API in the module (the hub was converted to
 *      prerendering for CPU reasons; a `searchParams`/`cookies()`/`headers()`
 *      read here would flip the route back to per-request rendering silently).
 *   2. generateStaticParams covers every category that has posts and excludes
 *      the empty one; the page and generateMetadata 404 for anything else.
 *   3. the rendered HTML: its own h1, description and canonical, ONLY that
 *      category's posts, the card grid page size, pagination and sort controls,
 *      the topic pill marked aria-current="page", and none of the hub-only
 *      furniture (featured rail, new-since strip, continue reading).
 */
import { describe, it, expect, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  notFound: () => {
    const error = new Error("NEXT_NOT_FOUND") as Error & { digest?: string };
    error.digest = "NEXT_NOT_FOUND";
    throw error;
  },
}));

vi.mock("@/components/Header", () => ({ default: () => <header /> }));
vi.mock("@/components/Footer", () => ({ default: () => <footer /> }));

vi.mock("@/lib/hooks/useProgressSummary", () => ({
  useProgressSummary: () => ({
    merge: { read: new Set() },
    isLoading: false,
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, isLoading: false, refresh: vi.fn() }),
}));

vi.mock("@/lib/hooks/useReadProgress", () => ({
  useReadProgress: () => ({ isRead: false, markAsRead: vi.fn(), isLoading: false }),
}));

import FieldNotesTopicPage, {
  dynamic as routeDynamic,
  revalidate,
  dynamicParams,
  generateStaticParams,
  generateMetadata,
} from "./page";
import { posts } from "@/data/posts";
import {
  FIELD_NOTES_TOPICS,
  topicBySlug,
  topicPath,
  topicPosts,
  topicsWithPosts,
} from "@/lib/field-notes-topics";
import { siteConfig } from "@/lib/seo";

/** SSR the route for one slug, exactly like the prerender does. */
async function renderTopic(slug: string): Promise<string> {
  const { default: R } = await import("react-dom/server");
  const element = await FieldNotesTopicPage({
    params: Promise.resolve({ category: slug }),
  });
  return R.renderToString(element as never);
}

/** Article hrefs in the rendered HTML (/field-notes/<slug>, not /topics/...). */
function articleSlugs(html: string): string[] {
  const matches = html.matchAll(/href="\/field-notes\/([a-z0-9-]+)"/g);
  return [...matches].map((m) => m[1]);
}

const SALESFORCE = topicBySlug("salesforce")!;

describe("/field-notes/topics/[category] — prerender wiring", () => {
  it("declares a static route (force-static), so request APIs cannot re-dynamize it", () => {
    expect(routeDynamic).toBe("force-static");
  });

  it("is ISR-revalidated hourly, matching /field-notes and /atlas", () => {
    expect(revalidate).toBe(3600);
  });

  it("only resolves the generated slugs (dynamicParams = false)", () => {
    expect(dynamicParams).toBe(false);
  });

  it("reads no request-time API in the module source", async () => {
    const { readFile } = await import("node:fs/promises");
    const source = await readFile(
      new URL("src/app/field-notes/topics/[category]/page.tsx", `file://${process.cwd()}/`),
      "utf8",
    );
    const code = source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(code).not.toMatch(/searchParams/);
    expect(code).not.toMatch(/cookies\(|headers\(|next\/headers|from "next\/server"/);
    expect(source).toMatch(/export const dynamic = "force-static"/);
  });
});

describe("/field-notes/topics/[category] — generateStaticParams", () => {
  it("returns one entry per category that has posts, with the route slug", () => {
    const params = generateStaticParams();
    const expected = topicsWithPosts(posts).map((topic) => topic.slug).sort();
    expect(params.map((p) => p.category).sort()).toEqual(expected);
    // Six categories exist; at least one is non-empty, and the slugs are the
    // agreed route slugs.
    expect(params.length).toBeGreaterThan(0);
    for (const { category } of params) {
      expect(topicPath(category)).toBe(`/field-notes/topics/${category}`);
      expect(FIELD_NOTES_TOPICS.some((topic) => topic.slug === category)).toBe(true);
    }
  });

  it("excludes the empty category (marketing has no posts today)", () => {
    const empty = FIELD_NOTES_TOPICS.filter(
      (topic) => topicPosts(posts, topic.key).length === 0,
    );
    expect(empty.map((topic) => topic.slug)).toContain("marketing");
    const slugs = generateStaticParams().map((p) => p.category);
    for (const topic of empty) expect(slugs).not.toContain(topic.slug);
  });
});

describe("/field-notes/topics/[category] — metadata", () => {
  it("gives the topic page its own title, description, canonical and indexable robots", async () => {
    const meta = await generateMetadata({
      params: Promise.resolve({ category: "salesforce" }),
    });
    expect(meta.title).toBe("Salesforce | Field Notes | Adroit Consulting");
    expect(meta.description).toBe(
      `${SALESFORCE.description} Field Notes from Adroit Consulting.`,
    );
    expect(meta.alternates?.canonical).toBe(`${siteConfig.url}/field-notes/topics/salesforce`);
    expect(meta.openGraph?.url).toBe(`${siteConfig.url}/field-notes/topics/salesforce`);
    expect(meta.robots).toEqual({ index: true, follow: true });
  });

  it("returns empty metadata for an unknown slug or an empty category", async () => {
    expect(await generateMetadata({ params: Promise.resolve({ category: "nope" }) })).toEqual({});
    expect(
      await generateMetadata({ params: Promise.resolve({ category: "marketing" }) }),
    ).toEqual({});
  });
});

describe("/field-notes/topics/[category] — rendered page", () => {
  it("renders a single h1 naming the category, its description, and the canonical head", async () => {
    const html = await renderTopic("salesforce");
    const h1s = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/g) ?? [];
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toContain(SALESFORCE.label);
    expect(h1s[0]).not.toContain(">Field Notes<");
    expect(html).toContain(SALESFORCE.description);
    // Back link to the hub and the active pill marked as the current page.
    expect(html).toContain(`href="/field-notes"`);
    const activePill = html.match(
      /<a[^>]*href="\/field-notes\/topics\/salesforce"[^>]*>/,
    )?.[0];
    expect(activePill).toBeDefined();
    expect(activePill).toContain('aria-current="page"');
  });

  it("renders only that category's posts, at the grid page size (no featured rail)", async () => {
    const html = await renderTopic("salesforce");
    const sfSlugs = new Set(topicPosts(posts, "sf").map((post) => post.slug));
    const rendered = articleSlugs(html);

    expect(rendered.length).toBe(Math.min(8, sfSlugs.size));
    for (const slug of rendered) expect(sfSlugs.has(slug)).toBe(true);

    // A post from another category never appears.
    const otherSlug = posts.find((post) => post.categoryColor !== "sf")!.slug;
    expect(rendered).not.toContain(otherSlug);
    expect(html).not.toContain(`href="/field-notes/${otherSlug}"`);

    // Hub-only furniture stays off the topic page.
    expect(html).not.toContain("data-field-notes-rail");
    expect(html).not.toContain("since your last visit");
    expect(html).not.toContain("Continue reading");
  });

  it("keeps pagination and sort working for a category with more than one page", async () => {
    const html = await renderTopic("salesforce");
    const count = topicPosts(posts, "sf").length;
    expect(count).toBeGreaterThan(8);
    expect(html).toContain('aria-label="Pagination"');
    expect(html).toContain('aria-label="Page 2"');
    // Sort toggle renders with newest as the default order.
    expect(html).toContain('aria-label="Sort order"');
  });

  it("404s for an unknown slug and for the empty category", async () => {
    await expect(renderTopic("nope")).rejects.toThrow(/NEXT_NOT_FOUND/);
    await expect(renderTopic("marketing")).rejects.toThrow(/NEXT_NOT_FOUND/);
  });
});
