import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  buildPostUrl,
  buildUnsubscribeUrl,
  buildOneClickUnsubscribeUrl,
  buildNewPostEmailSubject,
  buildNewPostEmailText,
  buildNewPostEmailHtml,
  sendNewPostEmail,
  type PostNotificationPayload,
} from "./post-notifications";

const SAMPLE_POST: PostNotificationPayload = {
  slug: "agentic-architecture-2026",
  title: 'Building Reliable <Agents> & "Workflows"',
  excerpt: "How to design deterministic gates <without> blocking velocity.",
  category: "Agentic AI",
  readTime: "7 min read",
};

const SAMPLE_TOKEN = "11111111-2222-3333-4444-555555555555";

describe("post-notifications URL and subject builders", () => {
  it("builds article, unsubscribe, and one-click URLs", () => {
    expect(buildPostUrl("hello-world", "https://adroit.io/")).toBe(
      "https://adroit.io/field-notes/hello-world",
    );
    expect(buildUnsubscribeUrl(SAMPLE_TOKEN, "https://adroit.io")).toBe(
      `https://adroit.io/unsubscribe?token=${SAMPLE_TOKEN}`,
    );
    expect(buildOneClickUnsubscribeUrl(SAMPLE_TOKEN, "https://adroit.io")).toBe(
      `https://adroit.io/api/email/unsubscribe?token=${SAMPLE_TOKEN}`,
    );
  });

  it("formats subject cleanly", () => {
    expect(buildNewPostEmailSubject(SAMPLE_POST)).toBe(
      'New Field Note: Building Reliable <Agents> & "Workflows"',
    );
  });
});

describe("buildNewPostEmailText and buildNewPostEmailHtml", () => {
  it("builds plain text email with greeting fallback and unsubscribe link", () => {
    const text = buildNewPostEmailText(SAMPLE_POST, SAMPLE_TOKEN, {
      siteUrl: "https://adroit.io",
    });

    expect(text).toContain("Hi there,");
    expect(text).toContain(SAMPLE_POST.title);
    expect(text).toContain("Agentic AI · 7 min read");
    expect(text).toContain(
      "Read the full article: https://adroit.io/field-notes/agentic-architecture-2026",
    );
    expect(text).toContain(
      `Unsubscribe from new post emails: https://adroit.io/unsubscribe?token=${SAMPLE_TOKEN}`,
    );
  });

  it("personalizes greeting with first name when provided", () => {
    const text = buildNewPostEmailText(SAMPLE_POST, SAMPLE_TOKEN, {
      recipientName: "Ada Lovelace",
      siteUrl: "https://adroit.io",
    });
    expect(text).toContain("Hi Ada,");
  });

  it("escapes HTML-injection characters in HTML output", () => {
    const html = buildNewPostEmailHtml(SAMPLE_POST, SAMPLE_TOKEN, {
      recipientName: "<script>alert(1)</script>",
      siteUrl: "https://adroit.io",
    });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain(
      "Building Reliable &lt;Agents&gt; &amp; &quot;Workflows&quot;",
    );
    expect(html).toContain(
      "How to design deterministic gates &lt;without&gt; blocking velocity.",
    );
    expect(html).toContain(
      'href="https://adroit.io/field-notes/agentic-architecture-2026"',
    );
    expect(html).toContain(
      `href="https://adroit.io/unsubscribe?token=${SAMPLE_TOKEN}"`,
    );
  });
});

describe("sendNewPostEmail", () => {
  const originalKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.POST_NOTIFICATION_FROM;

  beforeEach(() => {
    vi.restoreAllMocks();
    delete process.env.RESEND_API_KEY;
    delete process.env.POST_NOTIFICATION_FROM;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalKey;
    if (originalFrom === undefined) delete process.env.POST_NOTIFICATION_FROM;
    else process.env.POST_NOTIFICATION_FROM = originalFrom;
  });

  it("skips sending cleanly when RESEND_API_KEY is unset", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await sendNewPostEmail({
      post: SAMPLE_POST,
      to: "reader@example.com",
      unsubscribeToken: SAMPLE_TOKEN,
    });

    expect(result).toEqual({ sent: false, resendId: null });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it("posts to Resend with RFC 8058 List-Unsubscribe headers and returns resendId", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.POST_NOTIFICATION_FROM = "Field Notes <notes@adroit.io>";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "re_msg_123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendNewPostEmail({
      post: SAMPLE_POST,
      to: "reader@example.com",
      recipientName: "Chris",
      unsubscribeToken: SAMPLE_TOKEN,
      siteUrl: "https://adroit.io",
    });

    expect(result).toEqual({ sent: true, resendId: "re_msg_123" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      Authorization: "Bearer re_test_key",
      "Content-Type": "application/json",
    });

    const body = JSON.parse(String(init.body));
    expect(body.from).toBe("Field Notes <notes@adroit.io>");
    expect(body.to).toEqual(["reader@example.com"]);
    expect(body.headers).toEqual({
      "List-Unsubscribe": `<https://adroit.io/api/email/unsubscribe?token=${SAMPLE_TOKEN}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });

  it("returns error details on non-2xx Resend response", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })),
    );

    const result = await sendNewPostEmail({
      post: SAMPLE_POST,
      to: "reader@example.com",
      unsubscribeToken: SAMPLE_TOKEN,
    });

    expect(result.sent).toBe(false);
    expect(result.resendId).toBeNull();
    expect(result.error).toContain("429");
  });

  it("catches network failures without throwing", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("socket hang up")),
    );

    const result = await sendNewPostEmail({
      post: SAMPLE_POST,
      to: "reader@example.com",
      unsubscribeToken: SAMPLE_TOKEN,
    });

    expect(result).toEqual({
      sent: false,
      resendId: null,
      error: "socket hang up",
    });
  });
});
