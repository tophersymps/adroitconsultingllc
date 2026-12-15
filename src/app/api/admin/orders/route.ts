/**
 * GET /api/admin/orders — search paid, pending, refunded, and disputed orders
 * across learners for `/admin/offers?tab=orders` and `/admin/users`.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin";
import { listAdminOrders } from "@/lib/db/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const sp = req.nextUrl.searchParams;
  const query = sp.get("q") ?? undefined;
  const status = sp.get("status") ?? undefined;
  const userId = sp.get("userId") ?? undefined;

  try {
    const orders = await listAdminOrders({ query, status, userId });
    return NextResponse.json({ ok: true, orders });
  } catch (err) {
    console.error("[admin/orders] GET", err);
    return NextResponse.json(
      { ok: false, error: "Unable to load orders" },
      { status: 500 },
    );
  }
}
