import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { HeadingH2, HeadingH3 } from "./HeadingAnchor";

describe("HeadingAnchor", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.history.replaceState(null, "", "/field-notes/ai-strategy-2026");
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it("renders a plain heading with no button when id is missing or footnote-label", () => {
    const { rerender } = render(<HeadingH2>Plain Section</HeadingH2>);
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<HeadingH2 id="footnote-label">Sources</HeadingH2>);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("renders a copy button for anchored headings, copies deep link, and updates URL hash", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      writable: true,
      configurable: true,
      value: { writeText: writeTextMock },
    });
    const replaceSpy = vi.spyOn(window.history, "replaceState");

    render(
      <HeadingH3 id="wave-1-augmentation">
        Wave 1: Augmentation
      </HeadingH3>,
    );

    const btn = screen.getByRole("button", { name: "Copy link to section" });
    fireEvent.click(btn);

    expect(replaceSpy).toHaveBeenCalledWith(null, "", "#wave-1-augmentation");
    expect(writeTextMock).toHaveBeenCalledWith(
      `${window.location.origin}/field-notes/ai-strategy-2026#wave-1-augmentation`,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Section link copied" }),
      ).toBeInTheDocument();
    });
  });
});
