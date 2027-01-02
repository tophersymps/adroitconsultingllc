/**
 * Footer — RSS Feed link (Field Notes UX pass part 4, option 10a).
 *
 * Chris's pick moved the "RSS Feed" link out of the /field-notes hero and into
 * the site footer, in the Field Notes group, matching the other footer links
 * and opening in a new tab safely.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import Footer from "./Footer";

// The footer's two gated service links read the feature-flag store, which would
// otherwise fire a fetch to /api/features from jsdom. The RSS link is not gated.
vi.mock("@/lib/hooks/useFeatureFlags", () => ({
  useFeatureEnabled: () => false,
  useFeatureFlags: () => ({}),
}));

describe("Footer — RSS Feed link (UX pass part 4)", () => {
  it("renders the RSS link inside the Field Notes group", () => {
    render(<Footer />);
    const nav = screen.getByRole("navigation", { name: "Field Notes" });
    const link = within(nav).getByRole("link", { name: "RSS Feed" });
    expect(link).toHaveAttribute("href", "/feed.xml");
  });

  it("opens the feed in a new tab with noopener and noreferrer", () => {
    render(<Footer />);
    const link = screen.getByRole("link", { name: "RSS Feed" });
    expect(link).toHaveAttribute("target", "_blank");
    const rel = (link.getAttribute("rel") ?? "").split(/\s+/);
    expect(rel).toContain("noopener");
    expect(rel).toContain("noreferrer");
  });

  it("uses the same link styling as the other footer links", () => {
    render(<Footer />);
    const rss = screen.getByRole("link", { name: "RSS Feed" });
    const allPosts = screen.getByRole("link", { name: "All Posts" });
    expect(rss.className).toBe(allPosts.className);
    expect(rss.className).toContain("text-xs");
    expect(rss.className).toContain("no-underline");
  });

  it("keeps the existing Field Notes footer links beside the RSS link", () => {
    render(<Footer />);
    const nav = screen.getByRole("navigation", { name: "Field Notes" });
    const names = within(nav)
      .getAllByRole("link")
      .map((l) => l.textContent?.trim());
    expect(names).toEqual(["All Posts", "Categories", "Tags", "The Atlas", "RSS Feed"]);
  });
});
