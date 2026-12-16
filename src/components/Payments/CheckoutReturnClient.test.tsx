import { afterEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import CheckoutReturnClient from "./CheckoutReturnClient";

describe("CheckoutReturnClient", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("renders State A (unlocked) immediately when order is already paid", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          orderId: "ord_123",
          status: "paid",
          orderKind: "course",
          targetTitle: "Hermes L1",
          totalCents: 11175,
          discountCents: 3725,
          taxCents: 0,
          customerEmail: "learner@example.com",
          receiptUrl: "https://stripe.example/receipt",
          invoiceUrl: "https://stripe.example/invoice.pdf",
          unlockedCourses: [
            { courseId: "c1", seriesSlug: "hermes-l1", title: "Hermes L1" },
          ],
        }),
      }),
    );

    render(<CheckoutReturnClient sessionId="cs_test_123" />);

    await waitFor(() => {
      expect(screen.getByText(/you are enrolled/i)).toBeInTheDocument();
    });
    expect(screen.getByText("Hermes L1")).toBeInTheDocument();
    expect(screen.getByText("$111.75")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /start lesson 1/i })).toHaveAttribute(
      "href",
      "/atlas/hermes-l1",
    );
    expect(screen.getByRole("link", { name: /invoice pdf/i })).toHaveAttribute(
      "rel",
      "noopener noreferrer",
    );
  });

  it("transitions from polling (State B) to still confirming (State C) after backoff elapses", async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ok: true,
        orderId: "ord_pending_42",
        status: "pending",
        orderKind: "course",
        targetTitle: "Hermes L1",
        totalCents: 14900,
        discountCents: 0,
        taxCents: 0,
        customerEmail: "learner@example.com",
        receiptUrl: null,
        invoiceUrl: null,
        unlockedCourses: [],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<CheckoutReturnClient sessionId="cs_test_pending" />);

    await act(async () => {
      await Promise.resolve();
    });
    expect(
      screen.getByText(/payment received by stripe/i),
    ).toBeInTheDocument();

    // Advance through all 6 backoff steps (1500+2000+2500+3000+3000+3000 = 15000ms)
    for (const ms of [1500, 2000, 2500, 3000, 3000, 3000]) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
    }

    expect(
      screen.getByText(/your payment is being finalized/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ref: ord_pending_42/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /check status again/i }),
    ).toBeInTheDocument();
  });

  it("renders alert state when sessionId is missing", () => {
    render(<CheckoutReturnClient sessionId={null} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      /missing checkout session reference/i,
    );
  });
});
