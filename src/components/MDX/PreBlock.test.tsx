import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PreBlock from "./PreBlock";

describe("PreBlock", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("copies trimmed code block text to clipboard and updates button state", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      writable: true,
      configurable: true,
      value: { writeText: writeTextMock },
    });

    render(
      <PreBlock>
        <code>{"const x = 42;\nconsole.log(x);\n"}</code>
      </PreBlock>,
    );

    const copyBtn = screen.getByRole("button", { name: "Copy code block" });
    fireEvent.click(copyBtn);

    expect(writeTextMock).toHaveBeenCalledWith("const x = 42;\nconsole.log(x);");

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Code copied" }),
      ).toHaveTextContent("Copied");
    });
  });
});
