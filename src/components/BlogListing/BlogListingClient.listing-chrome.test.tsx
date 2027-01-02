/**
 * Field Notes hub — listing chrome and card polish (UX pass part 1).
 *
 * Covers: zero-count category pills hidden, windowed pagination, the
 * dismissible in-row sign-in prompt, the per-card bookmark button and its live
 * Saved count, and the "Continue reading" jump to the newest unread post.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BlogPost } from "@/data/types";
import BlogListingClient, { buildPaginationRange } from "./BlogListingClient";
import {
  __resetBookmarksHydrationForTest,
  getBookmarksSnapshot,
} from "@/lib/bookmarks";

type SearchParams = { [key: string]: string | string[] | undefined };

const { replaceMock, progressState, authState } = vi.hoisted(() => ({
  replaceMock: vi.fn(),
  progressState: {
    read: new Set<string>(),
    isLoading: false,
  },
  authState: {
    user: null as null | { id: string; email: string; isAdmin: boolean },
    isLoading: false,
  },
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
  useAuth: () => ({
    user: authState.user,
    isLoading: authState.isLoading,
    unavailable: false,
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/hooks/useReadProgress", () => ({
  useReadProgress: () => ({ isRead: false, markAsRead: vi.fn(), isLoading: false }),
}));

/** "September 29, 2026"-style display date, `days` before Sep 30 2026. */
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

function renderListing(
  posts: BlogPost[],
  searchParams: SearchParams = {},
) {
  return render(<BlogListingClient posts={posts} searchParams={searchParams} />);
}

const posts: BlogPost[] = Array.from({ length: 12 }, (_, i) => makePost(i + 1));

const SIGNIN_KEY = "adroit:field-notes:signin-prompt-dismissed";

beforeEach(() => {
  replaceMock.mockClear();
  window.history.replaceState({}, "", "/field-notes");
  window.localStorage.clear();
  __resetBookmarksHydrationForTest();
  progressState.read = new Set<string>();
  progressState.isLoading = false;
  authState.user = null;
  authState.isLoading = false;
});

describe("category pills (AC-1)", () => {
  it("hides a pill whose category has zero published posts", () => {
    renderListing([
      makePost(1, { category: "Salesforce", categoryColor: "sf" }),
      makePost(2, { category: "React & Web Dev", categoryColor: "react" }),
    ]);

    // Category pills are links to the topic routes (UX pass part 5).
    expect(screen.queryByRole("link", { name: /UI\/UX/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /Marketing/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /AI & Consulting/i })).toBeNull();
    expect(
      screen.queryByRole("link", { name: /Project Management/i }),
    ).toBeNull();
  });

  it("keeps non-zero pills and their counts unchanged", () => {
    renderListing([
      makePost(1, { category: "Salesforce", categoryColor: "sf" }),
      makePost(2, { category: "Salesforce", categoryColor: "sf" }),
      makePost(3, { category: "UI/UX", categoryColor: "ux" }),
    ]);

    expect(screen.getByRole("button", { name: /All Posts/i })).toHaveTextContent(
      "All Posts3",
    );
    // Scope to the pill row: a card link's accessible name also carries the
    // post's category label.
    const pillRow = screen.getByRole("button", { name: /All Posts/i })
      .parentElement as HTMLElement;
    expect(within(pillRow).getByRole("link", { name: /Salesforce/ })).toHaveTextContent(
      "Salesforce2",
    );
    expect(within(pillRow).getByRole("link", { name: /UI\/UX/ })).toHaveTextContent(
      "UI/UX1",
    );
  });
});

describe("windowed pagination (AC-2)", () => {
  // 224 non-featured posts at 8/page = 28 pages (the live hub's shape).
  const manyPosts: BlogPost[] = Array.from({ length: 224 }, (_, i) =>
    makePost(i + 1),
  );

  function pageButtons() {
    return screen.getAllByRole("button", { name: /^Page \d+$/ });
  }

  it("renders at most 7 numbered page buttons plus prev/next on a 28-page hub", () => {
    renderListing(manyPosts);
    expect(
      screen.getByRole("navigation", { name: "Pagination" }),
    ).toBeInTheDocument();

    const numbered = pageButtons();
    expect(numbered.length).toBeLessThanOrEqual(7);
    expect(numbered.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Page 1",
      "Page 2",
      "Page 28",
    ]);
    // Middle pages are not rendered at all.
    expect(screen.queryByRole("button", { name: "Page 3" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Page 14" })).toBeNull();
  });

  it("marks the current page with aria-current and keeps 44px targets", () => {
    renderListing(manyPosts);
    expect(screen.getByRole("button", { name: "Page 1" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Page 2" })).not.toHaveAttribute(
      "aria-current",
    );
    for (const btn of pageButtons()) {
      expect(btn.className).toContain("min-w-[44px]");
      expect(btn.className).toContain("min-h-[44px]");
    }
    expect(
      screen.getByRole("button", { name: "Previous page" }).className,
    ).toContain("min-w-[44px]");
    expect(
      screen.getByRole("button", { name: "Next page" }).className,
    ).toContain("min-w-[44px]");
  });

  it("disables prev at the first page and next at the last", async () => {
    const user = userEvent.setup();
    renderListing(manyPosts);

    expect(screen.getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next page" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Page 28" }));
    expect(screen.getByRole("button", { name: "Page 28" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("shows first, current ±1 and last with ellipses around the middle", async () => {
    const user = userEvent.setup();
    renderListing(manyPosts);

    // Page 1 -> page 5 (four Next clicks).
    for (let i = 0; i < 4; i++) {
      await user.click(screen.getByRole("button", { name: "Next page" }));
    }

    expect(screen.getByRole("button", { name: "Page 5" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(pageButtons().map((b) => b.getAttribute("aria-label"))).toEqual([
      "Page 1",
      "Page 4",
      "Page 5",
      "Page 6",
      "Page 28",
    ]);

    const nav = screen.getByRole("navigation", { name: "Pagination" });
    // The two gaps collapse into non-interactive ellipsis markers.
    const ellipses = Array.from(nav.querySelectorAll('span[aria-hidden="true"]'));
    expect(ellipses).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "…" })).toBeNull();
  });

  it("collapses the neighbour pages on mobile so the row cannot wrap at 375px", async () => {
    const user = userEvent.setup();
    renderListing(manyPosts);
    for (let i = 0; i < 4; i++) {
      await user.click(screen.getByRole("button", { name: "Next page" }));
    }

    // Visible at every width: first, current, last, prev, next (5 x 44px) plus
    // two 16px ellipsis markers = 288px, inside the 327px grid at 375px.
    expect(screen.getByRole("button", { name: "Page 1" }).className).not.toContain(
      "hidden",
    );
    expect(screen.getByRole("button", { name: "Page 5" }).className).not.toContain(
      "hidden",
    );
    expect(
      screen.getByRole("button", { name: "Page 28" }).className,
    ).not.toContain("hidden");
    // Neighbour pages (4 and 6) only render from the sm breakpoint up.
    expect(screen.getByRole("button", { name: "Page 4" }).className).toContain(
      "hidden sm:inline-flex",
    );
    expect(screen.getByRole("button", { name: "Page 6" }).className).toContain(
      "hidden sm:inline-flex",
    );
  });

  describe("buildPaginationRange", () => {
    it("returns only page 1 for a single page", () => {
      expect(buildPaginationRange(1, 1)).toEqual([1]);
    });

    it("lists every page without ellipsis when they fit", () => {
      expect(buildPaginationRange(2, 4)).toEqual([1, 2, 3, 4]);
    });

    it("windows the start", () => {
      expect(buildPaginationRange(1, 28)).toEqual([1, 2, "ellipsis", 28]);
    });

    it("windows the middle with current ±1", () => {
      expect(buildPaginationRange(14, 28)).toEqual([
        1,
        "ellipsis",
        13,
        14,
        15,
        "ellipsis",
        28,
      ]);
    });

    it("windows the end", () => {
      expect(buildPaginationRange(28, 28)).toEqual([1, "ellipsis", 27, 28]);
    });

    it("never yields more than 5 page numbers for any current page", () => {
      for (let current = 1; current <= 28; current++) {
        const numbers = buildPaginationRange(current, 28).filter(
          (item): item is number => typeof item === "number",
        );
        expect(numbers.length).toBeLessThanOrEqual(5);
        expect(numbers).toContain(current);
        expect(numbers[0]).toBe(1);
        expect(numbers[numbers.length - 1]).toBe(28);
      }
    });
  });
});

describe("sign-in prompt (AC-3)", () => {
  it("sits inside the filter row instead of a standalone band above the grid", () => {
    renderListing(posts);

    const prompt = screen.getByText(/Progress is saved on this device/);
    // Not the old rounded band between featured and grid.
    expect(prompt.closest(".rounded-xl")).toBeNull();

    // span -> p -> prompt row -> filter row (the row holding the pills/sort).
    const promptRow = prompt.closest("p")?.parentElement;
    expect(promptRow).not.toBeNull();
    const filterRow = promptRow!.parentElement;
    expect(filterRow).not.toBeNull();
    expect(filterRow).toContainElement(
      screen.getByRole("button", { name: /All Posts/i }),
    );
    expect(filterRow).toContainElement(
      screen.getByRole("group", { name: "Sort order" }),
    );
    expect(filterRow).toContainElement(
      screen.getByRole("group", { name: "Filter by read status" }),
    );
    expect(
      screen.getByRole("link", { name: "Sign in to sync" }),
    ).toHaveAttribute("href", "/login?next=/field-notes");
  });

  it("stays dismissed across a reload", async () => {
    const user = userEvent.setup();
    const first = renderListing(posts);

    await user.click(
      screen.getByRole("button", { name: "Dismiss sign-in prompt" }),
    );
    expect(screen.queryByText(/Progress is saved on this device/)).toBeNull();
    expect(window.localStorage.getItem(SIGNIN_KEY)).toBe("1");

    // Simulated reload: new mount, same localStorage.
    first.unmount();
    renderListing(posts);
    expect(screen.queryByText(/Progress is saved on this device/)).toBeNull();
  });

  it("never renders for a signed-in user", () => {
    authState.user = { id: "u1", email: "member@example.com", isAdmin: false };
    renderListing(posts);
    expect(screen.queryByText(/Progress is saved on this device/)).toBeNull();
  });

  it("does not render while auth is still loading", () => {
    authState.isLoading = true;
    renderListing(posts);
    expect(screen.queryByText(/Progress is saved on this device/)).toBeNull();
  });
});

describe("bookmark button on hub cards (AC-4)", () => {
  it("renders a bookmark button next to the read circle, named with the post title", () => {
    renderListing(posts);

    // post-4 is the newest GRID card: the 3 newest posts live in the rail.
    const bookmark = screen.getByRole("button", {
      name: "Save for review: Post title 4",
    });
    expect(bookmark).toHaveAttribute("aria-pressed", "false");
    expect(bookmark).toHaveAttribute("type", "button");

    const read = screen.getByRole("button", {
      name: "Mark as read: Post title 4",
    });
    expect(bookmark.parentElement).toBe(read.parentElement);

    // One bookmark button per visible card.
    expect(
      screen.getAllByRole("button", { name: /^Save for review: Post title/ }),
    ).toHaveLength(8);
  });

  it("updates the Saved filter count live when a card is bookmarked", async () => {
    const user = userEvent.setup();
    renderListing(posts);

    const readGroup = screen.getByRole("group", {
      name: "Filter by read status",
    });
    expect(
      within(readGroup).getByRole("button", { name: /^Saved/ }),
    ).toHaveTextContent("Saved0");

    await user.click(
      screen.getByRole("button", { name: "Save for review: Post title 4" }),
    );

    expect(
      within(readGroup).getByRole("button", { name: /^Saved/ }),
    ).toHaveTextContent("Saved1");
    expect(
      screen.getByRole("button", { name: "Saved for review: Post title 4" }),
    ).toHaveAttribute("aria-pressed", "true");

    const saved = getBookmarksSnapshot();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      id: "blog/post-4",
      kind: "post",
      href: "/field-notes/post-4",
      title: "Post title 4",
    });

    // Toggling back clears the count again (no reload, no extra state).
    await user.click(
      screen.getByRole("button", { name: "Saved for review: Post title 4" }),
    );
    expect(
      within(readGroup).getByRole("button", { name: /^Saved/ }),
    ).toHaveTextContent("Saved0");
  });

  it("operates from the keyboard", async () => {
    const user = userEvent.setup();
    renderListing(posts);

    const bookmark = screen.getByRole("button", {
      name: "Save for review: Post title 4",
    });
    bookmark.focus();
    expect(bookmark).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(
      screen.getByRole("button", { name: "Saved for review: Post title 4" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});

describe("Continue reading link (AC-6)", () => {
  const dated: BlogPost[] = [
    makePost(1, { slug: "sep-1", title: "September first", date: "September 1, 2026" }),
    makePost(2, { slug: "sep-5", title: "September fifth", date: "September 5, 2026" }),
    makePost(3, { slug: "sep-9", title: "September ninth", date: "September 9, 2026" }),
  ];

  function continueLink() {
    return screen.queryByRole("link", { name: /continue reading/i });
  }

  it("points at the newest unread post when some are read and some are not", () => {
    // Newest post (sep-9) is read, so the newest UNREAD is sep-5.
    progressState.read = new Set(["blog/sep-9"]);
    renderListing(dated);

    const link = continueLink();
    expect(link).not.toBeNull();
    expect(link).toHaveAttribute("href", "/field-notes/sep-5");
    // Beside the progress line: same row as the progressbar.
    expect(link!.parentElement).toContainElement(
      screen.getByRole("progressbar"),
    );
  });

  it("is hidden when nothing has been read yet", () => {
    renderListing(dated);
    expect(continueLink()).toBeNull();
  });

  it("is hidden when every post is read", () => {
    progressState.read = new Set(["blog/sep-1", "blog/sep-5", "blog/sep-9"]);
    renderListing(dated);
    expect(continueLink()).toBeNull();
  });

  it("is hidden while a category filter is active", () => {
    progressState.read = new Set(["blog/sep-9"]);
    renderListing(dated, { category: "sf" });
    expect(continueLink()).toBeNull();
  });

  it("is hidden while a read filter is active", () => {
    progressState.read = new Set(["blog/sep-9"]);
    renderListing(dated, { read: "unread" });
    expect(continueLink()).toBeNull();
  });
});
