/**
 * route.test.ts — DELETE /api/admin/entitlements row-affected check (t_10214e52)
 * + one-time entitlement revoke support.
 *
 * A revoke that matches no active row must not claim success nor write a
 * misleading entitlement.revoke audit row (CWE-778).
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => {
  const getAccessUserId = vi.fn();
  const isAdmin = vi.fn();
  const service = { from: vi.fn() };
  return { mocks: { getAccessUserId, isAdmin, service } };
});

vi.mock("@/lib/access", () => ({
  accessSeam: { isAdmin: mocks.isAdmin },
  getAccessUserId: mocks.getAccessUserId,
}));

// R2-2: the admin surface reads and writes through the Data API client, whose
// RLS `is_admin()` policies gate it — there is no service-role client any more.
vi.mock("@/lib/db/server", () => ({
  getSupabaseServerClient: async () => mocks.service,
}));

import { DELETE } from "./route";

const ADMIN_ID = "user-admin";

function req(body: Record<string, unknown>): NextRequest {
  return new NextRequest("http://localhost:3000/api/admin/entitlements", {
    method: "DELETE",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "10.0.0.1",
    },
    body: JSON.stringify(body),
  });
}

function admin() {
  mocks.getAccessUserId.mockResolvedValue(ADMIN_ID);
  mocks.isAdmin.mockResolvedValue(true);
}

/** user_entitlements chain: select pre-check + update soft-revoke. */
function revokeChain(
  activeRows: unknown,
  revokedRows: unknown = activeRows,
  eqCalls: [string, unknown][] = [],
  isCalls: [string, unknown][] = [],
) {
  const selectBuilder = {
    select: () => selectBuilder,
    eq: (col: string, val: unknown) => {
      eqCalls.push([col, val]);
      return selectBuilder;
    },
    is: (col: string, val: unknown) => {
      isCalls.push([col, val]);
      return Promise.resolve({ data: activeRows, error: null });
    },
  };
  const updateBuilder = {
    eq: (col: string, val: unknown) => {
      eqCalls.push([col, val]);
      return updateBuilder;
    },
    is: (col: string, val: unknown) => {
      isCalls.push([col, val]);
      return updateBuilder;
    },
    select: async () => ({ data: revokedRows, error: null }),
  };
  const root = {
    select: () => selectBuilder,
    update: () => updateBuilder,
  };
  return root;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isAdmin.mockReset();
  mocks.getAccessUserId.mockReset();
  mocks.service.from.mockReset();
});

describe("DELETE /api/admin/entitlements — row-affected check (t_10214e52)", () => {
  it("403s a non-admin before touching data", async () => {
    mocks.getAccessUserId.mockResolvedValue("member");
    mocks.isAdmin.mockResolvedValue(false);
    const res = await DELETE(req({ userId: "u2", courseId: "c1" }));
    expect(res.status).toBe(403);
    expect(mocks.service.from).not.toHaveBeenCalled();
  });

  it("returns 404 and writes NO audit row when no active row is revoked", async () => {
    admin();
    mocks.service.from.mockImplementation((table: string) =>
      table === "user_entitlements" ? revokeChain([]) : { insert: async () => ({ error: null }) },
    );
    const res = await DELETE(req({ userId: "u2", courseId: "c1" }));
    expect(res.status).toBe(404);
    expect(mocks.service.from).not.toHaveBeenCalledWith("admin_audit_log");
  });

  it("revokes and writes an entitlement.revoke audit row when an unpaid row matched", async () => {
    admin();
    const auditInserts: unknown[] = [];
    const eqCalls: [string, unknown][] = [];
    const isCalls: [string, unknown][] = [];
    mocks.service.from.mockImplementation((table: string) =>
      table === "user_entitlements"
        ? revokeChain(
            [{ user_id: "u2", source: "one-time", order_id: null }],
            [{ user_id: "u2", source: "one-time" }],
            eqCalls,
            isCalls,
          )
        : {
            insert: async (row: unknown) => {
              auditInserts.push(row);
              return { error: null };
            },
          },
    );
    const res = await DELETE(req({ userId: "u2", courseId: "c1" }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.revoked).toBe(true);
    expect(eqCalls).toContainEqual(["user_id", "u2"]);
    expect(eqCalls).toContainEqual(["course_id", "c1"]);
    expect(isCalls).toContainEqual(["order_id", null]);
    expect(mocks.service.from).toHaveBeenCalledWith("admin_audit_log");
    expect(auditInserts).toHaveLength(1);
    expect(auditInserts[0]).toMatchObject({ action: "entitlement.revoke" });
  });

  it("409s a paid order-backed entitlement unless allowPaidRevoke is explicitly true (SEC-18)", async () => {
    admin();
    const chain = revokeChain([{ user_id: "u2", source: "one-time", order_id: "ord-123" }]);
    const updateSpy = vi.spyOn(chain, "update");
    mocks.service.from.mockImplementation((table: string) =>
      table === "user_entitlements" ? chain : { insert: async () => ({ error: null }) },
    );

    const blocked = await DELETE(req({ userId: "u2", courseId: "c1" }));
    expect(blocked.status).toBe(409);
    expect(updateSpy).not.toHaveBeenCalled();
    expect(mocks.service.from).not.toHaveBeenCalledWith("admin_audit_log");

    const auditInserts: unknown[] = [];
    const isCalls: [string, unknown][] = [];
    mocks.service.from.mockImplementation((table: string) =>
      table === "user_entitlements"
        ? revokeChain(
            [{ user_id: "u2", source: "bundle", order_id: "ord-123" }],
            [{ user_id: "u2", source: "bundle" }],
            [],
            isCalls,
          )
        : {
            insert: async (row: unknown) => {
              auditInserts.push(row);
              return { error: null };
            },
          },
    );

    const override = await DELETE(
      req({ userId: "u2", courseId: "c1", allowPaidRevoke: true, note: "manual fix" }),
    );
    expect(override.status).toBe(200);
    expect(isCalls).not.toContainEqual(["order_id", null]);
    expect(auditInserts[0]).toMatchObject({
      action: "entitlement.revoke",
      details: {
        note: "manual fix",
        sources: ["bundle"],
        allow_paid_revoke: true,
      },
    });
  });
});
