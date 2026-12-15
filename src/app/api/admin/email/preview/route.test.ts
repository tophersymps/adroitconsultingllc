// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest, NextResponse } from "next/server";

  const mocks = vi.hoisted(() => ({
    requireAdminApi: vi.fn(),
    writeAuditLog: vi.fn(),
    checkOrigin: vi.fn(),
    checkRateLimit: vi.fn(),
    getClientIp: vi.fn(),
    getUser: vi.fn(),
    selectRecentPublishedPosts: vi.fn(),
    sendWeeklyDigestEmail: vi.fn(),
    buildWeeklyDigestSubject: vi.fn(),
    buildWeeklyDigestHtml: vi.fn(),
  }));

vi.mock("@/lib/admin", () => ({
  requireAdminApi: mocks.requireAdminApi,
  writeAuditLog: mocks.writeAuditLog,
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
  buildWeeklyDigestSubject: mocks.buildWeeklyDigestSubject,
  buildWeeklyDigestHtml: mocks.buildWeeklyDigestHtml,
}));

vi.mock("@/data/posts", () => ({
  posts: [],
}));

import { GET, POST } from "./route";

describe("GET /api/admin/email/preview", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminApi.mockResolvedValue({ ok: true, userId: "admin-1" });
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "admin-1", email: "admin@adroit.io", user_metadata: { name: "Ada" } } },
    });
    mocks.selectRecentPublishedPosts.mockReturnValue([
      { slug: "post-1", title: "Post 1", excerpt: "Excerpt" },
    ]);
    mocks.buildWeeklyDigestSubject.mockReturnValue("Adroit Field Notes Weekly: Post 1");
    mocks.buildWeeklyDigestHtml.mockReturnValue("<!DOCTYPE html><html>preview</html>");
  });

  it("rejects non-admin callers with 403", async () => {
    mocks.requireAdminApi.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });
    const req = new NextRequest("https://adroit.io/api/admin/email/preview?days=7");
    const res = await GET(req);
    expect(res.status).toBe(403);
  });

  it("returns empty preview metadata when no posts match window", async () => {
    mocks.selectRecentPublishedPosts.mockReturnValue([]);
    const req = new NextRequest("https://adroit.io/api/admin/email/preview?days=7");
    const res = await GET(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      postsCount: 0,
      subject: null,
      html: null,
    });
  });

  it("returns rendered subject and HTML without requiring RESEND_API_KEY, and forwards theme toggle", async () => {
    const req = new NextRequest("https://adroit.io/api/admin/email/preview?days=14");
    const res = await GET(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      postsCount: 1,
      subject: "[Preview] Adroit Field Notes Weekly: Post 1",
      html: "<!DOCTYPE html><html>preview</html>",
    });
    expect(mocks.buildWeeklyDigestHtml).toHaveBeenCalledWith(
      [{ slug: "post-1", title: "Post 1", excerpt: "Excerpt" }],
      "preview-token",
      { recipientName: "Ada", siteUrl: "https://adroit.io", previewTheme: "light" },
    );

    const darkReq = new NextRequest(
      "https://adroit.io/api/admin/email/preview?days=7&theme=dark&note=Monday%20focus",
    );
    const darkRes = await GET(darkReq);
    expect(darkRes.status).toBe(200);
    expect(mocks.buildWeeklyDigestHtml).toHaveBeenLastCalledWith(
      [{ slug: "post-1", title: "Post 1", excerpt: "Excerpt" }],
      "preview-token",
      {
        recipientName: "Ada",
        siteUrl: "https://adroit.io",
        previewTheme: "dark",
        editorNote: "Monday focus",
      },
    );
  });
});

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
      body: JSON.stringify({ days: 14, editorNote: "Welcome to issue 12" }),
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
      editorNote: "Welcome to issue 12",
    });
    expect(mocks.writeAuditLog).toHaveBeenCalledWith({
      actorUserId: "admin-1",
      action: "email.preview_send",
      targetType: "email",
      targetId: "admin@adroit.io",
      details: {
        days: 14,
        postsCount: 1,
        resendId: "re_preview_123",
        hasEditorNote: true,
      },
    });
  });
});
