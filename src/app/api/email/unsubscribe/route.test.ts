// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    unsubscribeByToken: vi.fn(),
    checkRateLimit: vi.fn(),
    getClientIp: vi.fn(),
  },
}));

vi.mock("@/lib/db/service", () => ({
  unsubscribeByToken: mocks.unsubscribeByToken,
}));

vi.mock("@/lib/api-security", () => ({
  checkRateLimit: mocks.checkRateLimit,
  getClientIp: mocks.getClientIp,
}));

import { POST } from "./route";

const VALID_TOKEN = "11111111-2222-3333-4444-555555555555";

describe("POST /api/email/unsubscribe", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getClientIp.mockReturnValue("127.0.0.1");
    mocks.checkRateLimit.mockReturnValue(true);
  });

  it("returns 429 when rate limited", async () => {
    mocks.checkRateLimit.mockReturnValue(false);
    const req = new NextRequest("https://adroit.io/api/email/unsubscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: VALID_TOKEN }),
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
    expect(mocks.unsubscribeByToken).not.toHaveBeenCalled();
  });

  it("returns 400 when token is missing in both query and body", async () => {
    const req = new NextRequest("https://adroit.io/api/email/unsubscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({}),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mocks.unsubscribeByToken).not.toHaveBeenCalled();
  });

  it("accepts JSON body token and returns idempotent 200", async () => {
    mocks.unsubscribeByToken.mockResolvedValue({
      unsubscribed: true,
      error: null,
    });

    const req = new NextRequest("https://adroit.io/api/email/unsubscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: VALID_TOKEN }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      status: "ok",
      unsubscribed: true,
    });
    expect(mocks.unsubscribeByToken).toHaveBeenCalledWith(VALID_TOKEN);
  });

  it("accepts RFC 8058 one-click POST with query token and form-urlencoded body", async () => {
    mocks.unsubscribeByToken.mockResolvedValue({
      unsubscribed: true,
      error: null,
    });

    const req = new NextRequest(
      `https://adroit.io/api/email/unsubscribe?token=${VALID_TOKEN}`,
      {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          origin: "https://mail.google.com",
        },
        body: "List-Unsubscribe=One-Click",
      },
    );

    const res = await POST(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      status: "ok",
      unsubscribed: true,
    });
    expect(mocks.unsubscribeByToken).toHaveBeenCalledWith(VALID_TOKEN);
  });

  it("returns 200 with unsubscribed: false for unknown token without leaking existence", async () => {
    mocks.unsubscribeByToken.mockResolvedValue({
      unsubscribed: false,
      error: null,
    });

    const req = new NextRequest("https://adroit.io/api/email/unsubscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: "not-a-valid-uuid" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      status: "ok",
      unsubscribed: false,
    });
  });

  it("returns 500 when the DB helper fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.unsubscribeByToken.mockResolvedValue({
      unsubscribed: false,
      error: new Error("connection lost"),
    });

    const req = new NextRequest("https://adroit.io/api/email/unsubscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token: VALID_TOKEN }),
    });

    const res = await POST(req);
    expect(res.status).toBe(500);
  });
});
