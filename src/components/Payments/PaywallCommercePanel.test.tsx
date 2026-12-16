import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import PaywallCommercePanel from "./PaywallCommercePanel";
import type { PaywallCommerceContext } from "@/shared/contracts-payments";

const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

function makeCommerce(overrides: Partial<PaywallCommerceContext> = {}): PaywallCommerceContext {
  return {
    paymentsEnabled: true,
    courseId: "course-1",
    seriesSlug: "hermes-l1",
    courseTitle: "Hermes L1",
    accessModel: "sub-or-one-time",
    coursePriceCents: 14900,
    bundles: [
      {
        id: "bundle-1",
        slug: "hermes-track",
        title: "Hermes Track Bundle",
        description: "All 3 levels",
        priceCents: 34900,
        individualSumCents: 44700,
        savingsCents: 9800,
        courses: [
          {
            courseId: "course-1",
            seriesSlug: "hermes-l1",
            title: "Hermes L1",
            priceCents: 14900,
          },
          {
            courseId: "course-2",
            seriesSlug: "hermes-l2",
            title: "Hermes L2",
            priceCents: 14900,
          },
        ],
      },
    ],
    plans: [
      {
        id: "plan-year",
        slug: "all-access-annual",
        name: "All-Access Membership",
        description: "Full catalog access",
        billingInterval: "year",
        priceCents: 34800,
      },
      {
        id: "plan-month",
        slug: "all-access-monthly",
        name: "All-Access Membership",
        description: "Full catalog access",
        billingInterval: "month",
        priceCents: 3900,
      },
    ],
    isSignedIn: true,
    returnPath: "/atlas/hermes-l1/lesson-1",
    totalLessons: 12,
    ...overrides,
  };
}

describe("PaywallCommercePanel", () => {
  beforeEach(() => {
    pushMock.mockReset();
    refreshMock.mockReset();
    window.sessionStorage.clear();
    window.history.replaceState({}, "", "/atlas/hermes-l1/lesson-1");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders offers, validates coupon, and blocks checkout when switching to an incompatible offer", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          valid: true,
          code: "SPRING25",
          kind: "percent",
          percentOff: 25,
          amountOffCents: null,
          listPriceCents: 14900,
          discountCents: 3725,
          netTotalCents: 11175,
          requiresCard: true,
          message: "25% off",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          valid: false,
          code: "SPRING25",
          listPriceCents: 34800,
          discountCents: 0,
          netTotalCents: 34800,
          requiresCard: true,
          message: "This code does not apply to subscriptions.",
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <PaywallCommercePanel commerce={makeCommerce()} peekLessonSlug="lesson-1" />,
    );

    const cta = screen.getByRole("button", {
      name: /continue to checkout \(\$149\)/i,
    });
    expect(cta).toBeEnabled();

    // Open coupon input and apply SPRING25
    fireEvent.click(screen.getByRole("button", { name: /have a coupon/i }));
    fireEvent.change(screen.getByPlaceholderText("SPRING25"), {
      target: { value: "spring25" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^apply$/i }));

    await waitFor(() => {
      expect(screen.getByText(/updated total:/i)).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /continue to checkout \(\$111\.75\)/i }),
    ).toBeEnabled();

    // Switch to All-Access Membership -> revalidates & blocks checkout with amber alert
    const subRadio = screen.getByRole("radio", {
      name: /all-access membership/i,
    });
    fireEvent.click(subRadio);

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        /does not apply to all-access membership/i,
      );
    });
    expect(
      screen.getByRole("button", { name: /continue to checkout/i }),
    ).toBeDisabled();

    // Removing the code re-enables checkout cleanly
    fireEvent.click(screen.getByRole("button", { name: /^remove$/i }));
    expect(
      screen.getByRole("button", { name: /continue to checkout \(\$348\/yr\)/i }),
    ).toBeEnabled();
  });

  it("handles 100%-off zero-card voucher unlock directly without Stripe redirect", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          valid: true,
          code: "COHORT-ABCD-1234-WXYZ",
          kind: "voucher_100",
          percentOff: 100,
          amountOffCents: null,
          listPriceCents: 14900,
          discountCents: 14900,
          netTotalCents: 0,
          requiresCard: false,
          message: "100% off (no card required)",
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          ok: true,
          mode: "zero_card_unlocked",
          orderId: "ord-1",
          unlockedCourseIds: ["course-1"],
          unlockedSeriesSlugs: ["hermes-l1"],
        }),
      });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <PaywallCommercePanel commerce={makeCommerce()} peekLessonSlug="lesson-1" />,
    );

    fireEvent.click(screen.getByRole("button", { name: /have a coupon/i }));
    fireEvent.change(screen.getByPlaceholderText("SPRING25"), {
      target: { value: "COHORT-ABCD-1234-WXYZ" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^apply$/i }));

    const unlockBtn = await screen.findByRole("button", {
      name: /unlock course for free \(no card required\)/i,
    });
    fireEvent.click(unlockBtn);

    await waitFor(() => {
      expect(screen.getByText(/course unlocked/i)).toBeInTheDocument();
    });
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it("preserves guest intent in sessionStorage and strips ?code= from URL on mount", async () => {
    window.history.replaceState(
      {},
      "",
      "/atlas/hermes-l1/lesson-1?checkout=canceled&code=vip50",
    );

    render(
      <PaywallCommercePanel
        commerce={makeCommerce({ isSignedIn: false })}
        peekLessonSlug="lesson-1"
      />,
    );

    // SEC-19: ?code= stripped from browser URL, while ?checkout=canceled notice remains
    expect(window.location.search).not.toContain("code=");
    expect(await screen.findByRole("status")).toHaveTextContent(
      /checkout canceled/i,
    );
    await waitFor(() => {
      expect(screen.getByPlaceholderText("SPRING25")).toHaveValue("VIP50");
    });

    fireEvent.click(
      screen.getByRole("button", { name: /sign in to continue \(\$149\)/i }),
    );
    expect(pushMock).toHaveBeenCalledWith(
      "/login?next=%2Fatlas%2Fhermes-l1%2Flesson-1",
    );
    const stored = JSON.parse(
      window.sessionStorage.getItem("adroit_payment_intent") ?? "{}",
    ) as { code?: string };
    expect(stored.code).toBe("VIP50");
  });
});
