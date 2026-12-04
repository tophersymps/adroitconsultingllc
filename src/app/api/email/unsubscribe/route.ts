import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/api-security";
import { unsubscribeByToken } from "@/lib/db/service";

async function extractToken(req: NextRequest): Promise<string> {
  const queryToken = req.nextUrl.searchParams.get("token")?.trim();
  if (queryToken) {
    return queryToken;
  }

  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("application/json")) {
    const body = (await req.json().catch(() => null)) as { token?: unknown } | null;
    if (body && typeof body.token === "string") {
      return body.token.trim();
    }
    return "";
  }

  if (contentType.includes("application/x-www-form-urlencoded")) {
    const raw = await req.text().catch(() => "");
    const params = new URLSearchParams(raw);
    return params.get("token")?.trim() ?? "";
  }

  return "";
}

/**
 * POST /api/email/unsubscribe
 *
 * Intentionally skips checkOrigin: RFC 8058 mail clients send cross-origin
 * one-click POST requests without our site's Origin header. The unguessable
 * UUID unsubscribe_token acts as the bearer capability credential.
 */
export async function POST(req: NextRequest) {
  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json(
      { error: "Too many requests. Please try again shortly." },
      { status: 429 },
    );
  }

  const token = await extractToken(req);
  if (!token) {
    return NextResponse.json(
      { error: "Missing unsubscribe token." },
      { status: 400 },
    );
  }

  const { unsubscribed, error } = await unsubscribeByToken(token);
  if (error) {
    console.error("[email-unsubscribe] DB error:", error.message);
    return NextResponse.json(
      { error: "Unable to process unsubscribe request." },
      { status: 500 },
    );
  }

  return NextResponse.json({ status: "ok", unsubscribed });
}
