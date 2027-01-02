/**
 * BlogListingClient — topic landing-page mode and the legacy canonical
 * (Field Notes UX pass part 5, option 6a).
 *
 * Two halves:
 *   1. TOPIC MODE (`topic` prop, used by /field-notes/topics/[category]): its
 *      own h1 + description instead of the hub hero, the listing locked to one
 *      category, the active pill marked aria-current="page", sibling pills
 *      linking to their topic routes, no hub-only furniture (featured rail,
 *      new-since strip, continue reading), sort and read filters still working
 *      and written to the topic URL (never ?category=).
 *   2. BACK-COMPAT (?category=<key> on /field-notes): the client filter still
 *      applies, and the island repoints <link rel="canonical"> at the topic
 *      route so crawlers consolidate the old URL instead of indexing a
 *      filtered copy of the hub. The empty category (no topic route) and an
 *      unknown key keep the hub canonical.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BlogPost } from "@/data/types";
import BlogListingClient from "./BlogListingClient";
import { FIELD_NOTES_TOPICS, topicBySlug } from "@/lib/field-notes-topics";
import { siteConfig } from "@/lib/seo";
import { __resetBookmarksHydrationForTest } from "@/lib/bookmarks";

const { replaceMock } = vi.hoisted(() => ({ replaceMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

vi.mock("@/lib/hooks/useProgressSummary", () => ({
  useProgressSummary: () => ({
    merge: { read: new Set<string>() },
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

function dateDaysAgo(days: number): string {
  const d = new Date(Date.UTC(2026, 11, 30) - days * 86_400_000);
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function makePost(
  i: number,
  categoryColor: BlogPost["categoryColor"],
  overrides: Partial<BlogPost> = {},
): BlogPost {
  return {
    slug: `post-${i}`,
    title: `Post title ${i}`,
    excerpt: `Excerpt for post ${i}`,
    category: categoryColor,
    categoryColor,
    categoryGradient: "from-navy to-navy-light",
    date: dateDaysAgo(i),
    author: "Adroit Consulting",
    authorInitials: "AC",
    readTime: "5 min read",
    featured: i === 1,
    tags: [],
    status: "published",
    ...overrides,
  };
}

/**
 * 10 Salesforce posts (2 grid pages, post-3 newest) plus two React and two AI
 * posts that are NEWER than every Salesforce post, so a listing that is not
 * actually locked to the category shows them on page 1.
 */
const posts: BlogPost[] = [
  makePost(1, "react", { slug: "react-one", title: "React one" }),
  makePost(2, "ai", { slug: "ai-one", title: "AI one" }),
  ...Array.from({ length: 10 }, (_, i) =>
    makePost(i + 3, "sf", { date: dateDaysAgo(i + 3) }),
  ),
  makePost(13, "react", { slug: "react-two", title: "React two" }),
  makePost(14, "ai", { slug: "ai-two", title: "AI two" }),
];

const SALESFORCE = topicBySlug("salesforce")!;

function renderTopic() {
  return render(<BlogListingClient posts={posts} topic={SALESFORCE} />);
}

function renderHub() {
  return render(<BlogListingClient posts={posts} searchParams={{}} />);
}

/** Article card hrefs in the rendered grid (excludes topic links). */
function cardHrefs(): string[] {
  return screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href") ?? "")
    .filter((href) => /^\/field-notes\/[a-z0-9-]+$/.test(href));
}

function pillLinks(): HTMLAnchorElement[] {
  return screen
    .getAllByRole("link")
    .filter((link) =>
      (link.getAttribute("href") ?? "").startsWith("/field-notes/topics/"),
    ) as HTMLAnchorElement[];
}

function setCanonical(href: string): HTMLLinkElement {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
  return link;
}

function canonicalHref(): string | null {
  return (
    document.head
      .querySelector('link[rel="canonical"]')
      ?.getAttribute("href") ?? null
  );
}

beforeEach(() => {
  replaceMock.mockClear();
  window.history.replaceState({}, "", "/field-notes");
  window.localStorage.clear();
  __resetBookmarksHydrationForTest();
  setCanonical(`${siteConfig.url}/field-notes`);
});

describe("topic mode — hero and heading (part 5)", () => {
  it("renders the topic's own h1 and description instead of the hub hero", () => {
    renderTopic();
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe(SALESFORCE.label);
    expect(
      screen.getByText(SALESFORCE.description),
    ).toBeInTheDocument();
    // The generic hub h1 is not rendered anywhere.
    expect(screen.queryByRole("heading", { level: 1, name: "Field Notes" })).toBeNull();
  });

  it("links back to the hub and marks the active topic pill as the current page", () => {
    renderTopic();
    expect(
      screen.getByRole("link", { name: /All Field Notes/i }),
    ).toHaveAttribute("href", "/field-notes");
    const pills = pillLinks();
    const active = pills.find(
      (pill) => pill.getAttribute("href") === "/field-notes/topics/salesforce",
    );
    expect(active).toBeDefined();
    expect(active).toHaveAttribute("aria-current", "page");
    for (const pill of pills) {
      if (pill === active) continue;
      expect(pill).not.toHaveAttribute("aria-current");
    }
    // Sibling pills still link to their own topic routes.
    expect(pills.map((p) => p.getAttribute("href"))).toContain(
      "/field-notes/topics/react-web-dev",
    );
  });
});

describe("topic mode — listing content", () => {
  it("renders only the topic's posts at the grid page size, with the hub furniture off", () => {
    renderTopic();
    const hrefs = cardHrefs();
    expect(hrefs).toHaveLength(8);
    // The 8 newest Salesforce posts, post-3 through post-10. The React and AI
    // posts are newer than every one of them, so this list is only right when
    // the listing really is locked to the category.
    expect(hrefs).toEqual(
      Array.from({ length: 8 }, (_, i) => `/field-notes/post-${i + 3}`),
    );
    // No react/ai post anywhere in the rendered listing.
    expect(hrefs).not.toContain("/field-notes/react-one");
    expect(hrefs).not.toContain("/field-notes/ai-one");

    // Hub-only furniture is absent.
    expect(document.querySelector("[data-field-notes-rail]")).toBeNull();
    expect(screen.queryByText(/since your last visit/i)).toBeNull();
    expect(screen.queryByRole("link", { name: /Continue reading/i })).toBeNull();
  });

  it("keeps pagination and sort working on the topic page", async () => {
    const user = userEvent.setup();
    renderTopic();
    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Page 2" }));
    expect(cardHrefs()).toEqual(["/field-notes/post-11", "/field-notes/post-12"]);

    // Oldest-first flips the order; the grid is sorted by date, not array order.
    await user.click(screen.getByRole("button", { name: "Oldest" }));
    expect(cardHrefs()).toEqual(["/field-notes/post-4", "/field-notes/post-3"]);

    await user.click(screen.getByRole("button", { name: "Page 1" }));
    expect(cardHrefs()[0]).toBe("/field-notes/post-12");
  });

  it("writes sort and read filters onto the topic URL, never ?category=", async () => {
    const user = userEvent.setup();
    renderTopic();

    await user.click(screen.getByRole("button", { name: "Oldest" }));
    expect(replaceMock).toHaveBeenLastCalledWith(
      "/field-notes/topics/salesforce?sort=oldest",
      { scroll: false },
    );

    // Back to newest: the param drops and the bare topic route stays.
    await user.click(screen.getByRole("button", { name: "Newest" }));
    expect(replaceMock).toHaveBeenLastCalledWith("/field-notes/topics/salesforce", {
      scroll: false,
    });
    expect(replaceMock.mock.calls.flat().join(" ")).not.toMatch(/category=/);
  });

  it("ignores a ?category= param in the URL on a topic page", () => {
    window.history.replaceState(
      {},
      "",
      "/field-notes/topics/salesforce?category=react",
    );
    renderTopic();
    const hrefs = cardHrefs();
    expect(hrefs).toHaveLength(8);
    expect(hrefs[0]).toBe("/field-notes/post-3");
    expect(hrefs).not.toContain("/field-notes/react-one");
  });
});

describe("hub — legacy ?category= canonical and back-compat (part 5)", () => {
  it("repoints the canonical at the topic route for a ?category= deep link", async () => {
    window.history.replaceState({}, "", "/field-notes?category=sf");
    renderHub();

    await waitFor(() =>
      expect(canonicalHref()).toBe(
        `${siteConfig.url}/field-notes/topics/salesforce`,
      ),
    );
    // The filter itself still applies client-side.
    expect(cardHrefs()).toHaveLength(8);
    expect(cardHrefs()).not.toContain("/field-notes/react-one");
  });

  it("returns the canonical to the hub when All Posts clears the category", async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, "", "/field-notes?category=sf");
    renderHub();
    await waitFor(() =>
      expect(canonicalHref()).toBe(
        `${siteConfig.url}/field-notes/topics/salesforce`,
      ),
    );

    await user.click(screen.getByRole("button", { name: /All Posts/i }));
    await waitFor(() =>
      expect(canonicalHref()).toBe(`${siteConfig.url}/field-notes`),
    );
  });

  it("keeps the topic canonical on a topic page", () => {
    setCanonical(`${siteConfig.url}/field-notes/topics/salesforce`);
    renderTopic();
    expect(canonicalHref()).toBe(
      `${siteConfig.url}/field-notes/topics/salesforce`,
    );
  });

  it("leaves the hub canonical alone for an unknown or empty category", async () => {
    // Unknown key: falls back to the unfiltered view.
    window.history.replaceState({}, "", "/field-notes?category=nope");
    const first = renderHub();
    await waitFor(() =>
      expect(canonicalHref()).toBe(`${siteConfig.url}/field-notes`),
    );
    first.unmount();

    // Known key with zero posts in this fixture: no topic route exists, so the
    // canonical must not point at a 404.
    window.history.replaceState({}, "", "/field-notes?category=mkt");
    renderHub();
    await waitFor(() =>
      expect(canonicalHref()).toBe(`${siteConfig.url}/field-notes`),
    );
    expect(cardHrefs().every((href) => !href.includes("mkt"))).toBe(true);
  });

  it("links every hub category pill to a route that topicBySlug resolves", () => {
    renderHub();
    const pills = pillLinks();
    // The fixture only has Salesforce, React and AI posts, so only those three
    // pills render (zero-count pills stay hidden).
    const present = FIELD_NOTES_TOPICS.filter((topic) =>
      posts.some((post) => post.categoryColor === topic.key),
    );
    expect(pills).toHaveLength(present.length);
    for (const pill of pills) {
      const slug = (pill.getAttribute("href") ?? "").split("/").pop() ?? "";
      expect(topicBySlug(slug), `${slug} is not a topic slug`).toBeDefined();
    }
  });
});
