// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    listDigestRecipientsForPosts: vi.fn(),
    recordPostEmailDeliveries: vi.fn(),
    selectRecentPublishedPosts: vi.fn(),
    sendWeeklyDigestEmail: vi.fn(),
  },
}));

vi.mock("@/data/posts", () => ({
  posts: [
    {
      slug: "post-a",
      title: "Post A",
      excerpt: "Excerpt A",
      date: "December 04, 2026",
      status: "published",
    },
    {
      slug: "post-b",
      title: "Post B",
      excerpt: "Excerpt B",
      date: "December 03, 2026",
      status: "published",
    },
  ],
}));

vi.mock("@/lib/db/service", () => ({
  listDigestRecipientsForPosts: mocks.listDigestRecipientsForPosts,
  recordPostEmailDeliveries: mocks.recordPostEmailDeliveries,
}));

vi.mock("@/lib/post-notifications", () => ({
  selectRecentPublishedPosts: mocks.selectRecentPublishedPosts,
  sendWeeklyDigestEmail: mocks.sendWeeklyDigestEmail,
}));

import { GET } from "./route";

const RECENT_POSTS = [
  {
    slug: "post-a",
    title: "Post A",
    excerpt: "Excerpt A",
    date: "December 04, 2026",
    status: "published",
  },
  {
    slug: "post-b",
    title: "Post B",
    excerpt: "Excerpt B",
    date: "December 03, 2026",
    status: "published",
  },
];

describe("GET /api/cron/weekly-digest", () => {
  const originalCronSecret = process.env.CRON_SECRET;
  const originalNeonBranch = process.env.NEON_BRANCH;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = "super-secret-cron-token";
    delete process.env.NEON_BRANCH;
    mocks.selectRecentPublishedPosts.mockReturnValue(RECENT_POSTS);
  });

  afterEach(() => {
    if (originalCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalCronSecret;
    if (originalNeonBranch === undefined) delete process.env.NEON_BRANCH;
    else process.env.NEON_BRANCH = originalNeonBranch;
  });

  it("returns 500 when CRON_SECRET is unset", async () => {
    delete process.env.CRON_SECRET;
    vi.spyOn(console, "error").mockImplementation(() => {});

    const req = new NextRequest("https://adroit.io/api/cron/weekly-digest", {
      headers: { authorization: "Bearer anything" },
    });
    const res = await GET(req);
    expect(res.status).toBe(500);
  });

  it("returns 401 when authorization header is missing or invalid", async () => {
    const missingReq = new NextRequest("https://adroit.io/api/cron/weekly-digest");
    const missingRes = await GET(missingReq);
    expect(missingRes.status).toBe(401);

    const wrongReq = new NextRequest("https://adroit.io/api/cron/weekly-digest", {
      headers: { authorization: "Bearer wrong-token" },
    });
    const wrongRes = await GET(wrongReq);
    expect(wrongRes.status).toBe(401);
  });

  it("refuses live broadcasts on dev-admin-ux unless dryRun is set", async () => {
    process.env.NEON_BRANCH = "dev-admin-ux";

    const liveReq = new NextRequest("https://adroit.io/api/cron/weekly-digest", {
      headers: { authorization: "Bearer super-secret-cron-token" },
    });
    const liveRes = await GET(liveReq);
    expect(liveRes.status).toBe(403);
    expect(mocks.listDigestRecipientsForPosts).not.toHaveBeenCalled();
  });

  it("supports dryRun=1 without sending emails or recording deliveries", async () => {
    process.env.NEON_BRANCH = "dev-admin-ux";
    mocks.listDigestRecipientsForPosts.mockResolvedValue({
      data: [
        {
          user_id: "u1",
          email: "reader@example.com",
          name: "Reader",
          unsubscribe_token: "tok-1",
          unsent_slugs: ["post-a", "post-b"],
        },
      ],
      error: null,
    });

    const req = new NextRequest(
      "https://adroit.io/api/cron/weekly-digest?dryRun=1",
      {
        headers: { authorization: "Bearer super-secret-cron-token" },
      },
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      status: "ok",
      dryRun: true,
      postsCount: 2,
      postSlugs: ["post-a", "post-b"],
      recipientsCount: 1,
      sent: 0,
      failed: 0,
    });
    expect(mocks.sendWeeklyDigestEmail).not.toHaveBeenCalled();
    expect(mocks.recordPostEmailDeliveries).not.toHaveBeenCalled();
  });

  it("sends digest emails for unsent posts and records batch deliveries on success", async () => {
    mocks.listDigestRecipientsForPosts.mockResolvedValue({
      data: [
        {
          user_id: "u1",
          email: "one@example.com",
          name: "One",
          unsubscribe_token: "tok-1",
          unsent_slugs: ["post-a", "post-b"],
        },
        {
          user_id: "u2",
          email: "two@example.com",
          name: null,
          unsubscribe_token: "tok-2",
          unsent_slugs: ["post-b"],
        },
      ],
      error: null,
    });
    mocks.sendWeeklyDigestEmail
      .mockResolvedValueOnce({ sent: true, resendId: "re_1" })
      .mockResolvedValueOnce({ sent: false, resendId: null, error: "429" });
    mocks.recordPostEmailDeliveries.mockResolvedValue({ error: null });

    const req = new NextRequest("https://adroit.io/api/cron/weekly-digest", {
      headers: { authorization: "Bearer super-secret-cron-token" },
    });
    const res = await GET(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      status: "ok",
      dryRun: false,
      postsCount: 2,
      recipientsCount: 2,
      sent: 1,
      failed: 1,
    });

    expect(mocks.sendWeeklyDigestEmail).toHaveBeenNthCalledWith(1, {
      posts: RECENT_POSTS,
      to: "one@example.com",
      recipientName: "One",
      unsubscribeToken: "tok-1",
    });
    expect(mocks.sendWeeklyDigestEmail).toHaveBeenNthCalledWith(2, {
      posts: [RECENT_POSTS[1]],
      to: "two@example.com",
      recipientName: null,
      unsubscribeToken: "tok-2",
    });
    expect(mocks.recordPostEmailDeliveries).toHaveBeenCalledTimes(1);
    expect(mocks.recordPostEmailDeliveries).toHaveBeenCalledWith([
      { post_slug: "post-a", user_id: "u1", resend_id: "re_1" },
      { post_slug: "post-b", user_id: "u1", resend_id: "re_1" },
    ]);
  });
});
