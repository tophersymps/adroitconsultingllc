import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getSessionUser: vi.fn(),
    getSiteFeatures: vi.fn(),
    checkRateLimitAtomic: vi.fn(),
    initiateCheckout: vi.fn(),
  },
}));

vi.mock("@/lib/session", () => ({
  getSessionUser: mocks.getSessionUser,
}));

vi.mock("@/lib/feature-flags-server", () => ({
  getSiteFeatures: mocks.getSiteFeatures,
}));

vi.mock("@/lib/payments/checkout-service", () => ({
  initiateCheckout: mocks.initiateCheckout,
}));

vi.mock("@/lib/db/payments", () => ({
  checkRateLimitAtomic: mocks.checkRateLimitAtomic,
  getCourseCommercialById: vi.fn(),
  getBundleCommercialById: vi.fn(),
  getSubscriptionPlanById: vi.fn(),
  listCouponTargets: vi.fn(),
  couponTargetsInclude: vi.fn(),
}));

import { POST } from "./route";

const TARGET_UUID = "11111111-1111-4111-8111-111111111111";

function req(body: Record<string, unknown>): NextRequest {
  return new NextRequest("http://localhost:3000/api/payments/checkout", {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSessionUser.mockResolvedValue({
    id: "u1",
    email: "learner@example.com",
    name: "Learner",
  });
  mocks.getSiteFeatures.mockResolvedValue({ course_payments: true });
  mocks.checkRateLimitAtomic.mockResolvedValue({
    allowed: true,
    remaining: 4,
    retryAfterSeconds: 0,
  });
});

describe("POST /api/payments/checkout (SEC-09, SEC-18)", () => {
  it("sanitizes malicious returnPath before calling initiateCheckout and handles stripe_checkout", async () => {
    mocks.initiateCheckout.mockResolvedValue({
      ok: true,
      mode: "stripe_checkout",
      orderId: "ord-1",
      checkoutUrl: "https://checkout.stripe.com/c/pay/cs_123",
      netTotalCents: 11175,
    });

    const res = await POST(
      req({
        targetType: "course",
        targetId: TARGET_UUID,
        couponCode: "SAVE25",
        returnPath: "/@evil.com",
        expectedNetTotalCents: 11175,
      }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      ok: true,
      mode: "stripe_checkout",
      checkoutUrl: "https://checkout.stripe.com/c/pay/cs_123",
    });
    expect(mocks.initiateCheckout).toHaveBeenCalledWith(
      expect.objectContaining({
        cancelPath: "/atlas",
        expectedNetTotalCents: 11175,
      }),
    );
  });

  it("maps PRICE_CHANGED (409) and zero_card_unlocked cleanly", async () => {
    mocks.initiateCheckout.mockResolvedValueOnce({
      ok: false,
      errorCode: "PRICE_CHANGED",
    });
    const driftRes = await POST(
      req({
        targetType: "course",
        targetId: TARGET_UUID,
        expectedNetTotalCents: 14900,
      }),
    );
    expect(driftRes.status).toBe(409);

    mocks.initiateCheckout.mockResolvedValueOnce({
      ok: true,
      mode: "zero_card_unlocked",
      orderId: "ord-free",
      unlockedCourseIds: [TARGET_UUID],
      unlockedSeriesSlugs: ["hermes-l1"],
    });
    const freeRes = await POST(
      req({
        targetType: "course",
        targetId: TARGET_UUID,
        couponCode: "FREE100",
        expectedNetTotalCents: 0,
      }),
    );
    expect(freeRes.status).toBe(200);
    await expect(freeRes.json()).resolves.toMatchObject({
      ok: true,
      mode: "zero_card_unlocked",
    });
  });
});
