/**
 * PATCH /api/admin/plans/[id] — update subscription plan pricing, status, or
 * Stripe price ID.
 */
import { NextRequest, NextResponse } from "next/server";
import { notFoundJson, requireAdminApi, writeAuditLog } from "@/lib/admin";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import {
  CommerceInputError,
  updateAdminSubscriptionPlan,
} from "@/lib/db/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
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

  const { id } = await context.params;

  try {
    const plan = await updateAdminSubscriptionPlan(id, {
      name: typeof body.name === "string" ? body.name.trim() : undefined,
      description:
        typeof body.description === "string"
          ? body.description.trim()
          : undefined,
      priceCents:
        body.priceCents !== undefined ? Number(body.priceCents) : undefined,
      providerPriceId:
        typeof body.providerPriceId === "string"
          ? body.providerPriceId.trim()
          : undefined,
      active: typeof body.active === "boolean" ? body.active : undefined,
      sortOrder:
        body.sortOrder !== undefined ? Math.trunc(Number(body.sortOrder)) : undefined,
    });
    if (!plan) return notFoundJson();

    await writeAuditLog({
      actorUserId: gate.userId,
      action: "plan.update",
      targetType: "subscription_plan",
      targetId: plan.id,
      details: {
        active: plan.active,
        price_cents: plan.priceCents,
        provider_price_id: plan.providerPriceId,
      },
    });

    return NextResponse.json({ ok: true, plan });
  } catch (err) {
    if (err instanceof CommerceInputError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/plans/[id]] PATCH", err);
    return NextResponse.json(
      { error: "Unable to update subscription plan" },
      { status: 500 },
    );
  }
}
