/**
 * POST /api/payments/coupons/validate — authenticated coupon/voucher code
 * validation (SEC-01, SEC-02, SEC-05, SEC-13, SEC-14).
 */
import { NextRequest, NextResponse } from "next/server";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import {
  getActiveCouponUsage,
  getCouponByCodeHash,
  getUserAccountEligibility,
  userHasActiveSubscription,
  userOwnsAllCourses,
} from "@/lib/db/payments";
import { getPaymentProvider } from "@/lib/payments/index";
import {
  computeDiscountedPricing,
  normalizeCouponCode,
} from "@/lib/payments/pricing";
import {
  checkCouponMatchesTarget,
  enforcePaymentRateLimit,
  isUuid,
  loadCommercialTarget,
  mapPaymentError,
  requirePaymentsEnabled,
  resolveRedeemTarget,
} from "@/lib/payments/route-guards";
import { hashCouponCode } from "@/lib/payments/voucher-codes";
import { getSessionUser } from "@/lib/session";
import type {
  CouponValidationRequest,
  CouponValidationResponse,
  PurchaseTargetType,
} from "@/shared/contracts-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_TARGETS: readonly PurchaseTargetType[] = [
  "course",
  "bundle",
  "subscription_plan",
];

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
    routeKey: "coupons:validate",
    userId: user.id,
    userMax: 10,
    ipMax: 20,
    windowSeconds: 300,
  });
  if (rateLimited) return rateLimited;

  let body: Partial<CouponValidationRequest>;
  try {
    body = (await req.json()) as Partial<CouponValidationRequest>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON" },
      { status: 400 },
    );
  }

  if (typeof body.code !== "string" || body.code.trim().length < 2) {
    return errResponse("CODE_INVALID");
  }

  const eligibility = await getUserAccountEligibility(user.id);
  if (!eligibility.eligible) {
    return errResponse("ACCOUNT_INELIGIBLE");
  }

  const normalizedCode = normalizeCouponCode(body.code);
  const coupon = await getCouponByCodeHash(hashCouponCode(normalizedCode));
  const nowMs = Date.now();

  if (!coupon || !coupon.active) {
    return errResponse("CODE_INVALID");
  }
  const isBatch = coupon.batchId !== null;
  if (coupon.startsAt && nowMs < Date.parse(coupon.startsAt)) {
    return errResponse("CODE_INVALID");
  }
  if (coupon.expiresAt && nowMs > Date.parse(coupon.expiresAt)) {
    return errResponse(isBatch ? "CODE_INVALID" : "COUPON_EXPIRED");
  }

  // Resolve target (explicit from Paywall, or single-target auto-resolve on /atlas/redeem)
  let targetType: PurchaseTargetType;
  let targetId: string;
  let autoResolved = false;

  if (body.targetType !== undefined || body.targetId !== undefined) {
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
    targetType = body.targetType;
    targetId = body.targetId;
  } else {
    const resolved = await resolveRedeemTarget(coupon);
    if (!resolved.ok) {
      return errResponse(resolved.errorCode);
    }
    targetType = resolved.targetType;
    targetId = resolved.targetId;
    autoResolved = true;
  }

  const provider = getPaymentProvider();
  const target = await loadCommercialTarget(targetType, targetId, provider.id);
  if (!target) {
    return errResponse("TARGET_UNAVAILABLE");
  }

  const scopeMatches = await checkCouponMatchesTarget(
    coupon,
    targetType,
    targetId,
  );
  if (!scopeMatches) {
    return errResponse(isBatch ? "CODE_INVALID" : "COUPON_SCOPE_MISMATCH");
  }

  // SEC-05: Enforce caps BEFORE ALREADY_OWNED so exhausted codes cannot be probed
  const usage = await getActiveCouponUsage(coupon.id, user.id);
  if (coupon.maxRedemptions !== null && usage.totalUsed >= coupon.maxRedemptions) {
    return errResponse(isBatch ? "CODE_INVALID" : "COUPON_EXHAUSTED");
  }
  if (usage.userUsed >= coupon.maxPerUser) {
    return errResponse(isBatch ? "CODE_INVALID" : "COUPON_USER_LIMIT_REACHED");
  }

  if (targetType === "subscription_plan") {
    if (await userHasActiveSubscription(user.id)) {
      return errResponse("ALREADY_SUBSCRIBED");
    }
  } else if (await userOwnsAllCourses(user.id, target.courseIds)) {
    return errResponse("ALREADY_OWNED");
  }

  const pricing = computeDiscountedPricing(
    target.listPriceCents,
    targetType,
    {
      kind: coupon.kind,
      percentOff: coupon.percentOff,
      amountOffCents: coupon.amountOffCents,
      scopeType: coupon.scopeType,
    },
    true,
  );
  if (!pricing.ok) {
    return errResponse(pricing.errorCode);
  }

  const codeDisplay = coupon.code ?? coupon.codeHint;
  const message =
    pricing.netTotalCents === 0
      ? `100% off with ${codeDisplay} (no card required).`
      : coupon.kind === "percent" && coupon.percentOff
        ? `${codeDisplay} applied: ${coupon.percentOff}% off.`
        : `${codeDisplay} applied.`;

  const payload: CouponValidationResponse = {
    ok: true,
    valid: true,
    code: codeDisplay,
    kind: coupon.kind,
    percentOff: coupon.percentOff,
    amountOffCents: coupon.amountOffCents,
    listPriceCents: pricing.listPriceCents,
    discountCents: pricing.discountCents,
    netTotalCents: pricing.netTotalCents,
    requiresCard: pricing.requiresCard,
    message,
    ...(autoResolved && targetType !== "subscription_plan"
      ? {
          resolvedTarget: {
            targetType,
            targetId: target.targetId,
            title: target.title,
          },
        }
      : {}),
  };

  return NextResponse.json(payload);
}
