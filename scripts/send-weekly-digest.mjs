#!/usr/bin/env node
/**
 * Idempotent CLI dispatch script for sending the weekly Field Notes digest
 * to opted-in, verified, active subscribers via Resend.
 *
 * Usage:
 *   node scripts/send-weekly-digest.mjs [--days 7] [--dry-run] [--to <email>] [--preview-to <email>] [--limit <n>] [--site-url <url>]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const BLOG_DIR = path.join(REPO_ROOT, "content", "blog");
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

function printUsage() {
  console.log(`Usage:
  node scripts/send-weekly-digest.mjs [options]

Options:
  --days <n>          Lookback window in UTC calendar days (default: 7, max: 31)
  --dry-run           Print included posts and eligible recipient count without sending
  --to <email>        Restrict live send to a single matching subscribed user
  --preview-to <email> Send one un-tracked [Preview] digest directly to <email> (no DB reads/writes)
  --limit <n>         Cap number of recipients processed in this run
  --site-url <url>    Override base site URL (default: NEXT_PUBLIC_SITE_URL or https://adroit.io)
  -h, --help          Show this help message
`);
}

function loadEnvLocal() {
  const envPath = path.join(REPO_ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function parseArgs(argv) {
  const args = {
    days: 7,
    dryRun: false,
    to: "",
    previewTo: "",
    limit: null,
    siteUrl: "",
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      args.help = true;
    } else if (arg === "--dry-run") {
      args.dryRun = true;
    } else if (arg === "--days" && argv[i + 1]) {
      const parsed = Number.parseInt(argv[++i], 10);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
        throw new Error("--days must be an integer between 1 and 31");
      }
      args.days = parsed;
    } else if (arg.startsWith("--days=")) {
      const parsed = Number.parseInt(arg.slice("--days=".length), 10);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
        throw new Error("--days must be an integer between 1 and 31");
      }
      args.days = parsed;
    } else if (arg === "--to" && argv[i + 1]) {
      args.to = argv[++i].trim().toLowerCase();
    } else if (arg.startsWith("--to=")) {
      args.to = arg.slice("--to=".length).trim().toLowerCase();
    } else if (arg === "--preview-to" && argv[i + 1]) {
      args.previewTo = argv[++i].trim();
    } else if (arg.startsWith("--preview-to=")) {
      args.previewTo = arg.slice("--preview-to=".length).trim();
    } else if (arg === "--limit" && argv[i + 1]) {
      const parsed = Number.parseInt(argv[++i], 10);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error("--limit must be a positive integer");
      }
      args.limit = parsed;
    } else if (arg.startsWith("--limit=")) {
      const parsed = Number.parseInt(arg.slice("--limit=".length), 10);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error("--limit must be a positive integer");
      }
      args.limit = parsed;
    } else if (arg === "--site-url" && argv[i + 1]) {
      args.siteUrl = argv[++i].trim();
    } else if (arg.startsWith("--site-url=")) {
      args.siteUrl = arg.slice("--site-url=".length).trim();
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }

  return args;
}

function parseFrontmatter(raw) {
  const lines = raw.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return [null, raw];
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (end === -1) return [null, raw];
  const fm = {};
  for (const line of lines.slice(1, end)) {
    const ci = line.indexOf(":");
    if (ci === -1) continue;
    const k = line.slice(0, ci).trim();
    let v = line.slice(ci + 1).trim();
    if (v === "true") v = true;
    else if (v === "false") v = false;
    else if (v.startsWith("[")) {
      v = v
        .slice(1, -1)
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    } else {
      v = v.replace(/^["']|["']$/g, "");
    }
    fm[k] = v;
  }
  return [fm, lines.slice(end + 1).join("\n")];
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

function parsePostDateUtcDay(dateStr) {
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

function loadRecentPublishedPosts(days) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const cutoffUtc = todayUtc - days * MS_PER_DAY;
  const files = fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith(".mdx")).sort();
  const matched = [];

  for (const file of files) {
    const raw = fs.readFileSync(path.join(BLOG_DIR, file), "utf8");
    const [fm] = parseFrontmatter(raw);
    if (!fm) continue;
    const status = fm.status === "draft" ? "draft" : "published";
    if (status === "draft") continue;

    const title = typeof fm.title === "string" ? fm.title.trim() : "";
    const date = typeof fm.date === "string" ? fm.date.trim() : "";
    const day = parsePostDateUtcDay(date);
    if (!title || day === null) continue;

    if (day <= todayUtc && day > cutoffUtc) {
      const fileSlug = file.replace(/\.mdx$/, "");
      const slug =
        typeof fm.slug === "string" && fm.slug.trim() ? fm.slug.trim() : fileSlug;
      matched.push({
        slug,
        title,
        excerpt: typeof fm.excerpt === "string" ? fm.excerpt.trim() : "",
        category: typeof fm.category === "string" ? fm.category.trim() : undefined,
        readTime: typeof fm.readTime === "string" ? fm.readTime.trim() : undefined,
        date,
        day,
      });
    }
  }

  matched.sort((a, b) => b.day - a.day);
  return matched;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function resolveSiteUrl(override) {
  return (override || process.env.NEXT_PUBLIC_SITE_URL || "https://adroit.io").replace(
    /\/+$/,
    "",
  );
}

function formatGreetingName(recipientName) {
  const trimmed = recipientName?.trim();
  if (!trimmed) return null;
  return trimmed.split(/\s+/)[0] || null;
}

function buildMetadataLine(post) {
  return [post.category?.trim(), post.readTime?.trim(), post.date?.trim()]
    .filter(Boolean)
    .join(" · ");
}

function buildDigestEmailContent(posts, recipient, siteUrl) {
  const unsubscribeUrl = `${siteUrl}/unsubscribe?token=${encodeURIComponent(recipient.unsubscribe_token)}`;
  const oneClickUrl = `${siteUrl}/api/email/unsubscribe?token=${encodeURIComponent(recipient.unsubscribe_token)}`;
  const fieldNotesUrl = `${siteUrl}/field-notes`;
  const settingsUrl = `${siteUrl}/settings`;
  const subject =
    posts.length === 1
      ? `Adroit Field Notes Weekly: ${posts[0].title}`
      : `Adroit Field Notes Weekly (${posts.length} new posts)`;

  const firstName = formatGreetingName(recipient.name);
  const greetingText = firstName ? `Hi ${firstName},` : "Hi there,";
  const greetingHtml = firstName ? `Hi ${escapeHtml(firstName)},` : "Hi there,";
  const introText =
    posts.length === 1
      ? "Here is the new Field Note published this week on Adroit Consulting:"
      : `Here are the ${posts.length} new Field Notes published this week on Adroit Consulting:`;
  const introHtml =
    posts.length === 1
      ? "Here is the new Field Note published this week on Adroit Consulting."
      : `Here are the ${posts.length} new Field Notes published this week on Adroit Consulting.`;

  const textLines = [greetingText, "", introText, ""];
  posts.forEach((post, index) => {
    const postUrl = `${siteUrl}/field-notes/${encodeURIComponent(post.slug)}`;
    const metaLine = buildMetadataLine(post);
    textLines.push(`${index + 1}. ${post.title}`);
    if (metaLine) textLines.push(`   ${metaLine}`);
    if (post.excerpt) textLines.push(`   ${post.excerpt}`);
    textLines.push(`   Read: ${postUrl}`, "");
  });
  textLines.push(
    "---",
    `Browse all Field Notes: ${fieldNotesUrl}`,
    `Unsubscribe from weekly digest emails: ${unsubscribeUrl}`,
    `Manage preferences: ${settingsUrl}`,
  );

  const postCards = posts
    .map((post) => {
      const postUrl = escapeHtml(
        `${siteUrl}/field-notes/${encodeURIComponent(post.slug)}`,
      );
      const safeTitle = escapeHtml(post.title);
      const safeMeta = escapeHtml(buildMetadataLine(post));
      const safeExcerpt = post.excerpt ? escapeHtml(post.excerpt) : "";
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

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;">
      <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin-bottom: 10px;">
        Weekly Digest &middot; Field Notes
      </div>
      <p style="margin: 0 0 8px 0; font-size: 14px; color: #475569;">${greetingHtml}</p>
      <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.5; color: #0f172a;">
        ${escapeHtml(introHtml)}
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

  return {
    subject,
    oneClickUrl,
    text: textLines.join("\n"),
    html,
  };
}

async function main() {
  loadEnvLocal();
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  const recentPosts = loadRecentPublishedPosts(args.days);
  const siteUrl = resolveSiteUrl(args.siteUrl);

  console.log(`Window: last ${args.days} UTC days`);
  console.log(`Recent published posts (${recentPosts.length}):`);
  for (const post of recentPosts) {
    console.log(`  - ${post.title} (${post.slug}, ${post.date})`);
  }

  if (recentPosts.length === 0) {
    console.log("No published posts in window. Nothing to send.");
    return;
  }

  if (args.previewTo) {
    const emailPayload = buildDigestEmailContent(
      recentPosts,
      { name: null, unsubscribe_token: "preview-token" },
      siteUrl,
    );
    const previewSubject = `[Preview] ${emailPayload.subject}`;
    console.log(`Preview target: ${args.previewTo}`);
    console.log(`Preview subject: ${previewSubject}`);

    if (args.dryRun) {
      console.log("[dry-run] Preview email not sent.");
      return;
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      throw new Error("RESEND_API_KEY is not configured for preview send");
    }

    const from =
      process.env.POST_NOTIFICATION_FROM ||
      process.env.CONTACT_NOTIFICATION_FROM ||
      "Adroit Field Notes <contact@adroit.io>";

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [args.previewTo],
        subject: previewSubject,
        text: emailPayload.text,
        html: emailPayload.html,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => "(unable to read body)");
      throw new Error(`Resend failed (${response.status}): ${body.slice(0, 300)}`);
    }

    const data = await response.json().catch(() => ({}));
    console.log(`Preview email sent to ${args.previewTo} (resend_id=${data?.id ?? "unknown"}).`);
    return;
  }

  // Mandatory safety guard per AGENTS.md: dev-admin-ux holds real copied
  // user rows and uses the production Resend sender.
  if (process.env.NEON_BRANCH === "dev-admin-ux" && !args.dryRun && !args.to) {
    throw new Error(
      "Refusing live weekly digest broadcast while NEON_BRANCH=dev-admin-ux without --dry-run or --to <test-email>.",
    );
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not configured");
  }

  const postSlugs = recentPosts.map((p) => p.slug);
  const postMap = new Map(recentPosts.map((p) => [p.slug, p]));
  const sql = neon(databaseUrl);

  let recipients = await sql.query(
    `SELECT
       s.user_id,
       u.email,
       u.name,
       s.unsubscribe_token,
       COALESCE(
         ARRAY(
           SELECT p.slug
           FROM unnest($1::text[]) WITH ORDINALITY AS p(slug, ord)
           WHERE NOT EXISTS (
             SELECT 1
             FROM public.email_post_deliveries d
             WHERE d.post_slug = p.slug
               AND d.user_id = s.user_id
           )
           ORDER BY p.ord
         ),
         '{}'::text[]
       ) AS unsent_slugs
     FROM public.email_subscriptions s
     JOIN public."user" u ON u.id = s.user_id
     WHERE s.email_new_posts = true
       AND u.email IS NOT NULL
       AND u.emailverified = true
       AND u.deleted_at IS NULL
       AND u.frozen_at IS NULL
       AND EXISTS (
         SELECT 1
         FROM unnest($1::text[]) AS p(slug)
         WHERE NOT EXISTS (
           SELECT 1
           FROM public.email_post_deliveries d
           WHERE d.post_slug = p.slug
             AND d.user_id = s.user_id
         )
       )
     ORDER BY s.created_at ASC`,
    [postSlugs],
  );

  if (args.to) {
    recipients = recipients.filter(
      (row) => typeof row.email === "string" && row.email.trim().toLowerCase() === args.to,
    );
  }

  if (args.limit !== null) {
    recipients = recipients.slice(0, args.limit);
  }

  console.log(`Eligible recipients: ${recipients.length}`);

  if (args.dryRun) {
    console.log("[dry-run] No emails sent and no deliveries recorded.");
    return;
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured for live send");
  }

  const from =
    process.env.POST_NOTIFICATION_FROM ||
    process.env.CONTACT_NOTIFICATION_FROM ||
    "Adroit Field Notes <contact@adroit.io>";

  let sent = 0;
  let failed = 0;

  for (const recipient of recipients) {
    const recipientPosts = (recipient.unsent_slugs ?? [])
      .map((slug) => postMap.get(slug))
      .filter(Boolean);
    if (recipientPosts.length === 0) continue;

    const emailPayload = buildDigestEmailContent(recipientPosts, recipient, siteUrl);
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [recipient.email],
          subject: emailPayload.subject,
          text: emailPayload.text,
          html: emailPayload.html,
          headers: {
            "List-Unsubscribe": `<${emailPayload.oneClickUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        }),
      });

      if (!response.ok) {
        const body = await response.text().catch(() => "(unable to read body)");
        console.error(
          `[send-weekly-digest] Failed for ${recipient.email}: ${response.status} ${body.slice(0, 300)}`,
        );
        failed++;
        continue;
      }

      const data = await response.json().catch(() => ({}));
      const resendId = typeof data?.id === "string" ? data.id : null;
      const slugsToRecord = recipientPosts.map((p) => p.slug);
      const userIdsToRecord = recipientPosts.map(() => recipient.user_id);
      const resendIdsToRecord = recipientPosts.map(() => resendId);

      await sql.query(
        `INSERT INTO public.email_post_deliveries (post_slug, user_id, resend_id)
         SELECT slug, uid, rid
         FROM unnest($1::text[], $2::uuid[], $3::text[]) AS t(slug, uid, rid)
         ON CONFLICT (post_slug, user_id) DO NOTHING`,
        [slugsToRecord, userIdsToRecord, resendIdsToRecord],
      );
      sent++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[send-weekly-digest] Error sending to ${recipient.email}: ${msg}`);
      failed++;
    }
  }

  console.log(`Summary: sent=${sent}, failed=${failed}, total=${recipients.length}`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`[send-weekly-digest] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
