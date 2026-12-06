import {
  buildOneClickUnsubscribeUrl,
  buildWeeklyDigestHtml,
  buildWeeklyDigestSubject,
  buildWeeklyDigestText,
  type PostNotificationPayload,
} from "./weekly-digest-template.mjs";

export {
  appendUtmParams,
  buildOneClickUnsubscribeUrl,
  buildPostUrl,
  buildUnsubscribeUrl,
  buildWeeklyDigestHtml,
  buildWeeklyDigestSubject,
  buildWeeklyDigestText,
  computeTotalReadMinutes,
  formatDigestIssueDate,
  parsePostDateUtcDay,
  resolveDigestAtlasSpotlight,
  resolveSiteUrl,
  selectRecentPublishedPosts,
  type DigestAtlasSpotlight,
  type PostNotificationPayload,
  type WeeklyDigestTemplateOptions,
} from "./weekly-digest-template.mjs";

export interface WeeklyDigestSendOptions {
  posts: PostNotificationPayload[];
  to: string;
  recipientName?: string | null;
  unsubscribeToken: string;
  siteUrl?: string;
  subjectPrefix?: string;
  replyTo?: string;
  editorNote?: string | null;
}

export interface PostEmailSendResult {
  sent: boolean;
  resendId: string | null;
  error?: string;
}

/**
 * Send a branded weekly Field Notes digest email via Resend with RFC 8058
 * one-click List-Unsubscribe headers and an explicit Reply-To address.
 */
export async function sendWeeklyDigestEmail(
  options: WeeklyDigestSendOptions,
): Promise<PostEmailSendResult> {
  if (options.posts.length === 0) {
    return { sent: false, resendId: null };
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(
      "[post-notification] RESEND_API_KEY is not configured - skipping email dispatch",
    );
    return { sent: false, resendId: null };
  }

  const from =
    process.env.POST_NOTIFICATION_FROM ||
    process.env.CONTACT_NOTIFICATION_FROM ||
    "Adroit Field Notes <contact@adroit.io>";
  const replyTo =
    options.replyTo ||
    process.env.POST_NOTIFICATION_REPLY_TO ||
    process.env.CONTACT_NOTIFICATION_REPLY_TO ||
    "contact@adroit.io";
  const oneClickUrl = buildOneClickUnsubscribeUrl(
    options.unsubscribeToken,
    options.siteUrl,
  );
  const templateOpts = {
    recipientName: options.recipientName,
    siteUrl: options.siteUrl,
    ...(options.editorNote ? { editorNote: options.editorNote } : {}),
  };
  const baseSubject = buildWeeklyDigestSubject(options.posts);
  const subject = options.subjectPrefix
    ? `${options.subjectPrefix} ${baseSubject}`
    : baseSubject;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        reply_to: replyTo,
        to: [options.to],
        subject,
        text: buildWeeklyDigestText(options.posts, options.unsubscribeToken, templateOpts),
        html: buildWeeklyDigestHtml(options.posts, options.unsubscribeToken, templateOpts),
        headers: {
          "List-Unsubscribe": `<${oneClickUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        },
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "(unable to read body)");
      const error = `Resend failed with status ${response.status}: ${body.slice(0, 300)}`;
      console.error(`[post-notification] ${error}`);
      return { sent: false, resendId: null, error };
    }

    const data = (await response.json().catch(() => ({}))) as { id?: unknown };
    return {
      sent: true,
      resendId: typeof data.id === "string" ? data.id : null,
    };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error("[post-notification] Error sending email via Resend:", error);
    return { sent: false, resendId: null, error };
  }
}
