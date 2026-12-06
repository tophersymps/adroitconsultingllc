import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  buildPostUrl,
  buildUnsubscribeUrl,
  buildOneClickUnsubscribeUrl,
  parsePostDateUtcDay,
  selectRecentPublishedPosts,
  buildWeeklyDigestSubject,
  buildWeeklyDigestText,
  buildWeeklyDigestHtml,
  resolveDigestAtlasSpotlight,
  sendWeeklyDigestEmail,
  type PostNotificationPayload,
} from "./post-notifications";

const POST_ONE: PostNotificationPayload = {
  slug: "agentic-architecture-2026",
  title: 'Building Reliable <Agents> & "Workflows"',
  excerpt: "How to design deterministic gates <without> blocking velocity.",
  category: "Agentic AI",
  readTime: "7 min read",
  date: "December 04, 2026",
  status: "published",
};

const POST_TWO: PostNotificationPayload = {
  slug: "salesforce-write-api-failure-modes-2026",
  title: "Bulk, Composite, or REST: Choose by Failure Mode",
  excerpt: "Pick the write API whose partial failure your team can reconcile.",
  category: "Salesforce",
  readTime: "8 min read",
  date: "December 2, 2026",
  status: "published",
};

const SAMPLE_TOKEN = "11111111-2222-3333-4444-555555555555";

describe("post-notifications date parsing and weekly window selection", () => {
  it("parses ISO and English month dates into UTC midnight timestamps", () => {
    expect(parsePostDateUtcDay("2026-12-04")).toBe(Date.UTC(2026, 11, 4));
    expect(parsePostDateUtcDay("December 04, 2026")).toBe(Date.UTC(2026, 11, 4));
    expect(parsePostDateUtcDay("December 3, 2026")).toBe(Date.UTC(2026, 11, 3));
    expect(parsePostDateUtcDay("2026-02-30")).toBeNull();
    expect(parsePostDateUtcDay("invalid date")).toBeNull();
    expect(parsePostDateUtcDay(undefined)).toBeNull();
  });

  it("filters published posts to the last N UTC days, excludes drafts/future dates, and sorts newest first", () => {
    const now = new Date("2026-12-04T14:00:00Z");
    const candidates: PostNotificationPayload[] = [
      { ...POST_TWO, date: "December 2, 2026" },
      { ...POST_ONE, date: "December 04, 2026" },
      { slug: "too-old", title: "Old", excerpt: "Old", date: "November 27, 2026", status: "published" },
      { slug: "edge-in", title: "In Window", excerpt: "In", date: "November 28, 2026", status: "published" },
      { slug: "future", title: "Future", excerpt: "Future", date: "December 05, 2026", status: "published" },
      { slug: "draft-post", title: "Draft", excerpt: "Draft", date: "December 04, 2026", status: "draft" },
    ];

    const selected = selectRecentPublishedPosts(candidates, { days: 7, now });
    expect(selected.map((p) => p.slug)).toEqual([
      "agentic-architecture-2026",
      "salesforce-write-api-failure-modes-2026",
      "edge-in",
    ]);
  });
});

describe("post-notifications URL and weekly digest builders", () => {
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

  it("formats lead-story single, multi-post, and truncated weekly digest subjects", () => {
    expect(buildWeeklyDigestSubject([POST_ONE])).toBe(
      'Adroit Field Notes: Building Reliable <Agents> & "Workflows"',
    );
    expect(buildWeeklyDigestSubject([POST_ONE, POST_TWO])).toBe(
      'Building Reliable <Agents> & "Workflows" (+1 more Field Note)',
    );
    expect(buildWeeklyDigestSubject([POST_ONE, POST_TWO, POST_ONE])).toBe(
      'Building Reliable <Agents> & "Workflows" (+2 more Field Notes)',
    );
    const longPost: PostNotificationPayload = {
      ...POST_ONE,
      title:
        "Architecture Decisions for Multi-Agent Control Planes Across Distributed Enterprise Workloads",
    };
    const longSubject = buildWeeklyDigestSubject([longPost, POST_TWO]);
    expect(longSubject).toMatch(/^.+\.\.\. \(\+1 more Field Note\)$/);
    expect(longSubject.length).toBeLessThan(95);
  });

  it("matches lead post topic to a publicly launched Atlas course spotlight (never stealth courses)", () => {
    expect(resolveDigestAtlasSpotlight([POST_TWO]).slug).toBe("salesforce-architect");
    expect(
      resolveDigestAtlasSpotlight([
        { ...POST_TWO, category: "Salesforce", tags: ["Agentforce"] },
      ]).slug,
    ).toBe("sf-agentforce-specialist");
    expect(resolveDigestAtlasSpotlight([POST_ONE]).slug).toBe("agentic-ai");
  });

  it("builds plain text digest with issue date, reading time, UTMs, Atlas spotlight, and reply prompt", () => {
    const text = buildWeeklyDigestText([POST_ONE, POST_TWO], SAMPLE_TOKEN, {
      recipientName: "Ada Lovelace",
      siteUrl: "https://adroit.io",
      now: new Date("2026-12-06T14:00:00Z"),
    });

    expect(text).toContain("DEC 6, 2026");
    expect(text).toContain("Hi Ada,");
    expect(text).toContain("2 new Field Notes published this week");
    expect(text).toContain("~15 min total read");
    expect(text).toContain(`1. ${POST_ONE.title}`);
    expect(text).toContain(
      "Read: https://adroit.io/field-notes/agentic-architecture-2026?utm_source=weekly-digest&utm_medium=email&utm_campaign=2026-12-06",
    );
    expect(text).toContain(`2. ${POST_TWO.title}`);
    expect(text).toContain(
      "Read: https://adroit.io/field-notes/salesforce-write-api-failure-modes-2026?utm_source=weekly-digest&utm_medium=email&utm_campaign=2026-12-06",
    );
    expect(text).toContain("From Adroit Atlas (90 lessons): Agentic AI Implementation Path");
    expect(text).toContain("Have a question on any of these? Hit reply");
    expect(text).toContain(
      `Unsubscribe from weekly digest emails: https://adroit.io/unsubscribe?token=${SAMPLE_TOKEN}`,
    );
  });

  it("escapes HTML-injection characters in weekly digest HTML output", () => {
    const html = buildWeeklyDigestHtml([POST_ONE, POST_TWO], SAMPLE_TOKEN, {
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
      'href="https://adroit.io/field-notes/agentic-architecture-2026?utm_source=weekly-digest&amp;utm_medium=email&amp;utm_campaign=2026-12-04"',
    );
    expect(html).toContain(
      'href="https://adroit.io/field-notes/salesforce-write-api-failure-modes-2026?utm_source=weekly-digest&amp;utm_medium=email&amp;utm_campaign=2026-12-04"',
    );
    expect(html).toContain(
      `href="https://adroit.io/unsubscribe?token=${SAMPLE_TOKEN}"`,
    );
  });

  it("renders editorial Adroit brand styling, MSO hardening, UTMs, Atlas spotlight, thumbnails, and dark preview mode", () => {
    const htmlWithCover = buildWeeklyDigestHtml(
      [
        { ...POST_ONE, ogImage: "/banners/state-of-the-stack-december-2026-og.jpg" },
        { ...POST_TWO, ogImage: "/banners/write-api-og.png" },
      ],
      SAMPLE_TOKEN,
      {
        recipientName: "Ada Lovelace",
        siteUrl: "https://adroit.io",
        now: new Date("2026-12-06T14:00:00Z"),
      },
    );

    expect(htmlWithCover).toContain("<!DOCTYPE html>");
    expect(htmlWithCover).toContain("<!--[if mso]>");
    expect(htmlWithCover).toContain('bgcolor="#0B1D3A"');
    expect(htmlWithCover).toContain("#0B1D3A");
    expect(htmlWithCover).toContain("#C8102E");
    expect(htmlWithCover).not.toContain("#2563eb");
    expect(htmlWithCover).toContain(
      'src="https://adroit.io/adroit-logo-fullcolor-128.png"',
    );
    expect(htmlWithCover).toContain("DEC 6, 2026 &middot; 2 NOTES");
    expect(htmlWithCover).toContain("~15 min total read.");
    expect(htmlWithCover).toContain("prefers-color-scheme: dark");
    expect(htmlWithCover).toContain("email-masthead-meta");
    expect(htmlWithCover).toContain("01 &middot; Lead");
    expect(htmlWithCover).toContain("02");
    expect(htmlWithCover).toContain("From Adroit Atlas &middot; Recommended Path");
    expect(htmlWithCover).toContain("Agentic AI Implementation Path");
    expect(htmlWithCover).toContain(
      "https://adroit.io/atlas/agentic-ai?utm_source=weekly-digest&amp;utm_medium=email&amp;utm_campaign=2026-12-06",
    );
    expect(htmlWithCover).toContain(
      'src="https://adroit.io/banners/state-of-the-stack-december-2026-og.jpg"',
    );
    expect(htmlWithCover).toContain(
      'src="https://adroit.io/banners/write-api-og.png"',
    );
    expect(htmlWithCover).toContain("Have a question on any of these? Hit reply");

    const darkPreviewHtml = buildWeeklyDigestHtml([POST_ONE], SAMPLE_TOKEN, {
      siteUrl: "https://adroit.io",
      previewTheme: "dark",
    });
    expect(darkPreviewHtml).toContain('<meta name="color-scheme" content="dark" />');
    expect(darkPreviewHtml).toContain('background-color: #090F1A;');

    const htmlWithUnsafeOrWebpCover = buildWeeklyDigestHtml(
      [
        { ...POST_ONE, ogImage: "/banners/state-of-the-stack-december-2026.webp" },
      ],
      SAMPLE_TOKEN,
      { siteUrl: "https://adroit.io" },
    );
    expect(htmlWithUnsafeOrWebpCover).not.toContain(".webp");

    const htmlWithJavascriptUri = buildWeeklyDigestHtml(
      [{ ...POST_ONE, ogImage: "javascript:alert(1).png" }],
      SAMPLE_TOKEN,
      { siteUrl: "https://adroit.io" },
    );
    expect(htmlWithJavascriptUri).not.toContain("javascript:");

    const htmlWithNote = buildWeeklyDigestHtml([POST_ONE], SAMPLE_TOKEN, {
      siteUrl: "https://adroit.io",
      editorNote: "Testing <script>note</script> here.",
    });
    expect(htmlWithNote).toContain("Editor&apos;s Note");
    expect(htmlWithNote).not.toContain("<script>note</script>");
    expect(htmlWithNote).toContain("Testing &lt;script&gt;note&lt;/script&gt; here.");

    const textWithNote = buildWeeklyDigestText([POST_ONE], SAMPLE_TOKEN, {
      siteUrl: "https://adroit.io",
      editorNote: "Quick note for Monday readers.",
    });
    expect(textWithNote).toContain("Editor's note:\nQuick note for Monday readers.");
  });
});

describe("sendWeeklyDigestEmail", () => {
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

  it("skips cleanly when posts list is empty or RESEND_API_KEY is unset", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const emptyRes = await sendWeeklyDigestEmail({
      posts: [],
      to: "reader@example.com",
      unsubscribeToken: SAMPLE_TOKEN,
    });
    expect(emptyRes).toEqual({ sent: false, resendId: null });
    expect(fetchMock).not.toHaveBeenCalled();

    const noKeyRes = await sendWeeklyDigestEmail({
      posts: [POST_ONE],
      to: "reader@example.com",
      unsubscribeToken: SAMPLE_TOKEN,
    });
    expect(noKeyRes).toEqual({ sent: false, resendId: null });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it("posts weekly digest to Resend with RFC 8058 headers and returns resendId", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    process.env.POST_NOTIFICATION_FROM = "Field Notes <notes@adroit.io>";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: "re_digest_123" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendWeeklyDigestEmail({
      posts: [POST_ONE, POST_TWO],
      to: "reader@example.com",
      recipientName: "Chris",
      unsubscribeToken: SAMPLE_TOKEN,
      siteUrl: "https://adroit.io",
      editorNote: "Special dispatch note",
    });

    expect(result).toEqual({ sent: true, resendId: "re_digest_123" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers).toEqual({
      Authorization: "Bearer re_test_key",
      "Content-Type": "application/json",
    });

    const body = JSON.parse(String(init.body));
    expect(body.from).toBe("Field Notes <notes@adroit.io>");
    expect(body.reply_to).toBe("contact@adroit.io");
    expect(body.html).toContain("Special dispatch note");
    expect(body.text).toContain("Special dispatch note");
    expect(body.to).toEqual(["reader@example.com"]);
    expect(body.subject).toBe(
      'Building Reliable <Agents> & "Workflows" (+1 more Field Note)',
    );
    expect(body.headers).toEqual({
      "List-Unsubscribe": `<https://adroit.io/api/email/unsubscribe?token=${SAMPLE_TOKEN}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    });
  });

  it("returns error details on non-2xx Resend response and network errors", async () => {
    process.env.RESEND_API_KEY = "re_test_key";
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(new Response("rate limited", { status: 429 })),
    );

    const httpFail = await sendWeeklyDigestEmail({
      posts: [POST_ONE],
      to: "reader@example.com",
      unsubscribeToken: SAMPLE_TOKEN,
    });
    expect(httpFail.sent).toBe(false);
    expect(httpFail.resendId).toBeNull();
    expect(httpFail.error).toContain("429");

    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValueOnce(new Error("socket hang up")),
    );
    const netFail = await sendWeeklyDigestEmail({
      posts: [POST_ONE],
      to: "reader@example.com",
      unsubscribeToken: SAMPLE_TOKEN,
    });
    expect(netFail).toEqual({
      sent: false,
      resendId: null,
      error: "socket hang up",
    });
  });
});
