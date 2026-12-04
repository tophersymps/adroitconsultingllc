import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServerClient } from "@/lib/db/server";
import { checkOrigin, checkRateLimit, getClientIp } from "@/lib/api-security";
import { getEmailSubscription, setEmailSubscription } from "@/lib/db/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "private, no-store" };

export async function GET(req: NextRequest) {
  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { error: "Not authenticated" },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const { data, error } = await getEmailSubscription(user.id);
  if (error) {
    console.error("[email-subscription] GET failed:", error.message);
    return NextResponse.json(
      { error: "Unable to load email subscription." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { emailNewPosts: data?.email_new_posts ?? false },
    { headers: NO_STORE_HEADERS },
  );
}

export async function PATCH(req: NextRequest) {
  const originErr = checkOrigin(req);
  if (originErr) {
    return NextResponse.json({ error: originErr }, { status: 403 });
  }

  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    emailNewPosts?: unknown;
  } | null;

  if (!body || typeof body !== "object" || typeof body.emailNewPosts !== "boolean") {
    return NextResponse.json(
      { error: "emailNewPosts must be a boolean." },
      { status: 400 },
    );
  }

  const { data, error } = await setEmailSubscription(user.id, body.emailNewPosts);
  if (error) {
    console.error("[email-subscription] PATCH failed:", error.message);
    return NextResponse.json(
      { error: "Unable to update email subscription." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { emailNewPosts: data?.email_new_posts ?? body.emailNewPosts },
    { headers: NO_STORE_HEADERS },
  );
}
