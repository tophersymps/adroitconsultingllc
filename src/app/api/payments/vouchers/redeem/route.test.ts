import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getSessionUser: vi.fn(),
    getSiteFeatures: vi.fn(),
    checkRateLimitAtomic: vi.fn(),
    getCouponByCodeHash: vi.fn(),
    listCouponTargets: vi.fn(),
    redeemVoucher: vi.fn(),
  },
}));

vi.mock("@/lib/session", () => ({
  getSessionUser: mocks.getSessionUser,
}));

vi.mock("@/lib/feature-flags-server", () => ({
  getSiteFeatures: mocks.getSiteFeatures,
}));

vi.mock("@/lib/payments/checkout-service", () => ({
  redeemVoucher: mocks.redeemVoucher,
}));

vi.mock("@/lib/db/payments", () => ({
  checkRateLimitAtomic: mocks.checkRateLimitAtomic,
  getCouponByCodeHash: mocks.getCouponByCodeHash,
  listCouponTargets: mocks.listCouponTargets,
  getCourseCommercialById: vi.fn(),
  getBundleCommercialById: vi.fn(),
  getSubscriptionPlanById: vi.fn(),
  couponTargetsInclude: vi.fn(),
}));

import { POST } from "./route";

const COURSE_UUID = "11111111-1111-4111-8111-111111111111";

function req(body: Record<string, unknown>): NextRequest {
  return new NextRequest("http://localhost:3000/api/payments/vouchers/redeem", {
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

describe("POST /api/payments/vouchers/redeem", () => {
  it("401s guests and 503s when kill switch is off", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    expect((await POST(req({ code: "ACME-1111-2222-3333" }))).status).toBe(401);

    mocks.getSessionUser.mockResolvedValue({
      id: "u1",
      email: "learner@example.com",
      name: null,
    });
    mocks.getSiteFeatures.mockResolvedValue({ course_payments: false });
    expect((await POST(req({ code: "ACME-1111-2222-3333" }))).status).toBe(503);
  });

  it("redeems single-target voucher atomically without explicit target and maps ALREADY_OWNED to 409", async () => {
    mocks.getCouponByCodeHash.mockResolvedValue({
      id: "cpn-1",
      code: null,
      codeHash: "h",
      codeHint: "ACME-****-3333",
      kind: "voucher_100",
      percentOff: 100,
      amountOffCents: null,
      subDuration: "once",
      subDurationMonths: null,
      scopeType: "course",
      startsAt: null,
      expiresAt: null,
      maxRedemptions: 1,
      maxPerUser: 1,
      active: true,
      batchId: "batch-1",
    });
    mocks.listCouponTargets.mockResolvedValue([
      { targetType: "course", targetId: COURSE_UUID },
    ]);
    mocks.redeemVoucher.mockResolvedValueOnce({
      ok: true,
      orderId: "ord-free-1",
      unlockedCourseIds: [COURSE_UUID],
      unlockedSeriesSlugs: ["hermes-l1"],
    });

    const okRes = await POST(req({ code: "ACME-1111-2222-3333" }));
    expect(okRes.status).toBe(200);
    await expect(okRes.json()).resolves.toEqual({
      ok: true,
      orderId: "ord-free-1",
      unlockedCourseIds: [COURSE_UUID],
      unlockedSeriesSlugs: ["hermes-l1"],
    });

    mocks.redeemVoucher.mockResolvedValueOnce({
      ok: false,
      errorCode: "ALREADY_OWNED",
    });
    const ownedRes = await POST(
      req({ code: "ACME-1111-2222-3333", targetType: "course", targetId: COURSE_UUID }),
    );
    expect(ownedRes.status).toBe(409);
  });
});
