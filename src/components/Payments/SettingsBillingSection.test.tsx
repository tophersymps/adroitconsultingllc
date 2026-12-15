import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SettingsBillingSection from "./SettingsBillingSection";
import type { LearnerBillingResponse } from "@/shared/contracts-payments";

function makeBilling(
  overrides: Partial<LearnerBillingResponse> = {},
): LearnerBillingResponse {
  return {
    ok: true,
    hasBillingPortal: true,
    subscription: {
      plan: "all-access",
      status: "past_due",
      billingInterval: "year",
      currentPeriodEnd: "2027-01-15T00:00:00.000Z",
      cancelAtPeriodEnd: false,
    },
    activeDirectCourses: [
      {
        courseId: "c1",
        seriesSlug: "hermes-l1",
        title: "Hermes L1",
        source: "voucher",
        grantedAt: "2026-12-01T10:00:00.000Z",
      },
    ],
    orders: [
      {
        id: "ord_1",
        provider: "stripe",
        orderKind: "course",
        status: "paid",
        currency: "usd",
        subtotalCents: 14900,
        discountCents: 0,
        taxCents: 0,
        totalCents: 14900,
        refundedCents: 0,
        couponHint: null,
        receiptUrl: "https://stripe.example/receipt",
        invoiceUrl: "https://stripe.example/invoice.pdf",
        paidAt: "2026-12-02T12:00:00.000Z",
        refundedAt: null,
        createdAt: "2026-12-02T12:00:00.000Z",
        items: [
          {
            itemType: "course",
            courseId: "c1",
            bundleId: null,
            planId: null,
            titleSnapshot: "Hermes L1",
            unitCents: 14900,
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe("SettingsBillingSection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hides Stripe portal button when learner has no billing_customers row", () => {
    render(
      <SettingsBillingSection
        initialBilling={makeBilling({
          hasBillingPortal: false,
          subscription: null,
        })}
      />,
    );

    expect(
      screen.getByText(/no active all-access membership/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /manage subscription|update payment/i }),
    ).toBeNull();
  });

  it("renders past_due CTA, active voucher chip, external invoice link, and opens portal", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        ok: true,
        portalUrl: "https://billing.stripe.com/p/session/test_123",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const assignMock = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign: assignMock });

    render(<SettingsBillingSection initialBilling={makeBilling()} />);

    expect(screen.getByText("Past due")).toBeInTheDocument();
    expect(screen.getByText("Voucher")).toBeInTheDocument();
    const invoiceLinks = screen.getAllByRole("link", { name: /invoice pdf/i });
    expect(invoiceLinks[0]).toHaveAttribute("rel", "noopener noreferrer");

    const portalBtn = screen.getByRole("button", {
      name: /update payment method/i,
    });
    fireEvent.click(portalBtn);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/payments/portal",
        expect.objectContaining({ method: "POST" }),
      );
    });
  });
});
