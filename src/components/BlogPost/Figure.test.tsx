import { describe, it, expect } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import Figure from "./Figure";

describe("Figure click-to-zoom lightbox", () => {
  it("opens an accessible dialog on click, closes on Escape, and restores focus to trigger", async () => {
    render(
      <Figure
        src="/diagrams/agentic-ai/4-worked-example-paths.png"
        alt="Four execution paths across reliability tiers"
      />,
    );

    const trigger = screen.getByRole("button", {
      name: "Expand diagram: Four execution paths across reliability tiers",
    });
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", {
      name: "Expanded diagram: Four execution paths across reliability tiers",
    });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getAllByRole("img", {
      name: "Four execution paths across reliability tiers",
    }).length).toBeGreaterThanOrEqual(2);

    fireEvent.keyDown(window, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(trigger).toHaveFocus();
  });
});
