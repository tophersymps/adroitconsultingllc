import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { queryMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
}));

vi.mock("@neondatabase/serverless", () => ({
  neon: () => ({ query: queryMock }),
}));

import {
  getEmailDigestAdminSummary,
  getEmailSubscription,
  listDigestRecipientsForPosts,
  listSubscribedRecipientsForPost,
  recordPostEmailDeliveries,
  recordPostEmailDelivery,
  setEmailSubscription,
  unsubscribeByToken,
} from "./service";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const TOKEN = "22222222-2222-4222-8222-222222222222";

describe("email subscription helpers in db/service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DATABASE_URL = "postgres://user:pass@localhost/db";
  });

  afterEach(() => {
    delete process.env.DATABASE_URL;
  });

  it("reads a user subscription row or returns null when absent", async () => {
    queryMock.mockResolvedValueOnce([]);
    const empty = await getEmailSubscription(USER_ID);
    expect(empty).toEqual({ data: null, error: null });

    const row = {
      user_id: USER_ID,
      email_new_posts: true,
      unsubscribe_token: TOKEN,
      updated_at: "2026-12-04T20:00:00Z",
    };
    queryMock.mockResolvedValueOnce([row]);
    const found = await getEmailSubscription(USER_ID);
    expect(found).toEqual({ data: row, error: null });
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining("FROM public.email_subscriptions"),
      [USER_ID],
    );
  });

  it("upserts email_new_posts preference atomically", async () => {
    const row = {
      user_id: USER_ID,
      email_new_posts: true,
      unsubscribe_token: TOKEN,
      updated_at: "2026-12-04T20:00:00Z",
    };
    queryMock.mockResolvedValueOnce([row]);
    const res = await setEmailSubscription(USER_ID, true);
    expect(res).toEqual({ data: row, error: null });
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT (user_id) DO UPDATE"),
      [USER_ID, true],
    );
  });

  it("rejects malformed unsubscribe tokens without querying SQL and handles valid tokens", async () => {
    const invalid = await unsubscribeByToken("not-a-uuid");
    expect(invalid).toEqual({ unsubscribed: false, error: null });
    expect(queryMock).not.toHaveBeenCalled();

    queryMock.mockResolvedValueOnce([{ user_id: USER_ID }]);
    const ok = await unsubscribeByToken(` ${TOKEN} `);
    expect(ok).toEqual({ unsubscribed: true, error: null });
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining("SET email_new_posts = false"),
      [TOKEN],
    );

    queryMock.mockResolvedValueOnce([]);
    const unknown = await unsubscribeByToken(TOKEN);
    expect(unknown).toEqual({ unsubscribed: false, error: null });
  });

  it("lists verified non-deleted/non-frozen recipients excluding prior deliveries", async () => {
    const recipients = [
      {
        user_id: USER_ID,
        email: "reader@example.com",
        name: "Reader",
        unsubscribe_token: TOKEN,
      },
    ];
    queryMock.mockResolvedValueOnce(recipients);
    const res = await listSubscribedRecipientsForPost("sample-post");
    expect(res).toEqual({ data: recipients, error: null });
    const [sqlText, params] = queryMock.mock.calls[0] as [string, unknown[]];
    expect(sqlText).toContain("u.emailverified = true");
    expect(sqlText).toContain("u.deleted_at IS NULL");
    expect(sqlText).toContain("u.frozen_at IS NULL");
    expect(sqlText).toContain("NOT EXISTS");
    expect(params).toEqual(["sample-post"]);
  });

  it("records post email deliveries idempotently and returns query errors cleanly", async () => {
    queryMock.mockResolvedValueOnce([]);
    const ok = await recordPostEmailDelivery({
      post_slug: "sample-post",
      user_id: USER_ID,
      resend_id: "re_123",
    });
    expect(ok).toEqual({ error: null });
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT (post_slug, user_id) DO NOTHING"),
      ["sample-post", USER_ID, "re_123"],
    );

    const boom = new Error("connection lost");
    queryMock.mockRejectedValueOnce(boom);
    const fail = await recordPostEmailDelivery({
      post_slug: "sample-post",
      user_id: USER_ID,
    });
    expect(fail).toEqual({ error: boom });
  });

  it("lists digest recipients with unsent slugs preserving order and skips empty slug lists", async () => {
    const empty = await listDigestRecipientsForPosts([]);
    expect(empty).toEqual({ data: [], error: null });
    expect(queryMock).not.toHaveBeenCalled();

    const digestRows = [
      {
        user_id: USER_ID,
        email: "reader@example.com",
        name: "Reader",
        unsubscribe_token: TOKEN,
        unsent_slugs: ["post-2", "post-1"],
      },
    ];
    queryMock.mockResolvedValueOnce(digestRows);

    const res = await listDigestRecipientsForPosts(["post-2", "post-1"]);
    expect(res).toEqual({ data: digestRows, error: null });
    const [sqlText, params] = queryMock.mock.calls[0] as [string, unknown[]];
    expect(sqlText).toContain("WITH ORDINALITY");
    expect(sqlText).toContain("u.emailverified = true");
    expect(sqlText).toContain("u.deleted_at IS NULL");
    expect(sqlText).toContain("u.frozen_at IS NULL");
    expect(params).toEqual([["post-2", "post-1"]]);
  });

  it("batch-records digest deliveries with unnest and handles empty or error cases", async () => {
    const empty = await recordPostEmailDeliveries([]);
    expect(empty).toEqual({ error: null });
    expect(queryMock).not.toHaveBeenCalled();

    queryMock.mockResolvedValueOnce([]);
    const ok = await recordPostEmailDeliveries([
      { post_slug: "post-1", user_id: USER_ID, resend_id: "re_1" },
      { post_slug: "post-2", user_id: USER_ID, resend_id: "re_1" },
    ]);
    expect(ok).toEqual({ error: null });
    expect(queryMock).toHaveBeenCalledWith(
      expect.stringContaining("ON CONFLICT (post_slug, user_id) DO NOTHING"),
      [
        ["post-1", "post-2"],
        [USER_ID, USER_ID],
        ["re_1", "re_1"],
      ],
    );

    const boom = new Error("batch insert failed");
    queryMock.mockRejectedValueOnce(boom);
    const fail = await recordPostEmailDeliveries([
      { post_slug: "post-1", user_id: USER_ID },
    ]);
    expect(fail).toEqual({ error: boom });
  });

  it("aggregates subscriber counts and delivery history for the admin dashboard", async () => {
    queryMock
      .mockResolvedValueOnce([
        { active_subscribers: 4, verified_active_subscribers: 3 },
      ])
      .mockResolvedValueOnce([
        {
          user_id: USER_ID,
          email: "reader@example.com",
          name: "Reader",
          email_verified: true,
          updated_at: "2026-12-05T12:00:00Z",
        },
      ])
      .mockResolvedValueOnce([{ total_deliveries: 9 }])
      .mockResolvedValueOnce([
        {
          post_slug: "ai-strategy-2026",
          recipient_count: 3,
          last_sent_at: "2026-12-05T14:00:00Z",
        },
      ]);

    const res = await getEmailDigestAdminSummary();
    expect(res.error).toBeNull();
    expect(res.data).toEqual({
      activeSubscribers: 4,
      verifiedActiveSubscribers: 3,
      totalDeliveries: 9,
      subscribers: [
        {
          user_id: USER_ID,
          email: "reader@example.com",
          name: "Reader",
          email_verified: true,
          updated_at: "2026-12-05T12:00:00Z",
        },
      ],
      recentDeliveries: [
        {
          post_slug: "ai-strategy-2026",
          recipient_count: 3,
          last_sent_at: "2026-12-05T14:00:00Z",
        },
      ],
    });
  });
});
