/**
 * POST /api/payments/vouchers/redeem — atomic zero-card course/bundle unlock
 * for 100%-off vouchers (or fixed coupons >= list price) (SEC-01, SEC-02,
 * SEC-05, SEC-14, SEC-15).
 */
import { NextRequest, NextResponse } from "next/server";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import { getCouponByCodeHash } from "@/lib/db/payments";
import { redeemVoucher } from "@/lib/payments/checkout-service";
import { normalizeCouponCode } from "@/lib/payments/pricing";
import {
  enforcePaymentRateLimit,
  mapPaymentError,
  requirePaymentsEnabled,
  resolveRedeemTarget,
} from "@/lib/payments/route-guards";
import { hashCouponCode } from "@/lib/payments/voucher-codes";
import { getSessionUser } from "@/lib/session";
import type {
  VoucherRedeemRequest,
  VoucherRedeemResponse,
} from "@/shared/contracts-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errResponse(code: string) {
  const mapped = mapPaymentError(code);
  return NextResponse.json(
    { ok: false, errorCode: mapped.errorCode, error: mapped.error },
    { status: mapped.status },
  );
}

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
    routeKey: "vouchers:redeem",
    userId: user.id,
    userMax: 5,
    ipMax: 10,
    windowSeconds: 900,
  });
  if (rateLimited) return rateLimited;

  let body: Partial<VoucherRedeemRequest>;
  try {
    body = (await req.json()) as Partial<VoucherRedeemRequest>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON" },
      { status: 400 },
    );
  }

  if (typeof body.code !== "string" || body.code.trim().length < 2) {
    return errResponse("CODE_INVALID");
  }

  let targetType: "course" | "bundle";
  let targetId: string;

  if (body.targetType !== undefined || body.targetId !== undefined) {
    const resolved = await resolveRedeemTarget(
      {
        id: "",
        code: null,
        codeHash: "",
        codeHint: "",
        kind: "voucher_100",
        percentOff: 100,
        amountOffCents: null,
        subDuration: "once",
        subDurationMonths: null,
        scopeType: "course",
        startsAt: null,
        expiresAt: null,
        maxRedemptions: 1,
        maxPerUser: 1,
        active: true,
        batchId: null,
      },
      body.targetType,
      body.targetId,
    );
    if (!resolved.ok) {
      return NextResponse.json(
        { ok: false, error: "Invalid targetType or targetId" },
        { status: 400 },
      );
    }
    targetType = resolved.targetType;
    targetId = resolved.targetId;
  } else {
    const coupon = await getCouponByCodeHash(
      hashCouponCode(normalizeCouponCode(body.code)),
    );
    if (!coupon) {
      return errResponse("CODE_INVALID");
    }
    const resolved = await resolveRedeemTarget(coupon);
    if (!resolved.ok) {
      return errResponse(resolved.errorCode);
    }
    targetType = resolved.targetType;
    targetId = resolved.targetId;
  }

  const result = await redeemVoucher({
    userId: user.id,
    customerEmail: user.email,
    rawCode: body.code,
    targetType,
    targetId,
  });

  if (!result.ok) {
    return errResponse(result.errorCode);
  }

  return NextResponse.json({
    ok: true,
    orderId: result.orderId,
    unlockedCourseIds: result.unlockedCourseIds,
    unlockedSeriesSlugs: result.unlockedSeriesSlugs,
  } satisfies VoucherRedeemResponse);
}
