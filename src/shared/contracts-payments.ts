/**
 * src/shared/contracts-payments.ts — shared learner & admin API contracts for
 * course payments, track bundles, All-Access subscriptions, partial coupons,
 * and 100%-off bulk vouchers (PR 2+, SEC-20).
 *
 * Client-safe: MUST NEVER import `server-only` or expose internal fields such as
 * `ephemeral_provider_coupon_id`, `refunded_by`, or `code_hash`.
 */

export type PaymentProviderId = "stripe" | "polar";
export type OrderProvider = PaymentProviderId | "internal_voucher";

export type PurchaseTargetType = "course" | "bundle" | "subscription_plan";
export type OrderKind =
  | "course"
  | "bundle"
  | "subscription_initial"
  | "subscription_renewal";

export type OrderStatus =
  | "pending"
  | "paid"
  | "refunded"
  | "partially_refunded"
  | "disputed"
  | "expired"
  | "failed";

export type CouponKind = "percent" | "fixed_cents" | "voucher_100";
export type CouponScopeType =
  | "site_wide"
  | "course"
  | "bundle"
  | "subscription";
export type CouponTargetType = "course" | "bundle" | "subscription_plan";
export type SubscriptionCouponDuration = "once" | "repeating" | "forever";
export type SubscriptionInterval = "month" | "year";
export type RedemptionStatus =
  | "reserved"
  | "committed"
  | "released"
  | "expired";

/* ------------------------------------------------------------------ */
/*  Public Catalog DTOs                                               */
/* ------------------------------------------------------------------ */

export interface PublicBundleCourseDto {
  courseId: string;
  seriesSlug: string;
  title: string;
  priceCents: number;
}

export interface PublicBundleDto {
  id: string;
  slug: string;
  title: string;
  description: string;
  priceCents: number;
  individualSumCents: number;
  savingsCents: number;
  courses: PublicBundleCourseDto[];
}

export interface PublicSubscriptionPlanDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  billingInterval: SubscriptionInterval;
  priceCents: number;
}

export interface PaymentsCatalogResponse {
  ok: true;
  paymentsEnabled: boolean;
  bundles: PublicBundleDto[];
  plans: PublicSubscriptionPlanDto[];
}

export interface PaywallCommerceContext {
  paymentsEnabled: true;
  courseId: string;
  seriesSlug: string;
  courseTitle: string;
  accessModel: "subscription" | "one-time" | "sub-or-one-time";
  coursePriceCents: number | null;
  bundles: PublicBundleDto[];
  plans: PublicSubscriptionPlanDto[];
  isSignedIn: boolean;
  returnPath: string;
  totalLessons?: number;
}

/* ------------------------------------------------------------------ */
/*  Learner Coupon Validation, Voucher Redemption & Checkout DTOs     */
/* ------------------------------------------------------------------ */

export interface CouponValidationRequest {
  code: string;
  targetType?: PurchaseTargetType;
  targetId?: string;
}

export interface CouponValidationResponse {
  ok: true;
  valid: boolean;
  code: string;
  kind?: CouponKind;
  percentOff?: number | null;
  amountOffCents?: number | null;
  listPriceCents: number;
  discountCents: number;
  netTotalCents: number;
  requiresCard: boolean;
  message: string;
  resolvedTarget?: {
    targetType: "course" | "bundle";
    targetId: string;
    title: string;
  };
}

export interface VoucherRedeemRequest {
  code: string;
  targetType?: "course" | "bundle";
  targetId?: string;
}

export interface VoucherRedeemResponse {
  ok: true;
  orderId: string;
  unlockedCourseIds: string[];
  unlockedSeriesSlugs: string[];
}

export interface CheckoutRequest {
  targetType: PurchaseTargetType;
  targetId: string;
  couponCode?: string | null;
  returnPath?: string | null;
  expectedNetTotalCents?: number | null;
}

export type CheckoutResponse =
  | {
      ok: true;
      mode: "stripe_checkout";
      orderId: string;
      checkoutUrl: string;
      netTotalCents: number;
    }
  | {
      ok: true;
      mode: "zero_card_unlocked";
      orderId: string;
      unlockedCourseIds: string[];
      unlockedSeriesSlugs: string[];
    };

export interface CheckoutStatusResponse {
  ok: true;
  orderId: string;
  status: OrderStatus;
  orderKind: OrderKind;
  targetTitle: string;
  totalCents: number;
  discountCents: number;
  taxCents: number;
  customerEmail: string;
  receiptUrl: string | null;
  invoiceUrl: string | null;
  unlockedCourses: Array<{
    courseId: string;
    seriesSlug: string;
    title: string;
  }>;
}

/* ------------------------------------------------------------------ */
/*  Learner Billing History DTOs (/settings#billing)                  */
/* ------------------------------------------------------------------ */

export interface LearnerOrderItemDto {
  itemType: CouponTargetType;
  courseId: string | null;
  bundleId: string | null;
  planId: string | null;
  titleSnapshot: string;
  unitCents: number;
}

export interface LearnerOrderDto {
  id: string;
  provider: OrderProvider;
  orderKind: OrderKind;
  status: OrderStatus;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents: number;
  couponHint: string | null;
  receiptUrl: string | null;
  invoiceUrl: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  createdAt: string;
  items: LearnerOrderItemDto[];
}

export interface LearnerBillingResponse {
  ok: true;
  hasBillingPortal: boolean;
  subscription: {
    plan: string;
    status: "active" | "trialing" | "canceled" | "past_due";
    billingInterval: SubscriptionInterval | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
  activeDirectCourses: Array<{
    courseId: string;
    seriesSlug: string;
    title: string;
    source: "granted" | "one-time" | "bundle" | "voucher";
    grantedAt: string;
  }>;
  orders: LearnerOrderDto[];
}

/* ------------------------------------------------------------------ */
/*  Admin Commerce Console DTOs                                       */
/* ------------------------------------------------------------------ */

export interface AdminCouponDto {
  id: string;
  code: string | null;
  codeHint: string;
  kind: CouponKind;
  percentOff: number | null;
  amountOffCents: number | null;
  subDuration: SubscriptionCouponDuration;
  subDurationMonths: number | null;
  scopeType: CouponScopeType;
  startsAt: string | null;
  expiresAt: string | null;
  maxRedemptions: number | null;
  maxPerUser: number;
  active: boolean;
  batchId: string | null;
  description: string | null;
  committedCount: number;
  reservedCount: number;
  targetIds: string[];
  createdAt: string;
}

export interface AdminVoucherBatchDto {
  id: string;
  name: string;
  prefix: string;
  quantity: number;
  scopeType: "site_wide" | "course" | "bundle";
  targetName: string | null;
  notes: string | null;
  redeemedCount: number;
  activeCount: number;
  expiresAt: string | null;
  createdAt: string;
}

export interface AdminOrderDto {
  id: string;
  userId: string | null;
  customerEmailSnapshot: string;
  provider: OrderProvider;
  orderKind: OrderKind;
  status: OrderStatus;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents: number;
  couponHint: string | null;
  providerPaymentIntentId: string | null;
  providerSubscriptionId: string | null;
  providerInvoiceId: string | null;
  receiptUrl: string | null;
  invoiceUrl: string | null;
  refundReason: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  disputedAt: string | null;
  createdAt: string;
  items: LearnerOrderItemDto[];
}

export interface AdminBundleCourseDto {
  courseId: string;
  seriesSlug: string;
  title: string;
  status: string;
  accessModel: string;
  priceCents: number | null;
}

export interface AdminBundleDto {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: "draft" | "live" | "archived";
  priceCents: number;
  individualSumCents: number;
  savingsCents: number;
  sortOrder: number;
  courses: AdminBundleCourseDto[];
  createdAt: string;
  updatedAt: string;
}

export interface AdminSubscriptionPlanDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  billingInterval: SubscriptionInterval;
  priceCents: number;
  provider: PaymentProviderId;
  providerPriceId: string;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminVoucherMintResultDto {
  ok: true;
  batch: AdminVoucherBatchDto;
  codes: string[];
  csvContent: string;
}

export interface AdminOrderRefundPreviewDto {
  ok: true;
  order: AdminOrderDto;
  refundable: boolean;
  ineligibleReason: string | null;
  willCancelSubscription: boolean;
  coursesToRevoke: Array<{
    courseId: string;
    seriesSlug: string;
    title: string;
  }>;
  retainedViaOtherGrantOrSub: Array<{
    courseId: string;
    reason: string;
  }>;
}
