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
