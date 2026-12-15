import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getSessionUser: vi.fn(),
    checkRateLimitAtomic: vi.fn(),
    getOrderByProviderSession: vi.fn(),
    getOrderCourseItems: vi.fn(),
    reconcilePendingCheckoutSession: vi.fn(),
  },
}));

vi.mock("@/lib/session", () => ({
  getSessionUser: mocks.getSessionUser,
}));

vi.mock("@/lib/payments/index", () => ({
  getPaymentProvider: () => ({ id: "stripe" }),
}));

vi.mock("@/lib/payments/fulfillment-service", () => ({
  reconcilePendingCheckoutSession: mocks.reconcilePendingCheckoutSession,
}));

vi.mock("@/lib/db/payments", () => ({
  checkRateLimitAtomic: mocks.checkRateLimitAtomic,
  getOrderByProviderSession: mocks.getOrderByProviderSession,
  getOrderCourseItems: mocks.getOrderCourseItems,
  getCourseCommercialById: vi.fn(),
  getBundleCommercialById: vi.fn(),
  getSubscriptionPlanById: vi.fn(),
  listCouponTargets: vi.fn(),
  couponTargetsInclude: vi.fn(),
}));

import { GET } from "./route";

function req(sessionId?: string): NextRequest {
  const qs = sessionId ? `?session_id=${encodeURIComponent(sessionId)}` : "";
  return new NextRequest(`http://localhost:3000/api/payments/checkout-status${qs}`);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSessionUser.mockResolvedValue({
    id: "u1",
    email: "learner@example.com",
    name: null,
  });
  mocks.checkRateLimitAtomic.mockResolvedValue({
    allowed: true,
    remaining: 29,
    retryAfterSeconds: 0,
  });
});

describe("GET /api/payments/checkout-status (SEC-04, SEC-20)", () => {
  it("401s guests and 404s non-owner/missing session IDs uniformly", async () => {
    mocks.getSessionUser.mockResolvedValueOnce(null);
    expect((await GET(req("cs_1"))).status).toBe(401);

    mocks.getOrderByProviderSession.mockResolvedValueOnce(null);
    const notOwner = await GET(req("cs_other_user"));
    expect(notOwner.status).toBe(404);
    expect(mocks.getOrderByProviderSession).toHaveBeenCalledWith(
      "stripe",
      "cs_other_user",
      "u1",
    );
  });

  it("reconciles pending order, strips internal fields, and returns unlocked courses when paid", async () => {
    const pendingOrder = {
      id: "ord-1",
      userId: "u1",
      customerEmailSnapshot: "learner@example.com",
      provider: "stripe",
      orderKind: "course",
      status: "pending",
      totalCents: 11175,
      discountCents: 3725,
      taxCents: 0,
      receiptUrl: null,
      invoiceUrl: null,
      targetTitle: "Hermes L1",
      ephemeralProviderCouponId: "cpn_secret_internal",
    };
    mocks.getOrderByProviderSession.mockResolvedValue(pendingOrder);
    mocks.reconcilePendingCheckoutSession.mockResolvedValue({
      ...pendingOrder,
      status: "paid",
      invoiceUrl: "https://invoice.stripe.com/in_1",
    });
    mocks.getOrderCourseItems.mockResolvedValue([
      { courseId: "c1", seriesSlug: "hermes-l1", title: "Hermes L1" },
    ]);

    const res = await GET(req("cs_123"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({
      ok: true,
      orderId: "ord-1",
      status: "paid",
      invoiceUrl: "https://invoice.stripe.com/in_1",
      unlockedCourses: [
        { courseId: "c1", seriesSlug: "hermes-l1", title: "Hermes L1" },
      ],
    });
    expect(json.ephemeralProviderCouponId).toBeUndefined();
  });
});
