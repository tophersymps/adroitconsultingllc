import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getAccessUserId: vi.fn(),
    isAdmin: vi.fn(),
    listSiteFeatures: vi.fn(),
    upsertSiteFeature: vi.fn(),
    auditInsert: vi.fn(),
    revalidateTag: vi.fn(),
    revalidatePath: vi.fn(),
  },
}));

vi.mock("@/lib/access", () => ({
  accessSeam: { isAdmin: mocks.isAdmin },
  getAccessUserId: mocks.getAccessUserId,
}));

vi.mock("@/lib/db/server", () => ({
  getSupabaseServerClient: async () => ({
    from: (table: string) => ({
      insert: (row: unknown) => {
        if (table === "admin_audit_log") mocks.auditInsert(row);
        return Promise.resolve({ error: null });
      },
    }),
  }),
}));

vi.mock("@/lib/db/service", () => ({
  listSiteFeatures: () => mocks.listSiteFeatures(),
  upsertSiteFeature: (
    key: string,
    enabled: boolean,
    actorUserId: string | null,
  ) => mocks.upsertSiteFeature(key, enabled, actorUserId),
}));

vi.mock("next/cache", () => ({
  revalidateTag: mocks.revalidateTag,
  revalidatePath: mocks.revalidatePath,
}));

import { GET, PATCH } from "./route";
import { FEATURE_FLAGS_TAG } from "@/lib/feature-flags";

function makePatchReq(
  body: Record<string, unknown>,
  extraHeaders: Record<string, string> = {},
): NextRequest {
  return new NextRequest("http://localhost:3000/api/admin/features", {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "10.0.0.42",
      ...extraHeaders,
    },
    body: JSON.stringify(body),
  });
}

function allowAdmin() {
  mocks.getAccessUserId.mockResolvedValue("admin-user-1");
  mocks.isAdmin.mockResolvedValue(true);
}

describe("/api/admin/features", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listSiteFeatures.mockResolvedValue({
      data: [
        {
          feature_key: "salesforce_automation_selector",
          enabled: true,
          updated_at: "2026-12-07T10:00:00.000Z",
          updated_by: null,
        },
        {
          feature_key: "seasonal_effects",
          enabled: true,
          updated_at: "2026-12-07T10:00:00.000Z",
          updated_by: null,
        },
      ],
      error: null,
    });
  });

  it("rejects guests and non-admins on GET and PATCH with 403", async () => {
    mocks.getAccessUserId.mockResolvedValue(null);
    expect((await GET()).status).toBe(403);
    expect(
      (
        await PATCH(
          makePatchReq({ key: "seasonal_effects", enabled: false }),
        )
      ).status,
    ).toBe(403);

    mocks.getAccessUserId.mockResolvedValue("learner-1");
    mocks.isAdmin.mockResolvedValue(false);
    expect((await GET()).status).toBe(403);
    expect(
      (
        await PATCH(
          makePatchReq({ key: "seasonal_effects", enabled: false }),
        )
      ).status,
    ).toBe(403);
  });

  it("returns registered features with stored state for admins on GET", async () => {
    allowAdmin();
    const res = await GET();
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      features: { key: string; enabled: boolean }[];
      flags: Record<string, boolean>;
    };
    expect(json.ok).toBe(true);
    expect(json.features.map((f) => f.key)).toEqual([
      "salesforce_automation_selector",
      "workflow_savings_estimator",
      "seasonal_effects",
      "course_payments",
    ]);
    expect(json.flags).toEqual({
      salesforce_automation_selector: true,
      workflow_savings_estimator: false,
      seasonal_effects: true,
      course_payments: false,
    });
  });

  it("rejects cross-origin PATCH requests with 403", async () => {
    allowAdmin();
    const res = await PATCH(
      makePatchReq(
        { key: "seasonal_effects", enabled: false },
        { origin: "https://evil.example" },
      ),
    );
    expect(res.status).toBe(403);
    expect(mocks.upsertSiteFeature).not.toHaveBeenCalled();
  });

  it("validates feature key and boolean enabled payload on PATCH", async () => {
    allowAdmin();
    const unknownKey = await PATCH(
      makePatchReq({ key: "does_not_exist", enabled: false }),
    );
    expect(unknownKey.status).toBe(400);

    const nonBool = await PATCH(
      makePatchReq({ key: "seasonal_effects", enabled: "off" }),
    );
    expect(nonBool.status).toBe(400);
    expect(mocks.upsertSiteFeature).not.toHaveBeenCalled();
  });

  it("persists toggle, logs audit row, and revalidates tag and affected paths", async () => {
    allowAdmin();
    mocks.upsertSiteFeature.mockResolvedValue({
      data: {
        feature_key: "salesforce_automation_selector",
        enabled: false,
        updated_at: "2026-12-07T16:30:00.000Z",
        updated_by: "admin-user-1",
      },
      error: null,
    });

    const res = await PATCH(
      makePatchReq({
        key: "salesforce_automation_selector",
        enabled: false,
      }),
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      feature: { key: string; enabled: boolean };
      flags: Record<string, boolean>;
    };
    expect(json.ok).toBe(true);
    expect(json.feature.key).toBe("salesforce_automation_selector");
    expect(json.feature.enabled).toBe(false);
    expect(json.flags).toEqual({
      salesforce_automation_selector: false,
      workflow_savings_estimator: false,
      seasonal_effects: true,
      course_payments: false,
    });

    expect(mocks.upsertSiteFeature).toHaveBeenCalledWith(
      "salesforce_automation_selector",
      false,
      "admin-user-1",
    );
    expect(mocks.auditInsert).toHaveBeenCalledWith({
      actor_user_id: "admin-user-1",
      action: "feature.toggle",
      target_type: "feature",
      target_id: "salesforce_automation_selector",
      details: { from: true, to: false },
    });
    expect(mocks.revalidateTag).toHaveBeenCalledWith(FEATURE_FLAGS_TAG, {
      expire: 0,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/api/features");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/api/search");
    expect(mocks.revalidatePath).toHaveBeenCalledWith(
      "/tools/automation-selector",
    );
  });
});
