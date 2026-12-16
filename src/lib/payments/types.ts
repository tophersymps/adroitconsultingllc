/**
 * src/lib/payments/types.ts — provider-agnostic PaymentProvider contract and
 * normalized webhook event union (ADR-300).
 *
 * Pure TypeScript definitions so adapters (StripePaymentProvider now, Polar or
 * another MoR later) and business services share one stable boundary.
 */
import type {
  CouponKind,
  PaymentProviderId,
  PurchaseTargetType,
  SubscriptionCouponDuration,
  SubscriptionInterval,
} from "@/shared/contracts-payments";

export interface ProviderCustomerInput {
  userId: string;
  email: string;
  name?: string | null;
}

export interface ProviderCustomerResult {
  provider: PaymentProviderId;
  providerCustomerId: string;
}

export interface CheckoutDiscountSpec {
  neonCouponId: string;
  code: string;
  kind: Exclude<CouponKind, "voucher_100">;
  percentOff: number | null;
  amountOffCents: number | null;
  duration: SubscriptionCouponDuration;
  durationInMonths: number | null;
}

export interface CheckoutSessionInput {
  orderId: string;
  userId: string;
  providerCustomerId: string;
  mode: "payment" | "subscription";
  targetType: PurchaseTargetType;
  targetId: string;
  targetSlug: string;
  currency: "usd";
  itemName: string;
  itemDescription?: string;
  unitAmountCents: number;
  providerPriceId?: string;
  discount?: CheckoutDiscountSpec | null;
  successUrl: string;
  cancelUrl: string;
  expiresAtUnix: number;
  metadata: Record<string, string>;
}

export interface CheckoutSessionResult {
  provider: PaymentProviderId;
  providerSessionId: string;
  checkoutUrl: string;
  ephemeralProviderCouponId: string | null;
  expiresAt: string;
}

export interface RetrievedCheckoutSession {
  providerSessionId: string;
  status: "open" | "complete" | "expired";
  paymentStatus: "unpaid" | "paid" | "no_payment_required";
  mode: "payment" | "subscription";
  orderId: string | null;
  userId: string | null;
  providerCustomerId: string | null;
  providerPaymentIntentId: string | null;
  providerSubscriptionId: string | null;
  providerInvoiceId: string | null;
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  receiptUrl: string | null;
  invoiceUrl: string | null;
}

export interface RefundInput {
  orderId: string;
  providerPaymentIntentId: string;
  amountCents?: number;
  reason?: "requested_by_customer" | "duplicate" | "fraudulent";
  idempotencyKey: string;
}

export interface RefundResult {
  providerRefundId: string;
  status: "pending" | "succeeded" | "failed" | "canceled";
  amountCents: number;
}

export interface CancelSubscriptionInput {
  providerSubscriptionId: string;
  idempotencyKey: string;
}

export interface PortalSessionInput {
  providerCustomerId: string;
  returnUrl: string;
}

export interface PortalSessionResult {
  portalUrl: string;
}

export type NormalizedPaymentEvent =
  | {
      provider: PaymentProviderId;
      eventId: string;
      eventEpoch: number;
      occurredAt: string;
      type: "checkout.completed";
      providerSessionId: string;
      orderId: string | null;
      userId: string | null;
      mode: "payment" | "subscription";
      paymentStatus: "paid" | "no_payment_required" | "unpaid";
      providerCustomerId: string | null;
      providerPaymentIntentId: string | null;
      providerSubscriptionId: string | null;
      providerInvoiceId: string | null;
      subtotalCents: number;
      discountCents: number;
      taxCents: number;
      totalCents: number;
      receiptUrl: string | null;
      invoiceUrl: string | null;
      customerEmail: string | null;
      metadata: Record<string, string>;
    }
  | {
      provider: PaymentProviderId;
      eventId: string;
      eventEpoch: number;
      occurredAt: string;
      type: "checkout.expired";
      providerSessionId: string;
      orderId: string | null;
    }
  | {
      provider: PaymentProviderId;
      eventId: string;
      eventEpoch: number;
      occurredAt: string;
      type: "invoice.paid";
      providerInvoiceId: string;
      providerCustomerId: string | null;
      providerSubscriptionId: string | null;
      providerPaymentIntentId: string | null;
      billingReason: string | null;
      subtotalCents: number;
      discountCents: number;
      taxCents: number;
      totalCents: number;
      invoiceUrl: string | null;
      invoicePdfUrl: string | null;
      receiptUrl: string | null;
      periodEnd: string | null;
      userId: string | null;
      planSlug: string | null;
    }
  | {
      provider: PaymentProviderId;
      eventId: string;
      eventEpoch: number;
      occurredAt: string;
      type: "invoice.payment_failed";
      providerInvoiceId: string;
      providerSubscriptionId: string | null;
      providerCustomerId: string | null;
    }
  | {
      provider: PaymentProviderId;
      eventId: string;
      eventEpoch: number;
      occurredAt: string;
      type: "subscription.upserted";
      providerSubscriptionId: string;
      providerCustomerId: string;
      userId: string | null;
      planSlug: string | null;
      providerPriceId: string | null;
      billingInterval: SubscriptionInterval | null;
      status: "active" | "trialing" | "canceled" | "past_due";
      providerStatus: string;
      currentPeriodEnd: string | null;
      cancelAtPeriodEnd: boolean;
      canceledAt: string | null;
    }
  | {
      provider: PaymentProviderId;
      eventId: string;
      eventEpoch: number;
      occurredAt: string;
      type: "charge.refunded";
      providerChargeId: string;
      providerPaymentIntentId: string | null;
      orderIdHint: string | null;
      amountChargedCents: number;
      amountRefundedCents: number;
      isFullRefund: boolean;
      providerRefundIds: string[];
    }
  | {
      provider: PaymentProviderId;
      eventId: string;
      eventEpoch: number;
      occurredAt: string;
      type: "dispute.created" | "dispute.closed";
      providerDisputeId: string;
      providerChargeId: string;
      providerPaymentIntentId: string | null;
      orderIdHint: string | null;
      disputeStatus: string;
      reason: string | null;
    }
  | {
      provider: PaymentProviderId;
      eventId: string;
      eventEpoch: number;
      occurredAt: string;
      type: "ignored";
      rawType: string;
    };

export interface PaymentProvider {
  readonly id: PaymentProviderId;
  ensureCustomer(input: ProviderCustomerInput): Promise<ProviderCustomerResult>;
  createCheckoutSession(
    input: CheckoutSessionInput,
  ): Promise<CheckoutSessionResult>;
  retrieveCheckoutSession(
    providerSessionId: string,
  ): Promise<RetrievedCheckoutSession>;
  expireCheckoutSession(providerSessionId: string): Promise<void>;
  deleteEphemeralCoupon(providerCouponId: string): Promise<void>;
  createRefund(input: RefundInput): Promise<RefundResult>;
  cancelSubscription(input: CancelSubscriptionInput): Promise<void>;
  createBillingPortalSession(
    input: PortalSessionInput,
  ): Promise<PortalSessionResult>;
  verifyAndNormalizeWebhook(
    rawBody: string,
    headers: Headers,
  ): Promise<NormalizedPaymentEvent>;
}
