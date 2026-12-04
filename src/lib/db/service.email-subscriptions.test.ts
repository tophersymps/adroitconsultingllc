import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { queryMock } = vi.hoisted(() => ({
  queryMock: vi.fn(),
}));

vi.mock("@neondatabase/serverless", () => ({
  neon: () => ({ query: queryMock }),
}));

import {
  getEmailSubscription,
  listSubscribedRecipientsForPost,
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
});
