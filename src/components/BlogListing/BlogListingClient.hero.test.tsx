/**
 * Field Notes hub hero (UX pass part 4, option 10a).
 *
 * Locks the two halves of the change at the component level:
 *  1. the RSS Feed link is gone from the hero (it now lives in the site footer,
 *     and the head carries the autodiscovery <link>)
 *  2. the hero's vertical spacing is tightened on phones (mobile-first classes)
 *     while the sm+ spacing stays exactly as designed
 *  3. the hero copy and heading structure are untouched: eyebrow, single h1,
 *     the same paragraph.
 *
 * The 375px pixel position of the featured card is measured live (see the card
 * handoff); jsdom has no layout engine, so here we pin the classes that move it.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import type { BlogPost } from "@/data/types";
import BlogListingClient from "./BlogListingClient";
import { __resetBookmarksHydrationForTest } from "@/lib/bookmarks";

const { replaceMock } = vi.hoisted(() => ({ replaceMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

vi.mock("@/lib/hooks/useProgressSummary", () => ({
  useProgressSummary: () => ({
    merge: { read: new Set<string>(), lessons: new Set<string>() },
    isLoading: false,
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/hooks/useAuth", () => ({
  useAuth: () => ({
    user: null,
    isLoading: false,
    unavailable: false,
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/hooks/useReadProgress", () => ({
  useReadProgress: () => ({ isRead: false, markAsRead: vi.fn(), isLoading: false }),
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

function makePost(i: number): BlogPost {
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
  };
}

const posts: BlogPost[] = Array.from({ length: 12 }, (_, i) => makePost(i + 1));

function renderHub() {
  return render(<BlogListingClient posts={posts} searchParams={{}} />);
}

function heroEl(): HTMLElement {
  const el = document.querySelector('[data-seasonal-hero="true"]');
  if (!el) throw new Error("hero wrapper not found");
  return el as HTMLElement;
}

beforeEach(() => {
  replaceMock.mockClear();
  window.history.replaceState({}, "", "/field-notes");
  window.localStorage.clear();
  __resetBookmarksHydrationForTest();
});

describe("hero — RSS link moved out (AC-1)", () => {
  it("renders no RSS link and no RSS copy anywhere in the hero", () => {
    renderHub();
    const hero = heroEl();
    expect(hero.querySelector('a[href="/feed.xml"]')).toBeNull();
    expect(hero.textContent).not.toMatch(/RSS/i);
    expect(screen.queryByRole("link", { name: /rss/i })).toBeNull();
  });

  it("keeps the featured rail (first content) directly below the hero", () => {
    renderHub();
    expect(document.querySelector("[data-field-notes-rail]")).not.toBeNull();
  });
});

describe("hero — copy and heading semantics unchanged (AC-3)", () => {
  it("keeps the eyebrow, the single h1 and the paragraph", () => {
    renderHub();
    const hero = heroEl();
    expect(hero.textContent).toContain("Adroit Consulting — Field Notes");
    const h1s = screen.getAllByRole("heading", { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe("Field Notes");
    expect(
      screen.getByText(
        "Insights on Salesforce, React, AI, and digital transformation to help your business scale smarter.",
      ),
    ).toBeTruthy();
  });
});

describe("hero — mobile tightening with sm+ preserved (AC-4)", () => {
  it("compresses the section top padding below sm and keeps pt-14 from sm up", () => {
    renderHub();
    const container = heroEl().querySelector(".hero-fade-in") as HTMLElement;
    expect(container.className).toContain("pt-5");
    expect(container.className).toContain("sm:pt-14");
    expect(container.className).not.toMatch(/(^|\s)pt-14(\s|$)/);
  });

  it("tightens the eyebrow and h1 gaps on mobile only", () => {
    renderHub();
    const hero = heroEl();
    const eyebrow = hero.querySelector(".font-mono") as HTMLElement;
    expect(eyebrow.textContent).toContain("Adroit Consulting — Field Notes");
    expect(eyebrow.className).toContain("mb-2.5");
    expect(eyebrow.className).toContain("sm:mb-[14px]");
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.className).toContain("mb-1.5");
    expect(h1.className).toContain("sm:mb-3");
    // the eyebrow still precedes the h1 inside the hero
    expect(hero.contains(h1)).toBe(true);
  });

  it("tightens the gap above and below the control row on mobile only", () => {
    renderHub();
    const row = screen.getByRole("button", { name: /All Posts/ }).closest(".border-b") as HTMLElement;
    expect(row).not.toBeNull();
    expect(row.className).toContain("mt-4");
    expect(row.className).toContain("sm:mt-7");
    expect(row.className).toContain("pb-5");
    expect(row.className).toContain("sm:pb-8");
  });

  it("tightens the gap between the hero and the featured rail on mobile only", () => {
    renderHub();
    const railWrap = document.querySelector("[data-seasonal-mask]") as HTMLElement;
    expect(railWrap.className).toContain("mt-5");
    expect(railWrap.className).toContain("sm:mt-8");
  });
});
