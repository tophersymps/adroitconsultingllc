export interface PostNotificationPayload {
  slug: string;
  title: string;
  excerpt: string;
  category?: string;
  date?: string;
  readTime?: string;
  author?: string;
  ogImage?: string;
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

function getCategoryBadgeColors(category?: string): { fg: string; bg: string } {
  const key = (category ?? "").trim().toLowerCase();
  if (key.includes("salesforce")) {
    return { fg: "#0369A1", bg: "#E0F2FE" };
  }
  if (key.includes("ai") || key.includes("agent")) {
    return { fg: "#92400E", bg: "#FEF3C7" };
  }
  if (
    key.includes("project") ||
    key.includes("engineering") ||
    key.includes("ops") ||
    key.includes("dev")
  ) {
    return { fg: "#065F46", bg: "#D1FAE5" };
  }
  if (key.includes("market") || key.includes("brand")) {
    return { fg: "#9D174D", bg: "#FCE7F3" };
  }
  return { fg: "#0B1D3A", bg: "#EEF1F6" };
}

/**
 * Only permit email-safe raster images (.jpg, .jpeg, .png). Root-relative
 * paths resolve against `siteUrl`; remote URLs must use https://. WebP, SVG,
 * and unsafe schemes (e.g. javascript:, data:) are excluded because major
 * webmail/desktop clients either block or strip them.
 */
function resolveEmailSafeImageUrl(
  imagePath: string | undefined,
  siteUrl: string,
): string | null {
  if (!imagePath) return null;
  const trimmed = imagePath.trim();
  if (!trimmed) return null;

  const isSafeRelative = trimmed.startsWith("/") && !trimmed.startsWith("//");
  const isSafeHttps = /^https:\/\//i.test(trimmed);
  if (!isSafeRelative && !isSafeHttps) return null;

  const pathOnly = trimmed.split(/[?#]/)[0] ?? "";
  if (!/\.(?:jpe?g|png)$/i.test(pathOnly)) return null;

  return isSafeRelative ? `${siteUrl}${trimmed}` : trimmed;
}

function buildCategoryPillHtml(category?: string): string {
  const label = category?.trim();
  if (!label) return "";
  const { fg, bg } = getCategoryBadgeColors(label);
  return `<span style="display: inline-block; padding: 3px 8px; border-radius: 3px; background-color: ${bg}; color: ${fg}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 10px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; vertical-align: middle;">${escapeHtml(label)}</span>`;
}

function buildMetaRightHtml(post: PostNotificationPayload): string {
  const parts = [post.readTime?.trim(), post.date?.trim()].filter(
    (part): part is string => Boolean(part),
  );
  if (parts.length === 0) return "";
  return `<span class="email-muted" style="font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 11px; color: #6B7280; vertical-align: middle;">${escapeHtml(parts.join(" · "))}</span>`;
}

export function buildWeeklyDigestHtml(
  posts: readonly PostNotificationPayload[],
  unsubscribeToken: string,
  opts?: { recipientName?: string | null; siteUrl?: string },
): string {
  const base = resolveSiteUrl(opts?.siteUrl);
  const unsubscribeUrl = buildUnsubscribeUrl(unsubscribeToken, base);
  const fieldNotesUrl = `${base}/field-notes`;
  const atlasUrl = `${base}/atlas`;
  const settingsUrl = `${base}/settings`;
  const logoUrl = `${base}/adroit-logo-fullcolor-128.png`;

  const firstName = formatGreetingName(opts?.recipientName);
  const greeting = firstName ? `Hi ${escapeHtml(firstName)},` : "Hi there,";
  const issueLabel =
    posts.length === 1 ? "1 NEW FIELD NOTE" : `${posts.length} NEW FIELD NOTES`;
  const intro =
    posts.length === 1
      ? "One new Field Note published this week on Adroit Consulting."
      : `${posts.length} new Field Notes published this week on Adroit Consulting.`;

  const leadPost = posts[0];
  const secondaryPosts = posts.slice(1);

  const preheaderSource = leadPost
    ? `${leadPost.title}${leadPost.excerpt?.trim() ? ` — ${leadPost.excerpt.trim()}` : ""}`
    : intro;
  const safePreheader = escapeHtml(preheaderSource.slice(0, 160));

  let leadHtml = "";
  if (leadPost) {
    const leadUrl = escapeHtml(buildPostUrl(leadPost.slug, base));
    const safeLeadTitle = escapeHtml(leadPost.title);
    const safeLeadExcerpt = leadPost.excerpt?.trim()
      ? escapeHtml(leadPost.excerpt.trim())
      : "";
    const categoryPill = buildCategoryPillHtml(leadPost.category);
    const metaRight = buildMetaRightHtml(leadPost);
    const safeCoverUrl = resolveEmailSafeImageUrl(leadPost.ogImage, base);

    leadHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
        <tr>
          <td style="padding: 24px 0 6px 0;">
            <span style="font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #C8102E; text-transform: uppercase; vertical-align: middle;">01 &middot; Lead</span>
            ${categoryPill ? `<span style="display: inline-block; width: 8px;"></span>${categoryPill}` : ""}
            ${metaRight ? `<span style="display: inline-block; width: 8px;"></span>${metaRight}` : ""}
          </td>
        </tr>
        ${
          safeCoverUrl
            ? `<tr>
                <td style="padding: 10px 0 14px 0;">
                  <a href="${leadUrl}" style="display: block; text-decoration: none;">
                    <img src="${escapeHtml(safeCoverUrl)}" alt="${safeLeadTitle}" width="520" style="display: block; width: 100%; max-width: 520px; height: auto; border-radius: 4px; border: 1px solid #E5E7EB;" />
                  </a>
                </td>
              </tr>`
            : ""
        }
        <tr>
          <td style="padding: 6px 0 8px 0;">
            <h2 style="margin: 0; font-family: Georgia, 'Times New Roman', serif; font-size: 22px; font-weight: 700; line-height: 1.28; letter-spacing: -0.01em;">
              <a href="${leadUrl}" class="email-heading" style="color: #0B1D3A; text-decoration: none;">${safeLeadTitle}</a>
            </h2>
          </td>
        </tr>
        ${
          safeLeadExcerpt
            ? `<tr>
                <td style="padding: 0 0 14px 0;">
                  <p class="email-prose" style="margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 15px; line-height: 1.6; color: #374151;">${safeLeadExcerpt}</p>
                </td>
              </tr>`
            : ""
        }
        <tr>
          <td style="padding: 0 0 24px 0;">
            <a href="${leadUrl}" class="email-link-accent" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; font-weight: 700; color: #C8102E; text-decoration: none; letter-spacing: 0.01em;">
              Read the full note &rarr;
            </a>
          </td>
        </tr>
      </table>
    `;
  }

  const secondaryHtml = secondaryPosts
    .map((post, idx) => {
      const indexLabel = String(idx + 2).padStart(2, "0");
      const postUrl = escapeHtml(buildPostUrl(post.slug, base));
      const safeTitle = escapeHtml(post.title);
      const safeExcerpt = post.excerpt?.trim() ? escapeHtml(post.excerpt.trim()) : "";
      const categoryPill = buildCategoryPillHtml(post.category);
      const metaRight = buildMetaRightHtml(post);

      return `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-rule" style="border-collapse: collapse; border-top: 1px solid #E5E7EB;">
          <tr>
            <td width="34" valign="top" style="padding: 20px 10px 20px 0; font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 12px; font-weight: 700; color: #C8102E; letter-spacing: 0.04em;">
              ${indexLabel}
            </td>
            <td valign="top" style="padding: 20px 0;">
              ${
                categoryPill || metaRight
                  ? `<div style="margin: 0 0 7px 0;">${categoryPill}${categoryPill && metaRight ? `<span style="display: inline-block; width: 8px;"></span>` : ""}${metaRight}</div>`
                  : ""
              }
              <h3 style="margin: 0 0 6px 0; font-family: Georgia, 'Times New Roman', serif; font-size: 17px; font-weight: 700; line-height: 1.32;">
                <a href="${postUrl}" class="email-heading" style="color: #0B1D3A; text-decoration: none;">${safeTitle}</a>
              </h3>
              ${
                safeExcerpt
                  ? `<p class="email-prose" style="margin: 0 0 10px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.55; color: #4B5563;">${safeExcerpt}</p>`
                  : ""
              }
              <a href="${postUrl}" class="email-link-accent" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; font-weight: 600; color: #C8102E; text-decoration: none;">
                Read note &rarr;
              </a>
            </td>
          </tr>
        </table>
      `;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light dark" />
  <meta name="supported-color-schemes" content="light dark" />
  <title>Adroit Field Notes Weekly</title>
  <style>
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    @media (prefers-color-scheme: dark) {
      .email-bg { background-color: #090F1A !important; }
      .email-shell { background-color: #111C30 !important; border-color: #24344D !important; }
      .email-body-bg { background-color: #111C30 !important; }
      .email-footer { background-color: #0D1627 !important; border-top-color: #24344D !important; }
      .email-heading { color: #F8FAFC !important; }
      .email-prose { color: #CBD5E1 !important; }
      .email-muted { color: #94A3B8 !important; }
      .email-rule { border-top-color: #24344D !important; border-bottom-color: #24344D !important; }
      .email-btn { background-color: #C8102E !important; color: #FFFFFF !important; }
      .email-link-accent { color: #F87171 !important; }
    }
    @media only screen and (max-width: 600px) {
      .email-outer-pad { padding: 14px 8px !important; }
      .email-inner-pad { padding-left: 20px !important; padding-right: 20px !important; }
    }
  </style>
</head>
<body class="email-bg" style="margin: 0; padding: 0; background-color: #F4F5F7; -webkit-font-smoothing: antialiased;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; mso-hide: all;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-bg" style="background-color: #F4F5F7; border-collapse: collapse;">
    <tr>
      <td align="center" class="email-outer-pad" style="padding: 28px 16px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="email-shell" style="width: 100%; max-width: 600px; background-color: #FFFFFF; border: 1px solid #E2E6EC; border-collapse: separate; border-radius: 6px; overflow: hidden;">
          <!-- Top Crimson Rule -->
          <tr>
            <td style="height: 3px; background-color: #C8102E; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>
          <!-- Navy Masthead -->
          <tr>
            <td class="email-inner-pad" style="background-color: #0B1D3A; padding: 20px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
                <tr>
                  <td valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
                      <tr>
                        <td valign="middle" style="padding-right: 12px;">
                          <a href="${escapeHtml(base)}" style="text-decoration: none; display: block;">
                            <img src="${escapeHtml(logoUrl)}" alt="Adroit Consulting" width="32" height="32" style="display: block; width: 32px; height: 32px; border: 0;" />
                          </a>
                        </td>
                        <td valign="middle">
                          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #FFFFFF; line-height: 1.2;">
                            Adroit Consulting
                          </div>
                          <div style="font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #9FB0C8; margin-top: 2px;">
                            Field Notes &middot; Weekly Dispatch
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle" style="font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 10px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #CBD5E1; white-space: nowrap;">
                    ${escapeHtml(issueLabel)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Opener -->
          <tr>
            <td class="email-body-bg email-inner-pad" style="background-color: #FFFFFF; padding: 26px 32px 0 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-rule" style="border-collapse: collapse; border-bottom: 1px solid #E5E7EB;">
                <tr>
                  <td style="padding-bottom: 20px;">
                    <p class="email-muted" style="margin: 0 0 8px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; color: #6B7280;">
                      ${greeting}
                    </p>
                    <h1 class="email-heading" style="margin: 0 0 8px 0; font-family: Georgia, 'Times New Roman', serif; font-size: 25px; font-weight: 700; line-height: 1.22; letter-spacing: -0.015em; color: #0B1D3A;">
                      This week in Field Notes
                    </h1>
                    <p class="email-prose" style="margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.55; color: #4B5563;">
                      ${escapeHtml(intro)}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Stories -->
          <tr>
            <td class="email-body-bg email-inner-pad" style="background-color: #FFFFFF; padding: 0 32px;">
              ${leadHtml}
              ${secondaryHtml}
            </td>
          </tr>
          <!-- Closing Actions -->
          <tr>
            <td class="email-body-bg email-inner-pad" style="background-color: #FFFFFF; padding: 4px 32px 28px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-rule" style="border-collapse: collapse; border-top: 1px solid #E5E7EB;">
                <tr>
                  <td style="padding-top: 22px;">
                    <a href="${escapeHtml(fieldNotesUrl)}" class="email-btn" style="display: inline-block; background-color: #0B1D3A; color: #FFFFFF; padding: 11px 22px; border-radius: 4px; text-decoration: none; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; font-weight: 600; letter-spacing: 0.01em;">
                      Browse all Field Notes
                    </a>
                    <span style="display: inline-block; width: 14px;"></span>
                    <a href="${escapeHtml(atlasUrl)}" class="email-muted" style="display: inline-block; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; font-weight: 600; color: #4B5563; text-decoration: none; padding: 8px 0;">
                      Explore Adroit Atlas &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td class="email-footer email-inner-pad" style="background-color: #F7F8FA; border-top: 1px solid #E5E7EB; padding: 20px 32px;">
              <p class="email-heading" style="margin: 0 0 4px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: #0B1D3A;">
                Adroit Consulting LLC
              </p>
              <p class="email-muted" style="margin: 0 0 8px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 1.55; color: #6B7280;">
                You are receiving the weekly Field Notes digest because you opted in on Adroit Consulting.
              </p>
              <p class="email-muted" style="margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 1.55; color: #6B7280;">
                <a href="${escapeHtml(settingsUrl)}" class="email-link-accent" style="color: #0B1D3A; text-decoration: underline;">Manage preferences</a>
                &nbsp;&middot;&nbsp;
                <a href="${escapeHtml(unsubscribeUrl)}" class="email-link-accent" style="color: #0B1D3A; text-decoration: underline;">Unsubscribe</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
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
