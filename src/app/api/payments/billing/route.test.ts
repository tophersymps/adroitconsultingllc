import { describe, it, expect, vi, beforeEach } from "vitest";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getSessionUser: vi.fn(),
    getLearnerBillingSnapshot: vi.fn(),
  },
}));

vi.mock("@/lib/session", () => ({
  getSessionUser: mocks.getSessionUser,
}));

vi.mock("@/lib/payments/index", () => ({
  getPaymentProvider: () => ({ id: "stripe" }),
}));

vi.mock("@/lib/db/payments", () => ({
  getLearnerBillingSnapshot: mocks.getLearnerBillingSnapshot,
}));

import { GET } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/payments/billing", () => {
  it("401s guests and returns learner billing snapshot for signed-in users", async () => {
    mocks.getSessionUser.mockResolvedValueOnce(null);
    expect((await GET()).status).toBe(401);

    mocks.getSessionUser.mockResolvedValueOnce({
      id: "u1",
      email: "learner@example.com",
      name: "Learner",
    });
    mocks.getLearnerBillingSnapshot.mockResolvedValue({
      ok: true,
      hasBillingPortal: true,
      subscription: null,
      activeDirectCourses: [],
      orders: [],
    });

    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      ok: true,
      hasBillingPortal: true,
    });
  });
});
