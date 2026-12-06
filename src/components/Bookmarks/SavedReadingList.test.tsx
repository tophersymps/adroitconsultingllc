import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { toggleBookmark } from "@/lib/bookmarks";
import SavedReadingList from "./SavedReadingList";

describe("SavedReadingList", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders saved bookmarks and lets the user remove them", () => {
    toggleBookmark({
      id: "lesson-1",
      kind: "lesson",
      href: "/atlas/agentic-ai/lesson-1",
      title: "Lesson 1: Tool Contracts",
    });

    render(<SavedReadingList />);
    const link = screen.getByRole("link", { name: "Lesson 1: Tool Contracts" });
    expect(link).toHaveAttribute("href", "/atlas/agentic-ai/lesson-1");

    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove saved item: Lesson 1: Tool Contracts",
      }),
    );
    expect(screen.queryByRole("link", { name: "Lesson 1: Tool Contracts" })).toBeNull();
  });
});
