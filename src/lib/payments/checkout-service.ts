/**
 * src/lib/payments/checkout-service.ts — server orchestration for zero-card
 * voucher redemption and Stripe Checkout session initiation (ADR-300, ADR-303,
 * ADR-304).
 */
import "server-only";
import {
  attachProviderSessionToOrder,
  createPendingOrderAtomic,
  getBillingCustomer,
  getBundleCommercialById,
  getCouponByCodeHash,
  getCourseCommercialById,
  getSubscriptionPlanById,
  listCourseSeriesSlugsByIds,
  markPendingOrderFailedAndRelease,
  redeemVoucherAtomic,
  upsertBillingCustomer,
} from "@/lib/db/payments";
import { sendPaymentEmail } from "@/lib/payments/emails";
import { getPaymentProvider } from "@/lib/payments/index";
import { normalizeCouponCode } from "@/lib/payments/pricing";
import type { CheckoutDiscountSpec } from "@/lib/payments/types";
import { hashClientIp, hashCouponCode } from "@/lib/payments/voucher-codes";
import type { PurchaseTargetType } from "@/shared/contracts-payments";

export interface RedeemVoucherServiceInput {
  userId: string;
  customerEmail: string;
  rawCode: string;
  targetType: "course" | "bundle";
  targetId: string;
}

export type RedeemVoucherServiceResult =
  | {
      ok: true;
      orderId: string;
      unlockedCourseIds: string[];
      unlockedSeriesSlugs: string[];
    }
  | {
      ok: false;
      errorCode: string;
    };

export async function redeemVoucher(
  input: RedeemVoucherServiceInput,
): Promise<RedeemVoucherServiceResult> {
  const normalizedCode = normalizeCouponCode(input.rawCode);
  const codeHash = hashCouponCode(normalizedCode);

  const rpc = await redeemVoucherAtomic({
    userId: input.userId,
    customerEmail: input.customerEmail,
    codeHash,
    targetType: input.targetType,
    targetId: input.targetId,
  });

  if (!rpc.ok || !rpc.orderId) {
    return { ok: false, errorCode: rpc.errorCode ?? "CODE_INVALID" };
  }

  const courses = await listCourseSeriesSlugsByIds(rpc.unlockedCourses);
  const itemTitle =
    courses.length === 1
      ? courses[0]!.title
      : courses.map((c) => c.title).join(", ") || "Course Bundle";

  await sendPaymentEmail({
    orderId: rpc.orderId,
    emailType: "voucher_unlock",
    toEmail: input.customerEmail,
    itemTitle,
    amountCents: 0,
  });

  return {
    ok: true,
    orderId: rpc.orderId,
    unlockedCourseIds: rpc.unlockedCourses,
    unlockedSeriesSlugs: courses.map((c) => c.seriesSlug),
  };
}

export interface InitiateCheckoutInput {
  userId: string;
  customerEmail: string;
  customerName?: string | null;
  targetType: PurchaseTargetType;
  targetId: string;
  couponCode?: string | null;
  clientIp: string;
  canonicalOrigin: string;
  cancelPath: string;
  expectedNetTotalCents?: number | null;
}

export type InitiateCheckoutResult =
  | {
      ok: true;
      mode: "zero_card_unlocked";
      orderId: string;
      unlockedCourseIds: string[];
      unlockedSeriesSlugs: string[];
    }
  | {
      ok: true;
      mode: "stripe_checkout";
      orderId: string;
      checkoutUrl: string;
      netTotalCents: number;
    }
  | {
      ok: false;
      errorCode: string;
    };

export async function initiateCheckout(
  input: InitiateCheckoutInput,
): Promise<InitiateCheckoutResult> {
  const provider = getPaymentProvider();
  const normalizedCode = input.couponCode?.trim()
    ? normalizeCouponCode(input.couponCode)
    : null;
  const codeHash = normalizedCode ? hashCouponCode(normalizedCode) : null;
  const ipHash = hashClientIp(input.clientIp);

  const pending = await createPendingOrderAtomic({
    userId: input.userId,
    customerEmail: input.customerEmail,
    provider: provider.id,
    targetType: input.targetType,
    targetId: input.targetId,
    codeHash,
    ipHash,
    expectedNetTotalCents: input.expectedNetTotalCents ?? null,
    reservationTtlSeconds: 2100,
  });

  if (!pending.ok) {
    return { ok: false, errorCode: pending.errorCode ?? "INVALID_REQUEST" };
  }

  // Zero-card instant unlock for 100%-off vouchers or fixed coupons >= list price
  if (pending.isZeroTotal) {
    if (!normalizedCode || input.targetType === "subscription_plan") {
      return { ok: false, errorCode: "DISCOUNT_BELOW_MINIMUM" };
    }
    const unlocked = await redeemVoucher({
      userId: input.userId,
      customerEmail: input.customerEmail,
      rawCode: normalizedCode,
      targetType: input.targetType,
      targetId: input.targetId,
    });
    if (!unlocked.ok) return unlocked;
    return {
      ok: true,
      mode: "zero_card_unlocked",
      orderId: unlocked.orderId,
      unlockedCourseIds: unlocked.unlockedCourseIds,
      unlockedSeriesSlugs: unlocked.unlockedSeriesSlugs,
    };
  }

  if (!pending.orderId) {
    return { ok: false, errorCode: "INVALID_REQUEST" };
  }

  // Best-effort cleanup of any superseded Checkout session & ephemeral coupon
  if (pending.expiredProviderSessionId) {
    await provider
      .expireCheckoutSession(pending.expiredProviderSessionId)
      .catch(() => {});
  }
  if (pending.expiredEphemeralCouponId) {
    await provider
      .deleteEphemeralCoupon(pending.expiredEphemeralCouponId)
      .catch(() => {});
  }

  try {
    let targetSlug = "";
    let itemName = "";
    let itemDescription = "";
    let providerPriceId: string | undefined;

    if (input.targetType === "course") {
      const c = await getCourseCommercialById(input.targetId);
      if (!c) throw new Error("Target course disappeared during checkout");
      targetSlug = c.seriesSlug;
      itemName = c.title;
      itemDescription = "Lifetime access to all course lessons and quizzes";
    } else if (input.targetType === "bundle") {
      const b = await getBundleCommercialById(input.targetId);
      if (!b) throw new Error("Target bundle disappeared during checkout");
      targetSlug = b.slug;
      itemName = b.title;
      itemDescription =
        b.description || `Track bundle (${b.courses.length} courses)`;
    } else {
      const sp = await getSubscriptionPlanById(input.targetId);
      if (!sp) throw new Error("Target plan disappeared during checkout");
      targetSlug = sp.slug;
      itemName = sp.name;
      itemDescription = sp.description || "Adroit Academy All-Access";
      providerPriceId = sp.providerPriceId;
    }

    let discountSpec: CheckoutDiscountSpec | null = null;
    if (pending.couponId && codeHash && normalizedCode) {
      const coupon = await getCouponByCodeHash(codeHash);
      if (coupon && coupon.kind !== "voucher_100") {
        discountSpec = {
          neonCouponId: coupon.id,
          code: coupon.code ?? normalizedCode,
          kind: coupon.kind,
          percentOff: coupon.percentOff,
          amountOffCents: coupon.amountOffCents,
          duration: coupon.subDuration,
          durationInMonths: coupon.subDurationMonths,
        };
      }
    }

    const existingCust = await getBillingCustomer(input.userId, provider.id);
    let providerCustomerId = existingCust?.providerCustomerId;
    if (!providerCustomerId) {
      const created = await provider.ensureCustomer({
        userId: input.userId,
        email: input.customerEmail,
        name: input.customerName,
      });
      providerCustomerId = created.providerCustomerId;
      await upsertBillingCustomer(input.userId, provider.id, providerCustomerId);
    }

    const expiresAtUnix = Math.floor(Date.now() / 1000) + 1860; // 31 min (>= Stripe 30 min floor)
    const cancelSeparator = input.cancelPath.includes("?") ? "&" : "?";
    const session = await provider.createCheckoutSession({
      orderId: pending.orderId,
      userId: input.userId,
      providerCustomerId,
      mode:
        input.targetType === "subscription_plan" ? "subscription" : "payment",
      targetType: input.targetType,
      targetId: input.targetId,
      targetSlug,
      currency: "usd",
      itemName,
      itemDescription,
      unitAmountCents: pending.subtotalCents,
      providerPriceId,
      discount: discountSpec,
      successUrl: `${input.canonicalOrigin}/atlas/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${input.canonicalOrigin}${input.cancelPath}${cancelSeparator}checkout=canceled`,
      expiresAtUnix,
      metadata: pending.couponId ? { neon_coupon_id: pending.couponId } : {},
    });

    await attachProviderSessionToOrder({
      orderId: pending.orderId,
      providerSessionId: session.providerSessionId,
      ephemeralProviderCouponId: session.ephemeralProviderCouponId,
    });

    return {
      ok: true,
      mode: "stripe_checkout",
      orderId: pending.orderId,
      checkoutUrl: session.checkoutUrl,
      netTotalCents: pending.netTotalCents,
    };
  } catch (err) {
    await markPendingOrderFailedAndRelease(pending.orderId).catch(() => {});
    throw err;
  }
}
