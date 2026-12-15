/**
 * GET /api/payments/catalog — returns public commercial bundles and active
 * subscription plans when `site_features.course_payments` is enabled, or an
 * empty disabled payload (fail-closed) when toggled off.
 */
import { NextResponse } from "next/server";
import {
  listActiveSubscriptionPlans,
  listLivePublicBundles,
} from "@/lib/db/payments";
import { getSiteFeatures } from "@/lib/feature-flags-server";
import type {
  PaymentProviderId,
  PaymentsCatalogResponse,
} from "@/shared/contracts-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const flags = await getSiteFeatures();
  if (!flags.course_payments) {
    return NextResponse.json({
      ok: true,
      paymentsEnabled: false,
      bundles: [],
      plans: [],
    } satisfies PaymentsCatalogResponse);
  }

  const providerId: PaymentProviderId =
    process.env.PAYMENT_PROVIDER?.trim().toLowerCase() === "polar"
      ? "polar"
      : "stripe";

  try {
    const [bundles, plans] = await Promise.all([
      listLivePublicBundles(),
      listActiveSubscriptionPlans(providerId),
    ]);
    return NextResponse.json({
      ok: true,
      paymentsEnabled: true,
      bundles,
      plans,
    } satisfies PaymentsCatalogResponse);
  } catch (err) {
    console.error("[payments/catalog] failed", err);
    return NextResponse.json(
      { ok: false, error: "Unable to load commercial offers" },
      { status: 500 },
    );
  }
}
