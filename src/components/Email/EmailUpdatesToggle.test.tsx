import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import EmailUpdatesToggle from "./EmailUpdatesToggle";

describe("EmailUpdatesToggle", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("toggles on, posts PATCH /api/email/subscription, and shows status + email", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ emailNewPosts: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<EmailUpdatesToggle initialEnabled={false} email="ada@example.com" />);

    const toggle = screen.getByRole("switch", {
      name: "Weekly Field Notes digest",
    });
    expect(toggle).toHaveAttribute("aria-checked", "false");

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Subscribed to the weekly Field Notes digest.",
      );
    });

    expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByText(/Delivered Mondays to ada@example\.com/),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith("/api/email/subscription", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailNewPosts: true }),
    });
  });

  it("toggles off when initially subscribed", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ emailNewPosts: false }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<EmailUpdatesToggle initialEnabled={true} email="ada@example.com" />);

    const toggle = screen.getByRole("switch", {
      name: "Weekly Field Notes digest",
    });
    expect(toggle).toHaveAttribute("aria-checked", "true");

    fireEvent.click(toggle);

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Unsubscribed from the weekly Field Notes digest.",
      );
    });

    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(fetchMock).toHaveBeenCalledWith("/api/email/subscription", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailNewPosts: false }),
    });
  });

  it("reverts switch state and displays alert when PATCH fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: "Not authenticated" }), {
        status: 401,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<EmailUpdatesToggle initialEnabled={false} email="ada@example.com" />);

    const toggle = screen.getByRole("switch", {
      name: "Weekly Field Notes digest",
    });
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Not authenticated");
    });

    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).not.toBeDisabled();
  });
});
