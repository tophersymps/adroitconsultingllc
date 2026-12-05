import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const { usePathnameMock } = vi.hoisted(() => ({
  usePathnameMock: vi.fn<() => string | null>(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => usePathnameMock(),
}));

import FloatingNav, {
  getCourseOverviewHref,
  isLessonPagePath,
} from "./FloatingNav";

describe("getCourseOverviewHref", () => {
  it("extracts course overview route for atlas course sub-pages", () => {
    expect(getCourseOverviewHref("/atlas/agentic-ai/lesson-1")).toBe(
      "/atlas/agentic-ai",
    );
    expect(getCourseOverviewHref("/atlas/agentic-ai/check/1")).toBe(
      "/atlas/agentic-ai",
    );
    expect(getCourseOverviewHref("/atlas/agentic-ai/exam")).toBe(
      "/atlas/agentic-ai",
    );
  });

  it("returns null outside course sub-pages", () => {
    expect(getCourseOverviewHref("/atlas/agentic-ai")).toBeNull();
    expect(getCourseOverviewHref("/atlas")).toBeNull();
    expect(getCourseOverviewHref("/field-notes/some-post")).toBeNull();
    expect(getCourseOverviewHref(null)).toBeNull();
  });

  it("identifies lesson pages separately from check/exam subpages", () => {
    expect(isLessonPagePath("/atlas/ai-at-work/what-ai-actually-is")).toBe(true);
    expect(isLessonPagePath("/atlas/agentic-ai/exam")).toBe(false);
    expect(isLessonPagePath("/atlas/agentic-ai/cram")).toBe(false);
    expect(isLessonPagePath("/atlas/agentic-ai/check/1")).toBe(false);
    expect(isLessonPagePath("/atlas/agentic-ai")).toBe(false);
    expect(isLessonPagePath("/field-notes/some-post")).toBe(false);
    expect(isLessonPagePath(null)).toBe(false);
  });
});

describe("FloatingNav", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 0,
    });
    window.scrollTo = vi.fn();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("stays hidden at scrollY 0 and reveals after scrolling past threshold", () => {
    usePathnameMock.mockReturnValue("/field-notes/sample-post");
    const { container } = render(<FloatingNav />);

    const nav = container.querySelector(
      'nav[aria-label="Quick page navigation"]',
    );
    expect(nav).not.toBeNull();
    expect(nav).toHaveAttribute("aria-hidden", "true");
    expect(
      screen.getByRole("button", { name: "Back to top", hidden: true }),
    ).toHaveAttribute("tabindex", "-1");

    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 400,
    });
    fireEvent.scroll(window);

    expect(
      screen.getByRole("navigation", { name: "Quick page navigation" }),
    ).toHaveAttribute("aria-hidden", "false");
    const topButton = screen.getByRole("button", { name: "Back to top" });
    expect(topButton).toHaveAttribute("tabindex", "0");

    fireEvent.click(topButton);
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: "smooth",
    });
  });

  it("uses auto scroll behavior when prefers-reduced-motion matches", () => {
    usePathnameMock.mockReturnValue("/field-notes/sample-post");
    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 500,
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    });

    render(<FloatingNav />);
    fireEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: "auto",
    });
  });

  it("renders both Course overview link and Back to top on lesson pages", () => {
    usePathnameMock.mockReturnValue("/atlas/agentic-ai/lesson-1");
    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 500,
    });

    render(<FloatingNav />);

    const courseLink = screen.getByRole("link", {
      name: "Back to course overview",
    });
    expect(courseLink).toHaveAttribute("href", "/atlas/agentic-ai");
    expect(
      screen.getByRole("button", { name: "Back to top" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Quick page navigation" }),
    ).toHaveClass("xl:hidden");
  });

  it("omits Course overview link and desktop-hiding outside lesson pages", () => {
    usePathnameMock.mockReturnValue("/field-notes/sample-post");
    Object.defineProperty(window, "scrollY", {
      writable: true,
      configurable: true,
      value: 500,
    });

    render(<FloatingNav />);

    expect(
      screen.queryByRole("link", { name: "Back to course overview" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Back to top" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Quick page navigation" }),
    ).not.toHaveClass("xl:hidden");
  });

  it("renders nothing on admin and lab routes", () => {
    usePathnameMock.mockReturnValue("/admin/users");
    const { container, rerender } = render(<FloatingNav />);
    expect(container.firstChild).toBeNull();

    usePathnameMock.mockReturnValue("/lab/hubble-field");
    rerender(<FloatingNav />);
    expect(container.firstChild).toBeNull();
  });
});
