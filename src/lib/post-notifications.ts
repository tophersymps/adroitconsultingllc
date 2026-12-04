export interface PostNotificationPayload {
  slug: string;
  title: string;
  excerpt: string;
  category?: string;
  date?: string;
  readTime?: string;
  author?: string;
}

export interface PostEmailSendOptions {
  post: PostNotificationPayload;
  to: string;
  recipientName?: string | null;
  unsubscribeToken: string;
  siteUrl?: string;
}

export interface PostEmailSendResult {
  sent: boolean;
  resendId: string | null;
  error?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function resolveSiteUrl(siteUrl?: string): string {
  return (siteUrl || process.env.NEXT_PUBLIC_SITE_URL || "https://adroit.io").replace(
    /\/+$/,
    "",
  );
}

export function buildPostUrl(slug: string, siteUrl?: string): string {
  const base = resolveSiteUrl(siteUrl);
  return `${base}/field-notes/${encodeURIComponent(slug)}`;
}

export function buildUnsubscribeUrl(token: string, siteUrl?: string): string {
  const base = resolveSiteUrl(siteUrl);
  return `${base}/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function buildOneClickUnsubscribeUrl(token: string, siteUrl?: string): string {
  const base = resolveSiteUrl(siteUrl);
  return `${base}/api/email/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function buildNewPostEmailSubject(post: PostNotificationPayload): string {
  return `New Field Note: ${post.title}`;
}

function formatGreetingName(recipientName?: string | null): string | null {
  const trimmed = recipientName?.trim();
  if (!trimmed) return null;
  const firstWord = trimmed.split(/\s+/)[0];
  return firstWord || null;
}

function buildMetadataLine(post: PostNotificationPayload): string {
  const parts = [post.category?.trim(), post.readTime?.trim()].filter(
    (part): part is string => Boolean(part),
  );
  return parts.join(" · ");
}

export function buildNewPostEmailText(
  post: PostNotificationPayload,
  unsubscribeToken: string,
  opts?: { recipientName?: string | null; siteUrl?: string },
): string {
  const base = resolveSiteUrl(opts?.siteUrl);
  const postUrl = buildPostUrl(post.slug, base);
  const unsubscribeUrl = buildUnsubscribeUrl(unsubscribeToken, base);
  const firstName = formatGreetingName(opts?.recipientName);
  const greeting = firstName ? `Hi ${firstName},` : "Hi there,";
  const metaLine = buildMetadataLine(post);

  const lines = [
    greeting,
    "",
    "A new Field Note was just published on Adroit Consulting:",
    "",
    post.title,
  ];

  if (metaLine) {
    lines.push(metaLine);
  }

  if (post.excerpt?.trim()) {
    lines.push("", post.excerpt.trim());
  }

  lines.push(
    "",
    `Read the full article: ${postUrl}`,
    "",
    "---",
    `Unsubscribe from new post emails: ${unsubscribeUrl}`,
    `Manage preferences: ${base}/settings`,
  );

  return lines.join("\n");
}

export function buildNewPostEmailHtml(
  post: PostNotificationPayload,
  unsubscribeToken: string,
  opts?: { recipientName?: string | null; siteUrl?: string },
): string {
  const base = resolveSiteUrl(opts?.siteUrl);
  const postUrl = buildPostUrl(post.slug, base);
  const unsubscribeUrl = buildUnsubscribeUrl(unsubscribeToken, base);
  const settingsUrl = `${base}/settings`;
  const firstName = formatGreetingName(opts?.recipientName);
  const greeting = firstName ? `Hi ${escapeHtml(firstName)},` : "Hi there,";
  const metaLine = buildMetadataLine(post);

  const safeTitle = escapeHtml(post.title);
  const safeExcerpt = post.excerpt?.trim() ? escapeHtml(post.excerpt.trim()) : "";
  const safeMeta = metaLine ? escapeHtml(metaLine) : "";
  const safePostUrl = escapeHtml(postUrl);
  const safeUnsubscribeUrl = escapeHtml(unsubscribeUrl);
  const safeSettingsUrl = escapeHtml(settingsUrl);

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;">
      <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin-bottom: 10px;">
        Field Notes
      </div>
      <p style="margin: 0 0 14px 0; font-size: 14px; color: #475569;">${greeting}</p>
      <h2 style="margin: 0 0 10px 0; color: #0f172a; font-size: 22px; line-height: 1.3;">
        ${safeTitle}
      </h2>
      ${
        safeMeta
          ? `<p style="margin: 0 0 16px 0; font-size: 13px; color: #64748b;">${safeMeta}</p>`
          : ""
      }
      ${
        safeExcerpt
          ? `<div style="background-color: #f8fafc; border-left: 4px solid #3b82f6; padding: 16px; border-radius: 4px; margin-bottom: 24px; color: #334155; line-height: 1.6; font-size: 15px;">${safeExcerpt}</div>`
          : ""
      }
      <div style="margin: 24px 0;">
        <a href="${safePostUrl}" style="background-color: #2563eb; color: #ffffff; padding: 11px 22px; border-radius: 6px; text-decoration: none; font-weight: 600; font-size: 14px; display: inline-block;">
          Read the Field Note
        </a>
      </div>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 28px 0 16px 0;" />
      <p style="margin: 0; font-size: 12px; color: #64748b; line-height: 1.6;">
        You are receiving this email because you opted in to new Field Notes updates on Adroit Consulting.
        <a href="${safeUnsubscribeUrl}" style="color: #2563eb; text-decoration: underline;">Unsubscribe</a>
        &middot;
        <a href="${safeSettingsUrl}" style="color: #2563eb; text-decoration: underline;">Manage preferences</a>
      </p>
    </div>
  `;
}

/**
 * Send a branded new-post notification email via Resend with RFC 8058
 * one-click List-Unsubscribe headers.
 */
export async function sendNewPostEmail(
  options: PostEmailSendOptions,
): Promise<PostEmailSendResult> {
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
  const oneClickUrl = buildOneClickUnsubscribeUrl(
    options.unsubscribeToken,
    options.siteUrl,
  );
  const templateOpts = {
    recipientName: options.recipientName,
    siteUrl: options.siteUrl,
  };

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [options.to],
        subject: buildNewPostEmailSubject(options.post),
        text: buildNewPostEmailText(options.post, options.unsubscribeToken, templateOpts),
        html: buildNewPostEmailHtml(options.post, options.unsubscribeToken, templateOpts),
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
