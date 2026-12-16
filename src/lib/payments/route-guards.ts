/**
 * src/lib/payments/route-guards.ts — shared fail-closed guards, persistent Neon
 * rate limiting, target resolution helpers, and non-leaky error mapping for
 * `/api/payments/*` routes (SEC-01, SEC-02, SEC-05, SEC-09).
 */
import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getClientIp } from "@/lib/api-security";
import {
  checkRateLimitAtomic,
  couponTargetsInclude,
  getBundleCommercialById,
  getCourseCommercialById,
  getSubscriptionPlanById,
  listCouponTargets,
  type CouponRecord,
} from "@/lib/db/payments";
import { getSiteFeatures } from "@/lib/feature-flags-server";
import { MIN_CHARGE_CENTS } from "@/lib/payments/pricing";
import { hashClientIp } from "@/lib/payments/voucher-codes";
import type {
  PaymentProviderId,
  PurchaseTargetType,
} from "@/shared/contracts-payments";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export const UNIFORM_INVALID_CODE_MESSAGE =
  "This code is not valid or is no longer active. Check the spelling and try again.";

export async function requirePaymentsEnabled(): Promise<NextResponse | null> {
  const flags = await getSiteFeatures();
  if (!flags.course_payments) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "PAYMENTS_DISABLED",
        error: "Course payments are currently unavailable.",
      },
      { status: 503 },
    );
  }
  return null;
}

export async function enforcePaymentRateLimit(
  req: NextRequest,
  opts: {
    routeKey: string;
    userId?: string;
    userMax?: number;
    ipMax: number;
    windowSeconds: number;
  },
): Promise<NextResponse | null> {
  const ipHash = hashClientIp(getClientIp(req));
  const ipLimit = await checkRateLimitAtomic(
    `ip:${opts.routeKey}:${ipHash}`,
    opts.ipMax,
    opts.windowSeconds,
  );
  if (!ipLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        errorCode: "RATE_LIMITED",
        error: "Too many attempts. Please wait a few minutes and try again.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(ipLimit.retryAfterSeconds) },
      },
    );
  }

  if (opts.userId && opts.userMax) {
    const userLimit = await checkRateLimitAtomic(
      `user:${opts.routeKey}:${opts.userId}`,
      opts.userMax,
      opts.windowSeconds,
    );
    if (!userLimit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          errorCode: "RATE_LIMITED",
          error: "Too many attempts. Please wait a few minutes and try again.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(userLimit.retryAfterSeconds) },
        },
      );
    }
  }

  return null;
}

export interface ResolvedCommercialTarget {
  targetType: PurchaseTargetType;
  targetId: string;
  title: string;
  listPriceCents: number;
  courseIds: string[];
}

/**
 * Load and validate that a target course, bundle, or plan is live, commercial,
 * and meets the `$0.50` floor (never stealth `granted` or `free`).
 */
export async function loadCommercialTarget(
  targetType: PurchaseTargetType,
  targetId: string,
  providerId: PaymentProviderId,
): Promise<ResolvedCommercialTarget | null> {
  if (targetType === "course") {
    const c = await getCourseCommercialById(targetId);
    if (
      !c ||
      c.status !== "live" ||
      (c.accessModel !== "one-time" && c.accessModel !== "sub-or-one-time") ||
      c.priceCents === null ||
      c.priceCents < MIN_CHARGE_CENTS
    ) {
      return null;
    }
    return {
      targetType: "course",
      targetId: c.id,
      title: c.title,
      listPriceCents: c.priceCents,
      courseIds: [c.id],
    };
  }

  if (targetType === "bundle") {
    const b = await getBundleCommercialById(targetId);
    if (!b || b.status !== "live" || b.priceCents < MIN_CHARGE_CENTS) {
      return null;
    }
    if (b.courses.length === 0) return null;
    const allCommercial = b.courses.every(
      (c) =>
        c.status === "live" &&
        (c.accessModel === "one-time" || c.accessModel === "sub-or-one-time") &&
        c.priceCents !== null &&
        c.priceCents >= MIN_CHARGE_CENTS,
    );
    if (!allCommercial) return null;
    return {
      targetType: "bundle",
      targetId: b.id,
      title: b.title,
      listPriceCents: b.priceCents,
      courseIds: b.courses.map((c) => c.courseId),
    };
  }

  const sp = await getSubscriptionPlanById(targetId);
  if (
    !sp ||
    !sp.active ||
    sp.provider !== providerId ||
    sp.priceCents < MIN_CHARGE_CENTS
  ) {
    return null;
  }
  return {
    targetType: "subscription_plan",
    targetId: sp.id,
    title: sp.name,
    listPriceCents: sp.priceCents,
    courseIds: [],
  };
}

/**
 * Resolve explicit target OR auto-resolve a single-target course/bundle code
 * (for `/atlas/redeem?code=...`).
 */
export async function resolveRedeemTarget(
  coupon: CouponRecord,
  explicitType?: unknown,
  explicitId?: unknown,
): Promise<
  | { ok: true; targetType: "course" | "bundle"; targetId: string }
  | { ok: false; errorCode: string }
> {
  if (explicitType !== undefined || explicitId !== undefined) {
    if (
      (explicitType !== "course" && explicitType !== "bundle") ||
      !isUuid(explicitId)
    ) {
      return { ok: false, errorCode: "INVALID_REQUEST" };
    }
    return { ok: true, targetType: explicitType, targetId: explicitId };
  }

  if (coupon.scopeType === "site_wide") {
    return { ok: false, errorCode: "SELECT_COURSE_REQUIRED" };
  }
  if (coupon.scopeType !== "course" && coupon.scopeType !== "bundle") {
    return {
      ok: false,
      errorCode: coupon.batchId ? "CODE_INVALID" : "COUPON_SCOPE_MISMATCH",
    };
  }

  const targets = await listCouponTargets(coupon.id);
  const matching = targets.filter((t) => t.targetType === coupon.scopeType);
  if (matching.length !== 1) {
    return {
      ok: false,
      errorCode:
        matching.length > 1
          ? "SELECT_COURSE_REQUIRED"
          : coupon.batchId
            ? "CODE_INVALID"
            : "COUPON_SCOPE_MISMATCH",
    };
  }

  return {
    ok: true,
    targetType: matching[0]!.targetType as "course" | "bundle",
    targetId: matching[0]!.targetId,
  };
}

export async function checkCouponMatchesTarget(
  coupon: CouponRecord,
  targetType: PurchaseTargetType,
  targetId: string,
): Promise<boolean> {
  if (coupon.scopeType === "site_wide") {
    return targetType !== "subscription_plan";
  }
  if (targetType === "subscription_plan") {
    if (coupon.scopeType !== "subscription" || coupon.kind === "voucher_100") {
      return false;
    }
    return couponTargetsInclude(coupon.id, "subscription_plan", targetId);
  }
  if (coupon.scopeType !== targetType) return false;
  return couponTargetsInclude(coupon.id, targetType, targetId);
}

export function mapPaymentError(errorCode: string): {
  status: number;
  errorCode: string;
  error: string;
} {
  switch (errorCode) {
    case "ACCOUNT_INELIGIBLE":
      return {
        status: 403,
        errorCode,
        error:
          "Please verify your email address and ensure your account is active before continuing.",
      };
    case "ALREADY_OWNED":
      return {
        status: 409,
        errorCode,
        error: "You already have access to this course.",
      };
    case "ALREADY_SUBSCRIBED":
      return {
        status: 409,
        errorCode,
        error:
          "You already have an active All-Access membership. Manage it in Billing settings.",
      };
    case "PRICE_CHANGED":
      return {
        status: 409,
        errorCode,
        error:
          "Pricing or discount terms updated while preparing your checkout. Please review the updated total.",
      };
    case "TOO_MANY_PENDING_ORDERS":
      return {
        status: 429,
        errorCode,
        error:
          "You have several unfinished checkouts open. Wait a few minutes or complete an existing checkout.",
      };
    case "COUPON_RESERVATION_LIMIT":
      return {
        status: 429,
        errorCode,
        error:
          "Too many active reservations for this code. Complete your pending checkout or try again shortly.",
      };
    case "COUPON_EXPIRED":
      return {
        status: 400,
        errorCode,
        error: "This code has expired.",
      };
    case "COUPON_SCOPE_MISMATCH":
      return {
        status: 400,
        errorCode,
        error: "This code does not apply to the selected option.",
      };
    case "COUPON_EXHAUSTED":
      return {
        status: 400,
        errorCode,
        error: "This promotion has reached its redemption limit.",
      };
    case "COUPON_USER_LIMIT_REACHED":
      return {
        status: 409,
        errorCode,
        error: "You have already used this promotional code.",
      };
    case "DISCOUNT_BELOW_MINIMUM":
      return {
        status: 400,
        errorCode,
        error:
          "Discount cannot leave a balance between $0.01 and $0.49. Remove the code or use a 100% voucher.",
      };
    case "NOT_ZERO_TOTAL_COUPON":
      return {
        status: 400,
        errorCode,
        error:
          "This discount code requires payment checkout and cannot be redeemed as a free voucher.",
      };
    case "SELECT_COURSE_REQUIRED":
      return {
        status: 400,
        errorCode,
        error: "Select a course or bundle to apply this code.",
      };
    case "TARGET_UNAVAILABLE":
      return {
        status: 404,
        errorCode,
        error: "Selected course, bundle, or plan is not available.",
      };
    case "CODE_INVALID":
    default:
      return {
        status: 400,
        errorCode: "CODE_INVALID",
        error: UNIFORM_INVALID_CODE_MESSAGE,
      };
  }
}
