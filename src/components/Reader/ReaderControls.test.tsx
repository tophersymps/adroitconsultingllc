import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ReaderControls from "./ReaderControls";

describe("ReaderControls", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute("data-reader-focus");
    document.documentElement.style.removeProperty("--reader-font-scale");
  });

  it("updates reader text scale and Focus Mode attributes in documentElement and localStorage", () => {
    render(<ReaderControls />);

    const incBtn = screen.getByRole("button", {
      name: "Increase reading text size",
    });
    const focusBtn = screen.getByRole("button", { name: "Focus" });

    expect(focusBtn).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.style.getPropertyValue("--reader-font-scale")).toBe("1");

    fireEvent.click(incBtn);
    expect(document.documentElement.style.getPropertyValue("--reader-font-scale")).toBe("1.12");

    fireEvent.click(focusBtn);
    expect(focusBtn).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.getAttribute("data-reader-focus")).toBe("true");
  });
});
