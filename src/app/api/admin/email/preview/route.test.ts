// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    requireAdminApi: vi.fn(),
    checkOrigin: vi.fn(),
    checkRateLimit: vi.fn(),
    getClientIp: vi.fn(),
    getUser: vi.fn(),
    selectRecentPublishedPosts: vi.fn(),
    sendWeeklyDigestEmail: vi.fn(),
  },
}));

vi.mock("@/lib/admin", () => ({
  requireAdminApi: mocks.requireAdminApi,
}));

vi.mock("@/lib/api-security", () => ({
  checkOrigin: mocks.checkOrigin,
  checkRateLimit: mocks.checkRateLimit,
  getClientIp: mocks.getClientIp,
}));

vi.mock("@/lib/db/server", () => ({
  getSupabaseServerClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));

vi.mock("@/lib/post-notifications", () => ({
  selectRecentPublishedPosts: mocks.selectRecentPublishedPosts,
  sendWeeklyDigestEmail: mocks.sendWeeklyDigestEmail,
}));

vi.mock("@/data/posts", () => ({
  posts: [],
}));

import { POST } from "./route";

describe("POST /api/admin/email/preview", () => {
  const originalKey = process.env.RESEND_API_KEY;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.RESEND_API_KEY = "re_test_key";
    mocks.requireAdminApi.mockResolvedValue({ ok: true, userId: "admin-1" });
    mocks.checkOrigin.mockReturnValue(null);
    mocks.checkRateLimit.mockReturnValue(true);
    mocks.getClientIp.mockReturnValue("127.0.0.1");
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "admin-1", email: "admin@adroit.io" } },
    });
    mocks.selectRecentPublishedPosts.mockReturnValue([
      { slug: "post-1", title: "Post 1", excerpt: "Excerpt" },
    ]);
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
  });

  it("rejects non-admin callers with 403 before origin or Resend checks", async () => {
    mocks.requireAdminApi.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });
    const req = new NextRequest("https://adroit.io/api/admin/email/preview", {
      method: "POST",
    });
    const res = await POST(req);
    expect(res.status).toBe(403);
    expect(mocks.sendWeeklyDigestEmail).not.toHaveBeenCalled();
  });

  it("rejects bad origins with 403 and rate-limited callers with 429", async () => {
    mocks.checkOrigin.mockReturnValue("Forbidden origin");
    const badOriginReq = new NextRequest("https://adroit.io/api/admin/email/preview", {
      method: "POST",
    });
    expect((await POST(badOriginReq)).status).toBe(403);

    mocks.checkOrigin.mockReturnValue(null);
    mocks.checkRateLimit.mockReturnValue(false);
    const rateReq = new NextRequest("https://adroit.io/api/admin/email/preview", {
      method: "POST",
    });
    expect((await POST(rateReq)).status).toBe(429);
  });

  it("rejects invalid recipient emails with 400 and missing RESEND_API_KEY with 503", async () => {
    const badEmailReq = new NextRequest("https://adroit.io/api/admin/email/preview", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ to: "not-an-email" }),
    });
    expect((await POST(badEmailReq)).status).toBe(400);

    delete process.env.RESEND_API_KEY;
    const noKeyReq = new NextRequest("https://adroit.io/api/admin/email/preview", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });
    expect((await POST(noKeyReq)).status).toBe(503);
  });

  it("sends [Preview] digest to the admin's account email by default", async () => {
    mocks.sendWeeklyDigestEmail.mockResolvedValue({
      sent: true,
      resendId: "re_preview_123",
    });

    const req = new NextRequest("https://adroit.io/api/admin/email/preview", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ days: 14 }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      to: "admin@adroit.io",
      postsCount: 1,
      resendId: "re_preview_123",
    });
    expect(mocks.sendWeeklyDigestEmail).toHaveBeenCalledWith({
      posts: [{ slug: "post-1", title: "Post 1", excerpt: "Excerpt" }],
      to: "admin@adroit.io",
      unsubscribeToken: "preview-token",
      subjectPrefix: "[Preview]",
    });
  });
});
