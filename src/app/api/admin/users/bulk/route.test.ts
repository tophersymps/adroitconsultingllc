/**
 * route.test.ts — tests for POST /api/admin/users/bulk
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => {
  const getAccessUserId = vi.fn();
  const isAdmin = vi.fn();
  const setUserFrozenState = vi.fn();
  const revokeUserSessions = vi.fn();
  const getAdminUserDetail = vi.fn();
  const softDeleteAuthUser = vi.fn();
  const hardDeleteAuthUser = vi.fn();
  const requestPasswordReset = vi.fn();
  const authUserIdsExist = vi.fn();
  const getUserAccountBlockState = vi.fn();
  const countActiveAdmins = vi.fn();
  const service = { from: vi.fn() };
  return {
    mocks: {
      getAccessUserId,
      isAdmin,
      setUserFrozenState,
      revokeUserSessions,
      getAdminUserDetail,
      softDeleteAuthUser,
      hardDeleteAuthUser,
      requestPasswordReset,
      authUserIdsExist,
      getUserAccountBlockState,
      countActiveAdmins,
      service,
    },
  };
});

vi.mock("@/lib/access", () => ({
  accessSeam: { isAdmin: mocks.isAdmin },
  getAccessUserId: mocks.getAccessUserId,
}));

vi.mock("@/lib/db/server", () => ({
  getSupabaseServerClient: async () => mocks.service,
}));

vi.mock("@/lib/auth/users", () => ({
  setUserFrozenState: mocks.setUserFrozenState,
  revokeUserSessions: mocks.revokeUserSessions,
  getAdminUserDetail: mocks.getAdminUserDetail,
  softDeleteAuthUser: mocks.softDeleteAuthUser,
  hardDeleteAuthUser: mocks.hardDeleteAuthUser,
  authUserIdsExist: mocks.authUserIdsExist,
  getUserAccountBlockState: mocks.getUserAccountBlockState,
  countActiveAdmins: mocks.countActiveAdmins,
}));

vi.mock("@/lib/auth/server", () => ({
  getAuthServer: () => ({
    requestPasswordReset: mocks.requestPasswordReset,
  }),
}));

import { POST as postBulk } from "./route";

const ADMIN_ID = "3f2b8c1e-9d4a-4f7b-8c2d-1a6e5b9f0c3d";
const USER1 = "7a1d0c3b-5e2f-4a8b-9c6d-0f1e2a3b4c5d";
const USER2 = "8b2e1d4c-6f3a-5b9c-0d7e-1f2a3b4c5d6e";

function admin() {
  mocks.getAccessUserId.mockResolvedValue(ADMIN_ID);
  mocks.isAdmin.mockResolvedValue(true);
}

function req(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/admin/users/bulk", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/admin/users/bulk", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.authUserIdsExist.mockImplementation(async (ids: string[]) => new Set(ids));
    mocks.getUserAccountBlockState.mockResolvedValue({
      blocked: false,
      reason: null,
      frozenReason: null,
    });
    mocks.countActiveAdmins.mockResolvedValue(2);
    mocks.service.from.mockReturnValue({
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      upsert: vi.fn().mockResolvedValue({ error: null }),
      insert: vi.fn().mockResolvedValue({ error: null }),
      in: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { id: "test-course", role: "member" }, error: null }),
      then: (fn: (v: unknown) => unknown) =>
        Promise.resolve(fn({ data: [], count: 2, error: null })),
    });
  });

  it("returns 403 when caller is not an admin", async () => {
    mocks.getAccessUserId.mockResolvedValue(USER1);
    mocks.isAdmin.mockResolvedValue(false);

    const res = await postBulk(req({ userIds: [USER2], action: "freeze" }));
    expect(res.status).toBe(403);
  });

  it("validates userIds array", async () => {
    admin();
    const res = await postBulk(req({ userIds: [], action: "freeze" }));
    expect(res.status).toBe(400);
  });

  it("freezes users but protects the admin from self-freeze", async () => {
    admin();
    mocks.setUserFrozenState.mockResolvedValue(true);
    mocks.revokeUserSessions.mockResolvedValue(1);

    const res = await postBulk(
      req({
        userIds: [USER1, ADMIN_ID],
        action: "freeze",
        reason: "Test batch",
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.total).toBe(2);
    expect(json.succeeded).toBe(1);
    expect(json.skipped).toBe(1);
    expect(mocks.setUserFrozenState).toHaveBeenCalledWith(USER1, {
      frozen: true,
      reason: "Test batch",
    });
    expect(mocks.revokeUserSessions).not.toHaveBeenCalled();
  });

  it("decrements active admin count across a batch so the last remaining admin cannot be frozen", async () => {
    admin();
    const OTHER_ADMIN = "9c3f2e5d-7a4b-6c0d-1e8f-2a3b4c5d6e7f";
    mocks.service.from.mockImplementation((table: string) => {
      if (table === "user_roles") {
        return {
          select: (_cols: string, opts?: { head?: boolean }) => ({
            eq: (_col: string, val: string) =>
              opts?.head
                ? Promise.resolve({ data: [], count: 2, error: null })
                : {
                    maybeSingle: async () => ({
                      data: {
                        role: val === USER1 || val === OTHER_ADMIN ? "admin" : "member",
                      },
                      error: null,
                    }),
                  },
          }),
        };
      }
      return {
        insert: vi.fn().mockResolvedValue({ error: null }),
      };
    });
    mocks.countActiveAdmins.mockResolvedValue(2);
    mocks.setUserFrozenState.mockResolvedValue({ frozenAt: "2026-12-14T00:00:00Z" });

    const res = await postBulk(
      req({
        userIds: [USER1, OTHER_ADMIN],
        action: "freeze",
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.succeeded).toBe(1);
    expect(json.skipped).toBe(1);
    expect(json.errors).toEqual([
      { userId: OTHER_ADMIN, error: "Cannot freeze the last remaining admin" },
    ]);
    expect(mocks.setUserFrozenState).toHaveBeenCalledTimes(1);
    expect(mocks.setUserFrozenState).toHaveBeenCalledWith(USER1, {
      frozen: true,
      reason: null,
    });
  });

  it("sends password reset emails with redirectTo and skips frozen/tombstoned users", async () => {
    admin();
    mocks.getAdminUserDetail
      .mockResolvedValueOnce({ email: "user@example.com", status: "active" })
      .mockResolvedValueOnce({ email: "frozen@example.com", status: "frozen" });
    mocks.requestPasswordReset.mockResolvedValue({ error: null });

    const res = await postBulk(
      req({
        userIds: [USER1, USER2],
        action: "reset-password",
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.succeeded).toBe(1);
    expect(json.skipped).toBe(1);
    expect(mocks.requestPasswordReset).toHaveBeenCalledTimes(1);
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith({
      email: "user@example.com",
      redirectTo: "http://localhost:3000/reset-password",
    });
  });

  it("executes soft and hard deletes with self-lockout guard", async () => {
    admin();
    mocks.softDeleteAuthUser.mockResolvedValue({ id: USER1, email: "u1@example.com" });

    const res = await postBulk(
      req({
        userIds: [USER1, ADMIN_ID],
        action: "delete",
        mode: "soft",
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.succeeded).toBe(1);
    expect(json.skipped).toBe(1);
    expect(mocks.softDeleteAuthUser).toHaveBeenCalledWith(USER1);
  });

  it("bulk grants course entitlements using 3-column conflict key, granted_by, and sanitized errors", async () => {
    admin();
    const upsertSpy = vi.fn().mockResolvedValue({ error: null });
    mocks.service.from.mockImplementation((table: string) => {
      if (table === "courses") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { id: "course-123" }, error: null }),
            }),
          }),
        };
      }
      if (table === "user_entitlements") {
        return { upsert: upsertSpy };
      }
      return { insert: vi.fn().mockResolvedValue({ error: null }) };
    });

    const res = await postBulk(
      req({
        userIds: [USER1, USER2],
        action: "grant-course",
        courseId: "course-123",
        source: "one-time",
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.succeeded).toBe(2);
    expect(upsertSpy).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          user_id: USER1,
          course_id: "course-123",
          source: "one-time",
          granted_by: ADMIN_ID,
          revoked_at: null,
        }),
      ]),
      { onConflict: "user_id, course_id, source" },
    );

    const badSourceRes = await postBulk(
      req({
        userIds: [USER1],
        action: "grant-course",
        courseId: "course-123",
        source: "bogus",
      }),
    );
    expect(badSourceRes.status).toBe(400);

    upsertSpy.mockResolvedValueOnce({ error: { message: "secret constraint xyz" } });
    const dbErrRes = await postBulk(
      req({
        userIds: [USER1],
        action: "grant-course",
        courseId: "course-123",
      }),
    );
    expect(dbErrRes.status).toBe(500);
    const errJson = await dbErrRes.json();
    expect(errJson.error).toBe("Bulk grant failed");
  });

  it("soft-revokes course entitlements on revoke-course instead of hard-deleting", async () => {
    admin();
    const deleteSpy = vi.fn();
    const isCalls: [string, unknown][] = [];
    const updateSpy = vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({
        in: vi.fn().mockReturnValue({
          is: vi.fn().mockImplementation((col: string, val: unknown) => {
            isCalls.push([col, val]);
            return {
              is: vi.fn().mockImplementation((c2: string, v2: unknown) => {
                isCalls.push([c2, v2]);
                return {
                  select: vi.fn().mockResolvedValue({
                    data: [{ user_id: USER1 }, { user_id: USER2 }],
                    error: null,
                  }),
                };
              }),
            };
          }),
        }),
      }),
    });
    mocks.service.from.mockImplementation((table: string) => {
      if (table === "user_entitlements") {
        return { update: updateSpy, delete: deleteSpy };
      }
      return { insert: vi.fn().mockResolvedValue({ error: null }) };
    });

    const res = await postBulk(
      req({
        userIds: [USER1, USER2],
        action: "revoke-course",
        courseId: "course-123",
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.succeeded).toBe(2);
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(updateSpy).toHaveBeenCalledWith({
      revoked_at: expect.any(String),
    });
    expect(isCalls).toEqual([
      ["revoked_at", null],
      ["order_id", null],
    ]);
  });
});
