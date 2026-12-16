import { describe, it, expect, vi, beforeEach } from "vitest";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getSiteFeatures: vi.fn(),
    listLivePublicBundles: vi.fn(),
    listActiveSubscriptionPlans: vi.fn(),
  },
}));

vi.mock("@/lib/feature-flags-server", () => ({
  getSiteFeatures: mocks.getSiteFeatures,
}));

vi.mock("@/lib/db/payments", () => ({
  listLivePublicBundles: mocks.listLivePublicBundles,
  listActiveSubscriptionPlans: mocks.listActiveSubscriptionPlans,
}));

import { GET } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("GET /api/payments/catalog", () => {
  it("fails closed with empty bundles and plans when course_payments is disabled", async () => {
    mocks.getSiteFeatures.mockResolvedValue({
      salesforce_automation_selector: true,
      workflow_savings_estimator: false,
      seasonal_effects: true,
      course_payments: false,
    });

    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      paymentsEnabled: false,
      bundles: [],
      plans: [],
    });
    expect(mocks.listLivePublicBundles).not.toHaveBeenCalled();
    expect(mocks.listActiveSubscriptionPlans).not.toHaveBeenCalled();
  });

  it("returns bundles and plans when course_payments is enabled", async () => {
    mocks.getSiteFeatures.mockResolvedValue({
      salesforce_automation_selector: true,
      workflow_savings_estimator: false,
      seasonal_effects: true,
      course_payments: true,
    });
    mocks.listLivePublicBundles.mockResolvedValue([
      {
        id: "b1",
        slug: "hermes-track",
        title: "Hermes Track",
        description: "L1-L3",
        priceCents: 34900,
        individualSumCents: 44700,
        savingsCents: 9800,
        courses: [],
      },
    ]);
    mocks.listActiveSubscriptionPlans.mockResolvedValue([
      {
        id: "p1",
        slug: "all-access-annual",
        name: "All-Access Annual",
        description: "Catalog access",
        billingInterval: "year",
        priceCents: 34800,
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.paymentsEnabled).toBe(true);
    expect(json.bundles).toHaveLength(1);
    expect(json.plans).toHaveLength(1);
  });
});
