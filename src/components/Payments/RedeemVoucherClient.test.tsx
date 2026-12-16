import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import RedeemVoucherClient from "./RedeemVoucherClient";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}));

describe("RedeemVoucherClient", () => {
  beforeEach(() => {
    pushMock.mockReset();
    window.sessionStorage.clear();
    window.history.replaceState({}, "", "/atlas/redeem");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("strips ?code= from URL, persists it across guest login, and prompts sign-in", async () => {
    window.history.replaceState({}, "", "/atlas/redeem?code=cohort-abcd-1234-efgh");

    render(<RedeemVoucherClient isSignedIn={false} paymentsEnabled />);

    expect(window.location.search).toBe("");
    const input = screen.getByLabelText(/voucher code/i) as HTMLInputElement;
    await waitFor(() => {
      expect(input.value).toBe("COHORT-ABCD-1234-EFGH");
    });

    fireEvent.click(screen.getByRole("button", { name: /sign in to redeem/i }));
    expect(window.sessionStorage.getItem("adroit_redeem_code")).toBe(
      "COHORT-ABCD-1234-EFGH",
    );
    expect(pushMock).toHaveBeenCalledWith("/login?next=%2Fatlas%2Fredeem");
  });

  it("validates prefilled voucher and redeems with zero card details required", async () => {
    window.history.replaceState({}, "", "/atlas/redeem?code=TEAM-1234-5678-9ABC");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          valid: true,
          code: "TEAM-1234-5678-9ABC",
          kind: "voucher_100",
          percentOff: 100,
          amountOffCents: null,
          listPriceCents: 14900,
          discountCents: 14900,
          netTotalCents: 0,
          requiresCard: false,
          message: "100% off (no card required)",
          resolvedTarget: {
            targetType: "course",
            targetId: "course-1",
            title: "Hermes L1",
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          orderId: "ord_voucher_1",
          unlockedCourseIds: ["course-1"],
          unlockedSeriesSlugs: ["hermes-l1"],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(<RedeemVoucherClient isSignedIn paymentsEnabled />);

    const redeemBtn = await screen.findByRole("button", {
      name: /unlock course for free \(no card required\)/i,
    });
    expect(screen.getByText("Hermes L1")).toBeInTheDocument();

    fireEvent.click(redeemBtn);

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(/ord_voucher_1/i);
    });
    const startLink = screen.getByRole("link", { name: /start lesson 1/i });
    expect(startLink).toHaveAttribute("href", "/atlas/hermes-l1");
  });
});
