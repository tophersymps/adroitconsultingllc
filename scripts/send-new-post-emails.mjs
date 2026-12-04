#!/usr/bin/env node
/**
 * Idempotent CLI dispatch script for sending new Field Notes emails to
 * opted-in, verified, active subscribers via Resend.
 *
 * Usage:
 *   node scripts/send-new-post-emails.mjs --slug <post-slug> [--dry-run] [--to <email>] [--limit <n>] [--site-url <url>]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { neon } from "@neondatabase/serverless";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const BLOG_DIR = path.join(REPO_ROOT, "content", "blog");

function printUsage() {
  console.log(`Usage:
  node scripts/send-new-post-emails.mjs --slug <slug> [options]

Options:
  --slug <slug>       Post slug matching content/blog/<slug>.mdx (required)
  --dry-run           Print post metadata and eligible recipient count without sending
  --to <email>        Restrict live send to a single matching email address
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
    slug: "",
    dryRun: false,
    to: "",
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
    } else if (arg === "--slug" && argv[i + 1]) {
      args.slug = argv[++i].trim();
    } else if (arg.startsWith("--slug=")) {
      args.slug = arg.slice("--slug=".length).trim();
    } else if (arg === "--to" && argv[i + 1]) {
      args.to = argv[++i].trim().toLowerCase();
    } else if (arg.startsWith("--to=")) {
      args.to = arg.slice("--to=".length).trim().toLowerCase();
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

function loadPost(slug) {
  const filePath = path.join(BLOG_DIR, `${slug}.mdx`);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Post file not found: ${filePath}`);
  }
  const raw = fs.readFileSync(filePath, "utf8");
  const [fm] = parseFrontmatter(raw);
  if (!fm) {
    throw new Error(`Missing frontmatter in ${filePath}`);
  }
  const status = fm.status === "draft" ? "draft" : "published";
  if (status === "draft") {
    throw new Error(`Post "${slug}" has status "draft" and cannot be emailed`);
  }
  const title = typeof fm.title === "string" ? fm.title.trim() : "";
  if (!title) {
    throw new Error(`Post "${slug}" is missing a title`);
  }
  return {
    slug: typeof fm.slug === "string" && fm.slug.trim() ? fm.slug.trim() : slug,
    title,
    excerpt: typeof fm.excerpt === "string" ? fm.excerpt.trim() : "",
    category: typeof fm.category === "string" ? fm.category.trim() : undefined,
    date: typeof fm.date === "string" ? fm.date.trim() : undefined,
    readTime: typeof fm.readTime === "string" ? fm.readTime.trim() : undefined,
    author: typeof fm.author === "string" ? fm.author.trim() : undefined,
  };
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
  return [post.category?.trim(), post.readTime?.trim()].filter(Boolean).join(" · ");
}

function buildEmailContent(post, recipient, siteUrl) {
  const postUrl = `${siteUrl}/field-notes/${encodeURIComponent(post.slug)}`;
  const unsubscribeUrl = `${siteUrl}/unsubscribe?token=${encodeURIComponent(recipient.unsubscribe_token)}`;
  const oneClickUrl = `${siteUrl}/api/email/unsubscribe?token=${encodeURIComponent(recipient.unsubscribe_token)}`;
  const settingsUrl = `${siteUrl}/settings`;
  const subject = `New Field Note: ${post.title}`;
  const firstName = formatGreetingName(recipient.name);
  const greetingText = firstName ? `Hi ${firstName},` : "Hi there,";
  const greetingHtml = firstName ? `Hi ${escapeHtml(firstName)},` : "Hi there,";
  const metaLine = buildMetadataLine(post);

  const textLines = [
    greetingText,
    "",
    "A new Field Note was just published on Adroit Consulting:",
    "",
    post.title,
  ];
  if (metaLine) textLines.push(metaLine);
  if (post.excerpt) textLines.push("", post.excerpt);
  textLines.push(
    "",
    `Read the full article: ${postUrl}`,
    "",
    "---",
    `Unsubscribe from new post emails: ${unsubscribeUrl}`,
    `Manage preferences: ${settingsUrl}`,
  );

  const safeTitle = escapeHtml(post.title);
  const safeMeta = metaLine ? escapeHtml(metaLine) : "";
  const safeExcerpt = post.excerpt ? escapeHtml(post.excerpt) : "";
  const safePostUrl = escapeHtml(postUrl);
  const safeUnsubscribeUrl = escapeHtml(unsubscribeUrl);
  const safeSettingsUrl = escapeHtml(settingsUrl);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px;">
      <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #2563eb; margin-bottom: 10px;">
        Field Notes
      </div>
      <p style="margin: 0 0 14px 0; font-size: 14px; color: #475569;">${greetingHtml}</p>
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

  return {
    subject,
    postUrl,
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

  if (!args.slug) {
    printUsage();
    throw new Error("--slug is required");
  }

  // Mandatory safety guard per AGENTS.md: dev-admin-ux holds real copied
  // user rows and uses the production Resend sender.
  if (process.env.NEON_BRANCH === "dev-admin-ux" && !args.dryRun && !args.to) {
    throw new Error(
      "Refusing live broadcast while NEON_BRANCH=dev-admin-ux without --dry-run or --to <test-email>.",
    );
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not configured");
  }

  const post = loadPost(args.slug);
  const siteUrl = resolveSiteUrl(args.siteUrl);
  const postUrl = `${siteUrl}/field-notes/${encodeURIComponent(post.slug)}`;
  const subject = `New Field Note: ${post.title}`;

  const sql = neon(databaseUrl);
  let recipients = await sql.query(
    `SELECT s.user_id, u.email, u.name, s.unsubscribe_token
     FROM public.email_subscriptions s
     JOIN public."user" u ON u.id = s.user_id
     WHERE s.email_new_posts = true
       AND u.email IS NOT NULL
       AND u.emailverified = true
       AND u.deleted_at IS NULL
       AND u.frozen_at IS NULL
       AND NOT EXISTS (
         SELECT 1
         FROM public.email_post_deliveries d
         WHERE d.post_slug = $1
           AND d.user_id = s.user_id
       )
     ORDER BY s.created_at ASC`,
    [post.slug],
  );

  if (args.to) {
    recipients = recipients.filter(
      (row) => typeof row.email === "string" && row.email.trim().toLowerCase() === args.to,
    );
  }

  if (args.limit !== null) {
    recipients = recipients.slice(0, args.limit);
  }

  console.log(`Post: ${post.title} (${post.slug})`);
  console.log(`URL: ${postUrl}`);
  console.log(`Subject: ${subject}`);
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
    const emailPayload = buildEmailContent(post, recipient, siteUrl);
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
          `[send-new-post-emails] Failed for ${recipient.email}: ${response.status} ${body.slice(0, 300)}`,
        );
        failed++;
        continue;
      }

      const data = await response.json().catch(() => ({}));
      const resendId = typeof data?.id === "string" ? data.id : null;

      await sql.query(
        `INSERT INTO public.email_post_deliveries (post_slug, user_id, resend_id)
         VALUES ($1, $2::uuid, $3)
         ON CONFLICT (post_slug, user_id) DO NOTHING`,
        [post.slug, recipient.user_id, resendId],
      );
      sent++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[send-new-post-emails] Error sending to ${recipient.email}: ${msg}`);
      failed++;
    }
  }

  console.log(`Summary: sent=${sent}, failed=${failed}, total=${recipients.length}`);
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`[send-new-post-emails] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
