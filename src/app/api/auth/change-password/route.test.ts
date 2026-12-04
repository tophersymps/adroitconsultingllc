import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => {
  const getSession = vi.fn();
  const changePassword = vi.fn();
  const isAuthConfigured = vi.fn();
  const checkRateLimit = vi.fn();
  const getClientIp = vi.fn();
  const checkOrigin = vi.fn();
  return {
    mocks: {
      getSession,
      changePassword,
      isAuthConfigured,
      checkRateLimit,
      getClientIp,
      checkOrigin,
    },
  };
});

vi.mock("@/lib/auth/server", () => ({
  getAuthServer: () => ({
    getSession: mocks.getSession,
    changePassword: mocks.changePassword,
  }),
  isAuthConfigured: mocks.isAuthConfigured,
}));

vi.mock("@/lib/api-security", () => ({
  checkRateLimit: mocks.checkRateLimit,
  getClientIp: mocks.getClientIp,
  checkOrigin: mocks.checkOrigin,
}));

import { POST } from "./route";

function req(body: unknown, origin?: string): NextRequest {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-forwarded-for": "10.0.0.1",
  };
  if (origin) headers["origin"] = origin;
  return new NextRequest("http://localhost:3000/api/auth/change-password", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.isAuthConfigured.mockReturnValue(true);
  mocks.checkOrigin.mockReturnValue(null);
  mocks.checkRateLimit.mockReturnValue(true);
  mocks.getClientIp.mockReturnValue("10.0.0.1");
  mocks.getSession.mockResolvedValue({
    data: { user: { id: "u1", email: "user@example.com" } },
  });
  mocks.changePassword.mockResolvedValue({ error: null });
});

describe("POST /api/auth/change-password", () => {
  it("rejects cross-origin requests with 403", async () => {
    mocks.checkOrigin.mockReturnValue("Invalid origin");
    const res = await POST(
      req({ currentPassword: "old-password", newPassword: "new-password" }, "https://evil.test"),
    );
    expect(res.status).toBe(403);
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });

  it("enforces rate limit with 429", async () => {
    mocks.checkRateLimit.mockReturnValue(false);
    const res = await POST(
      req({ currentPassword: "old-password", newPassword: "new-password" }),
    );
    expect(res.status).toBe(429);
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated requests with 401 without calling changePassword", async () => {
    mocks.getSession.mockResolvedValue({ data: null });
    const res = await POST(
      req({ currentPassword: "old-password", newPassword: "new-password" }),
    );
    expect(res.status).toBe(401);
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });

  it("validates missing, short, oversized, and unchanged passwords", async () => {
    const r1 = await POST(req({ currentPassword: "", newPassword: "new-password" }));
    expect(r1.status).toBe(400);

    const r2 = await POST(req({ currentPassword: "old-password", newPassword: "123" }));
    expect(r2.status).toBe(400);

    const r3 = await POST(
      req({ currentPassword: "old-password", newPassword: "a".repeat(129) }),
    );
    expect(r3.status).toBe(400);

    const r4 = await POST(
      req({ currentPassword: "same-password", newPassword: "same-password" }),
    );
    expect(r4.status).toBe(400);
    expect(mocks.changePassword).not.toHaveBeenCalled();
  });

  it("maps upstream INVALID_PASSWORD errors to a safe fixed message", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    mocks.changePassword.mockResolvedValue({
      error: { status: 400, code: "INVALID_PASSWORD", message: "raw secret details" },
    });

    const res = await POST(
      req({ currentPassword: "wrong-password", newPassword: "new-password" }),
    );
    expect(res.status).toBe(400);
    const body = (await res.json()) as { error: string };
    expect(body.error).toBe("Current password is incorrect.");
    expect(body.error).not.toContain("raw secret details");
  });

  it("calls changePassword and returns 200 ok on success", async () => {
    const res = await POST(
      req({
        currentPassword: "old-password",
        newPassword: "new-password-123",
      }),
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: string };
    expect(body.status).toBe("ok");
    expect(mocks.changePassword).toHaveBeenCalledWith({
      currentPassword: "old-password",
      newPassword: "new-password-123",
      revokeOtherSessions: true,
    });
  });
});
