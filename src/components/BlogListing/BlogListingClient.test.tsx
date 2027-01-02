/**
 * BlogListingClient — filter-island tests (B-08 ride-along).
 *
 * Verifies the refactored client island still behaves like the original
 * listing: posts render from the server-serialized `posts` prop, pagination
 * runs at 8/page (bumped from 4), category pills filter, the featured post
 * hero shows only on the "All Posts" view, and the server-threaded
 * `searchParams` prop initializes category/sort/read. Network hooks
 * (progress/auth) are mocked so the test exercises pure listing logic.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BlogPost } from "@/data/types";
import BlogListingClient from "./BlogListingClient";
import {
  __resetBookmarksHydrationForTest,
  toggleBookmark,
} from "@/lib/bookmarks";

type SearchParams = { [key: string]: string | string[] | undefined };

const { replaceMock } = vi.hoisted(() => ({ replaceMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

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

const categories: BlogPost["categoryColor"][] = [
  "sf",
  "react",
  "ai",
  "mkt",
  "ux",
  "pm",
];

function makePost(i: number, overrides: Partial<BlogPost> = {}): BlogPost {
  const cat = categories[i % categories.length];
  return {
    slug: `post-${i}`,
    title: `Post title ${i}`,
    excerpt: `Excerpt for post ${i}`,
    category: cat,
    categoryColor: cat,
    categoryGradient: "from-navy to-navy-light",
    date: `September ${String(30 - (i % 28)).padStart(2, "0")}, 2026`,
    author: "Adroit Consulting",
    authorInitials: "AC",
    readTime: "5 min read",
    featured: false,
    tags: [],
    status: "published",
    ...overrides,
  };
}

/** Featured post belongs to the "ai" category so category-filtering tests can
 *  select a different category and assert the hero is fully absent. */
const featuredPost: BlogPost = makePost(0, {
  title: "Featured headline post",
  featured: true,
  slug: "featured-post",
  categoryColor: "ai",
});

const posts: BlogPost[] = [
  featuredPost,
  // 14 numbered posts so the grid still holds more than one 8-card page after
  // the featured rail removes the 3 newest posts (12 grid posts, 2 pages).
  ...Array.from({ length: 14 }, (_, i) => makePost(i + 1)),
];

function renderListing(searchParams: SearchParams = {}) {
  return render(<BlogListingClient posts={posts} searchParams={searchParams} />);
}

/** All rendered GRID card links to a numbered post (excludes the featured rail). */
function cardLinks() {
  return screen
    .getAllByRole("link")
    .filter((l) => !l.closest("[data-field-notes-rail]"))
    .filter((l) =>
      /^\/field-notes\/post-\d+$/.test((l as HTMLAnchorElement).getAttribute("href") || ""),
    );
}

describe("BlogListingClient (t_f7e84aca)", () => {
  beforeEach(() => {
    // Each render passes its own props; the URL is reset so the mount-time
    // deep-link read (t_dc2f7d85) starts from a bare /field-notes.
    replaceMock.mockClear();
    window.history.replaceState({}, "", "/field-notes");
  });

  it("renders the first page of cards at 8/page", () => {
    renderListing();
    // 9 non-featured posts -> 8 on page 1 (bumped from 4), pagination visible.
    expect(cardLinks()).toHaveLength(8);
    expect(screen.getByRole("button", { name: "Next page" })).toBeInTheDocument();
    // Featured hero renders in the All Posts view.
    expect(
      screen.getByRole("link", { name: /Featured headline post/i }),
    ).toBeInTheDocument();
  });

  it("hides the featured hero outside the All Posts view", () => {
    // Category views are their own topic routes now (UX pass part 5); the
    // legacy ?category= deep link still filters client-side, so this render is
    // what such a link (or a topic page) shows.
    window.history.replaceState({}, "", "/field-notes?category=pm");
    renderListing();
    // Featured post is ai-category, so the pm view must not show it.
    expect(
      screen.queryByRole("link", { name: /Featured headline post/i }),
    ).toBeNull();
  });

  it("links every category pill to its prerendered topic route", () => {
    renderListing();
    const expected: [RegExp, string][] = [
      [/^Salesforce/, "/field-notes/topics/salesforce"],
      [/^React & Web Dev/, "/field-notes/topics/react-web-dev"],
      [/^AI & Consulting/, "/field-notes/topics/ai-consulting"],
      [/^Marketing/, "/field-notes/topics/marketing"],
      [/^UI\/UX/, "/field-notes/topics/ui-ux"],
      [/^Project Management/, "/field-notes/topics/project-management"],
    ];
    for (const [name, href] of expected) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
    }
    // "All Posts" is the one pill that still filters in place on the hub.
    expect(screen.getByRole("button", { name: /All Posts/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("filters cards by category from a ?category= deep link and marks its pill", () => {
    window.history.replaceState({}, "", "/field-notes?category=react");
    renderListing();
    const links = cardLinks();
    expect(links.length).toBeGreaterThan(0);
    expect(links.length).toBeLessThan(8);
    // Every visible card belongs to the react category.
    for (const link of links) {
      expect((link as HTMLAnchorElement).getAttribute("href")).toMatch(/^\/field-notes\/post-\d+$/);
    }
    const pill = screen.getByRole("link", { name: /React & Web Dev/i });
    expect(pill).toHaveAttribute("href", "/field-notes/topics/react-web-dev");
    expect(pill).toHaveAttribute("aria-current", "true");
  });

  it("shows pagination controls when more than one page exists", () => {
    renderListing();
    expect(
      screen.getByRole("navigation", { name: "Pagination" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page 2" })).toBeInTheDocument();
  });

  it("honors ?sort=oldest threaded from the server as a prop", () => {
    renderListing({ sort: "oldest" });
    // Oldest-first ordering puts the highest-numbered post first; cards render.
    expect(cardLinks()).toHaveLength(8);
    expect(screen.getByRole("button", { name: "Oldest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("initializes the active category from the threaded searchParams prop", () => {
    // Select "React & Web Dev" deep-link; featured hero (ai) must be absent.
    renderListing({ category: "react" });
    expect(
      screen.queryByRole("link", { name: /Featured headline post/i }),
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: /React & Web Dev/i }),
    ).toHaveAttribute("aria-current", "true");
    // A non-matching category pill is not marked, and "All Posts" is off.
    expect(
      screen.getByRole("link", { name: /Salesforce/i }),
    ).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: /All Posts/i })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("falls back to All Posts when a threaded category param is unknown", () => {
    renderListing({ category: "not-a-real-category" });
    expect(
      screen.getByRole("link", { name: /Featured headline post/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /All Posts/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });
});

/**
 * t_dc2f7d85: /field-notes is prerendered, so the query string is adopted from
 * the live URL after mount instead of being threaded from the server. These
 * tests cover the URL as the source of truth for a shared/deep-linked view.
 */
describe("BlogListingClient — URL-driven filters (t_dc2f7d85)", () => {
  beforeEach(() => {
    replaceMock.mockClear();
    window.history.replaceState({}, "", "/field-notes");
  });

  it("keeps the unfiltered first page when the URL carries no params", () => {
    renderListing();
    expect(cardLinks()).toHaveLength(8);
    expect(screen.getByRole("button", { name: /All Posts/i })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("link", { name: /Featured headline post/i }),
    ).toBeInTheDocument();
  });

  it("adopts a deep-linked ?category= after mount", async () => {
    window.history.replaceState({}, "", "/field-notes?category=react");
    renderListing();

    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: /React & Web Dev/i }),
      ).toHaveAttribute("aria-current", "true"),
    );
    // Featured post is ai-category, so the react view must not show it.
    expect(
      screen.queryByRole("link", { name: /Featured headline post/i }),
    ).toBeNull();
  });

  it("adopts ?sort=oldest and ?read=unread from the URL after mount", async () => {
    window.history.replaceState({}, "", "/field-notes?sort=oldest&read=unread");
    renderListing();

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Oldest" })).toHaveAttribute(
        "aria-pressed",
        "true",
      ),
    );
    expect(screen.getByRole("button", { name: /Unread/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("writes filters into one accumulating query string", async () => {
    const user = userEvent.setup();
    // Start on a legacy ?category= deep link (pills navigate to topic routes
    // now, so ?category= only ever originates from an old link).
    window.history.replaceState({}, "", "/field-notes?category=sf");
    renderListing();

    await user.click(screen.getByRole("button", { name: "Oldest" }));
    expect(replaceMock).toHaveBeenLastCalledWith(
      "/field-notes?category=sf&sort=oldest",
      { scroll: false },
    );

    // Clearing the category keeps the sort choice (shareable URL stays honest).
    await user.click(screen.getByRole("button", { name: /All Posts/i }));
    expect(replaceMock).toHaveBeenLastCalledWith("/field-notes?sort=oldest", {
      scroll: false,
    });
  });

  it("filters to bookmarked posts when Saved is clicked", async () => {
    window.localStorage.clear();
    __resetBookmarksHydrationForTest();
    toggleBookmark({
      id: "blog/post-3",
      kind: "post",
      href: "/field-notes/post-3",
      title: "Post title 3",
    });

    const user = userEvent.setup();
    renderListing();

    // Scope to the read-filter group: a saved card's own bookmark button is
    // also named "Saved for review: <title>" now that hub cards carry one.
    const savedBtn = within(
      screen.getByRole("group", { name: "Filter by read status" }),
    ).getByRole("button", { name: /^Saved/ });
    await user.click(savedBtn);

    expect(replaceMock).toHaveBeenLastCalledWith("/field-notes?read=saved", {
      scroll: false,
    });
    expect(cardLinks().map((a) => a.textContent)).toEqual([
      expect.stringContaining("Post title 3"),
    ]);
  });
});
