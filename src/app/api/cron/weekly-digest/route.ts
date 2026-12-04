import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { posts } from "@/data/posts";
import {
  listDigestRecipientsForPosts,
  recordPostEmailDeliveries,
} from "@/lib/db/service";
import {
  selectRecentPublishedPosts,
  sendWeeklyDigestEmail,
} from "@/lib/post-notifications";

export const dynamic = "force-dynamic";

function isAuthorized(authHeader: string | null, secret: string): boolean {
  const expected = Buffer.from(`Bearer ${secret}`, "utf8");
  const actual = Buffer.from(authHeader ?? "", "utf8");
  if (actual.length !== expected.length) return false;
  return timingSafeEqual(actual, expected);
}

function clampDays(raw: string | null): number {
  const parsed = Number.parseInt(raw ?? "7", 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 7;
  return Math.min(parsed, 31);
}

/**
 * GET /api/cron/weekly-digest
 *
 * Triggered Mondays at 14:00 UTC by Vercel Cron (with Bearer CRON_SECRET).
 * Selects published Field Notes from the last 7 UTC calendar days and sends
 * one digest email per opted-in verified subscriber with unsent posts.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.error("[weekly-digest-cron] CRON_SECRET is not configured");
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 500 },
    );
  }

  if (!isAuthorized(req.headers.get("authorization"), cronSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const dryRunParam = req.nextUrl.searchParams.get("dryRun");
  const dryRun = dryRunParam === "1" || dryRunParam === "true";
  const days = clampDays(req.nextUrl.searchParams.get("days"));

  if (process.env.NEON_BRANCH === "dev-admin-ux" && !dryRun) {
    return NextResponse.json(
      { error: "Refusing live weekly digest broadcast on dev-admin-ux." },
      { status: 403 },
    );
  }

  const recentPosts = selectRecentPublishedPosts(posts, { days });
  if (recentPosts.length === 0) {
    return NextResponse.json({
      status: "ok",
      dryRun,
      postsCount: 0,
      recipientsCount: 0,
      sent: 0,
      failed: 0,
    });
  }

  const postSlugs = recentPosts.map((post) => post.slug);
  const { data: recipients, error } = await listDigestRecipientsForPosts(postSlugs);
  if (error) {
    console.error("[weekly-digest-cron] DB error loading recipients:", error.message);
    return NextResponse.json(
      { error: "Failed to load digest recipients." },
      { status: 500 },
    );
  }

  if (dryRun) {
    return NextResponse.json({
      status: "ok",
      dryRun: true,
      postsCount: recentPosts.length,
      postSlugs,
      recipientsCount: recipients.length,
      sent: 0,
      failed: 0,
    });
  }

  const postMap = new Map(recentPosts.map((post) => [post.slug, post]));
  let sent = 0;
  let failed = 0;

  for (const recipient of recipients) {
    const recipientPosts = recipient.unsent_slugs
      .map((slug) => postMap.get(slug))
      .filter((post): post is (typeof recentPosts)[number] => Boolean(post));

    if (recipientPosts.length === 0) continue;

    const result = await sendWeeklyDigestEmail({
      posts: recipientPosts,
      to: recipient.email,
      recipientName: recipient.name,
      unsubscribeToken: recipient.unsubscribe_token,
    });

    if (!result.sent) {
      failed++;
      continue;
    }

    const { error: recordError } = await recordPostEmailDeliveries(
      recipientPosts.map((post) => ({
        post_slug: post.slug,
        user_id: recipient.user_id,
        resend_id: result.resendId,
      })),
    );
    if (recordError) {
      console.error(
        `[weekly-digest-cron] Sent digest to user ${recipient.user_id} but failed to record deliveries:`,
        recordError.message,
      );
    }
    sent++;
  }

  return NextResponse.json({
    status: "ok",
    dryRun: false,
    postsCount: recentPosts.length,
    recipientsCount: recipients.length,
    sent,
    failed,
  });
}
