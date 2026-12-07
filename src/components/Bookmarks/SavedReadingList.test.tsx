import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  __resetBookmarksHydrationForTest,
  toggleBookmark,
} from "@/lib/bookmarks";
import SavedReadingList from "./SavedReadingList";

describe("SavedReadingList", () => {
  beforeEach(() => {
    window.localStorage.clear();
    __resetBookmarksHydrationForTest();
  });

  it("renders saved bookmarks, filters by kind, and lets the user remove them", () => {
    toggleBookmark({
      id: "blog/guardrails",
      kind: "post",
      href: "/field-notes/guardrails",
      title: "Guardrail Post",
    });
    toggleBookmark({
      id: "lesson-1",
      kind: "lesson",
      href: "/atlas/agentic-ai/lesson-1",
      title: "Lesson 1: Tool Contracts",
    });

    render(<SavedReadingList />);
    const link = screen.getByRole("link", { name: "Lesson 1: Tool Contracts" });
    expect(link).toHaveAttribute("href", "/atlas/agentic-ai/lesson-1");
    expect(screen.getByRole("link", { name: "Guardrail Post" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Field Notes \(1\)/ }));
    expect(screen.getByRole("link", { name: "Guardrail Post" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Lesson 1: Tool Contracts" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Atlas Lessons \(1\)/ }));
    expect(screen.getByRole("link", { name: "Lesson 1: Tool Contracts" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Guardrail Post" })).toBeNull();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Remove saved item: Lesson 1: Tool Contracts",
      }),
    );
    expect(screen.queryByRole("link", { name: "Lesson 1: Tool Contracts" })).toBeNull();
  });
});
