/**
 * GET / POST /api/admin/plans — list and create subscription plans mapped to
 * Stripe recurring Price IDs.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi, writeAuditLog } from "@/lib/admin";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import {
  CommerceInputError,
  createAdminSubscriptionPlan,
  listAdminSubscriptionPlans,
} from "@/lib/db/payments";
import type {
  PaymentProviderId,
  SubscriptionInterval,
} from "@/shared/contracts-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,79}$/;

export async function GET() {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  try {
    const plans = await listAdminSubscriptionPlans();
    return NextResponse.json({ ok: true, plans });
  } catch (err) {
    console.error("[admin/plans] GET", err);
    return NextResponse.json(
      { ok: false, error: "Unable to load subscription plans" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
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

  const slug =
    typeof body.slug === "string" ? body.slug.trim().toLowerCase() : "";
  if (!SLUG_RE.test(slug)) {
    return NextResponse.json(
      { error: "Plan slug must be 2 to 80 lowercase alphanumeric chars or hyphens" },
      { status: 400 },
    );
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 2 || name.length > 120) {
    return NextResponse.json(
      { error: "Plan name must be 2 to 120 characters" },
      { status: 400 },
    );
  }

  const billingInterval = body.billingInterval as SubscriptionInterval;
  if (billingInterval !== "month" && billingInterval !== "year") {
    return NextResponse.json(
      { error: "billingInterval must be 'month' or 'year'" },
      { status: 400 },
    );
  }

  const provider: PaymentProviderId =
    body.provider === "polar" ? "polar" : "stripe";
  const providerPriceId =
    typeof body.providerPriceId === "string" ? body.providerPriceId.trim() : "";
  if (!providerPriceId) {
    return NextResponse.json(
      { error: "Stripe providerPriceId (e.g. price_...) is required" },
      { status: 400 },
    );
  }

  const priceCents = Number(body.priceCents);
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const active = typeof body.active === "boolean" ? body.active : true;
  const sortOrder =
    body.sortOrder === undefined ? 0 : Math.trunc(Number(body.sortOrder) || 0);

  try {
    const plan = await createAdminSubscriptionPlan({
      slug,
      name,
      description,
      billingInterval,
      priceCents,
      provider,
      providerPriceId,
      active,
      sortOrder,
    });

    await writeAuditLog({
      actorUserId: gate.userId,
      action: "plan.create",
      targetType: "subscription_plan",
      targetId: plan.id,
      details: {
        slug: plan.slug,
        billing_interval: plan.billingInterval,
        price_cents: plan.priceCents,
        provider_price_id: plan.providerPriceId,
      },
    });

    return NextResponse.json({ ok: true, plan }, { status: 201 });
  } catch (err) {
    if (err instanceof CommerceInputError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/plans] POST", err);
    return NextResponse.json(
      { error: "Unable to create subscription plan" },
      { status: 500 },
    );
  }
}
