/**
 * src/lib/payments/stripe-provider.ts — Concrete Stripe Checkout, Portal,
 * Refund, and Webhook adapter implementing `PaymentProvider` (ADR-300).
 *
 * Security invariants:
 * - Lazy SDK instantiation so `next build` passes without runtime secrets.
 * - Runtime key/env mismatch guard (SEC-17): production requires `sk_live_` or
 *   `rk_live_`; non-prod and `dev-admin-ux` require `sk_test_` or `rk_test_`.
 * - Webhook `livemode` must match the configured key mode (SEC-12).
 */
import "server-only";
import Stripe from "stripe";

const STRIPE_API_VERSION: Stripe.LatestApiVersion = "2026-11-18.endive";
import type {
  CancelSubscriptionInput,
  CheckoutSessionInput,
  CheckoutSessionResult,
  NormalizedPaymentEvent,
  PaymentProvider,
  PortalSessionInput,
  PortalSessionResult,
  ProviderCustomerInput,
  ProviderCustomerResult,
  RefundInput,
  RefundResult,
  RetrievedCheckoutSession,
} from "@/lib/payments/types";

export class StripeConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StripeConfigurationError";
  }
}

export class WebhookVerificationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WebhookVerificationError";
  }
}

let cachedStripeKey: string | null = null;
let cachedStripeClient: Stripe | null = null;

/**
 * Validate `STRIPE_SECRET_KEY` against deployment environment (`SEC-17`) and
 * return `{ secretKey, isLiveKey }`.
 */
export function resolveValidatedStripeKey(): {
  secretKey: string;
  isLiveKey: boolean;
} {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new StripeConfigurationError("STRIPE_SECRET_KEY is not configured");
  }

  const isLiveKey =
    secretKey.startsWith("sk_live_") || secretKey.startsWith("rk_live_");
  const isTestKey =
    secretKey.startsWith("sk_test_") || secretKey.startsWith("rk_test_");
  if (!isLiveKey && !isTestKey) {
    throw new StripeConfigurationError(
      "STRIPE_SECRET_KEY must begin with sk_live_, rk_live_, sk_test_, or rk_test_",
    );
  }

  const isVercelProd = process.env.VERCEL_ENV === "production";
  const isDevBranch = process.env.NEON_BRANCH === "dev-admin-ux";

  if (isVercelProd && isTestKey) {
    throw new StripeConfigurationError(
      "Refusing Stripe test key when VERCEL_ENV=production",
    );
  }
  if ((!isVercelProd || isDevBranch) && isLiveKey) {
    throw new StripeConfigurationError(
      "Refusing Stripe live key outside production or on dev-admin-ux",
    );
  }

  return { secretKey, isLiveKey };
}

function getStripeClient(): { client: Stripe; isLiveKey: boolean } {
  const { secretKey, isLiveKey } = resolveValidatedStripeKey();
  if (cachedStripeClient && cachedStripeKey === secretKey) {
    return { client: cachedStripeClient, isLiveKey };
  }
  cachedStripeKey = secretKey;
  cachedStripeClient = new Stripe(secretKey, {
    apiVersion: STRIPE_API_VERSION,
  });
  return { client: cachedStripeClient, isLiveKey };
}

/** Test-only helper to clear the cached Stripe client between test cases. */
export function __resetStripeClientCacheForTests(): void {
  cachedStripeKey = null;
  cachedStripeClient = null;
}

function normalizeSessionStatus(
  status: Stripe.Checkout.Session.Status | null | undefined,
): "open" | "complete" | "expired" {
  if (status === "complete") return "complete";
  if (status === "expired") return "expired";
  return "open";
}

function normalizePaymentStatus(
  status: Stripe.Checkout.Session.PaymentStatus | null | undefined,
): "unpaid" | "paid" | "no_payment_required" {
  if (status === "paid") return "paid";
  if (status === "no_payment_required") return "no_payment_required";
  return "unpaid";
}

function refId(
  value: string | { id: string } | null | undefined,
): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

function mapStripeSubStatus(
  status: Stripe.Subscription.Status,
): "active" | "trialing" | "canceled" | "past_due" {
  switch (status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
    case "unpaid":
    case "paused":
      return "past_due";
    case "canceled":
    case "incomplete":
    case "incomplete_expired":
    default:
      return "canceled";
  }
}

function extractSubscriptionPeriodEndIso(
  sub: Stripe.Subscription,
): string | null {
  const itemEnd = sub.items?.data?.[0]?.current_period_end;
  const legacyEnd = (sub as unknown as { current_period_end?: number })
    .current_period_end;
  const epoch =
    typeof itemEnd === "number"
      ? itemEnd
      : typeof legacyEnd === "number"
        ? legacyEnd
        : null;
  return epoch ? new Date(epoch * 1000).toISOString() : null;
}

function extractInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const fromParent = invoice.parent?.subscription_details?.subscription;
  if (fromParent) return refId(fromParent);
  const legacy = (
    invoice as unknown as { subscription?: string | { id: string } | null }
  ).subscription;
  return refId(legacy);
}

function extractInvoicePaymentIntentId(invoice: Stripe.Invoice): string | null {
  const paidPayment = invoice.payments?.data?.find(
    (p) => p.payment?.type === "payment_intent" && p.payment.payment_intent,
  );
  if (paidPayment?.payment?.payment_intent) {
    return refId(paidPayment.payment.payment_intent);
  }
  const legacy = (
    invoice as unknown as { payment_intent?: string | { id: string } | null }
  ).payment_intent;
  return refId(legacy);
}

function extractReceiptFromPi(
  pi: string | Stripe.PaymentIntent | null | undefined,
): string | null {
  if (!pi || typeof pi === "string") return null;
  const charge = pi.latest_charge;
  if (!charge || typeof charge === "string") return null;
  return charge.receipt_url ?? null;
}

function extractInvoiceUrl(
  inv: string | Stripe.Invoice | null | undefined,
): string | null {
  if (!inv || typeof inv === "string") return null;
  return inv.hosted_invoice_url ?? inv.invoice_pdf ?? null;
}

export class StripePaymentProvider implements PaymentProvider {
  readonly id = "stripe" as const;

  async ensureCustomer(
    input: ProviderCustomerInput,
  ): Promise<ProviderCustomerResult> {
    const { client } = getStripeClient();
    const customer = await client.customers.create(
      {
        email: input.email,
        name: input.name || undefined,
        metadata: { user_id: input.userId },
      },
      { idempotencyKey: `cust:${input.userId}` },
    );
    return {
      provider: "stripe",
      providerCustomerId: customer.id,
    };
  }

  async createCheckoutSession(
    input: CheckoutSessionInput,
  ): Promise<CheckoutSessionResult> {
    const { client } = getStripeClient();
    let ephemeralCouponId: string | null = null;

    if (input.discount) {
      const couponParams: Stripe.CouponCreateParams = {
        max_redemptions: 1,
        redeem_by: input.expiresAtUnix + 300,
        name: input.discount.code,
        duration: input.mode === "subscription" ? input.discount.duration : "once",
        metadata: {
          neon_coupon_id: input.discount.neonCouponId,
          order_id: input.orderId,
        },
      };
      if (
        input.mode === "subscription" &&
        input.discount.duration === "repeating" &&
        input.discount.durationInMonths
      ) {
        couponParams.duration_in_months = input.discount.durationInMonths;
      }
      if (
        input.discount.kind === "percent" &&
        input.discount.percentOff != null
      ) {
        couponParams.percent_off = input.discount.percentOff;
      } else if (
        input.discount.kind === "fixed_cents" &&
        input.discount.amountOffCents != null
      ) {
        couponParams.amount_off = input.discount.amountOffCents;
        couponParams.currency = input.currency;
      }

      const stripeCoupon = await client.coupons.create(couponParams, {
        idempotencyKey: `ephemeral-coupon:${input.orderId}`,
      });
      ephemeralCouponId = stripeCoupon.id;
    }

    const baseMetadata: Record<string, string> = {
      ...input.metadata,
      order_id: input.orderId,
      user_id: input.userId,
      target_type: input.targetType,
      target_id: input.targetId,
      target_slug: input.targetSlug,
    };

    const params: Stripe.Checkout.SessionCreateParams = {
      mode: input.mode,
      customer: input.providerCustomerId,
      customer_update: { address: "auto", name: "auto" },
      client_reference_id: input.orderId,
      tax_id_collection: { enabled: true },
      automatic_tax: {
        enabled: process.env.STRIPE_AUTOMATIC_TAX_ENABLED === "true",
      },
      expires_at: input.expiresAtUnix,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      metadata: baseMetadata,
      ...(ephemeralCouponId ? { discounts: [{ coupon: ephemeralCouponId }] } : {}),
    };

    if (input.mode === "payment") {
      params.line_items = [
        {
          quantity: 1,
          price_data: {
            currency: input.currency,
            unit_amount: input.unitAmountCents,
            tax_behavior: "exclusive",
            product_data: {
              name: input.itemName,
              description: input.itemDescription || undefined,
              metadata: {
                target_type: input.targetType,
                target_id: input.targetId,
                target_slug: input.targetSlug,
              },
            },
          },
        },
      ];
      params.invoice_creation = {
        enabled: true,
        invoice_data: {
          metadata: { order_id: input.orderId, user_id: input.userId },
        },
      };
      params.payment_intent_data = {
        metadata: baseMetadata,
      };
    } else {
      if (!input.providerPriceId) {
        throw new Error(
          "providerPriceId is required for subscription Checkout",
        );
      }
      params.line_items = [{ price: input.providerPriceId, quantity: 1 }];
      params.subscription_data = {
        metadata: {
          order_id: input.orderId,
          user_id: input.userId,
          plan_slug: input.targetSlug,
        },
      };
    }

    try {
      const session = await client.checkout.sessions.create(params, {
        idempotencyKey: `checkout:${input.orderId}`,
      });
      if (!session.url) {
        throw new Error("Stripe Checkout session missing redirect url");
      }
      return {
        provider: "stripe",
        providerSessionId: session.id,
        checkoutUrl: session.url,
        ephemeralProviderCouponId: ephemeralCouponId,
        expiresAt: new Date(session.expires_at * 1000).toISOString(),
      };
    } catch (err) {
      if (ephemeralCouponId) {
        await this.deleteEphemeralCoupon(ephemeralCouponId).catch(() => {});
      }
      throw err;
    }
  }

  async retrieveCheckoutSession(
    providerSessionId: string,
  ): Promise<RetrievedCheckoutSession> {
    const { client } = getStripeClient();
    const session = await client.checkout.sessions.retrieve(providerSessionId, {
      expand: ["payment_intent.latest_charge", "invoice"],
    });

    const piObj = session.payment_intent;
    const invObj = session.invoice;
    return {
      providerSessionId: session.id,
      status: normalizeSessionStatus(session.status),
      paymentStatus: normalizePaymentStatus(session.payment_status),
      mode: session.mode === "subscription" ? "subscription" : "payment",
      orderId:
        session.metadata?.order_id ?? session.client_reference_id ?? null,
      userId: session.metadata?.user_id ?? null,
      providerCustomerId: refId(session.customer),
      providerPaymentIntentId: refId(piObj),
      providerSubscriptionId: refId(session.subscription),
      providerInvoiceId: refId(invObj),
      subtotalCents: session.amount_subtotal ?? 0,
      discountCents: session.total_details?.amount_discount ?? 0,
      taxCents: session.total_details?.amount_tax ?? 0,
      totalCents: session.amount_total ?? 0,
      receiptUrl: extractReceiptFromPi(piObj),
      invoiceUrl: extractInvoiceUrl(invObj),
    };
  }

  async expireCheckoutSession(providerSessionId: string): Promise<void> {
    const { client } = getStripeClient();
    await client.checkout.sessions.expire(providerSessionId);
  }

  async deleteEphemeralCoupon(providerCouponId: string): Promise<void> {
    const { client } = getStripeClient();
    await client.coupons.del(providerCouponId);
  }

  async createRefund(input: RefundInput): Promise<RefundResult> {
    const { client } = getStripeClient();
    const refund = await client.refunds.create(
      {
        payment_intent: input.providerPaymentIntentId,
        amount: input.amountCents,
        reason: input.reason,
        metadata: { order_id: input.orderId },
      },
      { idempotencyKey: input.idempotencyKey },
    );
    return {
      providerRefundId: refund.id,
      status:
        refund.status === "succeeded" ||
        refund.status === "failed" ||
        refund.status === "canceled"
          ? refund.status
          : "pending",
      amountCents: refund.amount,
    };
  }

  async cancelSubscription(input: CancelSubscriptionInput): Promise<void> {
    const { client } = getStripeClient();
    await client.subscriptions.cancel(
      input.providerSubscriptionId,
      undefined,
      { idempotencyKey: input.idempotencyKey },
    );
  }

  async createBillingPortalSession(
    input: PortalSessionInput,
  ): Promise<PortalSessionResult> {
    const { client } = getStripeClient();
    const session = await client.billingPortal.sessions.create({
      customer: input.providerCustomerId,
      return_url: input.returnUrl,
    });
    return { portalUrl: session.url };
  }

  async verifyAndNormalizeWebhook(
    rawBody: string,
    headers: Headers,
  ): Promise<NormalizedPaymentEvent> {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      throw new StripeConfigurationError(
        "STRIPE_WEBHOOK_SECRET is not configured",
      );
    }

    const signature = headers.get("stripe-signature");
    if (!signature) {
      throw new WebhookVerificationError("Missing stripe-signature header");
    }

    const { client, isLiveKey } = getStripeClient();
    let event: Stripe.Event;
    try {
      event = client.webhooks.constructEvent(
        rawBody,
        signature,
        webhookSecret,
        300,
      );
    } catch (err) {
      throw new WebhookVerificationError(
        err instanceof Error ? err.message : "Invalid Stripe signature",
      );
    }

    // SEC-12: Prevent test/live cross-environment event acceptance
    if (event.livemode !== isLiveKey) {
      throw new WebhookVerificationError(
        "Webhook livemode does not match configured Stripe key mode",
      );
    }

    const occurredAt = new Date(event.created * 1000).toISOString();
    const eventEpoch = event.created;

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const s = event.data.object as Stripe.Checkout.Session;
        return {
          provider: "stripe",
          eventId: event.id,
          eventEpoch,
          occurredAt,
          type: "checkout.completed",
          providerSessionId: s.id,
          orderId: s.metadata?.order_id ?? s.client_reference_id ?? null,
          userId: s.metadata?.user_id ?? null,
          mode: s.mode === "subscription" ? "subscription" : "payment",
          paymentStatus: normalizePaymentStatus(s.payment_status),
          providerCustomerId: refId(s.customer),
          providerPaymentIntentId: refId(s.payment_intent),
          providerSubscriptionId: refId(s.subscription),
          providerInvoiceId: refId(s.invoice),
          subtotalCents: s.amount_subtotal ?? 0,
          discountCents: s.total_details?.amount_discount ?? 0,
          taxCents: s.total_details?.amount_tax ?? 0,
          totalCents: s.amount_total ?? 0,
          receiptUrl: extractReceiptFromPi(s.payment_intent),
          invoiceUrl: extractInvoiceUrl(s.invoice),
          customerEmail: s.customer_details?.email ?? s.customer_email ?? null,
          metadata: s.metadata ?? {},
        };
      }

      case "checkout.session.expired": {
        const s = event.data.object as Stripe.Checkout.Session;
        return {
          provider: "stripe",
          eventId: event.id,
          eventEpoch,
          occurredAt,
          type: "checkout.expired",
          providerSessionId: s.id,
          orderId: s.metadata?.order_id ?? s.client_reference_id ?? null,
        };
      }

      case "invoice.paid": {
        const inv = event.data.object as Stripe.Invoice;
        const subMeta = inv.parent?.subscription_details?.metadata ?? {};
        const taxSum = (inv.total_taxes ?? []).reduce(
          (acc, t) => acc + t.amount,
          0,
        );
        const discountSum = (inv.total_discount_amounts ?? []).reduce(
          (acc, d) => acc + d.amount,
          0,
        );
        const periodEndEpoch = inv.lines?.data?.[0]?.period?.end ?? null;
        return {
          provider: "stripe",
          eventId: event.id,
          eventEpoch,
          occurredAt,
          type: "invoice.paid",
          providerInvoiceId: inv.id,
          providerCustomerId: refId(inv.customer),
          providerSubscriptionId: extractInvoiceSubscriptionId(inv),
          providerPaymentIntentId: extractInvoicePaymentIntentId(inv),
          billingReason: inv.billing_reason ?? null,
          subtotalCents: inv.subtotal ?? 0,
          discountCents: discountSum,
          taxCents: taxSum,
          totalCents: inv.total ?? inv.amount_paid ?? 0,
          invoiceUrl: inv.hosted_invoice_url ?? null,
          invoicePdfUrl: inv.invoice_pdf ?? null,
          receiptUrl: inv.hosted_invoice_url ?? null,
          periodEnd: periodEndEpoch
            ? new Date(periodEndEpoch * 1000).toISOString()
            : null,
          userId: subMeta.user_id ?? inv.metadata?.user_id ?? null,
          planSlug: subMeta.plan_slug ?? inv.metadata?.plan_slug ?? null,
        };
      }

      case "invoice.payment_failed": {
        const inv = event.data.object as Stripe.Invoice;
        return {
          provider: "stripe",
          eventId: event.id,
          eventEpoch,
          occurredAt,
          type: "invoice.payment_failed",
          providerInvoiceId: inv.id,
          providerSubscriptionId: extractInvoiceSubscriptionId(inv),
          providerCustomerId: refId(inv.customer),
        };
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const firstItem = sub.items?.data?.[0];
        const recurringInterval = firstItem?.price?.recurring?.interval;
        const billingInterval: "month" | "year" | null =
          recurringInterval === "month"
            ? "month"
            : recurringInterval === "year"
              ? "year"
              : null;
        return {
          provider: "stripe",
          eventId: event.id,
          eventEpoch,
          occurredAt,
          type: "subscription.upserted",
          providerSubscriptionId: sub.id,
          providerCustomerId: refId(sub.customer) ?? "",
          userId: sub.metadata?.user_id ?? null,
          planSlug: sub.metadata?.plan_slug ?? null,
          providerPriceId: firstItem?.price?.id ?? null,
          billingInterval,
          status:
            event.type === "customer.subscription.deleted"
              ? "canceled"
              : mapStripeSubStatus(sub.status),
          providerStatus: sub.status,
          currentPeriodEnd: extractSubscriptionPeriodEndIso(sub),
          cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
          canceledAt: sub.canceled_at
            ? new Date(sub.canceled_at * 1000).toISOString()
            : null,
        };
      }

      case "charge.refunded": {
        const ch = event.data.object as Stripe.Charge;
        const refundIds = (ch.refunds?.data ?? []).map((r) => r.id);
        return {
          provider: "stripe",
          eventId: event.id,
          eventEpoch,
          occurredAt,
          type: "charge.refunded",
          providerChargeId: ch.id,
          providerPaymentIntentId: refId(ch.payment_intent),
          orderIdHint: ch.metadata?.order_id ?? null,
          amountChargedCents: ch.amount,
          amountRefundedCents: ch.amount_refunded,
          isFullRefund: ch.refunded || ch.amount_refunded >= ch.amount,
          providerRefundIds: refundIds,
        };
      }

      case "charge.dispute.created":
      case "charge.dispute.closed": {
        const d = event.data.object as Stripe.Dispute;
        return {
          provider: "stripe",
          eventId: event.id,
          eventEpoch,
          occurredAt,
          type:
            event.type === "charge.dispute.created"
              ? "dispute.created"
              : "dispute.closed",
          providerDisputeId: d.id,
          providerChargeId: refId(d.charge) ?? "",
          providerPaymentIntentId: refId(d.payment_intent),
          orderIdHint:
            typeof d.charge === "object" && d.charge
              ? (d.charge.metadata?.order_id ?? null)
              : null,
          disputeStatus: d.status,
          reason: d.reason ?? null,
        };
      }

      default:
        return {
          provider: "stripe",
          eventId: event.id,
          eventEpoch,
          occurredAt,
          type: "ignored",
          rawType: event.type,
        };
    }
  }
}
