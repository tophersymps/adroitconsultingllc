/**
 * POST /api/auth/change-password — change the signed-in user's password.
 *
 * Uses Managed Better Auth (Neon Auth) `getAuthServer().changePassword(...)`
 * wrapped in `withAuthCookies` so rotated session cookies propagate cleanly.
 * Upstream failures are logged server-side (status + code only) and mapped to
 * fixed safe client messages.
 */
import { NextRequest, NextResponse } from "next/server";
import { getAuthServer, isAuthConfigured } from "@/lib/auth/server";
import { checkRateLimit, getClientIp, checkOrigin } from "@/lib/api-security";
import { withAuthCookies } from "@/lib/auth/cookie-jar";

const MAX_PASSWORD = 128;

export function POST(req: NextRequest): Promise<Response> {
  return withAuthCookies(() => handleChangePassword(req));
}

async function handleChangePassword(req: NextRequest): Promise<Response> {
  const originError = checkOrigin(req);
  if (originError) {
    return NextResponse.json({ error: "Forbidden origin" }, { status: 403 });
  }

  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json(
      { error: "Too many attempts. Please try again later." },
      { status: 429 },
    );
  }

  if (!isAuthConfigured()) {
    return NextResponse.json(
      { error: "Authentication service is unavailable." },
      { status: 503 },
    );
  }

  let currentPassword = "";
  let newPassword = "";
  let revokeOtherSessions = true;
  try {
    const body = (await req.json()) as {
      currentPassword?: unknown;
      newPassword?: unknown;
      revokeOtherSessions?: unknown;
    };
    currentPassword =
      typeof body.currentPassword === "string" ? body.currentPassword : "";
    newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    if (typeof body.revokeOtherSessions === "boolean") {
      revokeOtherSessions = body.revokeOtherSessions;
    }
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (!currentPassword || currentPassword.length > MAX_PASSWORD) {
    return NextResponse.json(
      { error: "Enter your current password." },
      { status: 400 },
    );
  }
  if (!newPassword || newPassword.length < 6) {
    return NextResponse.json(
      { error: "New password must be at least 6 characters." },
      { status: 400 },
    );
  }
  if (newPassword.length > MAX_PASSWORD) {
    return NextResponse.json(
      { error: `New password must be ${MAX_PASSWORD} characters or fewer.` },
      { status: 400 },
    );
  }
  if (newPassword === currentPassword) {
    return NextResponse.json(
      { error: "New password must be different from your current password." },
      { status: 400 },
    );
  }

  try {
    const auth = getAuthServer();
    const session = await auth.getSession();
    if (!session.data?.user) {
      return NextResponse.json(
        { error: "Please sign in again to change your password." },
        { status: 401 },
      );
    }

    const { error } = await auth.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions,
    });

    if (error) {
      console.error("[change-password] changePassword failed", {
        status: error.status,
        code: error.code,
      });
      const code = String(error.code ?? "").toUpperCase();
      if (
        code.includes("INVALID_PASSWORD") ||
        error.status === 400 ||
        error.status === 401
      ) {
        return NextResponse.json(
          { error: "Current password is incorrect." },
          { status: 400 },
        );
      }
      return NextResponse.json(
        { error: "Could not update your password. Please try again." },
        { status: 400 },
      );
    }

    return NextResponse.json({ status: "ok" });
  } catch {
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
