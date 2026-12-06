import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const { useAuthMock } = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
}));

vi.mock("@/lib/hooks/useAuth", () => ({
  useAuth: () => useAuthMock(),
}));

import DigestSubscribeCard from "./DigestSubscribeCard";

describe("DigestSubscribeCard", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("renders nothing while loading or auth is unavailable", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    useAuthMock.mockReturnValue({
      user: null,
      isLoading: true,
      unavailable: false,
      refresh: vi.fn(),
    });
    const { container, rerender } = render(<DigestSubscribeCard />);
    expect(container.firstChild).toBeNull();

    useAuthMock.mockReturnValue({
      user: null,
      isLoading: false,
      unavailable: true,
      refresh: vi.fn(),
    });
    rerender(<DigestSubscribeCard />);
    expect(container.firstChild).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("renders sign-in CTA for guests linking to /login?next=/settings without calling subscription API", () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    useAuthMock.mockReturnValue({
      user: null,
      isLoading: false,
      unavailable: false,
      refresh: vi.fn(),
    });

    render(<DigestSubscribeCard />);

    expect(
      screen.getByRole("link", { name: "Sign in to subscribe" }),
    ).toHaveAttribute("href", "/login?next=/settings");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lets signed-in unsubscribed readers subscribe in one click", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ emailNewPosts: false }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ emailNewPosts: true }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    useAuthMock.mockReturnValue({
      user: { id: "u1", email: "reader@example.com", isAdmin: false },
      isLoading: false,
      unavailable: false,
      refresh: vi.fn(),
    });

    render(<DigestSubscribeCard />);

    const btn = await screen.findByRole("button", {
      name: "Subscribe to weekly digest",
    });
    expect(
      screen.getByText(/Delivered Mondays to reader@example\.com/),
    ).toBeInTheDocument();

    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        "Subscribed! Look for your first roundup Monday.",
      );
    });

    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/email/subscription", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emailNewPosts: true }),
    });
  });

  it("shows compact confirmation bar when already subscribed", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(JSON.stringify({ emailNewPosts: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    useAuthMock.mockReturnValue({
      user: { id: "u1", email: "reader@example.com", isAdmin: false },
      isLoading: false,
      unavailable: false,
      refresh: vi.fn(),
    });

    render(<DigestSubscribeCard />);

    await waitFor(() => {
      expect(
        screen.getByText(
          "You're subscribed to the Monday Field Notes digest.",
        ),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("link", { name: "Manage in Settings" }),
    ).toHaveAttribute("href", "/settings");
  });

  it("displays an error alert and remains retryable when PATCH fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ emailNewPosts: false }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: "Too many requests" }), {
          status: 429,
          headers: { "content-type": "application/json" },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    useAuthMock.mockReturnValue({
      user: { id: "u1", email: "reader@example.com", isAdmin: false },
      isLoading: false,
      unavailable: false,
      refresh: vi.fn(),
    });

    render(<DigestSubscribeCard />);

    const btn = await screen.findByRole("button", {
      name: "Subscribe to weekly digest",
    });
    fireEvent.click(btn);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Too many requests");
    });
    expect(
      screen.getByRole("button", { name: "Subscribe to weekly digest" }),
    ).not.toBeDisabled();
  });

  it("supports the wider hub container when variant='hub' is passed", () => {
    vi.stubGlobal("fetch", vi.fn());
    useAuthMock.mockReturnValue({
      user: null,
      isLoading: false,
      unavailable: false,
      refresh: vi.fn(),
    });

    render(<DigestSubscribeCard variant="hub" />);
    const region = screen.getByRole("region", {
      name: "Weekly Field Notes digest",
    });
    expect(region).toHaveClass("max-w-[1100px]");
  });
});
