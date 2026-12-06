/**
 * GET / POST / DELETE /api/bookmarks
 *
 * Syncs saved Field Notes and Atlas lessons across devices for signed-in users.
 * Unauthenticated GETs return `{ ok: true, signedIn: false, bookmarks: [] }` so
 * local-only browsers never log auth errors on hydration.
 */
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/db/server";
import {
  deleteUserBookmark,
  listUserBookmarks,
  upsertUserBookmark,
} from "@/lib/db/service";
import {
  checkOrigin,
  checkRateLimit,
  getClientIp,
  sanitiseDbError,
} from "@/lib/api-security";
import type { SavedBookmark } from "@/lib/bookmarks";

const BOOKMARK_ID_RE = /^[a-zA-Z0-9/_:-]{1,200}$/;

function isValidBookmarkId(id: unknown): id is string {
  return typeof id === "string" && BOOKMARK_ID_RE.test(id) && !id.includes("..");
}

function isValidBookmarkHref(href: unknown): href is string {
  return (
    typeof href === "string" &&
    href.length > 0 &&
    href.length <= 300 &&
    href.startsWith("/") &&
    !href.startsWith("//") &&
    !href.includes("..")
  );
}

export async function GET() {
  try {
    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { ok: true, signedIn: false, bookmarks: [] },
        { status: 200, headers: { "Cache-Control": "no-store" } },
      );
    }

    const { data, error } = await listUserBookmarks(user.id);
    if (error) {
      return NextResponse.json(
        { error: sanitiseDbError(error) },
        { status: 500 },
      );
    }

    const bookmarks: SavedBookmark[] = data.map((row) => ({
      id: row.bookmark_id,
      kind: row.kind,
      href: row.href,
      title: row.title,
      savedAt: row.saved_at,
    }));

    return NextResponse.json(
      { ok: true, signedIn: true, bookmarks },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return NextResponse.json(
      { error: sanitiseDbError(err as { message?: string }) },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const originErr = checkOrigin(req);
    if (originErr) {
      return NextResponse.json({ error: originErr }, { status: 403 });
    }
    if (!checkRateLimit(getClientIp(req))) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = (await req.json().catch(() => null)) as {
      id?: unknown;
      kind?: unknown;
      href?: unknown;
      title?: unknown;
      savedAt?: unknown;
    } | null;

    if (!body || !isValidBookmarkId(body.id)) {
      return NextResponse.json({ error: "Invalid bookmark id" }, { status: 400 });
    }
    if (body.kind !== "post" && body.kind !== "lesson") {
      return NextResponse.json(
        { error: "kind must be 'post' or 'lesson'" },
        { status: 400 },
      );
    }
    if (!isValidBookmarkHref(body.href)) {
      return NextResponse.json(
        { error: "href must be a relative site path" },
        { status: 400 },
      );
    }
    const cleanTitle =
      typeof body.title === "string" ? body.title.trim().slice(0, 300) : "";
    if (!cleanTitle) {
      return NextResponse.json(
        { error: "title is required" },
        { status: 400 },
      );
    }

    const savedAt =
      typeof body.savedAt === "string" && !Number.isNaN(Date.parse(body.savedAt))
        ? new Date(body.savedAt).toISOString()
        : undefined;

    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { error } = await upsertUserBookmark(user.id, {
      id: body.id,
      kind: body.kind,
      href: body.href,
      title: cleanTitle,
      savedAt,
    });
    if (error) {
      return NextResponse.json(
        { error: sanitiseDbError(error) },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: sanitiseDbError(err as { message?: string }) },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const originErr = checkOrigin(req);
    if (originErr) {
      return NextResponse.json({ error: originErr }, { status: 403 });
    }
    if (!checkRateLimit(getClientIp(req))) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const queryId = req.nextUrl.searchParams.get("id");
    let bodyId: unknown = queryId;
    if (!queryId) {
      const body = (await req.json().catch(() => null)) as {
        id?: unknown;
      } | null;
      bodyId = body?.id;
    }

    if (!isValidBookmarkId(bodyId)) {
      return NextResponse.json({ error: "Invalid bookmark id" }, { status: 400 });
    }

    const supabase = await getSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { error } = await deleteUserBookmark(user.id, bodyId);
    if (error) {
      return NextResponse.json(
        { error: sanitiseDbError(error) },
        { status: 500 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: sanitiseDbError(err as { message?: string }) },
      { status: 500 },
    );
  }
}
