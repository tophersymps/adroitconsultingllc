import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getSessionUser: vi.fn(),
    getSiteFeatures: vi.fn(),
    checkRateLimitAtomic: vi.fn(),
    getUserAccountEligibility: vi.fn(),
    getCouponByCodeHash: vi.fn(),
    listCouponTargets: vi.fn(),
    couponTargetsInclude: vi.fn(),
    getCourseCommercialById: vi.fn(),
    getActiveCouponUsage: vi.fn(),
    userOwnsAllCourses: vi.fn(),
    userHasActiveSubscription: vi.fn(),
  },
}));

vi.mock("@/lib/session", () => ({
  getSessionUser: mocks.getSessionUser,
}));

vi.mock("@/lib/feature-flags-server", () => ({
  getSiteFeatures: mocks.getSiteFeatures,
}));

vi.mock("@/lib/payments/index", () => ({
  getPaymentProvider: () => ({ id: "stripe" }),
}));

vi.mock("@/lib/db/payments", () => ({
  checkRateLimitAtomic: mocks.checkRateLimitAtomic,
  getUserAccountEligibility: mocks.getUserAccountEligibility,
  getCouponByCodeHash: mocks.getCouponByCodeHash,
  listCouponTargets: mocks.listCouponTargets,
  couponTargetsInclude: mocks.couponTargetsInclude,
  getCourseCommercialById: mocks.getCourseCommercialById,
  getBundleCommercialById: vi.fn(),
  getSubscriptionPlanById: vi.fn(),
  getActiveCouponUsage: mocks.getActiveCouponUsage,
  userOwnsAllCourses: mocks.userOwnsAllCourses,
  userHasActiveSubscription: mocks.userHasActiveSubscription,
}));

import { POST } from "./route";

const COURSE_UUID = "11111111-1111-4111-8111-111111111111";

function req(
  body: Record<string, unknown>,
  headers: Record<string, string> = {},
): NextRequest {
  return new NextRequest("http://localhost:3000/api/payments/coupons/validate", {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "content-type": "application/json",
      ...headers,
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
    remaining: 9,
    retryAfterSeconds: 0,
  });
  mocks.getUserAccountEligibility.mockResolvedValue({
    eligible: true,
    reason: null,
  });
  mocks.getCourseCommercialById.mockResolvedValue({
    id: COURSE_UUID,
    seriesSlug: "hermes-l1",
    title: "Hermes L1",
    status: "live",
    accessModel: "one-time",
    priceCents: 14900,
  });
  mocks.userOwnsAllCourses.mockResolvedValue(false);
});

describe("POST /api/payments/coupons/validate (SEC-02, SEC-05, SEC-14)", () => {
  it("401s guests before any DB lookup", async () => {
    mocks.getSessionUser.mockResolvedValue(null);
    const res = await POST(req({ code: "SAVE25" }));
    expect(res.status).toBe(401);
    expect(mocks.getCouponByCodeHash).not.toHaveBeenCalled();
  });

  it("403s missing origin or cross-site requests and 503s when disabled", async () => {
    const noOrigin = new NextRequest(
      "http://localhost:3000/api/payments/coupons/validate",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: "SAVE25" }),
      },
    );
    expect((await POST(noOrigin)).status).toBe(403);

    mocks.getSiteFeatures.mockResolvedValue({ course_payments: false });
    expect((await POST(req({ code: "SAVE25" }))).status).toBe(503);
  });

  it("429s when persistent rate limit is tripped", async () => {
    mocks.checkRateLimitAtomic.mockResolvedValueOnce({
      allowed: false,
      remaining: 0,
      retryAfterSeconds: 180,
    });
    const res = await POST(req({ code: "GUESS" }));
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("180");
  });

  it("checks exhaustion BEFORE ALREADY_OWNED and returns uniform CODE_INVALID for batch vouchers (SEC-05)", async () => {
    mocks.getCouponByCodeHash.mockResolvedValue({
      id: "cpn-batch",
      code: null,
      codeHash: "h",
      codeHint: "ACME-****-1234",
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
    mocks.couponTargetsInclude.mockResolvedValue(true);
    mocks.getActiveCouponUsage.mockResolvedValue({ totalUsed: 1, userUsed: 0 });
    mocks.userOwnsAllCourses.mockResolvedValue(true);

    const res = await POST(
      req({ code: "ACME-AAAA-BBBB-CCCC", targetType: "course", targetId: COURSE_UUID }),
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.errorCode).toBe("CODE_INVALID");
    expect(mocks.userOwnsAllCourses).not.toHaveBeenCalled();
  });

  it("rejects stealth granted courses (TARGET_UNAVAILABLE) and auto-resolves valid 100% single-target voucher", async () => {
    mocks.getCouponByCodeHash.mockResolvedValue({
      id: "cpn-v1",
      code: null,
      codeHash: "h",
      codeHint: "ACME-****-7K9P",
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
    mocks.couponTargetsInclude.mockResolvedValue(true);
    mocks.getActiveCouponUsage.mockResolvedValue({ totalUsed: 0, userUsed: 0 });

    const okRes = await POST(req({ code: "ACME-1111-2222-7K9P" }));
    expect(okRes.status).toBe(200);
    const json = await okRes.json();
    expect(json).toMatchObject({
      ok: true,
      valid: true,
      requiresCard: false,
      netTotalCents: 0,
      resolvedTarget: {
        targetType: "course",
        targetId: COURSE_UUID,
        title: "Hermes L1",
      },
    });

    mocks.getCourseCommercialById.mockResolvedValue({
      id: COURSE_UUID,
      seriesSlug: "secret-granted",
      title: "Secret",
      status: "live",
      accessModel: "granted",
      priceCents: 14900,
    });
    const stealthRes = await POST(
      req({ code: "ACME-1111-2222-7K9P", targetType: "course", targetId: COURSE_UUID }),
    );
    expect(stealthRes.status).toBe(404);
  });
});
