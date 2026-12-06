import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import BookmarkButton from "./BookmarkButton";

describe("BookmarkButton", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("toggles aria-pressed and Saved label cleanly", () => {
    render(<BookmarkButton id="blog/a2a" kind="post" />);
    const btn = screen.getByRole("button", { name: "Save for review" });
    expect(btn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(btn);
    expect(
      screen.getByRole("button", { name: "Saved for review" }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});
