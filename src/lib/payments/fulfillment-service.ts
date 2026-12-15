/**
 * src/lib/payments/fulfillment-service.ts — idempotent webhook event
 * processing, throttled checkout-status read-through reconciliation, out-of-order
 * protection, and orphan-user handling (SEC-03, SEC-04, SEC-11, SEC-15).
 */
import "server-only";
import {
  attachInvoiceMetadataToOrder,
  completeOrderRefundAtomic,
  expirePendingOrderBySession,
  findUserIdByProviderCustomer,
  fulfillOrderPaidAtomic,
  getAuthUserEmail,
  getOrderById,
  getOrderByInvoiceId,
  getOrderByPaymentIntent,
  getOrderByProviderSession,
  getSubscriptionPlanByProviderPriceId,
  recordRenewalOrderIfAbsent,
  restoreDisputeWonEntitlements,
  tryStampOrderReconciled,
  upsertSubscriptionMonotonic,
  type OrderRecord,
} from "@/lib/db/payments";
import { sendPaymentEmail } from "@/lib/payments/emails";
import type {
  NormalizedPaymentEvent,
  PaymentProvider,
} from "@/lib/payments/types";

export interface EventProcessSummary {
  action: string;
  orderId?: string | null;
  detail?: string;
}

async function resolveOrderForPaymentEvent(
  event: Extract<
    NormalizedPaymentEvent,
    { type: "charge.refunded" | "dispute.created" | "dispute.closed" }
  >,
): Promise<OrderRecord | null> {
  if (event.providerPaymentIntentId) {
    const byPi = await getOrderByPaymentIntent(
      event.provider,
      event.providerPaymentIntentId,
    );
    if (byPi) return byPi;
  }
  if (event.orderIdHint) {
    return getOrderById(event.orderIdHint);
  }
  return null;
}

/**
 * Process one normalized payment event after `claimWebhookEvent` acquired the
 * lease. Throws retryable errors when dependent state has not landed yet
 * (`pending` order racing `charge.refunded`).
 */
export async function processNormalizedPaymentEvent(
  event: NormalizedPaymentEvent,
  provider: PaymentProvider,
): Promise<EventProcessSummary> {
  switch (event.type) {
    case "ignored":
      return { action: "ignored", detail: event.rawType };

    case "checkout.completed": {
      if (
        event.paymentStatus !== "paid" &&
        event.paymentStatus !== "no_payment_required"
      ) {
        return {
          action: "checkout_awaiting_async_payment",
          orderId: event.orderId,
        };
      }

      const order =
        (event.orderId ? await getOrderById(event.orderId) : null) ??
        (await getOrderByProviderSession(
          event.provider,
          event.providerSessionId,
        ));
      if (!order) {
        throw new Error(
          `Order not found for checkout session ${event.providerSessionId}`,
        );
      }

      const result = await fulfillOrderPaidAtomic({
        orderId: order.id,
        providerSessionId: event.providerSessionId,
        providerPaymentIntentId: event.providerPaymentIntentId,
        providerInvoiceId: event.providerInvoiceId,
        providerSubscriptionId: event.providerSubscriptionId,
        providerCustomerId: event.providerCustomerId,
        taxCents: event.taxCents,
        totalCents: event.totalCents,
        receiptUrl: event.receiptUrl,
        invoiceUrl: event.invoiceUrl,
        subStatus: event.mode === "subscription" ? "active" : null,
        eventEpoch: event.eventEpoch,
      });

      if (result.orphanUser) {
        console.warn("[payments] orphan_paid_order_user_deleted", {
          orderId: order.id,
          eventId: event.eventId,
        });
        return { action: "checkout_orphan_user_paid", orderId: order.id };
      }

      if (result.transitioned) {
        const refreshed = (await getOrderById(order.id)) ?? order;
        const emailType =
          order.orderKind === "subscription_initial"
            ? "subscription_started"
            : "purchase_confirmation";
        await sendPaymentEmail({
          orderId: order.id,
          emailType,
          toEmail: refreshed.customerEmailSnapshot,
          itemTitle: refreshed.targetTitle || "Adroit Academy",
          amountCents: refreshed.totalCents,
          discountCents: refreshed.discountCents,
          invoiceUrl: refreshed.invoiceUrl,
          receiptUrl: refreshed.receiptUrl,
        });
      }

      return {
        action: result.transitioned ? "checkout_fulfilled" : "checkout_deduped",
        orderId: order.id,
      };
    }

    case "checkout.expired": {
      const { ephemeralProviderCouponId } = await expirePendingOrderBySession(
        event.provider,
        event.providerSessionId,
      );
      if (ephemeralProviderCouponId) {
        await provider
          .deleteEphemeralCoupon(ephemeralProviderCouponId)
          .catch(() => {});
      }
      return { action: "checkout_expired", orderId: event.orderId };
    }

    case "invoice.paid": {
      // Backfill receipt/invoice PDF URLs on an already-created order if matched
      if (event.providerPaymentIntentId) {
        const existingByPi = await getOrderByPaymentIntent(
          event.provider,
          event.providerPaymentIntentId,
        );
        if (existingByPi) {
          await attachInvoiceMetadataToOrder({
            orderId: existingByPi.id,
            providerInvoiceId: event.providerInvoiceId,
            providerPaymentIntentId: event.providerPaymentIntentId,
            invoiceUrl: event.invoicePdfUrl ?? event.invoiceUrl,
            receiptUrl: event.receiptUrl,
          });
          return {
            action: "invoice_attached_to_existing_order",
            orderId: existingByPi.id,
          };
        }
      }

      const existingByInv = await getOrderByInvoiceId(
        event.provider,
        event.providerInvoiceId,
      );
      if (existingByInv) {
        return { action: "invoice_already_recorded", orderId: existingByInv.id };
      }

      // Recurring renewal invoice -> insert immutable renewal ledger row
      if (
        event.billingReason &&
        event.billingReason !== "subscription_create" &&
        event.billingReason !== "manual"
      ) {
        const userId =
          event.userId ??
          (event.providerCustomerId
            ? await findUserIdByProviderCustomer(
                event.provider,
                event.providerCustomerId,
              )
            : null);
        if (!userId) {
          console.warn("[payments] invoice_paid_no_user", {
            invoiceId: event.providerInvoiceId,
          });
          return { action: "invoice_orphan_skipped" };
        }
        const userInfo = await getAuthUserEmail(userId);
        if (!userInfo) {
          return { action: "invoice_deleted_user_skipped" };
        }
        const renewal = await recordRenewalOrderIfAbsent({
          userId,
          customerEmail: userInfo.email,
          provider: event.provider,
          planId: null,
          planTitle: event.planSlug || "All-Access Membership Renewal",
          subtotalCents: event.subtotalCents,
          discountCents: event.discountCents,
          taxCents: event.taxCents,
          totalCents: event.totalCents,
          providerInvoiceId: event.providerInvoiceId,
          providerPaymentIntentId: event.providerPaymentIntentId,
          providerSubscriptionId: event.providerSubscriptionId,
          invoiceUrl: event.invoicePdfUrl ?? event.invoiceUrl,
          receiptUrl: event.receiptUrl,
        });
        return {
          action: renewal ? "renewal_recorded" : "renewal_deduped",
          orderId: renewal?.orderId ?? null,
        };
      }

      return { action: "invoice_noop" };
    }

    case "invoice.payment_failed": {
      if (!event.providerSubscriptionId || !event.providerCustomerId) {
        return { action: "invoice_failed_ignored" };
      }
      const userId = await findUserIdByProviderCustomer(
        event.provider,
        event.providerCustomerId,
      );
      if (!userId) return { action: "invoice_failed_unknown_customer" };

      await upsertSubscriptionMonotonic({
        userId,
        planId: null,
        planSlug: "learn",
        provider: event.provider,
        providerSubscriptionId: event.providerSubscriptionId,
        providerCustomerId: event.providerCustomerId,
        status: "past_due",
        providerStatus: "past_due",
        billingInterval: null,
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
        canceledAt: null,
        eventEpoch: event.eventEpoch,
      });
      return { action: "subscription_marked_past_due" };
    }

    case "subscription.upserted": {
      const userId =
        event.userId ??
        (event.providerCustomerId
          ? await findUserIdByProviderCustomer(
              event.provider,
              event.providerCustomerId,
            )
          : null);
      if (!userId) {
        console.warn("[payments] subscription_event_no_user", {
          subscriptionId: event.providerSubscriptionId,
        });
        return { action: "subscription_unknown_user_skipped" };
      }
      const userInfo = await getAuthUserEmail(userId);
      if (!userInfo) {
        return { action: "subscription_deleted_user_skipped" };
      }

      const plan = event.providerPriceId
        ? await getSubscriptionPlanByProviderPriceId(
            event.provider,
            event.providerPriceId,
          )
        : null;

      await upsertSubscriptionMonotonic({
        userId,
        planId: plan?.id ?? null,
        planSlug: plan?.slug ?? event.planSlug ?? "learn",
        provider: event.provider,
        providerSubscriptionId: event.providerSubscriptionId,
        providerCustomerId: event.providerCustomerId,
        status: event.status,
        providerStatus: event.providerStatus,
        billingInterval: plan?.billingInterval ?? event.billingInterval,
        currentPeriodEnd: event.currentPeriodEnd,
        cancelAtPeriodEnd: event.cancelAtPeriodEnd,
        canceledAt: event.canceledAt,
        eventEpoch: event.eventEpoch,
      });
      return { action: "subscription_synced", detail: event.status };
    }

    case "charge.refunded": {
      const order = await resolveOrderForPaymentEvent(event);
      if (!order) {
        console.warn("[payments] charge_refunded_order_not_found", {
          chargeId: event.providerChargeId,
          pi: event.providerPaymentIntentId,
        });
        return { action: "refund_order_not_found" };
      }

      // SEC-11: If checkout.completed hasn't landed yet, defer via retryable error
      if (order.status === "pending") {
        throw new Error(
          `DEFER_PENDING_ORDER_REFUND: order ${order.id} still pending`,
        );
      }

      if (
        order.status === "refunded" &&
        order.refundedCents >= event.amountRefundedCents
      ) {
        return { action: "refund_already_applied", orderId: order.id };
      }

      const newStatus = event.isFullRefund ? "refunded" : "partially_refunded";
      const isSub = order.orderKind.startsWith("subscription_");
      const refundResult = await completeOrderRefundAtomic({
        orderId: order.id,
        refundedCents: event.amountRefundedCents,
        newStatus,
        reason: order.refundReason || "provider_refund",
        cancelSubscription: event.isFullRefund && isSub,
        eventEpoch: event.eventEpoch,
      });

      if (event.isFullRefund && refundResult.orderStatus === "refunded") {
        await sendPaymentEmail({
          orderId: order.id,
          emailType: "refund_confirmation",
          toEmail: order.customerEmailSnapshot,
          itemTitle: order.targetTitle || "Adroit Academy",
          amountCents: event.amountRefundedCents,
          refundReason: order.refundReason,
        });
      }

      return { action: `webhook_${newStatus}`, orderId: order.id };
    }

    case "dispute.created": {
      const order = await resolveOrderForPaymentEvent(event);
      if (!order) return { action: "dispute_order_not_found" };

      if (order.status === "pending") {
        throw new Error(
          `DEFER_PENDING_ORDER_DISPUTE: order ${order.id} still pending`,
        );
      }

      await completeOrderRefundAtomic({
        orderId: order.id,
        refundedCents: order.refundedCents,
        newStatus: "disputed",
        reason: event.reason || "chargeback_dispute",
        cancelSubscription: order.orderKind.startsWith("subscription_"),
        eventEpoch: event.eventEpoch,
      });
      return { action: "dispute_marked_and_revoked", orderId: order.id };
    }

    case "dispute.closed": {
      const order = await resolveOrderForPaymentEvent(event);
      if (!order) return { action: "dispute_closed_order_not_found" };

      if (event.disputeStatus === "won") {
        await restoreDisputeWonEntitlements(order.id);
        return { action: "dispute_won_restored", orderId: order.id };
      }
      if (event.disputeStatus === "lost") {
        await completeOrderRefundAtomic({
          orderId: order.id,
          refundedCents: order.totalCents,
          newStatus: "refunded",
          reason: event.reason || "dispute_lost",
          cancelSubscription: order.orderKind.startsWith("subscription_"),
          eventEpoch: event.eventEpoch,
        });
        return { action: "dispute_lost_refunded", orderId: order.id };
      }
      return { action: "dispute_closed_ignored", orderId: order.id };
    }
  }
}

/**
 * Throttled read-through fallback when a learner lands on `/atlas/checkout/return`
 * before Stripe's webhook arrives (SEC-04).
 */
export async function reconcilePendingCheckoutSession(
  order: OrderRecord,
  ownerUserId: string,
  provider: PaymentProvider,
): Promise<OrderRecord> {
  if (
    order.status !== "pending" ||
    !order.providerSessionId ||
    order.provider === "internal_voucher"
  ) {
    return order;
  }

  const stamped = await tryStampOrderReconciled(order.id);
  if (!stamped) {
    return order;
  }

  const session = await provider.retrieveCheckoutSession(
    order.providerSessionId,
  );
  // SEC-04: verify retrieved Stripe session binds cleanly to BOTH order and caller
  if (session.orderId !== order.id || session.userId !== ownerUserId) {
    throw new Error("Stripe session identity mismatch during reconciliation");
  }

  if (session.status === "expired") {
    const { ephemeralProviderCouponId } = await expirePendingOrderBySession(
      order.provider,
      order.providerSessionId,
    );
    if (ephemeralProviderCouponId) {
      await provider
        .deleteEphemeralCoupon(ephemeralProviderCouponId)
        .catch(() => {});
    }
    return (await getOrderById(order.id)) ?? order;
  }

  if (
    session.paymentStatus === "paid" ||
    session.paymentStatus === "no_payment_required"
  ) {
    const result = await fulfillOrderPaidAtomic({
      orderId: order.id,
      providerSessionId: session.providerSessionId,
      providerPaymentIntentId: session.providerPaymentIntentId,
      providerInvoiceId: session.providerInvoiceId,
      providerSubscriptionId: session.providerSubscriptionId,
      providerCustomerId: session.providerCustomerId,
      taxCents: session.taxCents,
      totalCents: session.totalCents,
      receiptUrl: session.receiptUrl,
      invoiceUrl: session.invoiceUrl,
      subStatus: session.mode === "subscription" ? "active" : null,
      eventEpoch: Math.floor(Date.now() / 1000),
    });

    const refreshed = (await getOrderById(order.id)) ?? order;
    if (result.transitioned && !result.orphanUser) {
      await sendPaymentEmail({
        orderId: refreshed.id,
        emailType:
          refreshed.orderKind === "subscription_initial"
            ? "subscription_started"
            : "purchase_confirmation",
        toEmail: refreshed.customerEmailSnapshot,
        itemTitle: refreshed.targetTitle || "Adroit Academy",
        amountCents: refreshed.totalCents,
        discountCents: refreshed.discountCents,
        invoiceUrl: refreshed.invoiceUrl,
        receiptUrl: refreshed.receiptUrl,
      });
    }
    return refreshed;
  }

  return order;
}
