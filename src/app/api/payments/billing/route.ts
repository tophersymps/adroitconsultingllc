/**
 * GET /api/payments/billing — authenticated learner billing history,
 * subscription status, and direct course access summary (`SEC-20`).
 */
import { NextResponse } from "next/server";
import { getLearnerBillingSnapshot } from "@/lib/db/payments";
import { getPaymentProvider } from "@/lib/payments/index";
import { getSessionUser } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, errorCode: "UNAUTHORIZED", error: "Authentication required" },
      { status: 401 },
    );
  }

  const provider = getPaymentProvider();
  try {
    const snapshot = await getLearnerBillingSnapshot(user.id, provider.id);
    return NextResponse.json(snapshot);
  } catch (err) {
    console.error("[payments/billing] failed", err);
    return NextResponse.json(
      { ok: false, error: "Unable to load billing history" },
      { status: 500 },
    );
  }
}
