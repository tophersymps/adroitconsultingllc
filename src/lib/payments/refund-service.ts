/**
 * src/lib/payments/refund-service.ts — two-phase admin full refund orchestration
 * with refund lock, Stripe refund + subscription cancellation (`SEC-08`),
 * selective entitlement revocation, atomic `admin_audit_log`, and idempotent
 * email dispatch.
 */
import "server-only";
import {
  clearOrderRefundLock,
  completeOrderRefundAtomic,
  getOrderById,
  tryAcquireOrderRefundLock,
} from "@/lib/db/payments";
import { sendPaymentEmail } from "@/lib/payments/emails";
import { getPaymentProvider } from "@/lib/payments/index";

export interface AdminFullRefundInput {
  orderId: string;
  actorUserId: string;
  reason: string;
  stripeReason?: "requested_by_customer" | "duplicate" | "fraudulent";
}

export type AdminFullRefundResult =
  | {
      ok: true;
      orderId: string;
      refundedCents: number;
      revokedCourseIds: string[];
      reassignedCourseIds: string[];
      subscriptionCanceled: boolean;
    }
  | {
      ok: false;
      status: 400 | 404 | 409;
      error: string;
    };

export async function executeAdminFullRefund(
  input: AdminFullRefundInput,
): Promise<AdminFullRefundResult> {
  const existing = await getOrderById(input.orderId);
  if (!existing) {
    return { ok: false, status: 404, error: "Order not found" };
  }
  if (existing.provider === "internal_voucher") {
    return {
      ok: false,
      status: 400,
      error: "Zero-dollar voucher orders cannot be refunded monetarily",
    };
  }
  if (existing.status === "refunded") {
    return { ok: false, status: 409, error: "Order is already refunded" };
  }
  if (existing.status !== "paid") {
    return {
      ok: false,
      status: 409,
      error: `Only paid orders can be refunded (current status: ${existing.status})`,
    };
  }
  if (!existing.providerPaymentIntentId) {
    return {
      ok: false,
      status: 400,
      error: "Order has no provider payment_intent ID to refund",
    };
  }

  const locked = await tryAcquireOrderRefundLock(existing.id);
  if (!locked) {
    return {
      ok: false,
      status: 409,
      error: "Refund already in progress for this order",
    };
  }

  const provider = getPaymentProvider();
  const refundAmount = Math.max(0, existing.totalCents - existing.refundedCents);

  let refundRes;
  try {
    refundRes = await provider.createRefund({
      orderId: existing.id,
      providerPaymentIntentId: existing.providerPaymentIntentId,
      reason: input.stripeReason ?? "requested_by_customer",
      idempotencyKey: `admin-refund:${existing.id}`,
    });
  } catch (err) {
    await clearOrderRefundLock(existing.id).catch(() => {});
    throw err;
  }

  // SEC-08: Subscription refund must cancel the Stripe subscription too so the
  // next billing cycle does not charge and restore access.
  const isSubscriptionOrder =
    existing.orderKind.startsWith("subscription_") &&
    Boolean(existing.providerSubscriptionId);

  if (isSubscriptionOrder && existing.providerSubscriptionId) {
    await provider
      .cancelSubscription({
        providerSubscriptionId: existing.providerSubscriptionId,
        idempotencyKey: `admin-cancel-sub:${existing.id}`,
      })
      .catch((err) => {
        console.error(
          "[payments] Stripe subscription cancel failed during refund",
          existing.id,
          err,
        );
      });
  }

  const atomic = await completeOrderRefundAtomic({
    orderId: existing.id,
    refundedCents: existing.totalCents,
    newStatus: "refunded",
    reason: input.reason,
    actorUserId: input.actorUserId,
    cancelSubscription: isSubscriptionOrder,
    eventEpoch: Math.floor(Date.now() / 1000),
    auditDetails: {
      provider_refund_id: refundRes.providerRefundId,
      refund_amount_cents: refundAmount,
    },
  });

  await sendPaymentEmail({
    orderId: existing.id,
    emailType: "refund_confirmation",
    toEmail: existing.customerEmailSnapshot,
    itemTitle: existing.targetTitle || "Adroit Academy",
    amountCents: existing.totalCents,
    refundReason: input.reason,
  });

  return {
    ok: true,
    orderId: existing.id,
    refundedCents: existing.totalCents,
    revokedCourseIds: atomic.revokedCourseIds,
    reassignedCourseIds: atomic.reassignedCourseIds,
    subscriptionCanceled: atomic.subscriptionCanceled,
  };
}
