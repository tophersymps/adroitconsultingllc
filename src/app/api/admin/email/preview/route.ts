import { NextRequest, NextResponse } from "next/server";
import { posts } from "@/data/posts";
import { requireAdminApi, writeAuditLog } from "@/lib/admin";
import { checkOrigin, checkRateLimit, getClientIp } from "@/lib/api-security";
import { getSupabaseServerClient } from "@/lib/db/server";
import {
  buildWeeklyDigestHtml,
  buildWeeklyDigestSubject,
  selectRecentPublishedPosts,
  sendWeeklyDigestEmail,
} from "@/lib/post-notifications";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clampDays(value: unknown): number {
  if (typeof value === "string") {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed)) return 7;
    return Math.min(Math.max(parsed, 1), 31);
  }
  if (typeof value !== "number" || !Number.isFinite(value)) return 7;
  return Math.min(Math.max(Math.trunc(value), 1), 31);
}

export async function GET(req: NextRequest) {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const days = clampDays(req.nextUrl.searchParams.get("days"));
  const theme = req.nextUrl.searchParams.get("theme") === "dark" ? "dark" : "light";
  const rawNote = req.nextUrl.searchParams.get("note");
  const editorNote =
    typeof rawNote === "string" && rawNote.trim()
      ? rawNote.trim().slice(0, 600)
      : undefined;
  const recentPosts = selectRecentPublishedPosts(posts, { days });
  if (recentPosts.length === 0) {
    return NextResponse.json({
      ok: true,
      postsCount: 0,
      subject: null,
      html: null,
    });
  }

  let recipientName: string | null = null;
  try {
    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const rawName = (user as { user_metadata?: { name?: unknown } } | null)
      ?.user_metadata?.name;
    if (typeof rawName === "string" && rawName.trim()) {
      recipientName = rawName.trim();
    }
  } catch {
    recipientName = null;
  }

  const subject = `[Preview] ${buildWeeklyDigestSubject(recentPosts)}`;
  const html = buildWeeklyDigestHtml(recentPosts, "preview-token", {
    recipientName,
    siteUrl: req.nextUrl.origin,
    previewTheme: theme,
    ...(editorNote ? { editorNote } : {}),
  });

  return NextResponse.json({
    ok: true,
    postsCount: recentPosts.length,
    subject,
    html,
  });
}

export async function POST(req: NextRequest) {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const originErr = checkOrigin(req);
  if (originErr) {
    return NextResponse.json({ ok: false, error: originErr }, { status: 403 });
  }

  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json(
      { ok: false, error: "Too many requests" },
      { status: 429 },
    );
  }

  const body = (await req.json().catch(() => null)) as {
    to?: unknown;
    days?: unknown;
    editorNote?: unknown;
  } | null;

  let targetEmail = "";
  if (body && typeof body.to === "string" && body.to.trim()) {
    targetEmail = body.to.trim();
    if (targetEmail.length > 320 || !EMAIL_RE.test(targetEmail)) {
      return NextResponse.json(
        { ok: false, error: "Please provide a valid recipient email." },
        { status: 400 },
      );
    }
  } else {
    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    targetEmail = user?.email?.trim() ?? "";
    if (!targetEmail || !EMAIL_RE.test(targetEmail)) {
      return NextResponse.json(
        { ok: false, error: "Could not resolve an email address for your account." },
        { status: 400 },
      );
    }
  }

  const days = clampDays(body?.days);
  const recentPosts = selectRecentPublishedPosts(posts, { days });
  if (recentPosts.length === 0) {
    return NextResponse.json(
      { ok: false, error: `No published Field Notes found in the last ${days} days.` },
      { status: 400 },
    );
  }

  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json(
      { ok: false, error: "RESEND_API_KEY is not configured in this environment." },
      { status: 503 },
    );
  }

  const editorNote =
    body && typeof body.editorNote === "string" && body.editorNote.trim()
      ? body.editorNote.trim().slice(0, 600)
      : undefined;

  const result = await sendWeeklyDigestEmail({
    posts: recentPosts,
    to: targetEmail,
    unsubscribeToken: "preview-token",
    subjectPrefix: "[Preview]",
    ...(editorNote ? { editorNote } : {}),
  });

  if (!result.sent) {
    return NextResponse.json(
      { ok: false, error: result.error || "Resend failed to send preview email." },
      { status: 502 },
    );
  }

  await writeAuditLog({
    actorUserId: gate.userId,
    action: "email.preview_send",
    targetType: "email",
    targetId: targetEmail,
    details: {
      days,
      postsCount: recentPosts.length,
      resendId: result.resendId ?? null,
      hasEditorNote: Boolean(editorNote),
    },
  });

  return NextResponse.json({
    ok: true,
    to: targetEmail,
    postsCount: recentPosts.length,
    resendId: result.resendId,
  });
}
