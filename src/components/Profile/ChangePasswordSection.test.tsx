import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ChangePasswordSection from "./ChangePasswordSection";

describe("ChangePasswordSection", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("starts collapsed and expands the form on click", () => {
    render(<ChangePasswordSection />);
    const toggle = screen.getByRole("button", { name: "Change password" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByLabelText("Current password")).toBeNull();

    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByLabelText("Current password")).toBeInTheDocument();
    expect(screen.getByLabelText("New password")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirm new password")).toBeInTheDocument();
  });

  it("validates short and mismatched passwords client-side without calling fetch", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<ChangePasswordSection />);
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));

    fireEvent.change(screen.getByLabelText("Current password"), {
      target: { value: "old-password" },
    });
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "123" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.getByRole("alert")).toHaveTextContent("at least 6 characters");

    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "new-password" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "different-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.getByRole("alert")).toHaveTextContent("do not match");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("displays API errors and collapses with a status confirmation on success", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Current password is incorrect." }), {
          status: 400,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "ok" }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<ChangePasswordSection />);
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));

    fireEvent.change(screen.getByLabelText("Current password"), {
      target: { value: "wrong-pass" },
    });
    fireEvent.change(screen.getByLabelText("New password"), {
      target: { value: "new-password-123" },
    });
    fireEvent.change(screen.getByLabelText("Confirm new password"), {
      target: { value: "new-password-123" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Update password" }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Current password is incorrect.",
      );
    });

    fireEvent.change(screen.getByLabelText("Current password"), {
      target: { value: "right-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Update password" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Password updated.");
    });
    expect(screen.queryByLabelText("Current password")).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/auth/change-password",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
