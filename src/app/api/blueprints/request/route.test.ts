// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    checkOrigin: vi.fn(),
    checkRateLimit: vi.fn(),
    getClientIp: vi.fn(),
  },
}));

vi.mock("@/lib/api-security", () => ({
  checkOrigin: mocks.checkOrigin,
  checkRateLimit: mocks.checkRateLimit,
  getClientIp: mocks.getClientIp,
}));

import { POST } from "./route";

describe("POST /api/blueprints/request", () => {
  const originalKey = process.env.RESEND_API_KEY;
  const originalNotify = process.env.CONTACT_NOTIFICATION_TO;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.RESEND_API_KEY;
    delete process.env.CONTACT_NOTIFICATION_TO;
    mocks.checkOrigin.mockReturnValue(null);
    mocks.checkRateLimit.mockReturnValue(true);
    mocks.getClientIp.mockReturnValue("127.0.0.1");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    if (originalNotify === undefined) delete process.env.CONTACT_NOTIFICATION_TO;
    else process.env.CONTACT_NOTIFICATION_TO = originalNotify;
  });

  it("rejects forbidden origins with 403 and rate-limited IPs with 429", async () => {
    mocks.checkOrigin.mockReturnValue("Forbidden origin");
    const originRes = await POST(
      new NextRequest("https://adroit.io/api/blueprints/request", { method: "POST" }),
    );
    expect(originRes.status).toBe(403);

    mocks.checkOrigin.mockReturnValue(null);
    mocks.checkRateLimit.mockReturnValue(false);
    const rateRes = await POST(
      new NextRequest("https://adroit.io/api/blueprints/request", { method: "POST" }),
    );
    expect(rateRes.status).toBe(429);
  });

  it("rejects unknown blueprint slugs and invalid emails with 400", async () => {
    const badSlugRes = await POST(
      new NextRequest("https://adroit.io/api/blueprints/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ slug: "unknown-slug", email: "ada@acme.com" }),
      }),
    );
    expect(badSlugRes.status).toBe(400);

    const badEmailRes = await POST(
      new NextRequest("https://adroit.io/api/blueprints/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "salesforce-agentforce-readiness",
          email: "not-an-email",
        }),
      }),
    );
    expect(badEmailRes.status).toBe(400);
  });

  it("returns ok silently when honeypot field is populated", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    process.env.RESEND_API_KEY = "re_test_key";

    const res = await POST(
      new NextRequest("https://adroit.io/api/blueprints/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "salesforce-agentforce-readiness",
          email: "bot@spam.example",
          website: "https://spam.example",
        }),
      }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      emailed: false,
      downloadUrl: "/resources/adroit-salesforce-agentforce-readiness-checklist.pdf",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns direct downloadUrl cleanly when RESEND_API_KEY is unset", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      new NextRequest("https://adroit.io/api/blueprints/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "workflow-automation-ai-guardrails",
          email: "vp@acme.com",
        }),
      }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      emailed: false,
      downloadUrl: "/resources/adroit-workflow-automation-ai-guardrail-blueprint.pdf",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("emails the PDF link and notifies team via Resend when RESEND_API_KEY is set", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.CONTACT_NOTIFICATION_TO = "chris@adroit.io";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "re_bp_123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const res = await POST(
      new NextRequest("https://adroit.io/api/blueprints/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          slug: "digital-experience-lead-flow-audit",
          email: "architect@acme.com",
        }),
      }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      emailed: true,
      downloadUrl: "/resources/adroit-digital-experience-lead-flow-audit-checklist.pdf",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const requesterPayload = JSON.parse(String((fetchMock.mock.calls[0] as [string, RequestInit])[1].body));
    expect(requesterPayload.to).toEqual(["architect@acme.com"]);
    expect(requesterPayload.subject).toContain(
      "Digital Experience & Salesforce Lead-Flow Audit Checklist",
    );
    expect(requesterPayload.html).toContain(
      "/resources/adroit-digital-experience-lead-flow-audit-checklist.pdf",
    );

    const teamPayload = JSON.parse(String((fetchMock.mock.calls[1] as [string, RequestInit])[1].body));
    expect(teamPayload.to).toEqual(["chris@adroit.io"]);
    expect(teamPayload.reply_to).toBe("architect@acme.com");
  });
});
