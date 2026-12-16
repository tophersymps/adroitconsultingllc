/**
 * POST /api/payments/checkout — initiates Stripe Checkout (or zero-card atomic
 * unlock when a 100% coupon applies) (SEC-01, SEC-02, SEC-06, SEC-07, SEC-09,
 * SEC-14, SEC-18).
 */
import { NextRequest, NextResponse } from "next/server";
import {
  canonicalSiteOrigin,
  checkStrictMutationOrigin,
  getClientIp,
} from "@/lib/api-security";
import { initiateCheckout } from "@/lib/payments/checkout-service";
import {
  enforcePaymentRateLimit,
  isUuid,
  mapPaymentError,
  requirePaymentsEnabled,
} from "@/lib/payments/route-guards";
import { sanitizePaymentReturnPath } from "@/lib/redirect";
import { getSessionUser } from "@/lib/session";
import type {
  CheckoutRequest,
  CheckoutResponse,
  PurchaseTargetType,
} from "@/shared/contracts-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_TARGETS: readonly PurchaseTargetType[] = [
  "course",
  "bundle",
  "subscription_plan",
];

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, errorCode: "UNAUTHORIZED", error: "Authentication required" },
      { status: 401 },
    );
  }

  const originErr = checkStrictMutationOrigin(req);
  if (originErr) {
    return NextResponse.json({ ok: false, error: originErr }, { status: 403 });
  }

  const disabled = await requirePaymentsEnabled();
  if (disabled) return disabled;

  const rateLimited = await enforcePaymentRateLimit(req, {
    routeKey: "checkout",
    userId: user.id,
    userMax: 5,
    ipMax: 10,
    windowSeconds: 600,
  });
  if (rateLimited) return rateLimited;

  let body: Partial<CheckoutRequest>;
  try {
    body = (await req.json()) as Partial<CheckoutRequest>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON" },
      { status: 400 },
    );
  }

  if (
    !body.targetType ||
    !VALID_TARGETS.includes(body.targetType) ||
    !isUuid(body.targetId)
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid targetType or targetId" },
      { status: 400 },
    );
  }
  if (
    body.expectedNetTotalCents !== undefined &&
    body.expectedNetTotalCents !== null &&
    (typeof body.expectedNetTotalCents !== "number" ||
      !Number.isInteger(body.expectedNetTotalCents) ||
      body.expectedNetTotalCents < 0)
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid expectedNetTotalCents" },
      { status: 400 },
    );
  }

  const origin = canonicalSiteOrigin(req);
  const cancelPath = sanitizePaymentReturnPath(body.returnPath, "/atlas");

  try {
    const result = await initiateCheckout({
      userId: user.id,
      customerEmail: user.email,
      customerName: user.name,
      targetType: body.targetType,
      targetId: body.targetId,
      couponCode: body.couponCode ?? null,
      clientIp: getClientIp(req),
      canonicalOrigin: origin,
      cancelPath,
      expectedNetTotalCents: body.expectedNetTotalCents ?? null,
    });

    if (!result.ok) {
      const mapped = mapPaymentError(result.errorCode);
      return NextResponse.json(
        { ok: false, errorCode: mapped.errorCode, error: mapped.error },
        { status: mapped.status },
      );
    }

    if (result.mode === "zero_card_unlocked") {
      return NextResponse.json({
        ok: true,
        mode: "zero_card_unlocked",
        orderId: result.orderId,
        unlockedCourseIds: result.unlockedCourseIds,
        unlockedSeriesSlugs: result.unlockedSeriesSlugs,
      } satisfies CheckoutResponse);
    }

    return NextResponse.json({
      ok: true,
      mode: "stripe_checkout",
      orderId: result.orderId,
      checkoutUrl: result.checkoutUrl,
      netTotalCents: result.netTotalCents,
    } satisfies CheckoutResponse);
  } catch (err) {
    console.error("[payments/checkout] unexpected error", err);
    return NextResponse.json(
      { ok: false, error: "Unable to start checkout right now" },
      { status: 500 },
    );
  }
}
