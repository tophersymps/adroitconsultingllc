import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import UnsubscribeClient from "./UnsubscribeClient";

const SAMPLE_TOKEN = "11111111-2222-3333-4444-555555555555";

describe("UnsubscribeClient", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders invalid link state when token is missing", () => {
    render(<UnsubscribeClient token={null} />);

    expect(screen.getByText("Invalid unsubscribe link")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Unsubscribe from weekly digest emails" }),
    ).toBeNull();
    expect(screen.getByRole("link", { name: "Go to Settings" })).toHaveAttribute(
      "href",
      "/settings",
    );
  });

  it("posts token on button click and renders confirmation message", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "ok", unsubscribed: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<UnsubscribeClient token={SAMPLE_TOKEN} />);

    fireEvent.click(
      screen.getByRole("button", { name: "Unsubscribe from weekly digest emails" }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(
          "You have been unsubscribed from the weekly Field Notes digest.",
        ),
      ).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/email/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: SAMPLE_TOKEN }),
    });
  });

  it("shows error alert on failed request and allows retry", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Too many requests." }), {
          status: 429,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: "ok", unsubscribed: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<UnsubscribeClient token={SAMPLE_TOKEN} />);

    const button = screen.getByRole("button", {
      name: "Unsubscribe from weekly digest emails",
    });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Too many requests.");
    });

    const retryButton = screen.getByRole("button", {
      name: "Unsubscribe from weekly digest emails",
    });
    expect(retryButton).not.toBeDisabled();

    fireEvent.click(retryButton);
    await waitFor(() => {
      expect(
        screen.getByText(
          "You have been unsubscribed from the weekly Field Notes digest.",
        ),
      ).toBeInTheDocument();
    });
  });
});
