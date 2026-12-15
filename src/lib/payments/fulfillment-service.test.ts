import { describe, it, expect, vi, beforeEach } from "vitest";
import type { OrderRecord } from "@/lib/db/payments";
import type { PaymentProvider } from "./types";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getOrderById: vi.fn(),
    getOrderByProviderSession: vi.fn(),
    getOrderByPaymentIntent: vi.fn(),
    getOrderByInvoiceId: vi.fn(),
    fulfillOrderPaidAtomic: vi.fn(),
    completeOrderRefundAtomic: vi.fn(),
    expirePendingOrderBySession: vi.fn(),
    tryStampOrderReconciled: vi.fn(),
    sendPaymentEmail: vi.fn(),
  },
}));

vi.mock("@/lib/db/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/payments")>();
  return {
    ...actual,
    getOrderById: mocks.getOrderById,
    getOrderByProviderSession: mocks.getOrderByProviderSession,
    getOrderByPaymentIntent: mocks.getOrderByPaymentIntent,
    getOrderByInvoiceId: mocks.getOrderByInvoiceId,
    fulfillOrderPaidAtomic: mocks.fulfillOrderPaidAtomic,
    completeOrderRefundAtomic: mocks.completeOrderRefundAtomic,
    expirePendingOrderBySession: mocks.expirePendingOrderBySession,
    tryStampOrderReconciled: mocks.tryStampOrderReconciled,
  };
});

vi.mock("@/lib/payments/emails", () => ({
  sendPaymentEmail: mocks.sendPaymentEmail,
}));

import {
  processNormalizedPaymentEvent,
  reconcilePendingCheckoutSession,
} from "./fulfillment-service";

function makeOrder(over: Partial<OrderRecord> = {}): OrderRecord {
  return {
    id: "ord-1",
    userId: "usr-1",
    customerEmailSnapshot: "buyer@example.com",
    provider: "stripe",
    orderKind: "course",
    targetId: "c-1",
    status: "pending",
    currency: "usd",
    subtotalCents: 14900,
    discountCents: 0,
    taxCents: 0,
    totalCents: 14900,
    refundedCents: 0,
    couponId: null,
    bundleId: null,
    subscriptionPlanId: null,
    providerSessionId: "cs_test_1",
    providerPaymentIntentId: null,
    providerChargeId: null,
    providerInvoiceId: null,
    providerSubscriptionId: null,
    ephemeralProviderCouponId: null,
    receiptUrl: null,
    invoiceUrl: null,
    refundReason: null,
    refundRequestedAt: null,
    lastReconciledAt: null,
    paidAt: null,
    refundedAt: null,
    disputedAt: null,
    expiresAt: null,
    createdAt: "2026-12-15T12:00:00.000Z",
    targetTitle: "Hermes L1",
    ...over,
  };
}

function fakeProvider(over: Partial<PaymentProvider> = {}): PaymentProvider {
  return {
    id: "stripe",
    ensureCustomer: vi.fn(),
    createCheckoutSession: vi.fn(),
    retrieveCheckoutSession: vi.fn(),
    expireCheckoutSession: vi.fn(),
    deleteEphemeralCoupon: vi.fn().mockResolvedValue(undefined),
    createRefund: vi.fn(),
    cancelSubscription: vi.fn(),
    createBillingPortalSession: vi.fn(),
    verifyAndNormalizeWebhook: vi.fn(),
    ...over,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.sendPaymentEmail.mockResolvedValue({
    sent: false,
    mode: "log",
    resendId: "dev-log",
  });
});

describe("fulfillment-service (SEC-03, SEC-04, SEC-11, SEC-15)", () => {
  it("handles orphan paid order cleanly without failing Stripe webhook (SEC-15)", async () => {
    mocks.getOrderById.mockResolvedValue(makeOrder({ userId: null }));
    mocks.fulfillOrderPaidAtomic.mockResolvedValue({
      ok: true,
      transitioned: true,
      orphanUser: true,
      orderStatus: "paid",
      unlockedCourses: [],
    });

    const summary = await processNormalizedPaymentEvent(
      {
        provider: "stripe",
        eventId: "evt_1",
        eventEpoch: 1765800000,
        occurredAt: "2026-12-15T12:00:00.000Z",
        type: "checkout.completed",
        providerSessionId: "cs_test_1",
        orderId: "ord-1",
        userId: "usr-deleted",
        mode: "payment",
        paymentStatus: "paid",
        providerCustomerId: "cus_1",
        providerPaymentIntentId: "pi_1",
        providerSubscriptionId: null,
        providerInvoiceId: "in_1",
        subtotalCents: 14900,
        discountCents: 0,
        taxCents: 0,
        totalCents: 14900,
        receiptUrl: null,
        invoiceUrl: null,
        customerEmail: "buyer@example.com",
        metadata: {},
      },
      fakeProvider(),
    );

    expect(summary.action).toBe("checkout_orphan_user_paid");
    expect(mocks.sendPaymentEmail).not.toHaveBeenCalled();
  });

  it("defers out-of-order charge.refunded when order is still pending (SEC-11)", async () => {
    mocks.getOrderByPaymentIntent.mockResolvedValue(
      makeOrder({ status: "pending", providerPaymentIntentId: "pi_1" }),
    );

    await expect(
      processNormalizedPaymentEvent(
        {
          provider: "stripe",
          eventId: "evt_ref_1",
          eventEpoch: 1765800100,
          occurredAt: "2026-12-15T12:01:00.000Z",
          type: "charge.refunded",
          providerChargeId: "ch_1",
          providerPaymentIntentId: "pi_1",
          orderIdHint: "ord-1",
          amountChargedCents: 14900,
          amountRefundedCents: 14900,
          isFullRefund: true,
          providerRefundIds: ["re_1"],
        },
        fakeProvider(),
      ),
    ).rejects.toThrow(/DEFER_PENDING_ORDER_REFUND/);
  });

  it("cancels subscription and revokes access on full subscription refund webhook", async () => {
    mocks.getOrderByPaymentIntent.mockResolvedValue(
      makeOrder({
        status: "paid",
        orderKind: "subscription_initial",
        providerPaymentIntentId: "pi_sub_1",
        providerSubscriptionId: "sub_1",
        totalCents: 34800,
      }),
    );
    mocks.completeOrderRefundAtomic.mockResolvedValue({
      ok: true,
      orderStatus: "refunded",
      revokedCourseIds: [],
      reassignedCourseIds: [],
      subscriptionCanceled: true,
    });

    const res = await processNormalizedPaymentEvent(
      {
        provider: "stripe",
        eventId: "evt_ref_sub",
        eventEpoch: 1765800200,
        occurredAt: "2026-12-15T12:02:00.000Z",
        type: "charge.refunded",
        providerChargeId: "ch_sub_1",
        providerPaymentIntentId: "pi_sub_1",
        orderIdHint: "ord-1",
        amountChargedCents: 34800,
        amountRefundedCents: 34800,
        isFullRefund: true,
        providerRefundIds: ["re_sub_1"],
      },
      fakeProvider(),
    );

    expect(res.action).toBe("webhook_refunded");
    expect(mocks.completeOrderRefundAtomic).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: "ord-1",
        newStatus: "refunded",
        cancelSubscription: true,
        eventEpoch: 1765800200,
      }),
    );
    expect(mocks.sendPaymentEmail).toHaveBeenCalledWith(
      expect.objectContaining({ emailType: "refund_confirmation" }),
    );
  });

  it("throttles read-through reconciliation and enforces session identity check (SEC-04)", async () => {
    const provider = fakeProvider();
    mocks.tryStampOrderReconciled.mockResolvedValueOnce(false);

    const skipped = await reconcilePendingCheckoutSession(
      makeOrder(),
      "usr-1",
      provider,
    );
    expect(skipped.status).toBe("pending");
    expect(provider.retrieveCheckoutSession).not.toHaveBeenCalled();

    mocks.tryStampOrderReconciled.mockResolvedValueOnce(true);
    (provider.retrieveCheckoutSession as ReturnType<typeof vi.fn>).mockResolvedValue({
      providerSessionId: "cs_test_1",
      status: "complete",
      paymentStatus: "paid",
      mode: "payment",
      orderId: "ord-1",
      userId: "usr-ATTACKER", // mismatch!
      providerCustomerId: "cus_1",
      providerPaymentIntentId: "pi_1",
      providerSubscriptionId: null,
      providerInvoiceId: "in_1",
      subtotalCents: 14900,
      discountCents: 0,
      taxCents: 0,
      totalCents: 14900,
      receiptUrl: null,
      invoiceUrl: null,
    });

    await expect(
      reconcilePendingCheckoutSession(makeOrder(), "usr-1", provider),
    ).rejects.toThrow(/mismatch/i);
    expect(mocks.fulfillOrderPaidAtomic).not.toHaveBeenCalled();
  });
});
