import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LessonOutline, { computeActiveHeadingId } from "./LessonOutline";
import type { LessonOutlineItem } from "@/lib/lesson-outline";

const ITEMS: LessonOutlineItem[] = [
  { id: "overview", text: "Overview", level: 2 },
  { id: "guardrails", text: "Guardrails in practice", level: 3 },
  { id: "summary", text: "Summary", level: 2 },
];

describe("computeActiveHeadingId", () => {
  it("highlights first heading at top, tracks scroll downward/upward, and highlights last at bottom", () => {
    const atTop = [
      { id: "overview", top: 420 },
      { id: "guardrails", top: 900 },
      { id: "summary", top: 1500 },
    ];
    expect(computeActiveHeadingId(atTop, 120, false)).toBe("overview");

    const midWay = [
      { id: "overview", top: -300 },
      { id: "guardrails", top: 95 },
      { id: "summary", top: 720 },
    ];
    expect(computeActiveHeadingId(midWay, 120, false)).toBe("guardrails");

    const scrolledBackUp = [
      { id: "overview", top: 110 },
      { id: "guardrails", top: 450 },
      { id: "summary", top: 1050 },
    ];
    expect(computeActiveHeadingId(scrolledBackUp, 120, false)).toBe("overview");

    expect(computeActiveHeadingId(midWay, 120, true)).toBe("summary");
    expect(computeActiveHeadingId([], 120, false)).toBeNull();
  });
});

describe("LessonOutline", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.scrollTo = vi.fn();
    window.requestAnimationFrame = vi.fn((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    window.cancelAnimationFrame = vi.fn();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.clearAllMocks();
  });

  it("renders null when items is empty", () => {
    const { container } = render(<LessonOutline items={[]} variant="rail" />);
    expect(container.firstChild).toBeNull();
  });

  it("renders sticky desktop right rail, updates aria-current on scroll, and handles clicks", () => {
    let tops: Record<string, number> = {
      overview: 300,
      guardrails: 800,
      summary: 1400,
    };

    for (const item of ITEMS) {
      const heading = document.createElement("h2");
      heading.id = item.id;
      heading.scrollIntoView = vi.fn();
      heading.getBoundingClientRect = () =>
        ({ top: tops[item.id] ?? 0 }) as DOMRect;
      document.body.appendChild(heading);
    }

    const replaceSpy = vi.spyOn(window.history, "replaceState");

    render(
      <LessonOutline
        items={ITEMS}
        variant="rail"
        courseHref="/atlas/agentic-ai"
        courseName="Agentic AI"
      />,
    );

    const aside = screen.getByRole("complementary", { name: "Lesson outline" });
    expect(aside).toHaveClass("sticky", "self-start");
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
      "aria-current",
      "location",
    );

    // Simulate scrolling into second heading
    tops = { overview: -200, guardrails: 90, summary: 680 };
    fireEvent.scroll(window);

    expect(
      screen.getByRole("link", { name: "Guardrails in practice" }),
    ).toHaveAttribute("aria-current", "location");
    expect(screen.getByRole("link", { name: "Overview" })).not.toHaveAttribute(
      "aria-current",
    );

    // Clicking third heading jumps cleanly
    fireEvent.click(screen.getByRole("link", { name: "Summary" }));
    expect(document.getElementById("summary")!.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
    expect(replaceSpy).toHaveBeenCalledWith(null, "", "#summary");

    expect(
      screen.getByRole("link", { name: /Back to Agentic AI/ }),
    ).toHaveAttribute("href", "/atlas/agentic-ai");

    fireEvent.click(screen.getByRole("button", { name: /Back to top/ }));
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      behavior: "smooth",
    });
  });

  it("renders collapsible mobile outline and closes on section selection", () => {
    const target = document.createElement("h2");
    target.id = "summary";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);

    render(<LessonOutline items={ITEMS} variant="mobile" />);

    const toggle = screen.getByRole("button", { name: /On this lesson/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Summary" })).toBeNull();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    const summaryLink = screen.getByRole("link", { name: "Summary" });
    fireEvent.click(summaryLink);

    expect(target.scrollIntoView).toHaveBeenCalled();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Summary" })).toBeNull();
  });

  it("supports custom title and ariaLabel for article outlines in rail and mobile variants", () => {
    render(
      <>
        <LessonOutline
          items={ITEMS}
          variant="rail"
          title="On this article"
          ariaLabel="Article outline"
          courseHref="/field-notes"
          courseName="Field Notes"
        />
        <LessonOutline
          items={ITEMS}
          variant="mobile"
          title="On this article"
          ariaLabel="Article outline"
        />
      </>,
    );

    expect(
      screen.getByRole("complementary", { name: "Article outline" }),
    ).toHaveTextContent("On this article");
    expect(
      screen.getByRole("link", { name: /Back to Field Notes/ }),
    ).toHaveAttribute("href", "/field-notes");

    const toggle = screen.getByRole("button", { name: /On this article/i });
    fireEvent.click(toggle);
    expect(
      screen.getByRole("navigation", { name: "Article outline" }),
    ).toBeInTheDocument();
  });

  it("renders course progress indicator (guest position and signed-in completed count) and keyboard hints on desktop rail", () => {
    const { rerender } = render(
      <LessonOutline
        items={ITEMS}
        variant="rail"
        progress={{ lessonNumber: 4, totalLessons: 20, completedCount: null }}
        keyboardHint
      />,
    );

    expect(screen.getByText("Lesson 4 of 20")).toBeInTheDocument();
    expect(screen.getByText("20%")).toBeInTheDocument();
    const guestBar = screen.getByRole("progressbar", {
      name: "Course lesson progress",
    });
    expect(guestBar).toHaveAttribute("aria-valuenow", "20");
    expect(screen.getByText(/prev \/ next/i)).toBeInTheDocument();
    expect(screen.getByText(/search/i)).toBeInTheDocument();

    rerender(
      <LessonOutline
        items={ITEMS}
        variant="rail"
        progress={{ lessonNumber: 4, totalLessons: 20, completedCount: 10 }}
        keyboardHint
      />,
    );

    const authedBar = screen.getByRole("progressbar", {
      name: "Course completion progress",
    });
    expect(authedBar).toHaveAttribute("aria-valuenow", "50");
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("10 of 20 completed")).toBeInTheDocument();
  });
});
