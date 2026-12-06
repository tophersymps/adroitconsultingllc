const MS_PER_DAY = 86_400_000;

const MONTHS = {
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

const SHORT_MONTHS = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

/**
 * Curated spotlight mapping strictly using publicly launched Atlas series from
 * `PUBLICLY_LAUNCHED_SERIES` (never stealth `hermes-consultant*` courses).
 */
const ATLAS_SPOTLIGHTS = {
  "sf-agentforce-specialist": {
    slug: "sf-agentforce-specialist",
    name: "Salesforce Agentforce Specialist",
    lessonCount: 61,
    description:
      "Prompt engineering, Data 360, agent design, governance, and multi-agent orchestration on Salesforce.",
  },
  "sf-data360-consultant": {
    slug: "sf-data360-consultant",
    name: "Salesforce Data 360 Consultant",
    lessonCount: 52,
    description:
      "Ingestion, identity resolution, calculated insights, and real-time activation in Data Cloud.",
  },
  "sf-omni-consultant": {
    slug: "sf-omni-consultant",
    name: "Salesforce OmniStudio Consultant Certification",
    lessonCount: 62,
    description:
      "FlexCards, OmniScripts, Data Mappers, and Integration Procedures built for production delivery.",
  },
  "salesforce-architect": {
    slug: "salesforce-architect",
    name: "Salesforce System Architect Primer",
    lessonCount: 90,
    description:
      "Integration patterns, identity, data modeling, and governance decisions for enterprise orgs.",
  },
  "ai-adoption": {
    slug: "ai-adoption",
    name: "AI Adoption",
    lessonCount: 40,
    description:
      "Practical rollout playbooks, governance, and team enablement for enterprise AI delivery.",
  },
  "agentic-ai": {
    slug: "agentic-ai",
    name: "Agentic AI Implementation Path",
    lessonCount: 90,
    description:
      "Build reliable tool-using agents, eval harnesses, guardrails, and production workflows from scratch.",
  },
};

const DARK_MODE_CSS = `
      .email-bg { background-color: #090F1A !important; }
      .email-shell { background-color: #111C30 !important; border-color: #24344D !important; }
      .email-body-bg { background-color: #111C30 !important; }
      .email-footer { background-color: #0D1627 !important; border-top-color: #24344D !important; }
      .email-heading { color: #F8FAFC !important; }
      .email-prose { color: #CBD5E1 !important; }
      .email-muted { color: #94A3B8 !important; }
      .email-rule { border-top-color: #24344D !important; border-bottom-color: #24344D !important; }
      .email-spotlight { background-color: #16233A !important; border-color: #24344D !important; border-left-color: #C8102E !important; }
      .email-btn-cell { background-color: #C8102E !important; }
      .email-btn-link { color: #FFFFFF !important; }
      .email-link-accent { color: #F87171 !important; }
      .email-cover-img { border-color: #24344D !important; }`;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function isValidCalendarDate(year, monthIndex, day) {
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
export function parsePostDateUtcDay(dateStr) {
  if (!dateStr) return null;
  const trimmed = String(dateStr).trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/.exec(trimmed);
  if (isoMatch) {
    const year = Number.parseInt(isoMatch[1], 10);
    const monthIndex = Number.parseInt(isoMatch[2], 10) - 1;
    const day = Number.parseInt(isoMatch[3], 10);
    return isValidCalendarDate(year, monthIndex, day)
      ? Date.UTC(year, monthIndex, day)
      : null;
  }

  const namedMatch = /^([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})$/.exec(trimmed);
  if (namedMatch) {
    const monthIndex = MONTHS[namedMatch[1].toLowerCase()];
    const day = Number.parseInt(namedMatch[2], 10);
    const year = Number.parseInt(namedMatch[3], 10);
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
export function selectRecentPublishedPosts(allPosts, opts) {
  const days = opts?.days ?? 7;
  const now = opts?.now ?? new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const cutoffUtc = todayUtc - days * MS_PER_DAY;

  const matched = [];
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

export function resolveSiteUrl(siteUrl) {
  return (siteUrl || process.env.NEXT_PUBLIC_SITE_URL || "https://adroit.io").replace(
    /\/+$/,
    "",
  );
}

export function appendUtmParams(url, campaignIso) {
  if (!campaignIso) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("utm_source", "weekly-digest");
    parsed.searchParams.set("utm_medium", "email");
    parsed.searchParams.set("utm_campaign", campaignIso);
    return parsed.toString();
  } catch {
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}utm_source=weekly-digest&utm_medium=email&utm_campaign=${encodeURIComponent(campaignIso)}`;
  }
}

export function buildPostUrl(slug, siteUrl, campaignIso) {
  const base = resolveSiteUrl(siteUrl);
  const url = `${base}/field-notes/${encodeURIComponent(slug)}`;
  return campaignIso ? appendUtmParams(url, campaignIso) : url;
}

export function buildUnsubscribeUrl(token, siteUrl) {
  const base = resolveSiteUrl(siteUrl);
  return `${base}/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function buildOneClickUnsubscribeUrl(token, siteUrl) {
  const base = resolveSiteUrl(siteUrl);
  return `${base}/api/email/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function computeTotalReadMinutes(posts) {
  let total = 0;
  for (const post of posts) {
    if (!post?.readTime) continue;
    const match = /(\d+)/.exec(String(post.readTime));
    if (match) {
      total += Number.parseInt(match[1], 10);
    }
  }
  return total;
}

export function formatDigestIssueDate(posts, now) {
  let ts = now instanceof Date ? now.getTime() : null;
  if (ts === null) {
    for (const post of posts) {
      const parsedDay = parsePostDateUtcDay(post?.date);
      if (parsedDay !== null && (ts === null || parsedDay > ts)) {
        ts = parsedDay;
      }
    }
  }
  const dateObj = new Date(ts ?? Date.now());
  const year = dateObj.getUTCFullYear();
  const monthIdx = dateObj.getUTCMonth();
  const day = dateObj.getUTCDate();
  const iso = `${year}-${String(monthIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const display = `${SHORT_MONTHS[monthIdx]} ${day}, ${year}`;
  return { display, iso };
}

function truncateAtWordBoundary(text, maxLength) {
  const clean = String(text).trim();
  if (clean.length <= maxLength) return clean;
  const slice = clean.slice(0, maxLength - 3);
  const lastSpace = slice.lastIndexOf(" ");
  const cut = lastSpace >= Math.floor(maxLength * 0.5) ? slice.slice(0, lastSpace) : slice;
  return `${cut.replace(/[,:;.\-\s]+$/, "")}...`;
}

export function buildWeeklyDigestSubject(posts) {
  if (!posts || posts.length === 0) {
    return "Adroit Field Notes Weekly";
  }
  if (posts.length === 1) {
    return `Adroit Field Notes: ${posts[0].title}`;
  }
  const leadTitle = truncateAtWordBoundary(posts[0].title, 68);
  const extraCount = posts.length - 1;
  return `${leadTitle} (+${extraCount} more Field Note${extraCount === 1 ? "" : "s"})`;
}

export function resolveDigestAtlasSpotlight(posts) {
  const lead = posts && posts.length > 0 ? posts[0] : null;
  if (!lead) return ATLAS_SPOTLIGHTS["agentic-ai"];

  const tagsText = Array.isArray(lead.tags) ? lead.tags.join(" ") : "";
  const haystack = `${lead.category ?? ""} ${lead.title ?? ""} ${tagsText}`.toLowerCase();

  if (haystack.includes("agentforce")) {
    return ATLAS_SPOTLIGHTS["sf-agentforce-specialist"];
  }
  if (
    haystack.includes("data cloud") ||
    haystack.includes("data 360") ||
    haystack.includes("data360")
  ) {
    return ATLAS_SPOTLIGHTS["sf-data360-consultant"];
  }
  if (haystack.includes("omnistudio") || haystack.includes("omni-studio")) {
    return ATLAS_SPOTLIGHTS["sf-omni-consultant"];
  }
  if (haystack.includes("salesforce")) {
    return ATLAS_SPOTLIGHTS["salesforce-architect"];
  }
  if (
    haystack.includes("project management") ||
    haystack.includes("adoption") ||
    haystack.includes("marketing") ||
    haystack.includes("leadership") ||
    haystack.includes("strategy")
  ) {
    return ATLAS_SPOTLIGHTS["ai-adoption"];
  }
  return ATLAS_SPOTLIGHTS["agentic-ai"];
}

function formatGreetingName(recipientName) {
  const trimmed = recipientName?.trim();
  if (!trimmed) return null;
  const firstWord = trimmed.split(/\s+/)[0];
  return firstWord || null;
}

function buildMetadataLine(post) {
  return [post.category?.trim(), post.readTime?.trim(), post.date?.trim()]
    .filter(Boolean)
    .join(" · ");
}

function getCategoryBadgeColors(category) {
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
 * paths resolve against `siteUrl`; remote URLs must use https://.
 */
function resolveEmailSafeImageUrl(imagePath, siteUrl) {
  if (!imagePath) return null;
  const trimmed = String(imagePath).trim();
  if (!trimmed) return null;

  const isSafeRelative = trimmed.startsWith("/") && !trimmed.startsWith("//");
  const isSafeHttps = /^https:\/\//i.test(trimmed);
  if (!isSafeRelative && !isSafeHttps) return null;

  const pathOnly = trimmed.split(/[?#]/)[0] ?? "";
  if (!/\.(?:jpe?g|png)$/i.test(pathOnly)) return null;

  return isSafeRelative ? `${siteUrl}${trimmed}` : trimmed;
}

function buildCategoryPillHtml(category) {
  const label = category?.trim();
  if (!label) return "";
  const { fg, bg } = getCategoryBadgeColors(label);
  return `<span style="display: inline-block; padding: 3px 8px; border-radius: 3px; background-color: ${bg}; color: ${fg}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 10px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; vertical-align: middle;">${escapeHtml(label)}</span>`;
}

function buildMetaRightHtml(post) {
  const parts = [post.readTime?.trim(), post.date?.trim()].filter(Boolean);
  if (parts.length === 0) return "";
  return `<span class="email-muted" style="font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 11px; color: #6B7280; vertical-align: middle;">${escapeHtml(parts.join(" · "))}</span>`;
}

function normalizeEditorNote(rawNote) {
  if (typeof rawNote !== "string") return "";
  return rawNote.trim().slice(0, 600);
}

export function buildWeeklyDigestText(posts, unsubscribeToken, opts) {
  const base = resolveSiteUrl(opts?.siteUrl);
  const issueDate = formatDigestIssueDate(posts, opts?.now);
  const totalMinutes = computeTotalReadMinutes(posts);
  const cleanNote = normalizeEditorNote(opts?.editorNote);
  const unsubscribeUrl = buildUnsubscribeUrl(unsubscribeToken, base);
  const fieldNotesUrl = appendUtmParams(`${base}/field-notes`, issueDate.iso);
  const spotlight = resolveDigestAtlasSpotlight(posts);
  const spotlightUrl = appendUtmParams(`${base}/atlas/${spotlight.slug}`, issueDate.iso);
  const settingsUrl = `${base}/settings`;
  const firstName = formatGreetingName(opts?.recipientName);
  const greeting = firstName ? `Hi ${firstName},` : "Hi there,";
  const countLead =
    posts.length === 1
      ? "One new Field Note published this week on Adroit Consulting"
      : `${posts.length} new Field Notes published this week on Adroit Consulting`;
  const intro =
    totalMinutes > 0 ? `${countLead} (~${totalMinutes} min total read):` : `${countLead}:`;

  const lines = [
    `ADROIT FIELD NOTES · WEEKLY DISPATCH (${issueDate.display})`,
    "",
    greeting,
    "",
    intro,
    "",
  ];

  if (cleanNote) {
    lines.push("Editor's note:", cleanNote, "");
  }

  posts.forEach((post, index) => {
    const postUrl = buildPostUrl(post.slug, base, issueDate.iso);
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
    `From Adroit Atlas (${spotlight.lessonCount} lessons): ${spotlight.name}`,
    `Explore path: ${spotlightUrl}`,
    "",
    "Have a question on any of these? Hit reply — it goes straight to our team.",
    "---",
    `Browse all Field Notes: ${fieldNotesUrl}`,
    `Unsubscribe from weekly digest emails: ${unsubscribeUrl}`,
    `Manage preferences: ${settingsUrl}`,
  );

  return lines.join("\n");
}

export function buildWeeklyDigestHtml(posts, unsubscribeToken, opts) {
  const base = resolveSiteUrl(opts?.siteUrl);
  const issueDate = formatDigestIssueDate(posts, opts?.now);
  const totalMinutes = computeTotalReadMinutes(posts);
  const unsubscribeUrl = buildUnsubscribeUrl(unsubscribeToken, base);
  const fieldNotesUrl = appendUtmParams(`${base}/field-notes`, issueDate.iso);
  const atlasUrl = appendUtmParams(`${base}/atlas`, issueDate.iso);
  const spotlight = resolveDigestAtlasSpotlight(posts);
  const spotlightUrl = appendUtmParams(`${base}/atlas/${spotlight.slug}`, issueDate.iso);
  const settingsUrl = `${base}/settings`;
  const logoUrl = `${base}/adroit-logo-fullcolor-128.png`;
  const previewDark = opts?.previewTheme === "dark";
  const cleanNote = normalizeEditorNote(opts?.editorNote);
  const noteHtml = cleanNote
    ? `
          <!-- Editor's Note -->
          <tr>
            <td class="email-body-bg email-inner-pad" style="background-color: #FFFFFF; padding: 20px 32px 0 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-spotlight" style="border-collapse: separate; background-color: #FAFBFD; border: 1px solid #E5E7EB; border-left: 3px solid #C8102E; border-radius: 4px;">
                <tr>
                  <td style="padding: 14px 16px;">
                    <div style="font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #C8102E; margin-bottom: 6px;">
                      Editor&apos;s Note
                    </div>
                    ${cleanNote
                      .split(/\r?\n+/)
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .map(
                        (paragraph, pIdx, arr) =>
                          `<p class="email-prose" style="margin: ${pIdx === arr.length - 1 ? "0" : "0 0 8px 0"}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 14px; line-height: 1.58; color: #374151;">${escapeHtml(paragraph)}</p>`,
                      )
                      .join("")}
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
    : "";

  const firstName = formatGreetingName(opts?.recipientName);
  const greeting = firstName ? `Hi ${escapeHtml(firstName)},` : "Hi there,";
  const issueStamp = `${issueDate.display} &middot; ${posts.length} ${posts.length === 1 ? "NOTE" : "NOTES"}`;
  const baseIntro =
    posts.length === 1
      ? "One new Field Note published this week on Adroit Consulting"
      : `${posts.length} new Field Notes published this week on Adroit Consulting`;
  const intro =
    totalMinutes > 0 ? `${baseIntro} &middot; ~${totalMinutes} min total read.` : `${baseIntro}.`;

  const leadPost = posts[0];
  const secondaryPosts = posts.slice(1);

  const preheaderSource = leadPost
    ? `${leadPost.title}${leadPost.excerpt?.trim() ? ` — ${leadPost.excerpt.trim()}` : ""}`
    : baseIntro;
  const safePreheader = escapeHtml(preheaderSource.slice(0, 160));

  let leadHtml = "";
  if (leadPost) {
    const leadUrl = escapeHtml(buildPostUrl(leadPost.slug, base, issueDate.iso));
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
                    <img src="${escapeHtml(safeCoverUrl)}" alt="${safeLeadTitle}" width="536" class="email-cover-img" style="display: block; width: 100%; max-width: 536px; height: auto; border-radius: 4px; border: 1px solid #E5E7EB;" />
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
      const postUrl = escapeHtml(buildPostUrl(post.slug, base, issueDate.iso));
      const safeTitle = escapeHtml(post.title);
      const safeExcerpt = post.excerpt?.trim() ? escapeHtml(post.excerpt.trim()) : "";
      const categoryPill = buildCategoryPillHtml(post.category);
      const metaRight = buildMetaRightHtml(post);
      const safeThumbUrl = resolveEmailSafeImageUrl(post.ogImage, base);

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
            ${
              safeThumbUrl
                ? `<td width="96" valign="top" class="email-thumb-cell" style="padding: 20px 0 20px 14px;">
                    <a href="${postUrl}" style="display: block; text-decoration: none;">
                      <img src="${escapeHtml(safeThumbUrl)}" alt="${safeTitle}" width="88" height="58" class="email-cover-img" style="display: block; width: 88px; height: 58px; object-fit: cover; border-radius: 4px; border: 1px solid #E5E7EB;" />
                    </a>
                  </td>`
                : ""
            }
          </tr>
        </table>
      `;
    })
    .join("");

  const colorSchemeValue = previewDark ? "dark" : "light dark";
  const bodyBg = previewDark ? "#090F1A" : "#F4F5F7";

  return `<!DOCTYPE html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="${colorSchemeValue}" />
  <meta name="supported-color-schemes" content="${colorSchemeValue}" />
  <title>Adroit Field Notes Weekly</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style>
    :root { color-scheme: ${colorSchemeValue}; supported-color-schemes: ${colorSchemeValue}; }
    ${previewDark ? DARK_MODE_CSS : ""}
    @media (prefers-color-scheme: dark) {${DARK_MODE_CSS}
    }
    @media only screen and (max-width: 600px) {
      .email-outer-pad { padding: 14px 8px !important; }
      .email-inner-pad { padding-left: 20px !important; padding-right: 20px !important; }
    }
    @media only screen and (max-width: 480px) {
      .email-masthead-cell { display: block !important; width: 100% !important; }
      .email-masthead-meta { display: block !important; width: 100% !important; text-align: left !important; padding-top: 10px !important; }
      .email-thumb-cell { display: none !important; }
    }
  </style>
</head>
<body class="email-bg" style="margin: 0; padding: 0; background-color: ${bodyBg}; -webkit-font-smoothing: antialiased;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; mso-hide: all;">
    ${safePreheader}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-bg" style="background-color: ${bodyBg}; border-collapse: collapse;">
    <tr>
      <td align="center" class="email-outer-pad" style="padding: 28px 16px;">
        <!--[if mso]>
        <table role="presentation" align="center" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 600px;">
        <tr>
        <td>
        <![endif]-->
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
                  <td valign="middle" class="email-masthead-cell">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
                      <tr>
                        <td valign="middle" style="padding-right: 12px;">
                          <a href="${escapeHtml(appendUtmParams(base, issueDate.iso))}" style="text-decoration: none; display: block;">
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
                  <td align="right" valign="middle" class="email-masthead-meta" style="font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 10px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #CBD5E1; white-space: nowrap;">
                    ${issueStamp}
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
                      ${intro}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          ${noteHtml}
          <!-- Stories -->
          <tr>
            <td class="email-body-bg email-inner-pad" style="background-color: #FFFFFF; padding: 0 32px;">
              ${leadHtml}
              ${secondaryHtml}
            </td>
          </tr>
          <!-- Contextual Atlas Spotlight -->
          <tr>
            <td class="email-body-bg email-inner-pad" style="background-color: #FFFFFF; padding: 6px 32px 16px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="email-spotlight" style="border-collapse: separate; background-color: #F8FAFC; border: 1px solid #E5E7EB; border-left: 3px solid #0B1D3A; border-radius: 4px;">
                <tr>
                  <td style="padding: 16px 18px;">
                    <div class="email-muted" style="font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #6B7280; margin-bottom: 6px;">
                      From Adroit Atlas &middot; Recommended Path
                    </div>
                    <h3 style="margin: 0 0 4px 0; font-family: Georgia, 'Times New Roman', serif; font-size: 16px; font-weight: 700; line-height: 1.3;">
                      <a href="${escapeHtml(spotlightUrl)}" class="email-heading" style="color: #0B1D3A; text-decoration: none;">${escapeHtml(spotlight.name)}</a>
                    </h3>
                    <div class="email-muted" style="font-family: SFMono-Regular, Consolas, 'Liberation Mono', Menlo, monospace; font-size: 11px; color: #6B7280; margin-bottom: 6px;">
                      ${spotlight.lessonCount} lessons &middot; Self-paced path
                    </div>
                    <p class="email-prose" style="margin: 0 0 10px 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; line-height: 1.5; color: #4B5563;">
                      ${escapeHtml(spotlight.description)}
                    </p>
                    <a href="${escapeHtml(spotlightUrl)}" class="email-link-accent" style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; font-weight: 700; color: #C8102E; text-decoration: none;">
                      Explore path &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Closing Actions -->
          <tr>
            <td class="email-body-bg email-inner-pad" style="background-color: #FFFFFF; padding: 8px 32px 24px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
                <tr>
                  <td style="padding-top: 8px;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse; display: inline-table; vertical-align: middle;">
                      <tr>
                        <td bgcolor="#0B1D3A" class="email-btn-cell" style="background-color: #0B1D3A; border-radius: 4px;">
                          <a href="${escapeHtml(fieldNotesUrl)}" class="email-btn-link" style="display: inline-block; padding: 11px 22px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; font-weight: 600; color: #FFFFFF; text-decoration: none; letter-spacing: 0.01em;">
                            Browse all Field Notes
                          </a>
                        </td>
                      </tr>
                    </table>
                    <span style="display: inline-block; width: 14px;"></span>
                    <a href="${escapeHtml(atlasUrl)}" class="email-muted" style="display: inline-block; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 13px; font-weight: 600; color: #4B5563; text-decoration: none; padding: 8px 0; vertical-align: middle;">
                      All Atlas courses &rarr;
                    </a>
                  </td>
                </tr>
                <tr>
                  <td style="padding-top: 16px;">
                    <p class="email-muted" style="margin: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; font-size: 12px; line-height: 1.5; color: #6B7280;">
                      Have a question on any of these? Hit reply &mdash; it goes straight to our team.
                    </p>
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
        <!--[if mso]>
        </td>
        </tr>
        </table>
        <![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}
