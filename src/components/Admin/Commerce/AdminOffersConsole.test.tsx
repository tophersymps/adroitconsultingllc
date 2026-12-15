import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AdminOffersConsole from "./AdminOffersConsole";

const replaceMock = vi.fn();
let currentTab = "coupons";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
  useSearchParams: () => new URLSearchParams(`tab=${currentTab}`),
}));

describe("AdminOffersConsole", () => {
  beforeEach(() => {
    replaceMock.mockReset();
    currentTab = "coupons";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubConsoleData() {
    return vi.fn(async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString();
      if (url.startsWith("/api/admin/offers/batches")) {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            batch: {
              id: "batch-1",
              name: "Spring Cohort",
              prefix: "SPRING",
              quantity: 2,
              scopeType: "course",
              targetName: "Hermes L1",
              notes: "Workshop",
              redeemedCount: 0,
              activeCount: 2,
              expiresAt: null,
              createdAt: "2026-12-15T00:00:00.000Z",
            },
            codes: ["SPRING-AAAA-BBBB-CCCC", "SPRING-DDDD-EEEE-FFFF"],
            csvContent: "code,redeem_url\nSPRING-AAAA-BBBB-CCCC,https://adroit.io/atlas/redeem",
          }),
        };
      }
      if (url.startsWith("/api/admin/offers")) {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            coupons: [
              {
                id: "cpn-1",
                code: "LAUNCH20",
                codeHint: "****-CH20",
                kind: "percent",
                percentOff: 20,
                amountOffCents: null,
                subDuration: "once",
                subDurationMonths: null,
                scopeType: "site_wide",
                startsAt: null,
                expiresAt: null,
                maxRedemptions: 100,
                maxPerUser: 1,
                active: true,
                batchId: null,
                description: "Launch",
                committedCount: 3,
                reservedCount: 0,
                targetIds: [],
                createdAt: "2026-12-15T00:00:00.000Z",
              },
            ],
            batches: [],
          }),
        };
      }
      if (url.startsWith("/api/admin/bundles")) {
        return {
          ok: true,
          json: async () => ({ ok: true, bundles: [] }),
        };
      }
      if (url.startsWith("/api/admin/plans")) {
        return {
          ok: true,
          json: async () => ({ ok: true, plans: [] }),
        };
      }
      if (url === "/api/admin/orders/ord-1/refund") {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            order: {
              id: "ord-1",
              userId: "u-1",
              customerEmailSnapshot: "buyer@example.com",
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
              providerPaymentIntentId: "pi_123",
              providerSubscriptionId: null,
              providerInvoiceId: null,
              receiptUrl: null,
              invoiceUrl: null,
              refundReason: null,
              paidAt: "2026-12-15T00:00:00.000Z",
              refundedAt: null,
              disputedAt: null,
              createdAt: "2026-12-15T00:00:00.000Z",
              items: [],
            },
            refundable: true,
            ineligibleReason: null,
            willCancelSubscription: false,
            coursesToRevoke: [
              { courseId: "c-1", seriesSlug: "hermes-l1", title: "Hermes L1" },
            ],
            retainedViaOtherGrantOrSub: [],
          }),
        };
      }
      if (url.startsWith("/api/admin/orders")) {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            orders: [
              {
                id: "ord-1",
                userId: "u-1",
                customerEmailSnapshot: "buyer@example.com",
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
                providerPaymentIntentId: "pi_123",
                providerSubscriptionId: null,
                providerInvoiceId: null,
                receiptUrl: null,
                invoiceUrl: null,
                refundReason: null,
                paidAt: "2026-12-15T00:00:00.000Z",
                refundedAt: null,
                disputedAt: null,
                createdAt: "2026-12-15T00:00:00.000Z",
                items: [
                  {
                    itemType: "course",
                    courseId: "c-1",
                    bundleId: null,
                    planId: null,
                    titleSnapshot: "Hermes L1",
                    unitCents: 14900,
                  },
                ],
              },
            ],
          }),
        };
      }
      if (url.startsWith("/api/admin/courses")) {
        return {
          ok: true,
          json: async () => ({
            data: [
              {
                course: {
                  id: "c-1",
                  series_slug: "hermes-l1",
                  title: "Hermes L1",
                  status: "live",
                  access_model: "one-time",
                  price_cents: 14900,
                },
                activeEntitlementCount: 1,
              },
            ],
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });
  }

  it("renders coupons table and displays one-time CSV download notice after minting a batch", async () => {
    vi.stubGlobal("fetch", stubConsoleData());

    render(<AdminOffersConsole />);

    expect(await screen.findByText("LAUNCH20")).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: /\+ generate voucher batch/i }),
    );
    fireEvent.change(screen.getByPlaceholderText(/acme corp/i), {
      target: { value: "Spring Cohort" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /mint vouchers & prepare csv/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /download vouchers csv/i }),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText(/cannot be re-exported once this banner is closed/i),
    ).toBeInTheDocument();
  });

  it("gates order refunds behind two-step reason and explicit confirmation checkbox", async () => {
    currentTab = "orders";
    vi.stubGlobal("fetch", stubConsoleData());

    render(<AdminOffersConsole />);

    const refundBtn = await screen.findByRole("button", {
      name: /issue refund/i,
    });
    fireEvent.click(refundBtn);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent("buyer@example.com");
    expect(dialog).toHaveTextContent("$149.00");

    const confirmSubmit = screen.getByRole("button", {
      name: /issue full refund & revoke access/i,
    });
    expect(confirmSubmit).toBeDisabled();

    fireEvent.change(screen.getByLabelText(/refund reason/i), {
      target: { value: "Requested within 7 days" },
    });
    expect(confirmSubmit).toBeDisabled();

    fireEvent.click(screen.getByRole("checkbox"));
    expect(confirmSubmit).toBeEnabled();
  });
});
