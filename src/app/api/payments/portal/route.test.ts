import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getSessionUser: vi.fn(),
    checkRateLimitAtomic: vi.fn(),
    getBillingCustomer: vi.fn(),
    createBillingPortalSession: vi.fn(),
  },
}));

vi.mock("@/lib/session", () => ({
  getSessionUser: mocks.getSessionUser,
}));

vi.mock("@/lib/payments/index", () => ({
  getPaymentProvider: () => ({
    id: "stripe",
    createBillingPortalSession: mocks.createBillingPortalSession,
  }),
}));

vi.mock("@/lib/db/payments", () => ({
  checkRateLimitAtomic: mocks.checkRateLimitAtomic,
  getBillingCustomer: mocks.getBillingCustomer,
  getCourseCommercialById: vi.fn(),
  getBundleCommercialById: vi.fn(),
  getSubscriptionPlanById: vi.fn(),
  listCouponTargets: vi.fn(),
  couponTargetsInclude: vi.fn(),
}));

import { POST } from "./route";

function req(body: Record<string, unknown>): NextRequest {
  return new NextRequest("http://localhost:3000/api/payments/portal", {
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
  mocks.checkRateLimitAtomic.mockResolvedValue({
    allowed: true,
    remaining: 9,
    retryAfterSeconds: 0,
  });
});

describe("POST /api/payments/portal", () => {
  it("404s users without a billing customer and creates sanitized return portal URL otherwise", async () => {
    mocks.getBillingCustomer.mockResolvedValueOnce(null);
    expect((await POST(req({ returnPath: "/settings#billing" }))).status).toBe(
      404,
    );

    mocks.getBillingCustomer.mockResolvedValueOnce({
      providerCustomerId: "cus_123",
    });
    mocks.createBillingPortalSession.mockResolvedValueOnce({
      portalUrl: "https://billing.stripe.com/p/session/bps_123",
    });

    const okRes = await POST(req({ returnPath: "https://evil.com" }));
    expect(okRes.status).toBe(200);
    expect(mocks.createBillingPortalSession).toHaveBeenCalledWith(
      expect.objectContaining({
        providerCustomerId: "cus_123",
        returnUrl: "http://localhost:3000/settings#billing",
      }),
    );
  });
});
