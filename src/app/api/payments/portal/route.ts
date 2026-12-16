/**
 * POST /api/payments/portal — creates a Stripe Billing Portal session for a
 * signed-in customer with an existing `billing_customers` record (SEC-09, SEC-14).
 */
import { NextRequest, NextResponse } from "next/server";
import {
  canonicalSiteOrigin,
  checkStrictMutationOrigin,
} from "@/lib/api-security";
import { getBillingCustomer } from "@/lib/db/payments";
import { getPaymentProvider } from "@/lib/payments/index";
import { enforcePaymentRateLimit } from "@/lib/payments/route-guards";
import { sanitizePaymentReturnPath } from "@/lib/redirect";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, errorCode: "UNAUTHORIZED", error: "Authentication required" },
      { status: 401 },
    );
  }

  const originErr = checkStrictMutationOrigin(req);
  if (originErr) {
    return NextResponse.json({ ok: false, error: originErr }, { status: 403 });
  }

  const rateLimited = await enforcePaymentRateLimit(req, {
    routeKey: "portal",
    userId: user.id,
    userMax: 10,
    ipMax: 20,
    windowSeconds: 600,
  });
  if (rateLimited) return rateLimited;

  let body: { returnPath?: string } = {};
  try {
    body = (await req.json()) as { returnPath?: string };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON" },
      { status: 400 },
    );
  }

  const provider = getPaymentProvider();
  const customer = await getBillingCustomer(user.id, provider.id);
  if (!customer) {
    return NextResponse.json(
      {
        ok: false,
        error: "No billing account found for this user",
      },
      { status: 404 },
    );
  }

  const origin = canonicalSiteOrigin(req);
  const safePath = sanitizePaymentReturnPath(
    body.returnPath,
    "/settings#billing",
  );

  try {
    const { portalUrl } = await provider.createBillingPortalSession({
      providerCustomerId: customer.providerCustomerId,
      returnUrl: `${origin}${safePath}`,
    });
    return NextResponse.json({ ok: true, portalUrl });
  } catch (err) {
    console.error("[payments/portal] failed", err);
    return NextResponse.json(
      { ok: false, error: "Unable to open billing portal" },
      { status: 500 },
    );
  }
}
