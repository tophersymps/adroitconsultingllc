import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LessonOutline from "./LessonOutline";
import type { LessonOutlineItem } from "@/lib/lesson-outline";

const ITEMS: LessonOutlineItem[] = [
  { id: "overview", text: "Overview", level: 2 },
  { id: "guardrails", text: "Guardrails in practice", level: 3 },
  { id: "summary", text: "Summary", level: 2 },
];

describe("LessonOutline", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.scrollTo = vi.fn();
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

  it("renders desktop right rail with heading links, course link, and back to top", () => {
    const target = document.createElement("h2");
    target.id = "guardrails";
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);
    const replaceSpy = vi.spyOn(window.history, "replaceState");

    render(
      <LessonOutline
        items={ITEMS}
        variant="rail"
        courseHref="/atlas/agentic-ai"
        courseName="Agentic AI"
      />,
    );

    expect(screen.getByRole("complementary", { name: "Lesson outline" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute("href", "#overview");
    expect(
      screen.getByRole("link", { name: /Back to Agentic AI/ }),
    ).toHaveAttribute("href", "/atlas/agentic-ai");

    fireEvent.click(screen.getByRole("link", { name: "Guardrails in practice" }));
    expect(target.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
    expect(replaceSpy).toHaveBeenCalledWith(null, "", "#guardrails");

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
});
