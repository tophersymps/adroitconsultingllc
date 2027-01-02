/**
 * Field Notes hub — in-page search and tag chips (UX pass part 2).
 *
 * Covers the hub search filter (title, excerpt, tags, category label; 2-char
 * minimum; debounce), its composition with the category pill, read filter and
 * sort, the ?q= URL sync and reload, keyboard behaviour (Enter / Escape), the
 * clear button and no-matches state, and the card tag chips (up to 2, linking
 * to /tags/<slug> from outside the card link so no anchor nests in an anchor).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import type { BlogPost } from "@/data/types";
import BlogListingClient, {
  HUB_SEARCH_DEBOUNCE_MS,
  normalizeQuery,
  postMatchesQuery,
} from "./BlogListingClient";
import PostTagChips from "./PostTagChips";
import { tagSlug } from "@/lib/tag-slug";
import { getAllTags } from "@/lib/tags";
import {
  __resetBookmarksHydrationForTest,
  toggleBookmark,
} from "@/lib/bookmarks";

type SearchParams = { [key: string]: string | string[] | undefined };

const { replaceMock, progressState } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  progressState: { read: new Set<string>(), isLoading: false },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

vi.mock("@/lib/hooks/useProgressSummary", () => ({
  useProgressSummary: () => ({
    merge: { read: progressState.read, lessons: new Set<string>() },
    isLoading: progressState.isLoading,
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/hooks/useAuth", () => ({
  useAuth: () => ({ user: null, isLoading: false, refresh: vi.fn() }),
}));

vi.mock("@/lib/hooks/useReadProgress", () => ({
  useReadProgress: () => ({
    isRead: false,
    markAsRead: vi.fn(),
    isLoading: false,
  }),
}));

function dateDaysAgo(days: number): string {
  const d = new Date(Date.UTC(2026, 8, 30) - days * 86_400_000);
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function makePost(i: number, overrides: Partial<BlogPost> = {}): BlogPost {
  return {
    slug: `post-${i}`,
    title: `Post title ${i}`,
    excerpt: `Excerpt for post ${i}`,
    category: "Salesforce",
    categoryColor: "sf",
    categoryGradient: "from-sky to-blue-600",
    date: dateDaysAgo(i),
    author: "Adroit Consulting",
    authorInitials: "AC",
    readTime: "5 min read",
    featured: false,
    tags: [],
    status: "published",
    ...overrides,
  };
}

const featuredPost = makePost(1, {
  slug: "featured-post",
  title: "Featured headline post",
  category: "AI & Consulting",
  categoryColor: "ai",
  featured: true,
  tags: ["AI Agents", "Salesforce", "DevOps"],
});

const posts: BlogPost[] = [
  featuredPost,
  makePost(2, {
    slug: "flow-faults",
    title: "Flow error handling",
    excerpt: "Catch faults before they reach the record.",
    category: "Salesforce",
    categoryColor: "sf",
    tags: ["Salesforce", "Flow"],
  }),
  makePost(3, {
    slug: "rsc-patterns",
    title: "React server components",
    excerpt: "Patterns for the app router.",
    category: "React & Web Dev",
    categoryColor: "react",
    tags: ["React", "Next.js"],
  }),
  makePost(4, {
    slug: "design-tokens",
    title: "Design tokens that survive a rebrand",
    excerpt: "A token bridge keeps dark mode honest.",
    category: "UI/UX",
    categoryColor: "ux",
    tags: ["Design Systems"],
  }),
  makePost(5, {
    slug: "quarterly-planning",
    title: "Quarterly planning without the theatre",
    excerpt: "Budget and roadmap in one pass.",
    category: "Project Management",
    categoryColor: "pm",
    tags: ["Agile"],
  }),
];

function renderListing(
  list: BlogPost[] = posts,
  searchParams: SearchParams = {},
) {
  return render(<BlogListingClient posts={list} searchParams={searchParams} />);
}

function searchInput() {
  return screen.getByRole("searchbox", { name: "Search field notes" });
}

/** All rendered card links (a card href, never a /tags chip). */
function cardLinks() {
  return screen
    .getAllByRole("link")
    .filter((l) =>
      /^\/field-notes\/[a-z0-9-]+$/.test(
        (l as HTMLAnchorElement).getAttribute("href") || "",
      ),
    );
}

function cardTitles() {
  return cardLinks().map((l) => l.textContent ?? "");
}

beforeEach(() => {
  replaceMock.mockClear();
  window.history.replaceState({}, "", "/field-notes");
  window.localStorage.clear();
  __resetBookmarksHydrationForTest();
  progressState.read = new Set<string>();
});

describe("hub search — pure matcher", () => {
  it("normalizes case and surplus whitespace", () => {
    expect(normalizeQuery("  AgentForce   FLOW ")).toBe("agentforce flow");
  });

  it("matches title, excerpt, tag and category label case-insensitively", () => {
    const post = makePost(9, {
      title: "Agentforce rollout checklist",
      excerpt: "Deploy safely.",
      category: "AI & Consulting",
      categoryColor: "ai",
      tags: ["Salesforce"],
    });
    expect(postMatchesQuery(post, "AGENTFORCE")).toBe(true);
    expect(postMatchesQuery(post, "deploy safely")).toBe(true);
    expect(postMatchesQuery(post, "salesforce")).toBe(true);
    expect(postMatchesQuery(post, "consulting")).toBe(true);
    expect(postMatchesQuery(post, "kubernetes")).toBe(false);
  });

  it("requires every token to hit (multi-word queries narrow)", () => {
    const post = makePost(9, {
      title: "Agentforce rollout checklist",
      excerpt: "Deploy safely.",
      category: "AI & Consulting",
      categoryColor: "ai",
      tags: ["Salesforce"],
    });
    expect(postMatchesQuery(post, "agentforce checklist")).toBe(true);
    expect(postMatchesQuery(post, "agentforce kubernetes")).toBe(false);
  });
});

describe("hub search — filtering (AC-1)", () => {
  it("filters the grid once the query reaches 2 characters", async () => {
    const user = userEvent.setup();
    renderListing();

    await user.type(searchInput(), "flow");
    await waitFor(() => expect(cardTitles()).toHaveLength(1));
    expect(cardTitles()[0]).toContain("Flow error handling");
  });

  it("does not filter on a single character", async () => {
    const user = userEvent.setup();
    renderListing();
    const before = cardTitles().length;

    await user.type(searchInput(), "f");
    // Give the debounce more than enough time to fire.
    await new Promise((r) => setTimeout(r, HUB_SEARCH_DEBOUNCE_MS + 80));
    expect(cardTitles()).toHaveLength(before);
    expect(searchInput()).toHaveValue("f");
  });

  it("matches on excerpt and on tag text, not only the title", async () => {
    const user = userEvent.setup();
    renderListing();

    await user.type(searchInput(), "token bridge");
    await waitFor(() => expect(cardTitles()).toHaveLength(1));
    expect(cardTitles()[0]).toContain("Design tokens that survive a rebrand");

    await user.clear(searchInput());
    await user.type(searchInput(), "next.js");
    await waitFor(() =>
      expect(cardTitles()[0]).toContain("React server components"),
    );
    expect(cardTitles()).toHaveLength(1);
  });

  it("matches the category label", async () => {
    const user = userEvent.setup();
    renderListing();

    await user.type(searchInput(), "project management");
    await waitFor(() => expect(cardTitles()).toHaveLength(1));
    expect(cardTitles()[0]).toContain("Quarterly planning without the theatre");
  });

  it("hides the featured hero while searching and lets the featured post match as a card", async () => {
    const user = userEvent.setup();
    renderListing();
    expect(
      screen.getByRole("link", { name: /Featured headline post/i }),
    ).toBeInTheDocument();

    await user.type(searchInput(), "headline");
    await waitFor(() => expect(cardTitles()).toHaveLength(1));
    expect(cardTitles()[0]).toContain("Featured headline post");
  });

  it("restores every post when the query is cleared", async () => {
    const user = userEvent.setup();
    renderListing();
    const before = cardTitles().length;

    await user.type(searchInput(), "flow");
    await waitFor(() => expect(cardTitles()).toHaveLength(1));

    await user.click(
      within(searchInput().parentElement as HTMLElement).getByRole("button", {
        name: "Clear search",
      }),
    );
    expect(searchInput()).toHaveValue("");
    expect(cardTitles()).toHaveLength(before);
  });
});

describe("hub search — composition and pagination (AC-2)", () => {
  // 12 posts whose titles all carry "queue" so a search keeps every page.
  const many: BlogPost[] = Array.from({ length: 12 }, (_, i) =>
    makePost(i + 1, {
      slug: `queue-${i + 1}`,
      title: `Queue post ${i + 1}`,
      excerpt: "Queue throughput.",
    }),
  );

  it("composes with a legacy ?category= deep link", async () => {
    const user = userEvent.setup();
    // Category pills link to topic routes now (part 5); ?category= still
    // filters client-side for old links, and the query composes with it.
    window.history.replaceState({}, "", "/field-notes?category=sf");
    renderListing();

    // "salesforce" hits the featured post (tag + ai label) and the sf post;
    // the sf category filter leaves only the sf post. Wait on the URL write —
    // the category filter alone already shows one card before the debounce.
    await user.type(searchInput(), "salesforce");
    await waitFor(() =>
      expect(replaceMock).toHaveBeenLastCalledWith(
        "/field-notes?category=sf&q=salesforce",
        { scroll: false },
      ),
    );
    expect(cardTitles()).toHaveLength(1);
    expect(cardTitles()[0]).toContain("Flow error handling");
  });

  it("composes with the read filter (Saved)", async () => {
    toggleBookmark({
      id: "blog/rsc-patterns",
      kind: "post",
      href: "/field-notes/rsc-patterns",
      title: "React server components",
    });
    const user = userEvent.setup();
    renderListing();

    await user.type(searchInput(), "react");
    await waitFor(() => expect(cardTitles()).toHaveLength(1));

    const readGroup = screen.getByRole("group", {
      name: "Filter by read status",
    });
    await user.click(within(readGroup).getByRole("button", { name: /^Saved/ }));
    expect(cardTitles()).toHaveLength(1);
    expect(cardTitles()[0]).toContain("React server components");

    // A post that is not saved drops out when the Saved filter joins the query.
    await user.clear(searchInput());
    await user.type(searchInput(), "flow");
    await waitFor(() => expect(cardTitles()).toHaveLength(0));
  });

  it("composes with the sort toggle", async () => {
    const user = userEvent.setup();
    renderListing(many);

    await user.type(searchInput(), "queue");
    await waitFor(() => expect(cardTitles()).toHaveLength(8));
    expect(cardTitles()[0]).toContain("Queue post 1");

    await user.click(screen.getByRole("button", { name: "Oldest" }));
    await waitFor(() => expect(cardTitles()[0]).toContain("Queue post 12"));
  });

  it("resets to page 1 when the query changes", async () => {
    const user = userEvent.setup();
    renderListing(many);

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.type(searchInput(), "queue");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Page 1" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );
    expect(cardTitles()[0]).toContain("Queue post 1");
  });

  it("resets to page 1 when the query changes on a topic page while on page 2", async () => {
    const user = userEvent.setup();
    // Topic pages pollute their own URL with ?q= instead of ?category=, so the
    // composition lives here (UX pass part 5).
    window.history.replaceState({}, "", "/field-notes/topics/salesforce");
    render(
      <BlogListingClient
        posts={many}
        topic={{
          key: "sf",
          slug: "salesforce",
          label: "Salesforce",
          description: "Flow and Apex notes.",
        }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.type(searchInput(), "queue");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Page 1" })).toHaveAttribute(
        "aria-current",
        "page",
      ),
    );
  });
});

describe("hub search — URL sync and reload (AC-3)", () => {
  it("writes the settled query to ?q= after the debounce", async () => {
    const user = userEvent.setup();
    renderListing();

    await user.type(searchInput(), "tokens");
    await waitFor(() =>
      expect(replaceMock).toHaveBeenLastCalledWith("/field-notes?q=tokens", {
        scroll: false,
      }),
    );
  });

  it("keeps the other filters in the query string alongside ?q=", async () => {
    const user = userEvent.setup();
    renderListing();

    await user.click(screen.getByRole("button", { name: "Oldest" }));
    await user.type(searchInput(), "flow");
    await waitFor(() =>
      expect(replaceMock).toHaveBeenLastCalledWith(
        "/field-notes?sort=oldest&q=flow",
        { scroll: false },
      ),
    );
  });

  it("drops ?q= from the URL when the search is cleared", async () => {
    window.history.replaceState({}, "", "/field-notes?category=sf&q=flow");
    const user = userEvent.setup();
    renderListing();

    await waitFor(() => expect(searchInput()).toHaveValue("flow"));

    await user.click(
      within(searchInput().parentElement as HTMLElement).getByRole("button", {
        name: "Clear search",
      }),
    );
    expect(replaceMock).toHaveBeenLastCalledWith(
      "/field-notes?category=sf",
      { scroll: false },
    );
  });

  it("restores the query from a reloaded ?q= and keeps the filtered view", async () => {
    window.history.replaceState({}, "", "/field-notes?q=design%20tokens");
    renderListing();

    await waitFor(() => expect(searchInput()).toHaveValue("design tokens"));
    expect(cardTitles()).toHaveLength(1);
    expect(cardTitles()[0]).toContain("Design tokens that survive a rebrand");
  });

  it("restores ?q= composed with ?category=", async () => {
    window.history.replaceState({}, "", "/field-notes?category=sf&q=flow");
    renderListing();

    await waitFor(() => expect(searchInput()).toHaveValue("flow"));
    expect(cardTitles()).toHaveLength(1);
    expect(cardTitles()[0]).toContain("Flow error handling");
    expect(
      screen.getByRole("link", { name: /^Salesforce/ }),
    ).toHaveAttribute("aria-current", "true");
  });
});

describe("hub search — keyboard, clear and empty state (AC-4)", () => {
  it("exposes a labelled searchbox", () => {
    renderListing();
    const input = searchInput();
    expect(input).toHaveAttribute("aria-label", "Search field notes");
    expect(input.tagName).toBe("INPUT");
  });

  it("does not submit or navigate on Enter", async () => {
    const user = userEvent.setup();
    renderListing();

    await user.type(searchInput(), "flow{Enter}");
    await waitFor(() => expect(cardTitles()).toHaveLength(1));
    expect(searchInput()).toHaveValue("flow");
    expect(searchInput()).toHaveFocus();
  });

  it("clears the query on Escape and restores the full list", async () => {
    const user = userEvent.setup();
    renderListing();
    const before = cardTitles().length;

    await user.type(searchInput(), "flow");
    await waitFor(() => expect(cardTitles()).toHaveLength(1));

    await user.keyboard("{Escape}");
    expect(searchInput()).toHaveValue("");
    expect(cardTitles()).toHaveLength(before);
  });

  it("shows the clear button only while there is text", async () => {
    const user = userEvent.setup();
    renderListing();
    const search = () => searchInput().parentElement as HTMLElement;

    expect(
      within(search()).queryByRole("button", { name: "Clear search" }),
    ).toBeNull();
    await user.type(searchInput(), "flow");
    expect(
      within(search()).getByRole("button", { name: "Clear search" }),
    ).toBeInTheDocument();
  });

  it("shows a no-matches state with a Clear search action that restores the grid", async () => {
    const user = userEvent.setup();
    renderListing();
    const before = cardTitles().length;

    await user.type(searchInput(), "zzzz");
    await waitFor(() =>
      expect(screen.getByText(/No posts match/)).toBeInTheDocument(),
    );
    expect(cardTitles()).toHaveLength(0);
    expect(screen.getByText(/No posts match “zzzz”/)).toBeInTheDocument();

    // The empty state carries its own Clear search action, distinct from the
    // icon button inside the search field.
    const emptyState = screen.getByText(/No posts match/).parentElement
      ?.parentElement as HTMLElement;
    await user.click(
      within(emptyState).getByRole("button", { name: "Clear search" }),
    );
    expect(searchInput()).toHaveValue("");
    expect(cardTitles()).toHaveLength(before);
    expect(screen.queryByText(/No posts match/)).toBeNull();
  });
});

describe("card tag chips (AC-5)", () => {
  it("shows up to 2 chips per card linking to /tags/<slug>", async () => {
    // Search brings the 3-tag featured post into the grid as a card; only its
    // first two tags render as chips.
    const user = userEvent.setup();
    renderListing();
    await user.type(searchInput(), "headline");
    await waitFor(() => expect(cardTitles()).toHaveLength(1));

    const chips = screen.getAllByRole("link", { name: /^Tag: / });
    const labels = chips.map((c) => c.getAttribute("aria-label"));
    expect(labels).toEqual(["Tag: AI Agents", "Tag: Salesforce"]);
    expect(labels).not.toContain("Tag: DevOps");
  });

  it("links each chip to the same slug the /tags index builds", () => {
    renderListing();
    // Grid cards carry the chips; the 3 newest posts sit in the rail above.
    const chip = screen.getByRole("link", { name: "Tag: Design Systems" });
    expect(chip).toHaveAttribute("href", `/tags/${tagSlug("Design Systems")}`);
    expect(chip).toHaveAttribute("href", "/tags/design-systems");
    // Every slug the index emits equals the helper's output.
    for (const t of getAllTags()) {
      expect(t.slug).toBe(tagSlug(t.tag));
    }
  });

  it("never nests an anchor inside the card link or anywhere in the listing", () => {
    const { container } = renderListing();

    // No anchor may contain another anchor.
    expect(container.querySelectorAll("a a")).toHaveLength(0);

    // The card link (the whole tile) holds no chip.
    for (const link of cardLinks()) {
      expect(link.querySelectorAll("a")).toHaveLength(0);
      expect(link.getAttribute("href")).toMatch(/^\/field-notes\//);
    }

    // Chips render, and they are siblings of the card link, not descendants.
    const chips = screen.getAllByRole("link", { name: /^Tag: / });
    expect(chips.length).toBeGreaterThan(0);
    for (const chip of chips) {
      expect(chip.getAttribute("href")).toMatch(/^\/tags\//);
      expect(chip.closest("a")).toBe(chip);
    }
  });

  it("renders the same no-nested-anchor markup on the server", () => {
    const html = renderToString(<BlogListingClient posts={posts} />);
    expect(html).toContain('href="/tags/design-systems"');
    // An anchor opened inside another anchor would show as nested <a in the
    // server string; the chips are rendered after the card link closes.
    const cardAnchor = /<a[^>]*href="\/field-notes\/design-tokens"[\s\S]*?<\/a>/;
    const match = html.match(cardAnchor);
    expect(match).not.toBeNull();
    expect((match as RegExpMatchArray)[0].match(/<a[\s>]/g)).toHaveLength(1);
    // The chip for that same card sits outside its anchor.
    const cardTag = html.indexOf('href="/tags/design-systems"');
    const cardEnd = html.indexOf("</a>", html.indexOf('href="/field-notes/design-tokens"'));
    expect(cardTag).toBeGreaterThan(cardEnd);
  });

  it("renders nothing for a post with no tags", () => {
    const { container } = render(
      <PostTagChips tags={[]} />,
    );
    expect(container.querySelectorAll("a")).toHaveLength(0);
  });

  it("keeps chips out of the card when a post has one tag", () => {
    // The tagged post is the oldest so it renders as a grid card (the 3 newest
    // posts go to the featured rail, which carries no tag chips).
    renderListing([
      makePost(6),
      makePost(7),
      makePost(8),
      makePost(9, { tags: ["Design Systems"] }),
    ]);
    const chips = screen.getAllByRole("link", { name: /^Tag: / });
    expect(chips).toHaveLength(1);
    expect(chips[0]).toHaveAttribute("href", "/tags/design-systems");
  });
});
