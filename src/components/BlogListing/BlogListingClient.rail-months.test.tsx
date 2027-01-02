/**
 * Field Notes hub — featured rail, "new since your last visit" strip and month
 * dividers (UX pass part 3).
 *
 * Covers: the three-up rail behind the 3 newest posts (1 large + 2 compact),
 * the grid starting at the 4th newest with pagination counting 3 removed, the
 * rail hiding on every filtered view, the last-visit timestamp and the
 * new-since strip (first visit, returning visit, cap, zero new, SSR-safe), and
 * the month/year dividers under both Newest and Oldest sort.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import type { BlogPost } from "@/data/types";
import BlogListingClient from "./BlogListingClient";
import {
  LAST_VISIT_KEY,
  __resetLastVisitSnapshotForTest,
  readLastVisit,
  writeLastVisit,
} from "@/lib/field-notes-visit";
import { __resetBookmarksHydrationForTest } from "@/lib/bookmarks";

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

function makePost(i: number, overrides: Partial<BlogPost> = {}): BlogPost {
  return {
    slug: `post-${i}`,
    title: `Post title ${i}`,
    excerpt: `Excerpt for post ${i}`,
    category: "Salesforce",
    categoryColor: "sf",
    categoryGradient: "from-sky to-blue-600",
    date: "January 1, 2027",
    author: "Adroit Consulting",
    authorInitials: "AC",
    readTime: "5 min read",
    featured: false,
    tags: [],
    status: "published",
    ...overrides,
  };
}

/** 12 posts, newest first: 3 January (newest), 3 more January, 2 December, 3 November, 1 October. */
const DATES = [
  "January 12, 2027",
  "January 10, 2027",
  "January 8, 2027",
  "January 5, 2027",
  "January 2, 2027",
  "December 30, 2026",
  "December 22, 2026",
  "December 15, 2026",
  "November 28, 2026",
  "November 12, 2026",
  "November 1, 2026",
  "October 20, 2026",
];

function buildPosts(): BlogPost[] {
  return DATES.map((date, i) =>
    makePost(i + 1, {
      date,
      featured: i === 0,
      // One React post (post-2, which sits in the rail) so category filters
      // can be exercised against the rail/hidden-rail behaviour.
      ...(i === 1
        ? {
            category: "React & Web Dev",
            categoryColor: "react",
            categoryGradient: "from-emerald to-green-600",
          }
        : {}),
    }),
  );
}

const posts = buildPosts();

function renderListing(
  list: BlogPost[] = posts,
  searchParams: SearchParams = {},
) {
  return render(<BlogListingClient posts={list} searchParams={searchParams} />);
}

function railEl(): HTMLElement | null {
  return document.querySelector("[data-field-notes-rail]");
}

function railLinks(): HTMLAnchorElement[] {
  const rail = railEl();
  if (!rail) return [];
  return Array.from(rail.querySelectorAll("a")) as HTMLAnchorElement[];
}

function railHrefs(): string[] {
  return railLinks().map((a) => a.getAttribute("href") ?? "");
}

/** Grid card links (excludes the rail and the new-since strip). */
function gridLinks(): HTMLAnchorElement[] {
  return (screen.getAllByRole("link") as HTMLAnchorElement[]).filter(
    (l) =>
      /^\/field-notes\/post-\d+$/.test(l.getAttribute("href") ?? "") &&
      !l.closest("[data-field-notes-rail]") &&
      !l.closest("[data-field-notes-new-since]"),
  );
}

function gridHrefs(): string[] {
  return gridLinks().map((a) => a.getAttribute("href") ?? "");
}

function monthHeadings(): HTMLElement[] {
  return Array.from(
    document.querySelectorAll<HTMLElement>("[data-field-notes-month]"),
  );
}

function monthLabels(): string[] {
  return monthHeadings().map((h) => h.textContent?.trim() ?? "");
}

function monthKeys(): string[] {
  return monthHeadings().map((h) => h.getAttribute("data-field-notes-month") ?? "");
}

function sectionFor(key: string): HTMLElement {
  const heading = document.querySelector<HTMLElement>(
    `[data-field-notes-month="${key}"]`,
  );
  const section = heading?.closest("section");
  if (!section) throw new Error(`no month section for ${key}`);
  return section as HTMLElement;
}

function newSinceEl(): HTMLElement | null {
  return document.querySelector("[data-field-notes-new-since]");
}

function newSinceLinks(): HTMLAnchorElement[] {
  const strip = newSinceEl();
  if (!strip) return [];
  return Array.from(strip.querySelectorAll("a")) as HTMLAnchorElement[];
}

beforeEach(() => {
  replaceMock.mockClear();
  window.history.replaceState({}, "", "/field-notes");
  window.localStorage.clear();
  __resetLastVisitSnapshotForTest();
  __resetBookmarksHydrationForTest();
  progressState.read = new Set<string>();
});

describe("three-up featured rail (AC-1)", () => {
  it("renders the 3 newest posts: one large Featured card and two compact cards", () => {
    renderListing();

    expect(railEl()).not.toBeNull();
    const links = railLinks();
    expect(links.map((a) => a.getAttribute("href"))).toEqual([
      "/field-notes/post-1",
      "/field-notes/post-2",
      "/field-notes/post-3",
    ]);

    // Lead card keeps the Featured chip; compact cards do not.
    const [lead, ...compact] = links;
    expect(within(lead).getByText("Featured")).toBeInTheDocument();
    expect(lead.textContent).toContain("Post title 1");
    expect(lead.textContent).toContain("January 12, 2027");
    for (const card of compact) {
      expect(within(card).queryByText("Featured")).toBeNull();
    }

    // Compact cards carry image + title + date + read time.
    expect(compact[0].textContent).toContain("Post title 2");
    expect(compact[0].textContent).toContain("January 10, 2027");
    expect(compact[0].textContent).toContain("5 min read");
    expect(compact[1].textContent).toContain("Post title 3");
    expect(compact[1].textContent).toContain("January 8, 2027");
    expect(compact[1].textContent).toContain("5 min read");
  });

  it("starts the grid at the 4th newest post and removes the rail's 3", () => {
    renderListing();

    expect(gridHrefs()).toEqual([
      "/field-notes/post-4",
      "/field-notes/post-5",
      "/field-notes/post-6",
      "/field-notes/post-7",
      "/field-notes/post-8",
      "/field-notes/post-9",
      "/field-notes/post-10",
      "/field-notes/post-11",
    ]);
    expect(gridLinks()[0].textContent).toContain("Post title 4");
    // None of the rail's 3 posts appears in the grid.
    for (const slug of ["post-1", "post-2", "post-3"]) {
      expect(gridHrefs()).not.toContain(`/field-notes/${slug}`);
    }
  });

  it("counts the 3 rail posts as removed in the pagination totals", () => {
    renderListing();
    // 12 posts - 3 in the rail = 9 grid posts = 2 pages (not 2 of 12/8).
    expect(screen.getByRole("button", { name: "Page 2" })).toBeInTheDocument();
    expect(gridHrefs()).toHaveLength(8);
  });

  it("derives the rail from the newest dates, not from the featured flag", () => {
    // Flag an older post: the rail still shows the 3 newest posts and the
    // flagged post stays an ordinary grid card.
    const flagged = posts.map((p) =>
      p.slug === "post-6" ? { ...p, featured: true } : p,
    );
    renderListing(flagged);

    expect(railHrefs()).toEqual([
      "/field-notes/post-1",
      "/field-notes/post-2",
      "/field-notes/post-3",
    ]);
    expect(gridHrefs()).toContain("/field-notes/post-6");
  });

  it("keeps the 3 newest in the rail while the grid is sorted oldest first", async () => {
    renderListing(posts, { sort: "oldest" });

    expect(railHrefs()).toEqual([
      "/field-notes/post-1",
      "/field-notes/post-2",
      "/field-notes/post-3",
    ]);
    // Oldest grid post first; the 3 newest stay out of the grid.
    expect(gridHrefs()[0]).toBe("/field-notes/post-12");
    expect(gridHrefs()).not.toContain("/field-notes/post-1");
    expect(
      screen.getByRole("button", { name: "Oldest" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("still renders the page when every post fits in the rail (no empty state)", () => {
    renderListing(posts.slice(0, 3));
    expect(railHrefs()).toHaveLength(3);
    expect(gridHrefs()).toHaveLength(0);
    expect(screen.queryByText(/No posts in this category yet/)).toBeNull();
  });
});

describe("rail visibility on filtered views (AC-2)", () => {
  it("hides the rail on a filtered view and returns the rail posts to the grid", () => {
    // Category views are their own topic routes now (UX pass part 5); the
    // legacy ?category= deep link still filters client-side, same as before.
    window.history.replaceState({}, "", "/field-notes?category=sf");
    renderListing();
    expect(railEl()).toBeNull();
    // 11 Salesforce posts all join the grid, including post-1 (was in the rail).
    expect(gridHrefs()[0]).toBe("/field-notes/post-1");
    expect(gridHrefs()).toHaveLength(8);
    expect(screen.getByRole("button", { name: "Page 2" })).toBeInTheDocument();
  });

  it("hides the rail when a read filter is active", async () => {
    const user = userEvent.setup();
    renderListing();

    const readGroup = screen.getByRole("group", {
      name: "Filter by read status",
    });
    await user.click(within(readGroup).getByRole("button", { name: /^Unread/ }));

    expect(railEl()).toBeNull();
    expect(gridHrefs()[0]).toBe("/field-notes/post-1");
    expect(gridHrefs()).toHaveLength(8);
  });

  it("hides the rail while a search query is active and lets rail posts match as cards", async () => {
    const user = userEvent.setup();
    renderListing();
    expect(railEl()).not.toBeNull();

    await user.type(
      screen.getByRole("searchbox", { name: "Search field notes" }),
      "title 1",
    );
    await waitFor(() => expect(railEl()).toBeNull());
    // post-1 (rail lead), post-10, post-11, post-12 match "title 1".
    expect(gridHrefs()).toEqual([
      "/field-notes/post-1",
      "/field-notes/post-10",
      "/field-notes/post-11",
      "/field-notes/post-12",
    ]);
  });

  it("hides the rail when a deep link carries a category filter", async () => {
    window.history.replaceState({}, "", "/field-notes?category=sf");
    renderListing();

    await waitFor(() =>
      expect(
        screen.getByRole("link", { name: /^Salesforce/ }),
      ).toHaveAttribute("aria-current", "true"),
    );
    expect(railEl()).toBeNull();
  });
});

describe("new since your last visit (AC-3, AC-4)", () => {
  it("first visit: renders no row and stores the visit timestamp", () => {
    renderListing();

    expect(newSinceEl()).toBeNull();
    expect(screen.queryByText(/since your last visit/)).toBeNull();

    const raw = window.localStorage.getItem(LAST_VISIT_KEY);
    expect(raw).not.toBeNull();
    expect(typeof JSON.parse(raw as string)).toBe("number");
    const stored = readLastVisit();
    expect(stored).not.toBeNull();
    expect(Math.abs((stored as number) - Date.now())).toBeLessThan(10_000);
  });

  it("returning visit: lists the newer posts, capped at 3 links + +N more", () => {
    // Previous visit midday Dec 30 2026: five posts (Jan 12, 10, 8, 5, 2) are newer.
    const previous = new Date(2026, 11, 30, 12, 0, 0).getTime();
    window.localStorage.setItem(LAST_VISIT_KEY, JSON.stringify(previous));

    renderListing();

    expect(screen.getByText("5 new since your last visit")).toBeInTheDocument();
    // Newest first: post-1 (Jan 12), post-2 (Jan 10), post-3 (Jan 8), capped at 3.
    expect(newSinceLinks().map((a) => a.getAttribute("href"))).toEqual([
      "/field-notes/post-1",
      "/field-notes/post-2",
      "/field-notes/post-3",
    ]);
    expect(newSinceEl()?.textContent).toContain("+2 more");

    // The current visit wrote its own timestamp (after deriving the list).
    const stored = readLastVisit();
    expect(stored).not.toBeNull();
    expect(stored as number).toBeGreaterThan(previous);
  });

  it("shows all new posts when 3 or fewer are new, with no +N more", () => {
    // Midday Jan 5: Jan 12, Jan 10, Jan 8 are newer (Jan 5 midnight is older).
    window.localStorage.setItem(
      LAST_VISIT_KEY,
      JSON.stringify(new Date(2027, 0, 5, 12, 0, 0).getTime()),
    );

    renderListing();

    expect(screen.getByText("3 new since your last visit")).toBeInTheDocument();
    expect(newSinceLinks().map((a) => a.getAttribute("href"))).toEqual([
      "/field-notes/post-1",
      "/field-notes/post-2",
      "/field-notes/post-3",
    ]);
    expect(newSinceEl()?.textContent).not.toContain("more");
  });

  it("renders nothing when no post is newer than the previous visit", () => {
    const previous = Date.now();
    window.localStorage.setItem(LAST_VISIT_KEY, JSON.stringify(previous));
    // Every post is dated before this visit.
    renderListing(posts.map((p) => ({ ...p, date: "December 1, 2026" })));

    expect(newSinceEl()).toBeNull();
    // The visit timestamp is still refreshed for the next visit.
    expect(readLastVisit() as number).toBeGreaterThanOrEqual(previous);
  });

  it("does not hydrate the row from the server render (SSR-safe)", () => {
    window.localStorage.setItem(
      LAST_VISIT_KEY,
      JSON.stringify(new Date(2026, 11, 30, 12, 0, 0).getTime()),
    );

    // Server prerender uses the null server snapshot: no strip in the HTML.
    const html = renderToString(<BlogListingClient posts={posts} />);
    expect(html).not.toContain("since your last visit");
    expect(html).not.toContain("data-field-notes-new-since");

    // ...then the client adopts the stored timestamp after mount.
    renderListing();
    expect(newSinceEl()).not.toBeNull();
  });

  it("hides the row on filtered views", () => {
    window.localStorage.setItem(
      LAST_VISIT_KEY,
      JSON.stringify(new Date(2026, 11, 30, 12, 0, 0).getTime()),
    );
    // Legacy ?category= deep link (pills navigate to topic routes now).
    window.history.replaceState({}, "", "/field-notes?category=sf");
    renderListing();
    expect(newSinceEl()).toBeNull();
  });

  it("does not record a visit from a deep-linked filtered URL", async () => {
    const previous = new Date(2026, 11, 30, 12, 0, 0).getTime();
    window.localStorage.setItem(LAST_VISIT_KEY, JSON.stringify(previous));

    // Hydration path: the server HTML is the unfiltered first page, so the
    // hydration render still sees the empty server URL snapshot (unfiltered)
    // and only adopts ?category=sf afterwards. The live-URL guard is what
    // stops that first effect from recording a filtered deep link as a visit.
    const html = renderToString(<BlogListingClient posts={posts} />);
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.appendChild(container);
    window.history.replaceState({}, "", "/field-notes?category=sf");

    let root: ReturnType<typeof hydrateRoot> | null = null;
    try {
      await act(async () => {
        root = hydrateRoot(container, <BlogListingClient posts={posts} />);
      });
      await waitFor(() =>
        expect(
          within(container).getByRole("link", { name: /^Salesforce/ }),
        ).toHaveAttribute("aria-current", "true"),
      );
      await new Promise((r) => setTimeout(r, 30));

      // The stored timestamp is untouched: this was not a full-hub visit.
      expect(readLastVisit()).toBe(previous);
      expect(
        container.querySelector("[data-field-notes-new-since]"),
      ).toBeNull();
    } finally {
      await act(async () => {
        root?.unmount();
      });
      container.remove();
    }
  });

  it("treats a corrupt stored value as a first visit", () => {
    window.localStorage.setItem(LAST_VISIT_KEY, "{not json");
    renderListing();
    expect(newSinceEl()).toBeNull();
    expect(readLastVisit() as number).toBeGreaterThan(0);
  });

  it("reads only valid stored timestamps", () => {
    window.localStorage.setItem(LAST_VISIT_KEY, JSON.stringify("2027-01-01"));
    expect(readLastVisit()).toBeNull();
    writeLastVisit(12345);
    expect(readLastVisit()).toBe(12345);
  });
});

describe("month dividers in the grid (AC-5)", () => {
  it("groups the grid under month/year headings in newest order", () => {
    renderListing();

    expect(monthLabels()).toEqual([
      "January 2027",
      "December 2026",
      "November 2026",
    ]);
    expect(monthKeys()).toEqual(["2027-01", "2026-12", "2026-11"]);

    const hrefsIn = (key: string) =>
      Array.from(sectionFor(key).querySelectorAll("a")).map((a) =>
        a.getAttribute("href"),
      );

    expect(hrefsIn("2027-01")).toEqual([
      "/field-notes/post-4",
      "/field-notes/post-5",
    ]);
    expect(hrefsIn("2026-12")).toEqual([
      "/field-notes/post-6",
      "/field-notes/post-7",
      "/field-notes/post-8",
    ]);
    expect(hrefsIn("2026-11")).toEqual([
      "/field-notes/post-9",
      "/field-notes/post-10",
      "/field-notes/post-11",
    ]);
  });

  it("keeps the heading outline: one h1, month labels are h2, cards are h3", () => {
    renderListing();

    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const months = monthHeadings();
    expect(months).toHaveLength(3);
    for (const month of months) {
      expect(month.tagName).toBe("H2");
      // Each month label names its section for assistive tech.
      const section = month.closest("section");
      expect(section).not.toBeNull();
      expect(section?.getAttribute("aria-labelledby")).toBe(month.id);
    }
    // Grid card titles are h3 headings inside the month sections (the two
    // compact rail cards are h3s too, outside any month section).
    const h3s = screen.getAllByRole("heading", { level: 3 });
    const gridH3s = h3s.filter((h) => h.closest("section"));
    expect(gridH3s).toHaveLength(8);
    for (const h3 of gridH3s) {
      expect(h3.closest("section")?.getAttribute("aria-labelledby")).toBeTruthy();
    }
    // The only h2s inside month sections are the month labels themselves.
    const sectionH2s = screen
      .getAllByRole("heading", { level: 2 })
      .filter((h) => h.closest("section"));
    expect(sectionH2s).toHaveLength(3);
    expect(sectionH2s.every((h) => h.hasAttribute("data-field-notes-month"))).toBe(
      true,
    );
  });

  it("works with Oldest sort: groups run oldest-first and follow the page order", () => {
    renderListing(posts, { sort: "oldest" });

    expect(monthLabels()).toEqual([
      "October 2026",
      "November 2026",
      "December 2026",
      "January 2027",
    ]);
    expect(monthKeys()).toEqual([
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
    ]);
    const october = Array.from(sectionFor("2026-10").querySelectorAll("a")).map(
      (a) => a.getAttribute("href"),
    );
    expect(october).toEqual(["/field-notes/post-12"]);
    const january = Array.from(sectionFor("2027-01").querySelectorAll("a")).map(
      (a) => a.getAttribute("href"),
    );
    expect(january).toEqual(["/field-notes/post-5"]);
  });

  it("groups only the cards on the current page", async () => {
    const user = userEvent.setup();
    renderListing();

    await user.click(screen.getByRole("button", { name: "Page 2" }));

    expect(monthKeys()).toEqual(["2026-10"]);
    expect(monthLabels()).toEqual(["October 2026"]);
    expect(gridHrefs()).toEqual(["/field-notes/post-12"]);
  });

  it("regroups under a search result and still shows a single matching month", async () => {
    const user = userEvent.setup();
    renderListing();

    await user.type(
      screen.getByRole("searchbox", { name: "Search field notes" }),
      "title 12",
    );
    await waitFor(() => expect(gridHrefs()).toHaveLength(1));
    expect(monthKeys()).toEqual(["2026-10"]);
    expect(gridHrefs()).toEqual(["/field-notes/post-12"]);
  });
});
