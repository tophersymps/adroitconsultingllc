// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getUser: vi.fn(),
    getEmailSubscription: vi.fn(),
    setEmailSubscription: vi.fn(),
    checkOrigin: vi.fn(),
    checkRateLimit: vi.fn(),
    getClientIp: vi.fn(),
  },
}));

vi.mock("@/lib/db/server", () => ({
  getSupabaseServerClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));

vi.mock("@/lib/db/service", () => ({
  getEmailSubscription: mocks.getEmailSubscription,
  setEmailSubscription: mocks.setEmailSubscription,
}));

vi.mock("@/lib/api-security", () => ({
  checkOrigin: mocks.checkOrigin,
  checkRateLimit: mocks.checkRateLimit,
  getClientIp: mocks.getClientIp,
}));

import { GET, PATCH } from "./route";

const USER_ID = "11111111-1111-4111-8111-111111111111";

describe("GET /api/email/subscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getClientIp.mockReturnValue("127.0.0.1");
    mocks.checkRateLimit.mockReturnValue(true);
    mocks.checkOrigin.mockReturnValue(null);
  });

  it("returns 429 when rate limited", async () => {
    mocks.checkRateLimit.mockReturnValue(false);
    const req = new NextRequest("https://adroit.io/api/email/subscription");
    const res = await GET(req);
    expect(res.status).toBe(429);
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const req = new NextRequest("https://adroit.io/api/email/subscription");
    const res = await GET(req);
    expect(res.status).toBe(401);
    expect(mocks.getEmailSubscription).not.toHaveBeenCalled();
  });

  it("returns false by default when user has no subscription row", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
    mocks.getEmailSubscription.mockResolvedValue({ data: null, error: null });

    const req = new NextRequest("https://adroit.io/api/email/subscription");
    const res = await GET(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ emailNewPosts: false });
  });

  it("returns persisted opt-in state without exposing unsubscribe_token", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
    mocks.getEmailSubscription.mockResolvedValue({
      data: {
        user_id: USER_ID,
        email_new_posts: true,
        unsubscribe_token: "secret-token",
        updated_at: "2026-12-04T20:00:00Z",
      },
      error: null,
    });

    const req = new NextRequest("https://adroit.io/api/email/subscription");
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ emailNewPosts: true });
    expect("unsubscribe_token" in body).toBe(false);
  });

  it("returns 500 when loading subscription fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
    mocks.getEmailSubscription.mockResolvedValue({
      data: null,
      error: new Error("db error"),
    });

    const req = new NextRequest("https://adroit.io/api/email/subscription");
    const res = await GET(req);
    expect(res.status).toBe(500);
  });
});

describe("PATCH /api/email/subscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getClientIp.mockReturnValue("127.0.0.1");
    mocks.checkRateLimit.mockReturnValue(true);
    mocks.checkOrigin.mockReturnValue(null);
  });

  it("returns 403 on bad origin", async () => {
    mocks.checkOrigin.mockReturnValue("Forbidden origin");
    const req = new NextRequest("https://adroit.io/api/email/subscription", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailNewPosts: true }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(403);
    expect(mocks.getUser).not.toHaveBeenCalled();
  });

  it("returns 429 when rate limited", async () => {
    mocks.checkRateLimit.mockReturnValue(false);
    const req = new NextRequest("https://adroit.io/api/email/subscription", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailNewPosts: true }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(429);
  });

  it("returns 401 when unauthenticated", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const req = new NextRequest("https://adroit.io/api/email/subscription", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailNewPosts: true }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(401);
  });

  it("returns 400 when emailNewPosts is missing or non-boolean", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
    const req = new NextRequest("https://adroit.io/api/email/subscription", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailNewPosts: "yes" }),
    });

    const res = await PATCH(req);
    expect(res.status).toBe(400);
    expect(mocks.setEmailSubscription).not.toHaveBeenCalled();
  });

  it("updates preference via setEmailSubscription and returns confirmed state", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
    mocks.setEmailSubscription
      .mockResolvedValueOnce({
        data: {
          user_id: USER_ID,
          email_new_posts: true,
          unsubscribe_token: "secret",
          updated_at: "2026-12-04T20:00:00Z",
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          user_id: USER_ID,
          email_new_posts: false,
          unsubscribe_token: "secret",
          updated_at: "2026-12-04T20:01:00Z",
        },
        error: null,
      });

    const onReq = new NextRequest("https://adroit.io/api/email/subscription", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailNewPosts: true }),
    });
    const onRes = await PATCH(onReq);
    expect(onRes.status).toBe(200);
    await expect(onRes.json()).resolves.toEqual({ emailNewPosts: true });
    expect(mocks.setEmailSubscription).toHaveBeenNthCalledWith(1, USER_ID, true);

    const offReq = new NextRequest("https://adroit.io/api/email/subscription", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailNewPosts: false }),
    });
    const offRes = await PATCH(offReq);
    expect(offRes.status).toBe(200);
    await expect(offRes.json()).resolves.toEqual({ emailNewPosts: false });
    expect(mocks.setEmailSubscription).toHaveBeenNthCalledWith(2, USER_ID, false);
  });

  it("returns 500 when updating subscription fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.getUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
    mocks.setEmailSubscription.mockResolvedValue({
      data: null,
      error: new Error("write failed"),
    });

    const req = new NextRequest("https://adroit.io/api/email/subscription", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ emailNewPosts: true }),
    });
    const res = await PATCH(req);
    expect(res.status).toBe(500);
  });
});
