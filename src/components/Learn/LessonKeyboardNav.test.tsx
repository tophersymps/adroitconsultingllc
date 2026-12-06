import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import LessonKeyboardNav from "./LessonKeyboardNav";

const push = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

describe("LessonKeyboardNav", () => {
  beforeEach(() => {
    push.mockReset();
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("navigates to prevHref on `[` and nextHref on `]`", () => {
    render(
      <LessonKeyboardNav
        prevHref="/atlas/agentic-ai/lesson-1"
        nextHref="/atlas/agentic-ai/lesson-3"
      />,
    );

    fireEvent.keyDown(window, { key: "[" });
    expect(push).toHaveBeenCalledWith("/atlas/agentic-ai/lesson-1");

    fireEvent.keyDown(window, { key: "]" });
    expect(push).toHaveBeenCalledWith("/atlas/agentic-ai/lesson-3");
  });

  it("ignores `[` and `]` inside inputs, textareas, selects, contenteditable elements, and open dialogs", () => {
    render(
      <LessonKeyboardNav
        prevHref="/atlas/agentic-ai/lesson-1"
        nextHref="/atlas/agentic-ai/lesson-3"
      />,
    );

    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const select = document.createElement("select");
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "true");
    document.body.append(input, textarea, select, editable);

    fireEvent.keyDown(input, { key: "[" });
    fireEvent.keyDown(textarea, { key: "]" });
    fireEvent.keyDown(select, { key: "[" });
    fireEvent.keyDown(editable, { key: "]" });
    expect(push).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "[", ctrlKey: true });
    fireEvent.keyDown(window, { key: "]", metaKey: true });
    fireEvent.keyDown(window, { key: "[", altKey: true });
    expect(push).not.toHaveBeenCalled();

    const dialog = document.createElement("div");
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    document.body.appendChild(dialog);

    fireEvent.keyDown(window, { key: "]" });
    expect(push).not.toHaveBeenCalled();
  });

  it("is a no-op when matching href is null", () => {
    render(<LessonKeyboardNav prevHref={null} nextHref={null} />);
    fireEvent.keyDown(window, { key: "[" });
    fireEvent.keyDown(window, { key: "]" });
    expect(push).not.toHaveBeenCalled();
  });
});
