// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const {
  requireAdminApiMock,
  writeAuditLogMock,
  createAdminCouponMock,
  mintVoucherBatchMock,
  listAdminCouponsMock,
  listAdminVoucherBatchesMock,
  listBatchVouchersForExportMock,
} = vi.hoisted(() => ({
  requireAdminApiMock: vi.fn(),
  writeAuditLogMock: vi.fn().mockResolvedValue(undefined),
  createAdminCouponMock: vi.fn(),
  mintVoucherBatchMock: vi.fn(),
  listAdminCouponsMock: vi.fn().mockResolvedValue([]),
  listAdminVoucherBatchesMock: vi.fn().mockResolvedValue([]),
  listBatchVouchersForExportMock: vi.fn(),
}));

vi.mock("@/lib/admin", () => ({
  requireAdminApi: requireAdminApiMock,
  writeAuditLog: writeAuditLogMock,
  notFoundJson: () => new Response(JSON.stringify({ error: "Not found" }), { status: 404 }),
}));

vi.mock("@/lib/db/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/payments")>();
  return {
    ...actual,
    listAdminCoupons: listAdminCouponsMock,
    listAdminVoucherBatches: listAdminVoucherBatchesMock,
    createAdminCoupon: createAdminCouponMock,
    mintVoucherBatch: mintVoucherBatchMock,
    listBatchVouchersForExport: listBatchVouchersForExportMock,
  };
});

import { POST as createOfferPost } from "./route";
import { POST as mintBatchPost } from "./batches/route";
import { GET as exportBatchGet } from "./batches/[id]/export/route";

function adminOk() {
  requireAdminApiMock.mockResolvedValue({ ok: true, userId: "admin-1" });
}

function adminForbidden() {
  requireAdminApiMock.mockResolvedValue({
    ok: false,
    response: new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 }),
  });
}

function makeJsonReq(path: string, body: Record<string, unknown>, withOrigin = true) {
  return new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(withOrigin
        ? {
            origin: "http://localhost:3000",
            host: "localhost:3000",
            "sec-fetch-site": "same-origin",
          }
        : { "sec-fetch-site": "cross-site" }),
    },
    body: JSON.stringify(body),
  });
}

describe("admin offers & voucher batch routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-admin callers with 403 and enforces strict CSRF origin checks", async () => {
    adminForbidden();
    const res1 = await createOfferPost(
      makeJsonReq("/api/admin/offers", { code: "VIP25" }),
    );
    expect(res1.status).toBe(403);

    adminOk();
    const res2 = await createOfferPost(
      makeJsonReq("/api/admin/offers", { code: "VIP25" }, false),
    );
    expect(res2.status).toBe(403);
  });

  it("creates campaign coupons and records coupon.create audit log", async () => {
    adminOk();
    createAdminCouponMock.mockResolvedValueOnce({
      id: "cpn_1",
      code: "SPRING25",
      codeHint: "****-NG25",
      kind: "percent",
      percentOff: 25,
      amountOffCents: null,
      subDuration: "once",
      subDurationMonths: null,
      scopeType: "site_wide",
      startsAt: null,
      expiresAt: null,
      maxRedemptions: 50,
      maxPerUser: 1,
      active: true,
      batchId: null,
      description: "Spring launch",
      committedCount: 0,
      reservedCount: 0,
      targetIds: [],
      createdAt: "2026-12-15T00:00:00.000Z",
    });

    const res = await createOfferPost(
      makeJsonReq("/api/admin/offers", {
        code: "spring25",
        kind: "percent",
        percentOff: 25,
        scopeType: "site_wide",
        maxRedemptions: 50,
        description: "Spring launch",
      }),
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as { ok: boolean; coupon: { code: string } };
    expect(json.ok).toBe(true);
    expect(json.coupon.code).toBe("SPRING25");
    expect(writeAuditLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: "admin-1",
        action: "coupon.create",
        targetId: "cpn_1",
      }),
    );
  });

  it("mints voucher batches with formula-injection neutralization (SEC-10)", async () => {
    adminOk();
    mintVoucherBatchMock.mockResolvedValueOnce({
      id: "batch_1",
      name: "Formula Batch",
      prefix: "ACME",
      quantity: 2,
      scopeType: "course",
      targetName: "Hermes L1",
      notes: "=CMD('calc')",
      redeemedCount: 0,
      activeCount: 2,
      expiresAt: null,
      createdAt: "2026-12-15T00:00:00.000Z",
    });

    const res = await mintBatchPost(
      makeJsonReq("/api/admin/offers/batches", {
        name: "Formula Batch",
        prefix: "acme",
        quantity: 2,
        scopeType: "course",
        targetId: "course-1",
        notes: "=CMD('calc')",
      }),
    );

    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      ok: boolean;
      codes: string[];
      csvContent: string;
    };
    expect(json.ok).toBe(true);
    expect(json.codes).toHaveLength(2);
    expect(json.codes[0]).toMatch(/^ACME-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    // SEC-10: formula cell leading '=' prefixed with single quote
    expect(json.csvContent).toContain(`"'=CMD('calc')"`);
    expect(writeAuditLogMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "voucher_batch.mint",
        targetId: "batch_1",
      }),
    );
  });

  it("exports sanitized masked status CSV with no-store cache headers", async () => {
    adminOk();
    listBatchVouchersForExportMock.mockResolvedValueOnce({
      batch: {
        name: "Q1 Batch",
        prefix: "ACME",
        notes: "+SUM(1,2)",
        targetName: "Hermes L1",
      },
      rows: [
        {
          codeHint: "ACME-****-****-2345",
          status: "available",
          expiresAt: null,
          redeemedAt: null,
        },
      ],
    });

    const res = await exportBatchGet(
      new NextRequest("http://localhost:3000/api/admin/offers/batches/b1/export"),
      { params: Promise.resolve({ id: "b1" }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/csv");
    expect(res.headers.get("cache-control")).toBe("no-store");
    const csv = await res.text();
    expect(csv).toContain("ACME-****-****-2345");
    expect(csv).toContain(`"'+SUM(1,2)"`);
  });
});
