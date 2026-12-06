// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    requireAdminApi: vi.fn(),
    getEmailDigestAdminSummary: vi.fn(),
    listDigestRecipientsForPosts: vi.fn(),
    selectRecentPublishedPosts: vi.fn(),
  },
}));

vi.mock("@/lib/admin", () => ({
  requireAdminApi: mocks.requireAdminApi,
}));

vi.mock("@/lib/db/service", () => ({
  getEmailDigestAdminSummary: mocks.getEmailDigestAdminSummary,
  listDigestRecipientsForPosts: mocks.listDigestRecipientsForPosts,
}));

vi.mock("@/lib/post-notifications", () => ({
  selectRecentPublishedPosts: mocks.selectRecentPublishedPosts,
}));

vi.mock("@/data/posts", () => ({
  posts: [],
}));

import { GET } from "./route";

describe("GET /api/admin/email/digest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects non-admin callers with 403 before touching the DB", async () => {
    mocks.requireAdminApi.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    });

    const res = await GET();
    expect(res.status).toBe(403);
    expect(mocks.getEmailDigestAdminSummary).not.toHaveBeenCalled();
  });

  it("returns summary metrics and upcoming queued posts for admins", async () => {
    mocks.requireAdminApi.mockResolvedValue({ ok: true, userId: "admin-1" });
    mocks.getEmailDigestAdminSummary.mockResolvedValue({
      data: {
        activeSubscribers: 2,
        verifiedActiveSubscribers: 2,
        totalDeliveries: 6,
        subscribers: [],
        recentDeliveries: [],
      },
      error: null,
    });
    mocks.listDigestRecipientsForPosts.mockResolvedValue({
      data: [{ user_id: "u1" }],
      error: null,
    });
    mocks.selectRecentPublishedPosts.mockReturnValue([
      {
        slug: "ai-strategy-2026",
        title: "Why Every Business Needs an AI Strategy",
        category: "AI & Consulting",
        date: "December 04, 2026",
        readTime: "8 min read",
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      data: {
        activeSubscribers: 2,
        verifiedActiveSubscribers: 2,
        totalDeliveries: 6,
        subscribers: [],
        recentDeliveries: [],
        eligibleRecipientsCount: 1,
        upcomingPosts: [
          {
            slug: "ai-strategy-2026",
            title: "Why Every Business Needs an AI Strategy",
            category: "AI & Consulting",
            date: "December 04, 2026",
            readTime: "8 min read",
          },
        ],
      },
    });
    expect(mocks.listDigestRecipientsForPosts).toHaveBeenCalledWith([
      "ai-strategy-2026",
    ]);
  });

  it("returns 500 when summary query fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.requireAdminApi.mockResolvedValue({ ok: true, userId: "admin-1" });
    mocks.getEmailDigestAdminSummary.mockResolvedValue({
      data: null,
      error: new Error("db unavailable"),
    });

    const res = await GET();
    expect(res.status).toBe(500);
  });
});
