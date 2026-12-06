export interface PostNotificationPayload {
  slug: string;
  title: string;
  excerpt: string;
  category?: string;
  date?: string;
  readTime?: string;
  author?: string;
  status?: "draft" | "published";
}

export interface WeeklyDigestSendOptions {
  posts: PostNotificationPayload[];
  to: string;
  recipientName?: string | null;
  unsubscribeToken: string;
  siteUrl?: string;
  subjectPrefix?: string;
}

export interface PostEmailSendResult {
  sent: boolean;
  resendId: string | null;
  error?: string;
}

const MS_PER_DAY = 86_400_000;

const MONTHS: Record<string, number> = {
  january: 0,
  jan: 0,
  february: 1,
  feb: 1,
  march: 2,
  mar: 2,
  april: 3,
  apr: 3,
  may: 4,
  june: 5,
  jun: 5,
  july: 6,
  jul: 6,
  august: 7,
  aug: 7,
  september: 8,
  sep: 8,
  sept: 8,
  october: 9,
  oct: 9,
  november: 10,
  nov: 10,
  december: 11,
  dec: 11,
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function isValidCalendarDate(year: number, monthIndex: number, day: number): boolean {
  if (monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) return false;
  const check = new Date(Date.UTC(year, monthIndex, day));
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === monthIndex &&
    check.getUTCDate() === day
  );
}

/**
 * Parse frontmatter date strings (`"YYYY-MM-DD"` or `"Month DD, YYYY"`) into
 * a UTC midnight timestamp so local timezones never shift a post across days.
 */
export function parsePostDateUtcDay(dateStr?: string): number | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    const year = Number.parseInt(isoMatch[1]!, 10);
    const monthIndex = Number.parseInt(isoMatch[2]!, 10) - 1;
    const day = Number.parseInt(isoMatch[3]!, 10);
    return isValidCalendarDate(year, monthIndex, day)
      ? Date.UTC(year, monthIndex, day)
      : null;
  }

  const namedMatch = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/.exec(trimmed);
  if (namedMatch) {
    const monthIndex = MONTHS[namedMatch[1]!.toLowerCase()];
    const day = Number.parseInt(namedMatch[2]!, 10);
    const year = Number.parseInt(namedMatch[3]!, 10);
    if (monthIndex === undefined) return null;
    return isValidCalendarDate(year, monthIndex, day)
      ? Date.UTC(year, monthIndex, day)
      : null;
  }

  return null;
}

/**
 * Select published posts published within the last `days` UTC calendar days
 * (inclusive of `now`'s UTC date, excluding future-dated posts), sorted newest-first.
 */
export function selectRecentPublishedPosts<T extends PostNotificationPayload>(
  allPosts: readonly T[],
  opts?: { days?: number; now?: Date },
): T[] {
  const days = opts?.days ?? 7;
  const now = opts?.now ?? new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const cutoffUtc = todayUtc - days * MS_PER_DAY;

  const matched: Array<{ post: T; day: number; index: number }> = [];
  allPosts.forEach((post, index) => {
    if (post.status === "draft") return;
    const day = parsePostDateUtcDay(post.date);
    if (day === null) return;
    if (day <= todayUtc && day > cutoffUtc) {
      matched.push({ post, day, index });
    }
  });

  matched.sort((a, b) => (b.day !== a.day ? b.day - a.day : a.index - b.index));
  return matched.map((item) => item.post);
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

export function buildWeeklyDigestSubject(posts: readonly PostNotificationPayload[]): string {
  if (posts.length === 1) {
    return `Adroit Field Notes Weekly: ${posts[0]!.title}`;
  }
  return `Adroit Field Notes Weekly (${posts.length} new posts)`;
}

function formatGreetingName(recipientName?: string | null): string | null {
  const trimmed = recipientName?.trim();
  if (!trimmed) return null;
  const firstWord = trimmed.split(/\s+/)[0];
  return firstWord || null;
}

function buildMetadataLine(post: PostNotificationPayload): string {
  return [post.category?.trim(), post.readTime?.trim(), post.date?.trim()]
    .filter((part): part is string => Boolean(part))
    .join(" · ");
}

export function buildWeeklyDigestText(
  posts: readonly PostNotificationPayload[],
  unsubscribeToken: string,
  opts?: { recipientName?: string | null; siteUrl?: string },
): string {
  const base = resolveSiteUrl(opts?.siteUrl);
  const unsubscribeUrl = buildUnsubscribeUrl(unsubscribeToken, base);
  const firstName = formatGreetingName(opts?.recipientName);
  const greeting = firstName ? `Hi ${firstName},` : "Hi there,";
  const intro =
    posts.length === 1
      ? "Here is the new Field Note published this week on Adroit Consulting:"
      : `Here are the ${posts.length} new Field Notes published this week on Adroit Consulting:`;

  const lines = [greeting, "", intro, ""];

  posts.forEach((post, index) => {
    const postUrl = buildPostUrl(post.slug, base);
    const metaLine = buildMetadataLine(post);
    lines.push(`${index + 1}. ${post.title}`);
    if (metaLine) {
      lines.push(`   ${metaLine}`);
    }
    if (post.excerpt?.trim()) {
      lines.push(`   ${post.excerpt.trim()}`);
    }
    lines.push(`   Read: ${postUrl}`, "");
  });

  lines.push(
    "---",
    `Browse all Field Notes: ${base}/field-notes`,
    `Unsubscribe from weekly digest emails: ${unsubscribeUrl}`,
    `Manage preferences: ${base}/settings`,
  );

  return lines.join("\n");
}

export function buildWeeklyDigestHtml(
  posts: readonly PostNotificationPayload[],
  unsubscribeToken: string,
  opts?: { recipientName?: string | null; siteUrl?: string },
): string {
  const base = resolveSiteUrl(opts?.siteUrl);
  const unsubscribeUrl = buildUnsubscribeUrl(unsubscribeToken, base);
  const fieldNotesUrl = `${base}/field-notes`;
  const settingsUrl = `${base}/settings`;
  const firstName = formatGreetingName(opts?.recipientName);
  const greeting = firstName ? `Hi ${escapeHtml(firstName)},` : "Hi there,";
  const intro =
    posts.length === 1
      ? "Here is the new Field Note published this week on Adroit Consulting."
      : `Here are the ${posts.length} new Field Notes published this week on Adroit Consulting.`;

  const postCards = posts
    .map((post) => {
      const postUrl = escapeHtml(buildPostUrl(post.slug, base));
      const safeTitle = escapeHtml(post.title);
      const safeMeta = escapeHtml(buildMetadataLine(post));
      const safeExcerpt = post.excerpt?.trim() ? escapeHtml(post.excerpt.trim()) : "";

      return `
        <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px 18px; margin-bottom: 14px; background-color: #f8fafc;">
          <h3 style="margin: 0 0 6px 0; font-size: 17px; line-height: 1.35;">
            <a href="${postUrl}" style="color: #0f172a; text-decoration: none;">${safeTitle}</a>
          </h3>
          ${
            safeMeta
              ? `<p style="margin: 0 0 8px 0; font-size: 12px; color: #64748b;">${safeMeta}</p>`
              : ""
          }
          ${
            safeExcerpt
              ? `<p style="margin: 0 0 10px 0; font-size: 14px; line-height: 1.55; color: #334155;">${safeExcerpt}</p>`
              : ""
          }
          <a href="${postUrl}" style="font-size: 13px; font-weight: 600; color: #2563eb; text-decoration: none;">
            Read article &rarr;
          </a>
        </div>
      `;
    })
    .join("");

  return `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;">
      <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin-bottom: 10px;">
        Weekly Digest &middot; Field Notes
      </div>
      <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;">${greeting}</p>
      <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.5; color: #0f172a;">
        ${escapeHtml(intro)}
      </p>
      ${postCards}
      <div style="margin: 24px 0 8px 0;">
        <a href="${escapeHtml(fieldNotesUrl)}" style="background-color: #2563eb; color: #ffffff; padding: 11px 22px; border-radius: 6px; text-decoration: none; font-weight: 600; font-size: 14px; display: inline-block;">
          Browse all Field Notes
        </a>
      </div>
      <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 28px 0 16px 0;" />
      <p style="margin: 0; font-size: 12px; color: #64748b; line-height: 1.6;">
        You are receiving the weekly Field Notes digest because you opted in on Adroit Consulting.
        <a href="${escapeHtml(unsubscribeUrl)}" style="color: #2563eb; text-decoration: underline;">Unsubscribe</a>
        &middot;
        <a href="${escapeHtml(settingsUrl)}" style="color: #2563eb; text-decoration: underline;">Manage preferences</a>
      </p>
    </div>
  `;
}

/**
 * Send a branded weekly Field Notes digest email via Resend with RFC 8058
 * one-click List-Unsubscribe headers.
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
  const oneClickUrl = buildOneClickUnsubscribeUrl(
    options.unsubscribeToken,
    options.siteUrl,
  );
  const templateOpts = {
    recipientName: options.recipientName,
    siteUrl: options.siteUrl,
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
