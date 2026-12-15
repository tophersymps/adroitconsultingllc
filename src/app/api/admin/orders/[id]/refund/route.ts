/**
 * GET / POST /api/admin/orders/[id]/refund — inspect refund impact preview
 * (courses to revoke, subscription cancellation warning, retaining grants) and
 * execute an explicit two-step full refund + entitlement revocation (`SEC-08`).
 */
import { NextRequest, NextResponse } from "next/server";
import { notFoundJson, requireAdminApi } from "@/lib/admin";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import { getOrderRefundPreview } from "@/lib/db/payments";
import { executeAdminFullRefund } from "@/lib/payments/refund-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const { id } = await context.params;
  try {
    const preview = await getOrderRefundPreview(id);
    if (!preview) return notFoundJson();
    return NextResponse.json(preview);
  } catch (err) {
    console.error("[admin/orders/[id]/refund] GET", err);
    return NextResponse.json(
      { ok: false, error: "Unable to load order refund preview" },
      { status: 500 },
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const originErr = checkStrictMutationOrigin(req);
  if (originErr) {
    return NextResponse.json({ error: originErr }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.confirmed !== true) {
    return NextResponse.json(
      { error: "Explicit confirmation is required before issuing a refund." },
      { status: 400 },
    );
  }

  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 3 || reason.length > 300) {
    return NextResponse.json(
      { error: "Provide a refund reason (3 to 300 characters)." },
      { status: 400 },
    );
  }

  const rawStripeReason = body.stripeReason;
  const stripeReason =
    rawStripeReason === "duplicate" || rawStripeReason === "fraudulent"
      ? rawStripeReason
      : "requested_by_customer";

  const { id } = await context.params;

  try {
    const result = await executeAdminFullRefund({
      orderId: id,
      actorUserId: gate.userId,
      reason,
      stripeReason,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error },
        { status: result.status },
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("[admin/orders/[id]/refund] POST", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Refund failed due to payment provider error.",
      },
      { status: 502 },
    );
  }
}
