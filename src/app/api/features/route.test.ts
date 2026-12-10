import { describe, it, expect, vi, beforeEach } from "vitest";

const { getSiteFeaturesMock } = vi.hoisted(() => ({
  getSiteFeaturesMock: vi.fn(),
}));

vi.mock("@/lib/feature-flags-server", () => ({
  getSiteFeatures: () => getSiteFeaturesMock(),
}));

import { GET, dynamic, revalidate } from "./route";

beforeEach(() => {
  getSiteFeaturesMock.mockReset();
  getSiteFeaturesMock.mockResolvedValue({
    salesforce_automation_selector: true,
    workflow_savings_estimator: false,
    seasonal_effects: false,
  });
});

describe("GET /api/features", () => {
  it("exports static CDN-cacheable configuration", () => {
    expect(dynamic).toBe("force-static");
    expect(revalidate).toBe(60);
  });

  it("returns the normalized flags map with CDN cache headers", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const cacheControl = res.headers.get("cache-control") ?? "";
    expect(cacheControl).toContain("s-maxage=60");
    expect(cacheControl).not.toContain("no-store");

    const json = (await res.json()) as {
      ok: boolean;
      features: Record<string, boolean>;
    };
    expect(json).toEqual({
      ok: true,
      features: {
        salesforce_automation_selector: true,
        workflow_savings_estimator: false,
        seasonal_effects: false,
      },
    });
  });
});
