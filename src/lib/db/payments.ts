/**
 * src/lib/db/payments.ts — server-only direct SQL & PL/pgSQL RPC layer for the
 * 13 zero-policy payment tables added in `013_course_payments.sql` (ADR-301,
 * ADR-302).
 *
 * All reads, mutations, webhook leases, and atomic PL/pgSQL transactions go
 * strictly through `DATABASE_URL` (`@neondatabase/serverless`) — never through
 * PostgREST or client roles. Fails closed when `DATABASE_URL` is absent.
 */
import "server-only";
import { neon } from "@neondatabase/serverless";
import type {
  AdminBundleCourseDto,
  AdminBundleDto,
  AdminCouponDto,
  AdminOrderDto,
  AdminOrderRefundPreviewDto,
  AdminSubscriptionPlanDto,
  AdminVoucherBatchDto,
  CouponKind,
  CouponScopeType,
  CouponTargetType,
  LearnerBillingResponse,
  LearnerOrderDto,
  LearnerOrderItemDto,
  OrderKind,
  OrderProvider,
  OrderStatus,
  PaymentProviderId,
  PublicBundleDto,
  PublicSubscriptionPlanDto,
  PurchaseTargetType,
  SubscriptionCouponDuration,
  SubscriptionInterval,
} from "@/shared/contracts-payments";

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  return url;
}

function sqlClient() {
  return neon(databaseUrl());
}

/* ------------------------------------------------------------------ */
/*  Row Types & Helpers                                               */
/* ------------------------------------------------------------------ */

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RedeemVoucherRpcResult {
  ok: boolean;
  errorCode: string | null;
  orderId: string | null;
  unlockedCourses: string[];
}

export interface CreatePendingOrderRpcResult {
  ok: boolean;
  errorCode: string | null;
  orderId: string | null;
  couponId: string | null;
  redemptionId: string | null;
  subtotalCents: number;
  discountCents: number;
  netTotalCents: number;
  isZeroTotal: boolean;
  expiredProviderSessionId: string | null;
  expiredEphemeralCouponId: string | null;
}

export interface FulfillOrderPaidRpcResult {
  ok: boolean;
  transitioned: boolean;
  orphanUser: boolean;
  orderStatus: string | null;
  unlockedCourses: string[];
}

export interface ReconcileRevokeRpcResult {
  revokedCourseIds: string[];
  reassignedCourseIds: string[];
}

export interface CompleteOrderRefundRpcResult {
  ok: boolean;
  orderStatus: string | null;
  revokedCourseIds: string[];
  reassignedCourseIds: string[];
  subscriptionCanceled: boolean;
}

export interface CommercialCourseRecord {
  id: string;
  seriesSlug: string;
  title: string;
  status: string;
  accessModel: string;
  priceCents: number | null;
}

export interface CommercialBundleRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  status: string;
  priceCents: number;
  courses: Array<{
    courseId: string;
    seriesSlug: string;
    title: string;
    status: string;
    accessModel: string;
    priceCents: number | null;
  }>;
}

export interface SubscriptionPlanRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  billingInterval: SubscriptionInterval;
  priceCents: number;
  provider: PaymentProviderId;
  providerPriceId: string;
  active: boolean;
}

export interface CouponRecord {
  id: string;
  code: string | null;
  codeHash: string;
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
}

export interface OrderRecord {
  id: string;
  userId: string | null;
  customerEmailSnapshot: string;
  provider: OrderProvider;
  orderKind: OrderKind;
  targetId: string | null;
  status: OrderStatus;
  currency: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  refundedCents: number;
  couponId: string | null;
  bundleId: string | null;
  subscriptionPlanId: string | null;
  providerSessionId: string | null;
  providerPaymentIntentId: string | null;
  providerChargeId: string | null;
  providerInvoiceId: string | null;
  providerSubscriptionId: string | null;
  ephemeralProviderCouponId: string | null;
  receiptUrl: string | null;
  invoiceUrl: string | null;
  refundReason: string | null;
  refundRequestedAt: string | null;
  lastReconciledAt: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  disputedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  targetTitle: string | null;
}

function mapOrderRow(row: Record<string, unknown>): OrderRecord {
  return {
    id: String(row.id),
    userId: row.user_id ? String(row.user_id) : null,
    customerEmailSnapshot: String(row.customer_email_snapshot),
    provider: row.provider as OrderProvider,
    orderKind: row.order_kind as OrderKind,
    targetId: row.target_id ? String(row.target_id) : null,
    status: row.status as OrderStatus,
    currency: String(row.currency),
    subtotalCents: Number(row.subtotal_cents),
    discountCents: Number(row.discount_cents),
    taxCents: Number(row.tax_cents),
    totalCents: Number(row.total_cents),
    refundedCents: Number(row.refunded_cents),
    couponId: row.coupon_id ? String(row.coupon_id) : null,
    bundleId: row.bundle_id ? String(row.bundle_id) : null,
    subscriptionPlanId: row.subscription_plan_id
      ? String(row.subscription_plan_id)
      : null,
    providerSessionId: row.provider_session_id
      ? String(row.provider_session_id)
      : null,
    providerPaymentIntentId: row.provider_payment_intent_id
      ? String(row.provider_payment_intent_id)
      : null,
    providerChargeId: row.provider_charge_id
      ? String(row.provider_charge_id)
      : null,
    providerInvoiceId: row.provider_invoice_id
      ? String(row.provider_invoice_id)
      : null,
    providerSubscriptionId: row.provider_subscription_id
      ? String(row.provider_subscription_id)
      : null,
    ephemeralProviderCouponId: row.ephemeral_provider_coupon_id
      ? String(row.ephemeral_provider_coupon_id)
      : null,
    receiptUrl: row.receipt_url ? String(row.receipt_url) : null,
    invoiceUrl: row.invoice_url ? String(row.invoice_url) : null,
    refundReason: row.refund_reason ? String(row.refund_reason) : null,
    refundRequestedAt: row.refund_requested_at
      ? String(row.refund_requested_at)
      : null,
    lastReconciledAt: row.last_reconciled_at
      ? String(row.last_reconciled_at)
      : null,
    paidAt: row.paid_at ? String(row.paid_at) : null,
    refundedAt: row.refunded_at ? String(row.refunded_at) : null,
    disputedAt: row.disputed_at ? String(row.disputed_at) : null,
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    createdAt: String(row.created_at),
    targetTitle: row.target_title ? String(row.target_title) : null,
  };
}

/* ------------------------------------------------------------------ */
/*  Atomic PL/pgSQL RPC Wrappers                                      */
/* ------------------------------------------------------------------ */

export async function checkRateLimitAtomic(
  bucketKey: string,
  maxHits: number,
  windowSeconds: number,
): Promise<RateLimitDecision> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT allowed, remaining, retry_after_seconds
       FROM public.check_rate_limit_atomic($1, $2::int, $3::int)`,
    [bucketKey, maxHits, windowSeconds],
  );
  const row = rows[0] as Record<string, unknown> | undefined;
  return {
    allowed: Boolean(row?.allowed),
    remaining: Number(row?.remaining ?? 0),
    retryAfterSeconds: Number(row?.retry_after_seconds ?? 0),
  };
}

export async function redeemVoucherAtomic(input: {
  userId: string;
  customerEmail: string;
  codeHash: string;
  targetType: "course" | "bundle";
  targetId: string;
}): Promise<RedeemVoucherRpcResult> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT ok, error_code, order_id, unlocked_courses
       FROM public.redeem_voucher_atomic($1::uuid, $2, $3, $4, $5::uuid)`,
    [
      input.userId,
      input.customerEmail,
      input.codeHash,
      input.targetType,
      input.targetId,
    ],
  );
  const row = rows[0] as Record<string, unknown> | undefined;
  return {
    ok: Boolean(row?.ok),
    errorCode: row?.error_code ? String(row.error_code) : null,
    orderId: row?.order_id ? String(row.order_id) : null,
    unlockedCourses: Array.isArray(row?.unlocked_courses)
      ? (row.unlocked_courses as string[])
      : [],
  };
}

export async function createPendingOrderAtomic(input: {
  userId: string;
  customerEmail: string;
  provider: PaymentProviderId;
  targetType: PurchaseTargetType;
  targetId: string;
  codeHash?: string | null;
  ipHash?: string | null;
  expectedNetTotalCents?: number | null;
  reservationTtlSeconds?: number;
}): Promise<CreatePendingOrderRpcResult> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT ok, error_code, order_id, coupon_id, redemption_id,
            subtotal_cents, discount_cents, net_total_cents, is_zero_total,
            expired_provider_session_id, expired_ephemeral_coupon_id
       FROM public.create_pending_order_atomic(
         $1::uuid, $2, $3, $4, $5::uuid, $6, $7, $8::int, $9::int
       )`,
    [
      input.userId,
      input.customerEmail,
      input.provider,
      input.targetType,
      input.targetId,
      input.codeHash ?? null,
      input.ipHash ?? null,
      input.expectedNetTotalCents ?? null,
      input.reservationTtlSeconds ?? 2100,
    ],
  );
  const row = rows[0] as Record<string, unknown> | undefined;
  return {
    ok: Boolean(row?.ok),
    errorCode: row?.error_code ? String(row.error_code) : null,
    orderId: row?.order_id ? String(row.order_id) : null,
    couponId: row?.coupon_id ? String(row.coupon_id) : null,
    redemptionId: row?.redemption_id ? String(row.redemption_id) : null,
    subtotalCents: Number(row?.subtotal_cents ?? 0),
    discountCents: Number(row?.discount_cents ?? 0),
    netTotalCents: Number(row?.net_total_cents ?? 0),
    isZeroTotal: Boolean(row?.is_zero_total),
    expiredProviderSessionId: row?.expired_provider_session_id
      ? String(row.expired_provider_session_id)
      : null,
    expiredEphemeralCouponId: row?.expired_ephemeral_coupon_id
      ? String(row.expired_ephemeral_coupon_id)
      : null,
  };
}

export async function fulfillOrderPaidAtomic(input: {
  orderId: string;
  providerSessionId?: string | null;
  providerPaymentIntentId?: string | null;
  providerChargeId?: string | null;
  providerInvoiceId?: string | null;
  providerSubscriptionId?: string | null;
  providerCustomerId?: string | null;
  taxCents?: number | null;
  totalCents?: number | null;
  receiptUrl?: string | null;
  invoiceUrl?: string | null;
  subStatus?: string | null;
  subCurrentPeriodEnd?: string | null;
  subCancelAtPeriodEnd?: boolean;
  eventEpoch?: number;
}): Promise<FulfillOrderPaidRpcResult> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT ok, transitioned, orphan_user, order_status, unlocked_courses
       FROM public.fulfill_order_paid_atomic(
         $1::uuid, $2, $3, $4, $5, $6, $7, $8::int, $9::int,
         $10, $11, $12, $13::timestamptz, $14::boolean, $15::bigint
       )`,
    [
      input.orderId,
      input.providerSessionId ?? null,
      input.providerPaymentIntentId ?? null,
      input.providerChargeId ?? null,
      input.providerInvoiceId ?? null,
      input.providerSubscriptionId ?? null,
      input.providerCustomerId ?? null,
      input.taxCents ?? null,
      input.totalCents ?? null,
      input.receiptUrl ?? null,
      input.invoiceUrl ?? null,
      input.subStatus ?? null,
      input.subCurrentPeriodEnd ?? null,
      input.subCancelAtPeriodEnd ?? false,
      input.eventEpoch ?? 0,
    ],
  );
  const row = rows[0] as Record<string, unknown> | undefined;
  return {
    ok: Boolean(row?.ok),
    transitioned: Boolean(row?.transitioned),
    orphanUser: Boolean(row?.orphan_user),
    orderStatus: row?.order_status ? String(row.order_status) : null,
    unlockedCourses: Array.isArray(row?.unlocked_courses)
      ? (row.unlocked_courses as string[])
      : [],
  };
}

export async function reconcileEntitlementsOnOrderRevoke(
  orderId: string,
  reason: string,
): Promise<ReconcileRevokeRpcResult> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT revoked_course_ids, reassigned_course_ids
       FROM public.reconcile_entitlements_on_order_revoke($1::uuid, $2)`,
    [orderId, reason],
  );
  const row = rows[0] as Record<string, unknown> | undefined;
  return {
    revokedCourseIds: Array.isArray(row?.revoked_course_ids)
      ? (row.revoked_course_ids as string[])
      : [],
    reassignedCourseIds: Array.isArray(row?.reassigned_course_ids)
      ? (row.reassigned_course_ids as string[])
      : [],
  };
}

export async function completeOrderRefundAtomic(input: {
  orderId: string;
  refundedCents: number;
  newStatus: "refunded" | "partially_refunded" | "disputed";
  reason: string;
  actorUserId?: string | null;
  cancelSubscription?: boolean;
  eventEpoch?: number;
  auditDetails?: Record<string, unknown> | null;
}): Promise<CompleteOrderRefundRpcResult> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT ok, order_status, revoked_course_ids, reassigned_course_ids, subscription_canceled
       FROM public.complete_order_refund_atomic(
         $1::uuid, $2::int, $3, $4, $5::uuid, $6::boolean, $7::bigint, $8::jsonb
       )`,
    [
      input.orderId,
      input.refundedCents,
      input.newStatus,
      input.reason,
      input.actorUserId ?? null,
      input.cancelSubscription ?? false,
      input.eventEpoch ?? 0,
      input.auditDetails ? JSON.stringify(input.auditDetails) : null,
    ],
  );
  const row = rows[0] as Record<string, unknown> | undefined;
  return {
    ok: Boolean(row?.ok),
    orderStatus: row?.order_status ? String(row.order_status) : null,
    revokedCourseIds: Array.isArray(row?.revoked_course_ids)
      ? (row.revoked_course_ids as string[])
      : [],
    reassignedCourseIds: Array.isArray(row?.reassigned_course_ids)
      ? (row.reassigned_course_ids as string[])
      : [],
    subscriptionCanceled: Boolean(row?.subscription_canceled),
  };
}

/* ------------------------------------------------------------------ */
/*  Billing Customers                                                 */
/* ------------------------------------------------------------------ */

export async function getBillingCustomer(
  userId: string,
  provider: PaymentProviderId,
): Promise<{ providerCustomerId: string } | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT provider_customer_id
       FROM public.billing_customers
      WHERE user_id = $1::uuid AND provider = $2`,
    [userId, provider],
  );
  const row = rows[0] as { provider_customer_id?: string } | undefined;
  return row?.provider_customer_id
    ? { providerCustomerId: row.provider_customer_id }
    : null;
}

export async function upsertBillingCustomer(
  userId: string,
  provider: PaymentProviderId,
  providerCustomerId: string,
): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `INSERT INTO public.billing_customers (user_id, provider, provider_customer_id)
     VALUES ($1::uuid, $2, $3)
     ON CONFLICT (user_id, provider) DO UPDATE SET
       provider_customer_id = EXCLUDED.provider_customer_id,
       updated_at = now()`,
    [userId, provider, providerCustomerId],
  );
}

export async function findUserIdByProviderCustomer(
  provider: PaymentProviderId,
  providerCustomerId: string,
): Promise<string | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT user_id
       FROM public.billing_customers
      WHERE provider = $1 AND provider_customer_id = $2`,
    [provider, providerCustomerId],
  );
  const row = rows[0] as { user_id?: string } | undefined;
  return row?.user_id ?? null;
}

/* ------------------------------------------------------------------ */
/*  Catalog, Bundle, Plan & Coupon Queries                            */
/* ------------------------------------------------------------------ */

export async function getCourseCommercialById(
  courseId: string,
): Promise<CommercialCourseRecord | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT id, series_slug, title, status, access_model, price_cents
       FROM public.courses
      WHERE id = $1::uuid`,
    [courseId],
  );
  const r = rows[0] as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    id: String(r.id),
    seriesSlug: String(r.series_slug),
    title: String(r.title),
    status: String(r.status),
    accessModel: String(r.access_model),
    priceCents: r.price_cents === null ? null : Number(r.price_cents),
  };
}

export async function listCourseSeriesSlugsByIds(
  courseIds: string[],
): Promise<Array<{ id: string; seriesSlug: string; title: string }>> {
  if (courseIds.length === 0) return [];
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT id, series_slug, title
       FROM public.courses
      WHERE id = ANY($1::uuid[])
      ORDER BY title ASC`,
    [courseIds],
  );
  return (rows as Record<string, unknown>[]).map((r) => ({
    id: String(r.id),
    seriesSlug: String(r.series_slug),
    title: String(r.title),
  }));
}

export async function getBundleCommercialById(
  bundleId: string,
): Promise<CommercialBundleRecord | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT id, slug, title, description, status, price_cents
       FROM public.course_bundles
      WHERE id = $1::uuid`,
    [bundleId],
  );
  const b = rows[0] as Record<string, unknown> | undefined;
  if (!b) return null;

  const itemRows = await sql.query(
    `SELECT c.id, c.series_slug, c.title, c.status, c.access_model, c.price_cents
       FROM public.course_bundle_items bi
       JOIN public.courses c ON c.id = bi.course_id
      WHERE bi.bundle_id = $1::uuid
      ORDER BY bi.sort_order ASC, c.title ASC`,
    [bundleId],
  );
  return {
    id: String(b.id),
    slug: String(b.slug),
    title: String(b.title),
    description: String(b.description),
    status: String(b.status),
    priceCents: Number(b.price_cents),
    courses: (itemRows as Record<string, unknown>[]).map((c) => ({
      courseId: String(c.id),
      seriesSlug: String(c.series_slug),
      title: String(c.title),
      status: String(c.status),
      accessModel: String(c.access_model),
      priceCents: c.price_cents === null ? null : Number(c.price_cents),
    })),
  };
}

export async function listLivePublicBundles(): Promise<PublicBundleDto[]> {
  const sql = sqlClient();
  const bundleRows = (await sql.query(
    `SELECT b.id, b.slug, b.title, b.description, b.price_cents
       FROM public.course_bundles b
      WHERE b.status = 'live'
        AND b.price_cents >= 50
        AND EXISTS (SELECT 1 FROM public.course_bundle_items bi WHERE bi.bundle_id = b.id)
        AND NOT EXISTS (
          SELECT 1
            FROM public.course_bundle_items bi
            JOIN public.courses c ON c.id = bi.course_id
           WHERE bi.bundle_id = b.id
             AND (
               c.status <> 'live'
               OR c.access_model NOT IN ('one-time', 'sub-or-one-time')
               OR c.price_cents IS NULL
               OR c.price_cents < 50
             )
        )
      ORDER BY b.sort_order ASC, b.created_at ASC`,
  )) as Record<string, unknown>[];

  if (bundleRows.length === 0) return [];
  const bundleIds = bundleRows.map((r) => String(r.id));
  const itemRows = (await sql.query(
    `SELECT bi.bundle_id, c.id AS course_id, c.series_slug, c.title, c.price_cents
       FROM public.course_bundle_items bi
       JOIN public.courses c ON c.id = bi.course_id
      WHERE bi.bundle_id = ANY($1::uuid[])
      ORDER BY bi.sort_order ASC, c.title ASC`,
    [bundleIds],
  )) as Record<string, unknown>[];

  const itemsByBundle = new Map<string, PublicBundleDto["courses"]>();
  for (const item of itemRows) {
    const bid = String(item.bundle_id);
    const list = itemsByBundle.get(bid) ?? [];
    list.push({
      courseId: String(item.course_id),
      seriesSlug: String(item.series_slug),
      title: String(item.title),
      priceCents: Number(item.price_cents),
    });
    itemsByBundle.set(bid, list);
  }

  return bundleRows.map((b) => {
    const courses = itemsByBundle.get(String(b.id)) ?? [];
    const priceCents = Number(b.price_cents);
    const individualSumCents = courses.reduce((acc, c) => acc + c.priceCents, 0);
    return {
      id: String(b.id),
      slug: String(b.slug),
      title: String(b.title),
      description: String(b.description),
      priceCents,
      individualSumCents,
      savingsCents: Math.max(0, individualSumCents - priceCents),
      courses,
    };
  });
}

export async function getLivePublicBundleBySlug(
  slug: string,
): Promise<PublicBundleDto | null> {
  const normalized = slug.trim();
  if (!normalized) return null;
  const bundles = await listLivePublicBundles();
  return bundles.find((b) => b.slug === normalized) ?? null;
}

export async function getSubscriptionPlanById(
  planId: string,
): Promise<SubscriptionPlanRecord | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT id, slug, name, description, billing_interval, price_cents,
            provider, provider_price_id, active
       FROM public.subscription_plans
      WHERE id = $1::uuid`,
    [planId],
  );
  const r = rows[0] as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description),
    billingInterval: r.billing_interval as SubscriptionInterval,
    priceCents: Number(r.price_cents),
    provider: r.provider as PaymentProviderId,
    providerPriceId: String(r.provider_price_id),
    active: Boolean(r.active),
  };
}

export async function getSubscriptionPlanByProviderPriceId(
  provider: PaymentProviderId,
  providerPriceId: string,
): Promise<SubscriptionPlanRecord | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT id, slug, name, description, billing_interval, price_cents,
            provider, provider_price_id, active
       FROM public.subscription_plans
      WHERE provider = $1 AND provider_price_id = $2`,
    [provider, providerPriceId],
  );
  const r = rows[0] as Record<string, unknown> | undefined;
  if (!r) return null;
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description),
    billingInterval: r.billing_interval as SubscriptionInterval,
    priceCents: Number(r.price_cents),
    provider: r.provider as PaymentProviderId,
    providerPriceId: String(r.provider_price_id),
    active: Boolean(r.active),
  };
}

export async function listActiveSubscriptionPlans(
  provider: PaymentProviderId,
): Promise<PublicSubscriptionPlanDto[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, slug, name, description, billing_interval, price_cents
       FROM public.subscription_plans
      WHERE active = true AND provider = $1
      ORDER BY sort_order ASC, price_cents ASC`,
    [provider],
  )) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description),
    billingInterval: r.billing_interval as SubscriptionInterval,
    priceCents: Number(r.price_cents),
  }));
}

export async function getCouponById(
  couponId: string,
): Promise<CouponRecord | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT * FROM public.coupons WHERE id = $1::uuid`,
    [couponId],
  );
  const r = rows[0] as Record<string, unknown> | undefined;
  return r ? mapCouponRow(r) : null;
}

export async function getCouponByCodeHash(
  codeHash: string,
): Promise<CouponRecord | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT * FROM public.coupons WHERE code_hash = $1`,
    [codeHash],
  );
  const r = rows[0] as Record<string, unknown> | undefined;
  return r ? mapCouponRow(r) : null;
}

function mapCouponRow(r: Record<string, unknown>): CouponRecord {
  return {
    id: String(r.id),
    code: r.code ? String(r.code) : null,
    codeHash: String(r.code_hash),
    codeHint: String(r.code_hint),
    kind: r.kind as CouponKind,
    percentOff: r.percent_off === null ? null : Number(r.percent_off),
    amountOffCents:
      r.amount_off_cents === null ? null : Number(r.amount_off_cents),
    subDuration: r.sub_duration as SubscriptionCouponDuration,
    subDurationMonths:
      r.sub_duration_months === null ? null : Number(r.sub_duration_months),
    scopeType: r.scope_type as CouponScopeType,
    startsAt: r.starts_at ? String(r.starts_at) : null,
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    maxRedemptions:
      r.max_redemptions === null ? null : Number(r.max_redemptions),
    maxPerUser: Number(r.max_per_user),
    active: Boolean(r.active),
    batchId: r.batch_id ? String(r.batch_id) : null,
  };
}

export async function couponTargetsInclude(
  couponId: string,
  targetType: PurchaseTargetType,
  targetId: string,
): Promise<boolean> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT 1 FROM public.coupon_targets
      WHERE coupon_id = $1::uuid AND target_type = $2 AND target_id = $3::uuid
      LIMIT 1`,
    [couponId, targetType, targetId],
  );
  return rows.length > 0;
}

/* ------------------------------------------------------------------ */
/*  Orders, Subscriptions, Webhooks & Idempotent Emails               */
/* ------------------------------------------------------------------ */

const ORDER_WITH_TITLE_SELECT = `
  SELECT o.*,
         COALESCE(
           (SELECT string_agg(oi.title_snapshot, ', ' ORDER BY oi.created_at)
              FROM public.order_items oi
             WHERE oi.order_id = o.id),
           ''
         ) AS target_title
    FROM public.orders o
`;

export async function getOrderById(orderId: string): Promise<OrderRecord | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `${ORDER_WITH_TITLE_SELECT} WHERE o.id = $1::uuid`,
    [orderId],
  );
  return rows[0] ? mapOrderRow(rows[0] as Record<string, unknown>) : null;
}

export async function getOrderByProviderSession(
  provider: PaymentProviderId,
  providerSessionId: string,
  ownerUserId?: string,
): Promise<OrderRecord | null> {
  const sql = sqlClient();
  const query = ownerUserId
    ? `${ORDER_WITH_TITLE_SELECT} WHERE o.provider = $1 AND o.provider_session_id = $2 AND o.user_id = $3::uuid`
    : `${ORDER_WITH_TITLE_SELECT} WHERE o.provider = $1 AND o.provider_session_id = $2`;
  const params = ownerUserId
    ? [provider, providerSessionId, ownerUserId]
    : [provider, providerSessionId];
  const rows = await sql.query(query, params);
  return rows[0] ? mapOrderRow(rows[0] as Record<string, unknown>) : null;
}

export async function getOrderByPaymentIntent(
  provider: PaymentProviderId,
  providerPaymentIntentId: string,
): Promise<OrderRecord | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `${ORDER_WITH_TITLE_SELECT}
      WHERE o.provider = $1 AND o.provider_payment_intent_id = $2
      ORDER BY o.created_at DESC
      LIMIT 1`,
    [provider, providerPaymentIntentId],
  );
  return rows[0] ? mapOrderRow(rows[0] as Record<string, unknown>) : null;
}

export async function getOrderByInvoiceId(
  provider: PaymentProviderId,
  providerInvoiceId: string,
): Promise<OrderRecord | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `${ORDER_WITH_TITLE_SELECT}
      WHERE o.provider = $1 AND o.provider_invoice_id = $2`,
    [provider, providerInvoiceId],
  );
  return rows[0] ? mapOrderRow(rows[0] as Record<string, unknown>) : null;
}

export async function getOrderCourseItems(
  orderId: string,
): Promise<Array<{ courseId: string; seriesSlug: string; title: string }>> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT c.id AS course_id, c.series_slug, c.title
       FROM public.order_items oi
       JOIN public.courses c ON c.id = oi.course_id
      WHERE oi.order_id = $1::uuid AND oi.course_id IS NOT NULL
      ORDER BY oi.created_at ASC`,
    [orderId],
  )) as Record<string, unknown>[];
  return rows.map((r) => ({
    courseId: String(r.course_id),
    seriesSlug: String(r.series_slug),
    title: String(r.title),
  }));
}

export async function attachProviderSessionToOrder(input: {
  orderId: string;
  providerSessionId: string;
  ephemeralProviderCouponId: string | null;
}): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `UPDATE public.orders
        SET provider_session_id = $2,
            ephemeral_provider_coupon_id = COALESCE($3, ephemeral_provider_coupon_id),
            updated_at = now()
      WHERE id = $1::uuid`,
    [input.orderId, input.providerSessionId, input.ephemeralProviderCouponId],
  );
}

export async function markPendingOrderFailedAndRelease(
  orderId: string,
): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `WITH upd AS (
       UPDATE public.orders
          SET status = 'failed', updated_at = now()
        WHERE id = $1::uuid AND status = 'pending'
        RETURNING id
     )
     UPDATE public.coupon_redemptions cr
        SET status = 'released', released_at = now()
       FROM upd
      WHERE cr.order_id = upd.id AND cr.status = 'reserved'`,
    [orderId],
  );
}

export async function expirePendingOrderBySession(
  provider: PaymentProviderId,
  providerSessionId: string,
): Promise<{ ephemeralProviderCouponId: string | null }> {
  const sql = sqlClient();
  const rows = await sql.query(
    `WITH exp AS (
       UPDATE public.orders
          SET status = 'expired', updated_at = now()
        WHERE provider = $1
          AND provider_session_id = $2
          AND status = 'pending'
        RETURNING id, ephemeral_provider_coupon_id
     ), rel AS (
       UPDATE public.coupon_redemptions cr
          SET status = 'expired', released_at = now()
         FROM exp
        WHERE cr.order_id = exp.id AND cr.status = 'reserved'
     )
     SELECT ephemeral_provider_coupon_id FROM exp`,
    [provider, providerSessionId],
  );
  const row = rows[0] as { ephemeral_provider_coupon_id?: string | null } | undefined;
  return {
    ephemeralProviderCouponId: row?.ephemeral_provider_coupon_id ?? null,
  };
}

/**
 * Throttles Stripe fallback reconciliation calls to at most once every 5s per order (SEC-04).
 */
export async function tryStampOrderReconciled(
  orderId: string,
): Promise<boolean> {
  const sql = sqlClient();
  const rows = await sql.query(
    `UPDATE public.orders
        SET last_reconciled_at = now(), updated_at = now()
      WHERE id = $1::uuid
        AND status = 'pending'
        AND created_at < now() - interval '2 seconds'
        AND (last_reconciled_at IS NULL OR last_reconciled_at < now() - interval '5 seconds')
      RETURNING id`,
    [orderId],
  );
  return rows.length > 0;
}

export async function tryAcquireOrderRefundLock(
  orderId: string,
): Promise<boolean> {
  const sql = sqlClient();
  const rows = await sql.query(
    `UPDATE public.orders
        SET refund_requested_at = now(), updated_at = now()
      WHERE id = $1::uuid
        AND status = 'paid'
        AND provider <> 'internal_voucher'
        AND (refund_requested_at IS NULL OR refund_requested_at < now() - interval '90 seconds')
      RETURNING id`,
    [orderId],
  );
  return rows.length > 0;
}

export async function clearOrderRefundLock(orderId: string): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `UPDATE public.orders
        SET refund_requested_at = NULL, updated_at = now()
      WHERE id = $1::uuid AND status = 'paid'`,
    [orderId],
  );
}

export async function attachInvoiceMetadataToOrder(input: {
  orderId: string;
  providerInvoiceId?: string | null;
  providerPaymentIntentId?: string | null;
  invoiceUrl?: string | null;
  receiptUrl?: string | null;
}): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `UPDATE public.orders
        SET provider_invoice_id        = COALESCE($2, provider_invoice_id),
            provider_payment_intent_id = COALESCE($3, provider_payment_intent_id),
            invoice_url                = COALESCE($4, invoice_url),
            receipt_url                = COALESCE($5, receipt_url),
            updated_at                 = now()
      WHERE id = $1::uuid`,
    [
      input.orderId,
      input.providerInvoiceId ?? null,
      input.providerPaymentIntentId ?? null,
      input.invoiceUrl ?? null,
      input.receiptUrl ?? null,
    ],
  );
}

export async function upsertSubscriptionMonotonic(input: {
  userId: string;
  planId: string | null;
  planSlug: string;
  provider: PaymentProviderId;
  providerSubscriptionId: string;
  providerCustomerId: string;
  status: "active" | "trialing" | "canceled" | "past_due";
  providerStatus: string;
  billingInterval: SubscriptionInterval | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: string | null;
  eventEpoch: number;
}): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `INSERT INTO public.subscriptions (
       user_id, plan, status, current_period_end,
       plan_id, provider, provider_subscription_id, provider_customer_id,
       provider_status, billing_interval, cancel_at_period_end,
       canceled_at, last_provider_event_epoch, updated_at
     )
     VALUES (
       $1::uuid, $2, $3, $4::timestamptz,
       $5::uuid, $6, $7, $8,
       $9, $10, $11::boolean,
       $12::timestamptz, $13::bigint, now()
     )
     ON CONFLICT (provider, provider_subscription_id) WHERE provider_subscription_id IS NOT NULL DO UPDATE SET
       plan                      = COALESCE(EXCLUDED.plan, public.subscriptions.plan),
       status                    = EXCLUDED.status,
       current_period_end        = COALESCE(EXCLUDED.current_period_end, public.subscriptions.current_period_end),
       plan_id                   = COALESCE(EXCLUDED.plan_id, public.subscriptions.plan_id),
       provider_customer_id      = COALESCE(EXCLUDED.provider_customer_id, public.subscriptions.provider_customer_id),
       provider_status           = EXCLUDED.provider_status,
       billing_interval          = COALESCE(EXCLUDED.billing_interval, public.subscriptions.billing_interval),
       cancel_at_period_end      = EXCLUDED.cancel_at_period_end,
       canceled_at               = CASE WHEN EXCLUDED.status = 'canceled' THEN COALESCE(public.subscriptions.canceled_at, EXCLUDED.canceled_at, now()) ELSE NULL END,
       last_provider_event_epoch = EXCLUDED.last_provider_event_epoch,
       updated_at                = now()
     WHERE public.subscriptions.last_provider_event_epoch <= EXCLUDED.last_provider_event_epoch`,
    [
      input.userId,
      input.planSlug,
      input.status,
      input.currentPeriodEnd,
      input.planId,
      input.provider,
      input.providerSubscriptionId,
      input.providerCustomerId,
      input.providerStatus,
      input.billingInterval,
      input.cancelAtPeriodEnd,
      input.canceledAt,
      input.eventEpoch,
    ],
  );
}

export async function recordRenewalOrderIfAbsent(input: {
  userId: string;
  customerEmail: string;
  provider: PaymentProviderId;
  planId: string | null;
  planTitle: string;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  providerInvoiceId: string;
  providerPaymentIntentId: string | null;
  providerSubscriptionId: string | null;
  invoiceUrl: string | null;
  receiptUrl: string | null;
}): Promise<{ orderId: string; created: boolean } | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `INSERT INTO public.orders (
       user_id, customer_email_snapshot, provider, order_kind, target_id, status,
       currency, subtotal_cents, discount_cents, tax_cents, total_cents,
       subscription_plan_id, provider_invoice_id, provider_payment_intent_id,
       provider_subscription_id, invoice_url, receipt_url, paid_at
     )
     VALUES (
       $1::uuid, $2, $3, 'subscription_renewal', $4::uuid, 'paid',
       'usd', $5::int, $6::int, $7::int, $8::int,
       $4::uuid, $9, $10, $11, $12, $13, now()
     )
     ON CONFLICT (provider, provider_invoice_id) WHERE provider_invoice_id IS NOT NULL DO NOTHING
     RETURNING id`,
    [
      input.userId,
      input.customerEmail,
      input.provider,
      input.planId,
      input.subtotalCents,
      input.discountCents,
      input.taxCents,
      input.totalCents,
      input.providerInvoiceId,
      input.providerPaymentIntentId,
      input.providerSubscriptionId,
      input.invoiceUrl,
      input.receiptUrl,
    ],
  );
  const row = rows[0] as { id?: string } | undefined;
  if (!row?.id) return null;

  await sql.query(
    `INSERT INTO public.order_items (
       order_id, item_type, plan_id, title_snapshot, unit_cents
     )
     VALUES ($1::uuid, 'subscription_plan', $2::uuid, $3, $4::int)`,
    [row.id, input.planId, input.planTitle, input.subtotalCents],
  );
  return { orderId: row.id, created: true };
}

export async function restoreDisputeWonEntitlements(
  orderId: string,
): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `UPDATE public.orders
        SET status = 'paid', updated_at = now()
      WHERE id = $1::uuid AND status = 'disputed'`,
    [orderId],
  );
  await sql.query(
    `UPDATE public.user_entitlements
        SET revoked_at = NULL, revoked_reason = NULL
      WHERE order_id = $1::uuid`,
    [orderId],
  );
}

export async function getAuthUserEmail(
  userId: string,
): Promise<{ email: string; name: string | null } | null> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT email, name FROM public."user" WHERE id = $1::uuid`,
    [userId],
  );
  const row = rows[0] as { email?: string; name?: string | null } | undefined;
  return row?.email ? { email: row.email, name: row.name ?? null } : null;
}

/* ------------------------------------------------------------------ */
/*  Webhook 90s Lease Claim & Status Tracking (SEC-03)                */
/* ------------------------------------------------------------------ */

export type WebhookClaimOutcome =
  | "claimed"
  | "already_processed"
  | "in_flight";

export async function claimWebhookEvent(input: {
  provider: PaymentProviderId;
  eventId: string;
  eventType: string;
  payloadSha256: string;
}): Promise<WebhookClaimOutcome> {
  const sql = sqlClient();
  const claimed = await sql.query(
    `INSERT INTO public.payment_webhook_events (
       provider, event_id, event_type, status, payload_sha256,
       processing_started_at, attempt_count, received_at
     )
     VALUES ($1, $2, $3, 'processing', $4, now(), 1, now())
     ON CONFLICT (provider, event_id) DO UPDATE SET
       status                = 'processing',
       event_type            = EXCLUDED.event_type,
       payload_sha256        = EXCLUDED.payload_sha256,
       processing_started_at = now(),
       attempt_count         = public.payment_webhook_events.attempt_count + 1,
       error_message         = NULL
     WHERE public.payment_webhook_events.status = 'failed'
        OR (
          public.payment_webhook_events.status = 'processing'
          AND public.payment_webhook_events.processing_started_at < now() - interval '90 seconds'
        )
     RETURNING event_id`,
    [input.provider, input.eventId, input.eventType, input.payloadSha256],
  );
  if (claimed.length > 0) return "claimed";

  const existing = await sql.query(
    `SELECT status
       FROM public.payment_webhook_events
      WHERE provider = $1 AND event_id = $2`,
    [input.provider, input.eventId],
  );
  const row = existing[0] as { status?: string } | undefined;
  if (row?.status === "processing") return "in_flight";
  return "already_processed";
}

export async function markWebhookEventStatus(input: {
  provider: PaymentProviderId;
  eventId: string;
  status: "processed" | "failed" | "ignored";
  summary?: Record<string, unknown> | null;
  errorMessage?: string | null;
}): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `UPDATE public.payment_webhook_events
        SET status        = $3,
            summary       = COALESCE($4::jsonb, summary),
            error_message = $5,
            processed_at  = CASE WHEN $3 IN ('processed', 'ignored') THEN now() ELSE processed_at END
      WHERE provider = $1 AND event_id = $2`,
    [
      input.provider,
      input.eventId,
      input.status,
      input.summary ? JSON.stringify(input.summary) : null,
      input.errorMessage ?? null,
    ],
  );
}

/* ------------------------------------------------------------------ */
/*  Payment Email Delivery Idempotency                                */
/* ------------------------------------------------------------------ */

export type PaymentEmailType =
  | "purchase_confirmation"
  | "voucher_unlock"
  | "subscription_started"
  | "refund_confirmation";

export async function claimPaymentEmailDelivery(
  orderId: string,
  emailType: PaymentEmailType,
): Promise<boolean> {
  const sql = sqlClient();
  const rows = await sql.query(
    `INSERT INTO public.payment_email_deliveries (order_id, email_type)
     VALUES ($1::uuid, $2)
     ON CONFLICT (order_id, email_type) DO NOTHING
     RETURNING order_id`,
    [orderId, emailType],
  );
  return rows.length > 0;
}

export async function updatePaymentEmailResendId(
  orderId: string,
  emailType: PaymentEmailType,
  resendId: string | null,
): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `UPDATE public.payment_email_deliveries
        SET resend_id = $3
      WHERE order_id = $1::uuid AND email_type = $2`,
    [orderId, emailType, resendId],
  );
}

export async function releasePaymentEmailDelivery(
  orderId: string,
  emailType: PaymentEmailType,
): Promise<void> {
  const sql = sqlClient();
  await sql.query(
    `DELETE FROM public.payment_email_deliveries
      WHERE order_id = $1::uuid AND email_type = $2`,
    [orderId, emailType],
  );
}

/* ------------------------------------------------------------------ */
/*  Learner Eligibility, Coupon Inspection & Billing Snapshot         */
/* ------------------------------------------------------------------ */

export async function getUserAccountEligibility(userId: string): Promise<{
  eligible: boolean;
  reason: "not_found" | "frozen" | "deleted" | "unverified" | null;
}> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT frozen_at, deleted_at, emailverified
       FROM public."user"
      WHERE id = $1::uuid`,
    [userId],
  );
  const r = rows[0] as
    | {
        frozen_at?: string | null;
        deleted_at?: string | null;
        emailverified?: boolean;
      }
    | undefined;
  if (!r) return { eligible: false, reason: "not_found" };
  if (r.deleted_at) return { eligible: false, reason: "deleted" };
  if (r.frozen_at) return { eligible: false, reason: "frozen" };
  if (!r.emailverified) return { eligible: false, reason: "unverified" };
  return { eligible: true, reason: null };
}

export async function listCouponTargets(
  couponId: string,
): Promise<Array<{ targetType: CouponTargetType; targetId: string }>> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT target_type, target_id
       FROM public.coupon_targets
      WHERE coupon_id = $1::uuid`,
    [couponId],
  )) as Record<string, unknown>[];
  return rows.map((r) => ({
    targetType: r.target_type as CouponTargetType,
    targetId: String(r.target_id),
  }));
}

export async function getActiveCouponUsage(
  couponId: string,
  userId: string,
): Promise<{ totalUsed: number; userUsed: number }> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT
       count(*) FILTER (
         WHERE status = 'committed' OR (status = 'reserved' AND expires_at >= now())
       )::int AS total_used,
       count(*) FILTER (
         WHERE user_id = $2::uuid
           AND (status = 'committed' OR (status = 'reserved' AND expires_at >= now()))
       )::int AS user_used
       FROM public.coupon_redemptions
      WHERE coupon_id = $1::uuid`,
    [couponId, userId],
  );
  const r = rows[0] as { total_used?: number; user_used?: number } | undefined;
  return {
    totalUsed: Number(r?.total_used ?? 0),
    userUsed: Number(r?.user_used ?? 0),
  };
}

export async function userOwnsAllCourses(
  userId: string,
  courseIds: string[],
): Promise<boolean> {
  if (courseIds.length === 0) return false;
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT count(DISTINCT course_id)::int AS owned
       FROM public.user_entitlements
      WHERE user_id = $1::uuid
        AND course_id = ANY($2::uuid[])
        AND revoked_at IS NULL`,
    [userId, courseIds],
  );
  const owned = Number((rows[0] as { owned?: number } | undefined)?.owned ?? 0);
  return owned >= courseIds.length;
}

export async function userHasActiveSubscription(
  userId: string,
): Promise<boolean> {
  const sql = sqlClient();
  const rows = await sql.query(
    `SELECT 1
       FROM public.subscriptions
      WHERE user_id = $1::uuid
        AND status IN ('active', 'trialing', 'past_due')
        AND (current_period_end IS NULL OR current_period_end > now())
      LIMIT 1`,
    [userId],
  );
  return rows.length > 0;
}

export async function getLearnerBillingSnapshot(
  userId: string,
  provider: PaymentProviderId,
): Promise<LearnerBillingResponse> {
  const sql = sqlClient();

  const [customerRows, subRows, entRows, orderRows] = await Promise.all([
    sql.query(
      `SELECT 1 FROM public.billing_customers
        WHERE user_id = $1::uuid AND provider = $2
        LIMIT 1`,
      [userId, provider],
    ),
    sql.query(
      `SELECT plan, status, billing_interval, current_period_end, cancel_at_period_end
         FROM public.subscriptions
        WHERE user_id = $1::uuid
        ORDER BY
          CASE status
            WHEN 'active' THEN 4
            WHEN 'trialing' THEN 3
            WHEN 'past_due' THEN 2
            ELSE 1
          END DESC,
          current_period_end DESC NULLS LAST,
          created_at DESC
        LIMIT 1`,
      [userId],
    ),
    sql.query(
      `SELECT e.course_id, c.series_slug, c.title, e.source, e.granted_at
         FROM public.user_entitlements e
         JOIN public.courses c ON c.id = e.course_id
        WHERE e.user_id = $1::uuid
          AND e.revoked_at IS NULL
        ORDER BY e.granted_at DESC`,
      [userId],
    ),
    sql.query(
      `SELECT o.id, o.provider, o.order_kind, o.status, o.currency,
              o.subtotal_cents, o.discount_cents, o.tax_cents, o.total_cents,
              o.refunded_cents, o.receipt_url, o.invoice_url,
              o.paid_at, o.refunded_at, o.created_at,
              c.code_hint AS coupon_hint
         FROM public.orders o
         LEFT JOIN public.coupons c ON c.id = o.coupon_id
        WHERE o.user_id = $1::uuid
          AND o.status IN ('paid', 'refunded', 'partially_refunded', 'disputed')
        ORDER BY COALESCE(o.paid_at, o.created_at) DESC
        LIMIT 100`,
      [userId],
    ),
  ]);

  const orderIds = (orderRows as Record<string, unknown>[]).map((r) =>
    String(r.id),
  );
  const itemsByOrder = new Map<string, LearnerOrderItemDto[]>();

  if (orderIds.length > 0) {
    const itemRows = (await sql.query(
      `SELECT order_id, item_type, course_id, bundle_id, plan_id,
              title_snapshot, unit_cents
         FROM public.order_items
        WHERE order_id = ANY($1::uuid[])
        ORDER BY created_at ASC`,
      [orderIds],
    )) as Record<string, unknown>[];

    for (const item of itemRows) {
      const oid = String(item.order_id);
      const list = itemsByOrder.get(oid) ?? [];
      list.push({
        itemType: item.item_type as CouponTargetType,
        courseId: item.course_id ? String(item.course_id) : null,
        bundleId: item.bundle_id ? String(item.bundle_id) : null,
        planId: item.plan_id ? String(item.plan_id) : null,
        titleSnapshot: String(item.title_snapshot),
        unitCents: Number(item.unit_cents),
      });
      itemsByOrder.set(oid, list);
    }
  }

  const subRow = subRows[0] as Record<string, unknown> | undefined;
  const subscription: LearnerBillingResponse["subscription"] = subRow
    ? {
        plan: String(subRow.plan),
        status: subRow.status as
          | "active"
          | "trialing"
          | "canceled"
          | "past_due",
        billingInterval: subRow.billing_interval
          ? (subRow.billing_interval as SubscriptionInterval)
          : null,
        currentPeriodEnd: subRow.current_period_end
          ? String(subRow.current_period_end)
          : null,
        cancelAtPeriodEnd: Boolean(subRow.cancel_at_period_end),
      }
    : null;

  const activeDirectCourses: LearnerBillingResponse["activeDirectCourses"] = (
    entRows as Record<string, unknown>[]
  ).map((e) => ({
    courseId: String(e.course_id),
    seriesSlug: String(e.series_slug),
    title: String(e.title),
    source: e.source as "granted" | "one-time" | "bundle" | "voucher",
    grantedAt: String(e.granted_at),
  }));

  const orders: LearnerOrderDto[] = (orderRows as Record<string, unknown>[]).map(
    (o) => {
      const id = String(o.id);
      return {
        id,
        provider: o.provider as OrderProvider,
        orderKind: o.order_kind as OrderKind,
        status: o.status as OrderStatus,
        currency: String(o.currency),
        subtotalCents: Number(o.subtotal_cents),
        discountCents: Number(o.discount_cents),
        taxCents: Number(o.tax_cents),
        totalCents: Number(o.total_cents),
        refundedCents: Number(o.refunded_cents),
        couponHint: o.coupon_hint ? String(o.coupon_hint) : null,
        receiptUrl: o.receipt_url ? String(o.receipt_url) : null,
        invoiceUrl: o.invoice_url ? String(o.invoice_url) : null,
        paidAt: o.paid_at ? String(o.paid_at) : null,
        refundedAt: o.refunded_at ? String(o.refunded_at) : null,
        createdAt: String(o.created_at),
        items: itemsByOrder.get(id) ?? [],
      };
    },
  );

  return {
    ok: true,
    hasBillingPortal: customerRows.length > 0,
    subscription,
    activeDirectCourses,
    orders,
  };
}

/* ------------------------------------------------------------------ */
/*  Admin Commerce Queries & Mutations (PR 5)                         */
/* ------------------------------------------------------------------ */

export class CommerceInputError extends Error {
  status: 400 | 404 | 409;
  constructor(message: string, status: 400 | 404 | 409 = 400) {
    super(message);
    this.status = status;
  }
}

async function assertTargetsCommercial(
  targetType: CouponTargetType,
  targetIds: string[],
): Promise<void> {
  if (targetIds.length === 0) return;
  const sql = sqlClient();
  if (targetType === "course") {
    const rows = (await sql.query(
      `SELECT id, title, status, access_model, price_cents
         FROM public.courses
        WHERE id = ANY($1::uuid[])`,
      [targetIds],
    )) as Record<string, unknown>[];
    if (rows.length !== targetIds.length) {
      throw new CommerceInputError("One or more target courses do not exist.", 400);
    }
    for (const r of rows) {
      const status = String(r.status);
      const model = String(r.access_model);
      const price = r.price_cents === null ? 0 : Number(r.price_cents);
      if (
        status !== "live" ||
        (model !== "one-time" && model !== "sub-or-one-time") ||
        price < 50
      ) {
        throw new CommerceInputError(
          `Course "${String(r.title)}" must be live, priced >= $0.50, and purchasable one-time.`,
          400,
        );
      }
    }
  } else if (targetType === "bundle") {
    const rows = (await sql.query(
      `SELECT id, title, status, price_cents
         FROM public.course_bundles
        WHERE id = ANY($1::uuid[])`,
      [targetIds],
    )) as Record<string, unknown>[];
    if (rows.length !== targetIds.length) {
      throw new CommerceInputError("One or more target bundles do not exist.", 400);
    }
    for (const r of rows) {
      if (String(r.status) !== "live" || Number(r.price_cents) < 50) {
        throw new CommerceInputError(
          `Bundle "${String(r.title)}" must be live and priced >= $0.50.`,
          400,
        );
      }
    }
  } else if (targetType === "subscription_plan") {
    const rows = (await sql.query(
      `SELECT id, name, price_cents
         FROM public.subscription_plans
        WHERE id = ANY($1::uuid[])`,
      [targetIds],
    )) as Record<string, unknown>[];
    if (rows.length !== targetIds.length) {
      throw new CommerceInputError(
        "One or more subscription plans do not exist.",
        400,
      );
    }
    for (const r of rows) {
      if (Number(r.price_cents) < 50) {
        throw new CommerceInputError(
          `Plan "${String(r.name)}" must be priced >= $0.50.`,
          400,
        );
      }
    }
  }
}

export async function listAdminCoupons(query?: string): Promise<AdminCouponDto[]> {
  const sql = sqlClient();
  const q = query?.trim() ? `%${query.trim()}%` : null;
  const rows = (await sql.query(
    `SELECT c.id, c.code, c.code_hint, c.kind, c.percent_off, c.amount_off_cents,
            c.sub_duration, c.sub_duration_months, c.scope_type, c.starts_at,
            c.expires_at, c.max_redemptions, c.max_per_user, c.active, c.batch_id,
            c.description, c.created_at,
            count(r.id) FILTER (WHERE r.status = 'committed')::int AS committed_count,
            count(r.id) FILTER (WHERE r.status = 'reserved' AND r.expires_at >= now())::int AS reserved_count
       FROM public.coupons c
       LEFT JOIN public.coupon_redemptions r ON r.coupon_id = c.id
      WHERE c.batch_id IS NULL
        AND ($1::text IS NULL OR c.code ILIKE $1 OR c.code_hint ILIKE $1 OR coalesce(c.description, '') ILIKE $1)
      GROUP BY c.id
      ORDER BY c.created_at DESC
      LIMIT 200`,
    [q],
  )) as Record<string, unknown>[];

  if (rows.length === 0) return [];
  const couponIds = rows.map((r) => String(r.id));
  const targetRows = (await sql.query(
    `SELECT coupon_id, target_id
       FROM public.coupon_targets
      WHERE coupon_id = ANY($1::uuid[])`,
    [couponIds],
  )) as Record<string, unknown>[];

  const targetsByCoupon = new Map<string, string[]>();
  for (const t of targetRows) {
    const cid = String(t.coupon_id);
    const list = targetsByCoupon.get(cid) ?? [];
    list.push(String(t.target_id));
    targetsByCoupon.set(cid, list);
  }

  return rows.map((r) => {
    const id = String(r.id);
    return {
      id,
      code: r.code ? String(r.code) : null,
      codeHint: String(r.code_hint),
      kind: r.kind as CouponKind,
      percentOff: r.percent_off === null ? null : Number(r.percent_off),
      amountOffCents:
        r.amount_off_cents === null ? null : Number(r.amount_off_cents),
      subDuration: r.sub_duration as SubscriptionCouponDuration,
      subDurationMonths:
        r.sub_duration_months === null ? null : Number(r.sub_duration_months),
      scopeType: r.scope_type as CouponScopeType,
      startsAt: r.starts_at ? String(r.starts_at) : null,
      expiresAt: r.expires_at ? String(r.expires_at) : null,
      maxRedemptions:
        r.max_redemptions === null ? null : Number(r.max_redemptions),
      maxPerUser: Number(r.max_per_user),
      active: Boolean(r.active),
      batchId: r.batch_id ? String(r.batch_id) : null,
      description: r.description ? String(r.description) : null,
      committedCount: Number(r.committed_count ?? 0),
      reservedCount: Number(r.reserved_count ?? 0),
      targetIds: targetsByCoupon.get(id) ?? [],
      createdAt: String(r.created_at),
    };
  });
}

export async function createAdminCoupon(input: {
  code: string;
  codeHash: string;
  codeHint: string;
  kind: CouponKind;
  percentOff: number | null;
  amountOffCents: number | null;
  subDuration: SubscriptionCouponDuration;
  subDurationMonths: number | null;
  scopeType: CouponScopeType;
  targetIds: string[];
  startsAt: string | null;
  expiresAt: string | null;
  maxRedemptions: number | null;
  maxPerUser: number;
  active: boolean;
  description: string | null;
  actorUserId: string;
}): Promise<AdminCouponDto> {
  if (input.scopeType === "course") {
    if (input.targetIds.length === 0) {
      throw new CommerceInputError("Select at least one course for course-scoped coupons.", 400);
    }
    await assertTargetsCommercial("course", input.targetIds);
  } else if (input.scopeType === "bundle") {
    if (input.targetIds.length === 0) {
      throw new CommerceInputError("Select at least one bundle for bundle-scoped coupons.", 400);
    }
    await assertTargetsCommercial("bundle", input.targetIds);
  } else if (input.scopeType === "subscription") {
    if (input.kind === "voucher_100") {
      throw new CommerceInputError("100%-off vouchers cannot apply to subscriptions.", 400);
    }
    if (input.targetIds.length === 0) {
      throw new CommerceInputError("Select at least one plan for subscription coupons.", 400);
    }
    await assertTargetsCommercial("subscription_plan", input.targetIds);
  }

  const sql = sqlClient();
  let inserted: Record<string, unknown> | undefined;
  try {
    const rows = (await sql.query(
      `INSERT INTO public.coupons (
         code, code_hash, code_hint, kind, percent_off, amount_off_cents,
         sub_duration, sub_duration_months, scope_type, starts_at, expires_at,
         max_redemptions, max_per_user, active, description, created_by
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, $11::timestamptz, $12, $13, $14, $15, $16::uuid)
       RETURNING id, code, code_hint, kind, percent_off, amount_off_cents,
                 sub_duration, sub_duration_months, scope_type, starts_at,
                 expires_at, max_redemptions, max_per_user, active, batch_id,
                 description, created_at`,
      [
        input.code,
        input.codeHash,
        input.codeHint,
        input.kind,
        input.percentOff,
        input.amountOffCents,
        input.subDuration,
        input.subDurationMonths,
        input.scopeType,
        input.startsAt,
        input.expiresAt,
        input.maxRedemptions,
        input.maxPerUser,
        input.active,
        input.description,
        input.actorUserId,
      ],
    )) as Record<string, unknown>[];
    inserted = rows[0];
  } catch (err) {
    const pgCode = (err as { code?: string }).code;
    if (pgCode === "23505") {
      throw new CommerceInputError("A coupon with that code already exists.", 409);
    }
    throw err;
  }

  if (!inserted) {
    throw new Error("Failed to insert coupon");
  }

  const couponId = String(inserted.id);
  const targetType: CouponTargetType | null =
    input.scopeType === "course"
      ? "course"
      : input.scopeType === "bundle"
        ? "bundle"
        : input.scopeType === "subscription"
          ? "subscription_plan"
          : null;

  if (targetType && input.targetIds.length > 0) {
    await sql.query(
      `INSERT INTO public.coupon_targets (coupon_id, target_type, target_id)
       SELECT $1::uuid, $2, tid::uuid
         FROM UNNEST($3::uuid[]) AS tid
       ON CONFLICT DO NOTHING`,
      [couponId, targetType, input.targetIds],
    );
  }

  return {
    id: couponId,
    code: inserted.code ? String(inserted.code) : null,
    codeHint: String(inserted.code_hint),
    kind: inserted.kind as CouponKind,
    percentOff: inserted.percent_off === null ? null : Number(inserted.percent_off),
    amountOffCents:
      inserted.amount_off_cents === null ? null : Number(inserted.amount_off_cents),
    subDuration: inserted.sub_duration as SubscriptionCouponDuration,
    subDurationMonths:
      inserted.sub_duration_months === null
        ? null
        : Number(inserted.sub_duration_months),
    scopeType: inserted.scope_type as CouponScopeType,
    startsAt: inserted.starts_at ? String(inserted.starts_at) : null,
    expiresAt: inserted.expires_at ? String(inserted.expires_at) : null,
    maxRedemptions:
      inserted.max_redemptions === null ? null : Number(inserted.max_redemptions),
    maxPerUser: Number(inserted.max_per_user),
    active: Boolean(inserted.active),
    batchId: null,
    description: inserted.description ? String(inserted.description) : null,
    committedCount: 0,
    reservedCount: 0,
    targetIds: targetType ? input.targetIds : [],
    createdAt: String(inserted.created_at),
  };
}

export async function updateAdminCoupon(
  couponId: string,
  patch: {
    active?: boolean;
    expiresAt?: string | null;
    maxRedemptions?: number | null;
    maxPerUser?: number;
    description?: string | null;
  },
): Promise<AdminCouponDto | null> {
  const sql = sqlClient();
  const sets: string[] = [];
  const params: unknown[] = [couponId];

  if (typeof patch.active === "boolean") {
    params.push(patch.active);
    sets.push(`active = $${params.length}`);
  }
  if (patch.expiresAt !== undefined) {
    params.push(patch.expiresAt);
    sets.push(`expires_at = $${params.length}::timestamptz`);
  }
  if (patch.maxRedemptions !== undefined) {
    params.push(patch.maxRedemptions);
    sets.push(`max_redemptions = $${params.length}::int`);
  }
  if (patch.maxPerUser !== undefined) {
    params.push(patch.maxPerUser);
    sets.push(`max_per_user = $${params.length}::int`);
  }
  if (patch.description !== undefined) {
    params.push(patch.description);
    sets.push(`description = $${params.length}`);
  }

  if (sets.length === 0) {
    throw new CommerceInputError("No updatable fields supplied.", 400);
  }

  sets.push("updated_at = now()");
  const updated = (await sql.query(
    `UPDATE public.coupons
        SET ${sets.join(", ")}
      WHERE id = $1::uuid AND batch_id IS NULL
      RETURNING id`,
    params,
  )) as Record<string, unknown>[];

  if (updated.length === 0) return null;
  const all = await listAdminCoupons();
  return all.find((c) => c.id === couponId) ?? null;
}

export async function listAdminVoucherBatches(): Promise<AdminVoucherBatchDto[]> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT b.id, b.name, b.prefix, b.quantity, b.scope_type, b.notes, b.created_at,
            max(c.expires_at) AS expires_at,
            count(c.id) FILTER (
              WHERE EXISTS (
                SELECT 1 FROM public.coupon_redemptions r
                 WHERE r.coupon_id = c.id AND r.status = 'committed'
              )
            )::int AS redeemed_count,
            count(c.id) FILTER (
              WHERE c.active = true
                AND (c.expires_at IS NULL OR c.expires_at >= now())
                AND NOT EXISTS (
                  SELECT 1 FROM public.coupon_redemptions r
                   WHERE r.coupon_id = c.id AND r.status IN ('committed', 'reserved')
                )
            )::int AS active_count,
            max(coalesce(cr.title, cb.title)) AS target_name
       FROM public.voucher_batches b
       LEFT JOIN public.coupons c ON c.batch_id = b.id
       LEFT JOIN public.coupon_targets ct ON ct.coupon_id = c.id
       LEFT JOIN public.courses cr ON ct.target_type = 'course' AND cr.id = ct.target_id
       LEFT JOIN public.course_bundles cb ON ct.target_type = 'bundle' AND cb.id = ct.target_id
      GROUP BY b.id
      ORDER BY b.created_at DESC
      LIMIT 200`,
  )) as Record<string, unknown>[];

  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    prefix: String(r.prefix),
    quantity: Number(r.quantity),
    scopeType: r.scope_type as "site_wide" | "course" | "bundle",
    targetName: r.target_name ? String(r.target_name) : null,
    notes: r.notes ? String(r.notes) : null,
    redeemedCount: Number(r.redeemed_count ?? 0),
    activeCount: Number(r.active_count ?? 0),
    expiresAt: r.expires_at ? String(r.expires_at) : null,
    createdAt: String(r.created_at),
  }));
}

export async function mintVoucherBatch(input: {
  name: string;
  prefix: string;
  quantity: number;
  scopeType: "site_wide" | "course" | "bundle";
  targetId: string | null;
  expiresAt: string | null;
  notes: string | null;
  actorUserId: string;
  vouchers: Array<{ codeHash: string; codeHint: string }>;
}): Promise<AdminVoucherBatchDto> {
  if (input.quantity < 1 || input.quantity > 500 || input.vouchers.length !== input.quantity) {
    throw new CommerceInputError("Batch quantity must be between 1 and 500.", 400);
  }
  let targetName: string | null = null;
  if (input.scopeType === "course") {
    if (!input.targetId) {
      throw new CommerceInputError("Select a course target for course vouchers.", 400);
    }
    await assertTargetsCommercial("course", [input.targetId]);
    const c = await getCourseCommercialById(input.targetId);
    targetName = c?.title ?? null;
  } else if (input.scopeType === "bundle") {
    if (!input.targetId) {
      throw new CommerceInputError("Select a bundle target for bundle vouchers.", 400);
    }
    await assertTargetsCommercial("bundle", [input.targetId]);
    const b = await getBundleCommercialById(input.targetId);
    targetName = b?.title ?? null;
  }

  const sql = sqlClient();
  const batchRows = (await sql.query(
    `INSERT INTO public.voucher_batches (name, prefix, quantity, scope_type, notes, created_by)
     VALUES ($1, $2, $3::int, $4, $5, $6::uuid)
     RETURNING id, name, prefix, quantity, scope_type, notes, created_at`,
    [
      input.name,
      input.prefix,
      input.quantity,
      input.scopeType,
      input.notes,
      input.actorUserId,
    ],
  )) as Record<string, unknown>[];
  const batchRow = batchRows[0];
  if (!batchRow) throw new Error("Failed to create voucher batch");
  const batchId = String(batchRow.id);

  const hashes = input.vouchers.map((v) => v.codeHash);
  const hints = input.vouchers.map((v) => v.codeHint);

  const insertedCoupons = (await sql.query(
    `INSERT INTO public.coupons (
       code, code_hash, code_hint, kind, percent_off, amount_off_cents,
       sub_duration, sub_duration_months, scope_type, starts_at, expires_at,
       max_redemptions, max_per_user, active, batch_id, description, created_by
     )
     SELECT NULL, t.code_hash, t.code_hint, 'voucher_100', 100, NULL,
            'once', NULL, $3, NULL, $4::timestamptz,
            1, 1, true, $5::uuid, $6, $7::uuid
       FROM UNNEST($1::text[], $2::text[]) AS t(code_hash, code_hint)
     RETURNING id`,
    [
      hashes,
      hints,
      input.scopeType,
      input.expiresAt,
      batchId,
      input.notes ?? input.name,
      input.actorUserId,
    ],
  )) as Array<{ id: string }>;

  if (
    (input.scopeType === "course" || input.scopeType === "bundle") &&
    input.targetId &&
    insertedCoupons.length > 0
  ) {
    const couponIds = insertedCoupons.map((c) => String(c.id));
    await sql.query(
      `INSERT INTO public.coupon_targets (coupon_id, target_type, target_id)
       SELECT cid::uuid, $2, $3::uuid
         FROM UNNEST($1::uuid[]) AS cid
       ON CONFLICT DO NOTHING`,
      [couponIds, input.scopeType, input.targetId],
    );
  }

  return {
    id: batchId,
    name: String(batchRow.name),
    prefix: String(batchRow.prefix),
    quantity: Number(batchRow.quantity),
    scopeType: batchRow.scope_type as "site_wide" | "course" | "bundle",
    targetName,
    notes: batchRow.notes ? String(batchRow.notes) : null,
    redeemedCount: 0,
    activeCount: input.quantity,
    expiresAt: input.expiresAt,
    createdAt: String(batchRow.created_at),
  };
}

export async function revokeVoucherBatchRemaining(
  batchId: string,
): Promise<{ found: boolean; revokedCount: number }> {
  const sql = sqlClient();
  const exists = await sql.query(
    `SELECT id FROM public.voucher_batches WHERE id = $1::uuid`,
    [batchId],
  );
  if (exists.length === 0) {
    return { found: false, revokedCount: 0 };
  }

  const revokedRows = await sql.query(
    `UPDATE public.coupons c
        SET active = false, updated_at = now()
      WHERE c.batch_id = $1::uuid
        AND c.active = true
        AND NOT EXISTS (
          SELECT 1 FROM public.coupon_redemptions r
           WHERE r.coupon_id = c.id AND r.status = 'committed'
        )
      RETURNING c.id`,
    [batchId],
  );
  return { found: true, revokedCount: revokedRows.length };
}

export async function listBatchVouchersForExport(batchId: string): Promise<{
  batch: { name: string; prefix: string; notes: string | null; targetName: string | null };
  rows: Array<{
    codeHint: string;
    status: string;
    expiresAt: string | null;
    redeemedAt: string | null;
  }>;
} | null> {
  const sql = sqlClient();
  const batchRows = (await sql.query(
    `SELECT name, prefix, notes FROM public.voucher_batches WHERE id = $1::uuid`,
    [batchId],
  )) as Record<string, unknown>[];
  const batch = batchRows[0];
  if (!batch) return null;

  const rows = (await sql.query(
    `SELECT c.code_hint, c.active, c.expires_at,
            max(r.committed_at) FILTER (WHERE r.status = 'committed') AS redeemed_at,
            bool_or(r.status = 'committed') AS is_redeemed,
            max(coalesce(cr.title, cb.title)) AS target_name
       FROM public.coupons c
       LEFT JOIN public.coupon_redemptions r ON r.coupon_id = c.id
       LEFT JOIN public.coupon_targets ct ON ct.coupon_id = c.id
       LEFT JOIN public.courses cr ON ct.target_type = 'course' AND cr.id = ct.target_id
       LEFT JOIN public.course_bundles cb ON ct.target_type = 'bundle' AND cb.id = ct.target_id
      WHERE c.batch_id = $1::uuid
      GROUP BY c.id
      ORDER BY c.created_at ASC, c.code_hint ASC`,
    [batchId],
  )) as Record<string, unknown>[];

  const targetName = rows[0]?.target_name ? String(rows[0].target_name) : null;
  return {
    batch: {
      name: String(batch.name),
      prefix: String(batch.prefix),
      notes: batch.notes ? String(batch.notes) : null,
      targetName,
    },
    rows: rows.map((r) => {
      const redeemed = Boolean(r.is_redeemed);
      const active = Boolean(r.active);
      const status = redeemed ? "redeemed" : active ? "available" : "revoked";
      return {
        codeHint: String(r.code_hint),
        status,
        expiresAt: r.expires_at ? String(r.expires_at) : null,
        redeemedAt: r.redeemed_at ? String(r.redeemed_at) : null,
      };
    }),
  };
}

export async function listAdminBundles(): Promise<AdminBundleDto[]> {
  const sql = sqlClient();
  const bundleRows = (await sql.query(
    `SELECT id, slug, title, description, status, price_cents, sort_order, created_at, updated_at
       FROM public.course_bundles
      ORDER BY sort_order ASC, created_at DESC`,
  )) as Record<string, unknown>[];

  if (bundleRows.length === 0) return [];
  const bundleIds = bundleRows.map((b) => String(b.id));
  const itemRows = (await sql.query(
    `SELECT bi.bundle_id, c.id AS course_id, c.series_slug, c.title,
            c.status, c.access_model, c.price_cents
       FROM public.course_bundle_items bi
       JOIN public.courses c ON c.id = bi.course_id
      WHERE bi.bundle_id = ANY($1::uuid[])
      ORDER BY bi.sort_order ASC, c.title ASC`,
    [bundleIds],
  )) as Record<string, unknown>[];

  const byBundle = new Map<string, AdminBundleCourseDto[]>();
  for (const r of itemRows) {
    const bid = String(r.bundle_id);
    const list = byBundle.get(bid) ?? [];
    list.push({
      courseId: String(r.course_id),
      seriesSlug: String(r.series_slug),
      title: String(r.title),
      status: String(r.status),
      accessModel: String(r.access_model),
      priceCents: r.price_cents === null ? null : Number(r.price_cents),
    });
    byBundle.set(bid, list);
  }

  return bundleRows.map((b) => {
    const courses = byBundle.get(String(b.id)) ?? [];
    const priceCents = Number(b.price_cents);
    const individualSumCents = courses.reduce(
      (acc, c) => acc + (c.priceCents ?? 0),
      0,
    );
    return {
      id: String(b.id),
      slug: String(b.slug),
      title: String(b.title),
      description: String(b.description),
      status: b.status as "draft" | "live" | "archived",
      priceCents,
      individualSumCents,
      savingsCents: Math.max(0, individualSumCents - priceCents),
      sortOrder: Number(b.sort_order ?? 0),
      courses,
      createdAt: String(b.created_at),
      updatedAt: String(b.updated_at),
    };
  });
}

export async function listCourseBundleMemberships(): Promise<
  Record<string, Array<{ id: string; slug: string; title: string; status: string }>>
> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT bi.course_id, b.id, b.slug, b.title, b.status
       FROM public.course_bundle_items bi
       JOIN public.course_bundles b ON b.id = bi.bundle_id
      ORDER BY b.sort_order ASC, b.title ASC`,
  )) as Record<string, unknown>[];
  const map: Record<
    string,
    Array<{ id: string; slug: string; title: string; status: string }>
  > = {};
  for (const r of rows) {
    const cid = String(r.course_id);
    map[cid] ??= [];
    map[cid]!.push({
      id: String(r.id),
      slug: String(r.slug),
      title: String(r.title),
      status: String(r.status),
    });
  }
  return map;
}

async function assertBundleCoursesValid(
  status: "draft" | "live" | "archived",
  courseIds: string[],
): Promise<void> {
  const uniqueIds = Array.from(new Set(courseIds));
  if (status === "live" && uniqueIds.length < 2) {
    throw new CommerceInputError(
      "A live bundle must include at least 2 courses.",
      400,
    );
  }
  if (uniqueIds.length === 0) return;

  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, title, status, access_model, price_cents
       FROM public.courses
      WHERE id = ANY($1::uuid[])`,
    [uniqueIds],
  )) as Record<string, unknown>[];
  if (rows.length !== uniqueIds.length) {
    throw new CommerceInputError("One or more selected courses do not exist.", 400);
  }
  for (const r of rows) {
    const cStatus = String(r.status);
    const cModel = String(r.access_model);
    const price = r.price_cents === null ? 0 : Number(r.price_cents);
    if (status === "live" && cStatus !== "live") {
      throw new CommerceInputError(
        `Course "${String(r.title)}" must be live before a live bundle can include it.`,
        400,
      );
    }
    if (cModel !== "one-time" && cModel !== "sub-or-one-time") {
      throw new CommerceInputError(
        `Course "${String(r.title)}" (${cModel}) cannot be sold inside a paid bundle.`,
        400,
      );
    }
    if (price < 50) {
      throw new CommerceInputError(
        `Course "${String(r.title)}" must have a one-time price >= $0.50.`,
        400,
      );
    }
  }
}

export async function createAdminBundle(input: {
  slug: string;
  title: string;
  description: string;
  status: "draft" | "live" | "archived";
  priceCents: number;
  sortOrder: number;
  courseIds: string[];
}): Promise<AdminBundleDto> {
  if (!Number.isInteger(input.priceCents) || input.priceCents < 50) {
    throw new CommerceInputError("Bundle price must be at least $0.50 (50 cents).", 400);
  }
  const uniqueIds = Array.from(new Set(input.courseIds));
  await assertBundleCoursesValid(input.status, uniqueIds);

  const sql = sqlClient();
  let inserted: Record<string, unknown> | undefined;
  try {
    const rows = (await sql.query(
      `INSERT INTO public.course_bundles (slug, title, description, status, price_cents, sort_order)
       VALUES ($1, $2, $3, $4, $5::int, $6::int)
       RETURNING id`,
      [
        input.slug,
        input.title,
        input.description,
        input.status,
        input.priceCents,
        input.sortOrder,
      ],
    )) as Record<string, unknown>[];
    inserted = rows[0];
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      throw new CommerceInputError("A bundle with that slug already exists.", 409);
    }
    throw err;
  }

  const bundleId = String(inserted!.id);
  if (uniqueIds.length > 0) {
    const orders = uniqueIds.map((_, idx) => idx);
    await sql.query(
      `INSERT INTO public.course_bundle_items (bundle_id, course_id, sort_order)
       SELECT $1::uuid, cid::uuid, ord::int
         FROM UNNEST($2::uuid[], $3::int[]) AS t(cid, ord)`,
      [bundleId, uniqueIds, orders],
    );
  }

  const all = await listAdminBundles();
  return all.find((b) => b.id === bundleId)!;
}

export async function updateAdminBundle(
  bundleId: string,
  patch: {
    title?: string;
    description?: string;
    status?: "draft" | "live" | "archived";
    priceCents?: number;
    sortOrder?: number;
    courseIds?: string[];
  },
): Promise<AdminBundleDto | null> {
  const existing = (await listAdminBundles()).find((b) => b.id === bundleId);
  if (!existing) return null;

  const nextStatus = patch.status ?? existing.status;
  const nextPrice = patch.priceCents ?? existing.priceCents;
  const nextCourseIds =
    patch.courseIds ?? existing.courses.map((c) => c.courseId);

  if (!Number.isInteger(nextPrice) || nextPrice < 50) {
    throw new CommerceInputError("Bundle price must be at least $0.50 (50 cents).", 400);
  }
  const uniqueIds = Array.from(new Set(nextCourseIds));
  await assertBundleCoursesValid(nextStatus, uniqueIds);

  const sql = sqlClient();
  await sql.query(
    `UPDATE public.course_bundles
        SET title = $2,
            description = $3,
            status = $4,
            price_cents = $5::int,
            sort_order = $6::int,
            updated_at = now()
      WHERE id = $1::uuid`,
    [
      bundleId,
      patch.title ?? existing.title,
      patch.description ?? existing.description,
      nextStatus,
      nextPrice,
      patch.sortOrder ?? existing.sortOrder,
    ],
  );

  if (patch.courseIds !== undefined) {
    await sql.query(
      `DELETE FROM public.course_bundle_items WHERE bundle_id = $1::uuid`,
      [bundleId],
    );
    if (uniqueIds.length > 0) {
      const orders = uniqueIds.map((_, idx) => idx);
      await sql.query(
        `INSERT INTO public.course_bundle_items (bundle_id, course_id, sort_order)
         SELECT $1::uuid, cid::uuid, ord::int
           FROM UNNEST($2::uuid[], $3::int[]) AS t(cid, ord)`,
        [bundleId, uniqueIds, orders],
      );
    }
  }

  const all = await listAdminBundles();
  return all.find((b) => b.id === bundleId) ?? null;
}

export async function listAdminSubscriptionPlans(): Promise<
  AdminSubscriptionPlanDto[]
> {
  const sql = sqlClient();
  const rows = (await sql.query(
    `SELECT id, slug, name, description, billing_interval, price_cents,
            provider, provider_price_id, active, sort_order, created_at, updated_at
       FROM public.subscription_plans
      ORDER BY sort_order ASC, price_cents ASC`,
  )) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description),
    billingInterval: r.billing_interval as SubscriptionInterval,
    priceCents: Number(r.price_cents),
    provider: r.provider as PaymentProviderId,
    providerPriceId: String(r.provider_price_id),
    active: Boolean(r.active),
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export async function createAdminSubscriptionPlan(input: {
  slug: string;
  name: string;
  description: string;
  billingInterval: SubscriptionInterval;
  priceCents: number;
  provider: PaymentProviderId;
  providerPriceId: string;
  active: boolean;
  sortOrder: number;
}): Promise<AdminSubscriptionPlanDto> {
  if (!Number.isInteger(input.priceCents) || input.priceCents < 50) {
    throw new CommerceInputError("Plan price must be at least $0.50 (50 cents).", 400);
  }
  const sql = sqlClient();
  let rows: Record<string, unknown>[];
  try {
    rows = (await sql.query(
      `INSERT INTO public.subscription_plans (
         slug, name, description, billing_interval, price_cents,
         provider, provider_price_id, active, sort_order
       )
       VALUES ($1, $2, $3, $4, $5::int, $6, $7, $8, $9::int)
       RETURNING id, slug, name, description, billing_interval, price_cents,
                 provider, provider_price_id, active, sort_order, created_at, updated_at`,
      [
        input.slug,
        input.name,
        input.description,
        input.billingInterval,
        input.priceCents,
        input.provider,
        input.providerPriceId,
        input.active,
        input.sortOrder,
      ],
    )) as Record<string, unknown>[];
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      throw new CommerceInputError(
        "A subscription plan with that slug or provider price ID already exists.",
        409,
      );
    }
    throw err;
  }
  const r = rows[0]!;
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description),
    billingInterval: r.billing_interval as SubscriptionInterval,
    priceCents: Number(r.price_cents),
    provider: r.provider as PaymentProviderId,
    providerPriceId: String(r.provider_price_id),
    active: Boolean(r.active),
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function updateAdminSubscriptionPlan(
  planId: string,
  patch: {
    name?: string;
    description?: string;
    priceCents?: number;
    providerPriceId?: string;
    active?: boolean;
    sortOrder?: number;
  },
): Promise<AdminSubscriptionPlanDto | null> {
  if (
    patch.priceCents !== undefined &&
    (!Number.isInteger(patch.priceCents) || patch.priceCents < 50)
  ) {
    throw new CommerceInputError("Plan price must be at least $0.50 (50 cents).", 400);
  }
  const sql = sqlClient();
  const sets: string[] = [];
  const params: unknown[] = [planId];

  if (patch.name !== undefined) {
    params.push(patch.name);
    sets.push(`name = $${params.length}`);
  }
  if (patch.description !== undefined) {
    params.push(patch.description);
    sets.push(`description = $${params.length}`);
  }
  if (patch.priceCents !== undefined) {
    params.push(patch.priceCents);
    sets.push(`price_cents = $${params.length}::int`);
  }
  if (patch.providerPriceId !== undefined) {
    params.push(patch.providerPriceId);
    sets.push(`provider_price_id = $${params.length}`);
  }
  if (typeof patch.active === "boolean") {
    params.push(patch.active);
    sets.push(`active = $${params.length}`);
  }
  if (patch.sortOrder !== undefined) {
    params.push(patch.sortOrder);
    sets.push(`sort_order = $${params.length}::int`);
  }

  if (sets.length === 0) {
    throw new CommerceInputError("No updatable fields supplied.", 400);
  }
  sets.push("updated_at = now()");

  let rows: Record<string, unknown>[];
  try {
    rows = (await sql.query(
      `UPDATE public.subscription_plans
          SET ${sets.join(", ")}
        WHERE id = $1::uuid
        RETURNING id, slug, name, description, billing_interval, price_cents,
                  provider, provider_price_id, active, sort_order, created_at, updated_at`,
      params,
    )) as Record<string, unknown>[];
  } catch (err) {
    if ((err as { code?: string }).code === "23505") {
      throw new CommerceInputError("Duplicate provider price ID.", 409);
    }
    throw err;
  }
  const r = rows[0];
  if (!r) return null;
  return {
    id: String(r.id),
    slug: String(r.slug),
    name: String(r.name),
    description: String(r.description),
    billingInterval: r.billing_interval as SubscriptionInterval,
    priceCents: Number(r.price_cents),
    provider: r.provider as PaymentProviderId,
    providerPriceId: String(r.provider_price_id),
    active: Boolean(r.active),
    sortOrder: Number(r.sort_order ?? 0),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function listAdminOrders(opts: {
  query?: string;
  status?: string;
  userId?: string;
  limit?: number;
} = {}): Promise<AdminOrderDto[]> {
  const sql = sqlClient();
  const q = opts.query?.trim() ? `%${opts.query.trim()}%` : null;
  const statusFilter =
    opts.status && opts.status !== "all" ? opts.status.trim() : null;
  const userIdFilter = opts.userId?.trim() || null;
  const limit = Math.min(200, Math.max(1, opts.limit ?? 100));

  const orderRows = (await sql.query(
    `SELECT o.id, o.user_id, o.customer_email_snapshot, o.provider, o.order_kind,
            o.status, o.currency, o.subtotal_cents, o.discount_cents, o.tax_cents,
            o.total_cents, o.refunded_cents, c.code_hint AS coupon_hint,
            o.provider_payment_intent_id, o.provider_subscription_id,
            o.provider_invoice_id, o.receipt_url, o.invoice_url, o.refund_reason,
            o.paid_at, o.refunded_at, o.disputed_at, o.created_at
       FROM public.orders o
       LEFT JOIN public.coupons c ON c.id = o.coupon_id
      WHERE ($1::uuid IS NULL OR o.user_id = $1::uuid)
        AND ($2::text IS NULL OR o.status = $2)
        AND (
          $3::text IS NULL
          OR o.customer_email_snapshot ILIKE $3
          OR o.id::text ILIKE $3
          OR coalesce(o.provider_payment_intent_id, '') ILIKE $3
          OR coalesce(o.provider_invoice_id, '') ILIKE $3
          OR coalesce(c.code_hint, '') ILIKE $3
        )
      ORDER BY o.created_at DESC
      LIMIT $4::int`,
    [userIdFilter, statusFilter, q, limit],
  )) as Record<string, unknown>[];

  if (orderRows.length === 0) return [];
  const orderIds = orderRows.map((o) => String(o.id));
  const itemRows = (await sql.query(
    `SELECT order_id, item_type, course_id, bundle_id, plan_id, title_snapshot, unit_cents
       FROM public.order_items
      WHERE order_id = ANY($1::uuid[])
      ORDER BY created_at ASC`,
    [orderIds],
  )) as Record<string, unknown>[];

  const itemsByOrder = new Map<string, LearnerOrderItemDto[]>();
  for (const item of itemRows) {
    const oid = String(item.order_id);
    const list = itemsByOrder.get(oid) ?? [];
    list.push({
      itemType: item.item_type as CouponTargetType,
      courseId: item.course_id ? String(item.course_id) : null,
      bundleId: item.bundle_id ? String(item.bundle_id) : null,
      planId: item.plan_id ? String(item.plan_id) : null,
      titleSnapshot: String(item.title_snapshot),
      unitCents: Number(item.unit_cents),
    });
    itemsByOrder.set(oid, list);
  }

  return orderRows.map((o) => {
    const id = String(o.id);
    return {
      id,
      userId: o.user_id ? String(o.user_id) : null,
      customerEmailSnapshot: String(o.customer_email_snapshot),
      provider: o.provider as OrderProvider,
      orderKind: o.order_kind as OrderKind,
      status: o.status as OrderStatus,
      currency: String(o.currency),
      subtotalCents: Number(o.subtotal_cents),
      discountCents: Number(o.discount_cents),
      taxCents: Number(o.tax_cents),
      totalCents: Number(o.total_cents),
      refundedCents: Number(o.refunded_cents),
      couponHint: o.coupon_hint ? String(o.coupon_hint) : null,
      providerPaymentIntentId: o.provider_payment_intent_id
        ? String(o.provider_payment_intent_id)
        : null,
      providerSubscriptionId: o.provider_subscription_id
        ? String(o.provider_subscription_id)
        : null,
      providerInvoiceId: o.provider_invoice_id
        ? String(o.provider_invoice_id)
        : null,
      receiptUrl: o.receipt_url ? String(o.receipt_url) : null,
      invoiceUrl: o.invoice_url ? String(o.invoice_url) : null,
      refundReason: o.refund_reason ? String(o.refund_reason) : null,
      paidAt: o.paid_at ? String(o.paid_at) : null,
      refundedAt: o.refunded_at ? String(o.refunded_at) : null,
      disputedAt: o.disputed_at ? String(o.disputed_at) : null,
      createdAt: String(o.created_at),
      items: itemsByOrder.get(id) ?? [],
    };
  });
}

export async function getOrderRefundPreview(
  orderId: string,
): Promise<AdminOrderRefundPreviewDto | null> {
  const sql = sqlClient();
  const orders = await listAdminOrders({ query: orderId, limit: 20 });
  const order = orders.find((o) => o.id === orderId) ?? null;
  if (!order) return null;

  let ineligibleReason: string | null = null;
  if (order.provider === "internal_voucher") {
    ineligibleReason = "Zero-dollar voucher orders cannot be refunded monetarily.";
  } else if (order.status === "refunded") {
    ineligibleReason = "Order is already refunded.";
  } else if (order.status !== "paid") {
    ineligibleReason = `Only paid orders can be refunded (current status: ${order.status}).`;
  } else if (!order.providerPaymentIntentId) {
    ineligibleReason = "Order has no Stripe payment intent ID to refund.";
  }

  const willCancelSubscription =
    order.orderKind.startsWith("subscription_") &&
    Boolean(order.providerSubscriptionId);

  let coursesToRevoke: AdminOrderRefundPreviewDto["coursesToRevoke"] = [];
  const retainedViaOtherGrantOrSub: AdminOrderRefundPreviewDto["retainedViaOtherGrantOrSub"] =
    [];

  if (order.userId) {
    const entRows = (await sql.query(
      `SELECT e.course_id, c.series_slug, c.title
         FROM public.user_entitlements e
         JOIN public.courses c ON c.id = e.course_id
        WHERE e.user_id = $1::uuid
          AND e.order_id = $2::uuid
          AND e.revoked_at IS NULL
        ORDER BY c.title ASC`,
      [order.userId, order.id],
    )) as Record<string, unknown>[];

    const hasSub = !willCancelSubscription
      ? await userHasActiveSubscription(order.userId)
      : false;

    const otherEnts = (await sql.query(
      `SELECT course_id, source
         FROM public.user_entitlements
        WHERE user_id = $1::uuid
          AND revoked_at IS NULL
          AND (order_id IS NULL OR order_id <> $2::uuid)`,
      [order.userId, order.id],
    )) as Array<{ course_id: string; source: string }>;

    const otherByCourse = new Map<string, string>();
    for (const r of otherEnts) {
      otherByCourse.set(String(r.course_id), String(r.source));
    }

    coursesToRevoke = entRows.map((r) => ({
      courseId: String(r.course_id),
      seriesSlug: String(r.series_slug),
      title: String(r.title),
    }));

    for (const c of coursesToRevoke) {
      const otherSrc = otherByCourse.get(c.courseId);
      if (otherSrc) {
        retainedViaOtherGrantOrSub.push({
          courseId: c.courseId,
          reason: `User also holds a separate "${otherSrc}" entitlement`,
        });
      } else if (hasSub) {
        retainedViaOtherGrantOrSub.push({
          courseId: c.courseId,
          reason: "User holds an active All-Access subscription",
        });
      }
    }
  }

  return {
    ok: true,
    order,
    refundable: ineligibleReason === null,
    ineligibleReason,
    willCancelSubscription,
    coursesToRevoke,
    retainedViaOtherGrantOrSub,
  };
}
