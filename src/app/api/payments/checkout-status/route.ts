/**
 * GET /api/payments/checkout-status?session_id=... — authenticated owner-scoped
 * status poll with throttled read-through reconciliation (SEC-04, SEC-20).
 */
import { NextRequest, NextResponse } from "next/server";
import {
  getOrderByProviderSession,
  getOrderCourseItems,
} from "@/lib/db/payments";
import { reconcilePendingCheckoutSession } from "@/lib/payments/fulfillment-service";
import { getPaymentProvider } from "@/lib/payments/index";
import { enforcePaymentRateLimit } from "@/lib/payments/route-guards";
import { getSessionUser } from "@/lib/session";
import type { CheckoutStatusResponse } from "@/shared/contracts-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, errorCode: "UNAUTHORIZED", error: "Authentication required" },
      { status: 401 },
    );
  }

  const rateLimited = await enforcePaymentRateLimit(req, {
    routeKey: "checkout:status",
    userId: user.id,
    userMax: 30,
    ipMax: 60,
    windowSeconds: 300,
  });
  if (rateLimited) return rateLimited;

  const sessionId = req.nextUrl.searchParams.get("session_id")?.trim();
  if (!sessionId || sessionId.length > 200) {
    return NextResponse.json(
      { ok: false, error: "session_id query parameter is required" },
      { status: 400 },
    );
  }

  const provider = getPaymentProvider();
  let order = await getOrderByProviderSession(provider.id, sessionId, user.id);
  if (!order) {
    // Uniform 404 for both missing and cross-user session IDs (SEC-04)
    return NextResponse.json(
      { ok: false, error: "Order not found" },
      { status: 404 },
    );
  }

  if (order.status === "pending") {
    try {
      order = await reconcilePendingCheckoutSession(order, user.id, provider);
    } catch (err) {
      console.error("[payments/checkout-status] reconcile failed", err);
    }
  }

  const unlockedCourses =
    order.status === "paid" ? await getOrderCourseItems(order.id) : [];

  return NextResponse.json({
    ok: true,
    orderId: order.id,
    status: order.status,
    orderKind: order.orderKind,
    targetTitle: order.targetTitle || "Adroit Academy",
    totalCents: order.totalCents,
    discountCents: order.discountCents,
    taxCents: order.taxCents,
    customerEmail: order.customerEmailSnapshot,
    receiptUrl: order.receiptUrl,
    invoiceUrl: order.invoiceUrl,
    unlockedCourses,
  } satisfies CheckoutStatusResponse);
}
