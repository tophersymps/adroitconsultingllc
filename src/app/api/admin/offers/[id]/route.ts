/**
 * PATCH /api/admin/offers/[id] — update campaign coupon status, expiry, or caps.
 */
import { NextRequest, NextResponse } from "next/server";
import { notFoundJson, requireAdminApi, writeAuditLog } from "@/lib/admin";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import {
  CommerceInputError,
  getCouponById,
  updateAdminCoupon,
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

  const { id } = await context.params;
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Discount value and code cannot be mutated via PATCH after issuance
  if ("code" in body || "percentOff" in body || "amountOffCents" in body || "kind" in body) {
    return NextResponse.json(
      { error: "Coupon code and discount values are immutable after creation" },
      { status: 409 },
    );
  }

  const existing = await getCouponById(id).catch(() => null);
  if (!existing || existing.batchId !== null) {
    return notFoundJson();
  }

  let expiresAt: string | null | undefined;
  if ("expiresAt" in body) {
    if (body.expiresAt === null || body.expiresAt === "") {
      expiresAt = null;
    } else if (typeof body.expiresAt === "string") {
      const d = new Date(body.expiresAt);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "Invalid expiresAt" }, { status: 400 });
      }
      expiresAt = d.toISOString();
    } else {
      return NextResponse.json({ error: "Invalid expiresAt" }, { status: 400 });
    }
  }

  const maxRedemptions =
    "maxRedemptions" in body
      ? body.maxRedemptions === null || body.maxRedemptions === ""
        ? null
        : Number(body.maxRedemptions)
      : undefined;
  if (
    maxRedemptions !== undefined &&
    maxRedemptions !== null &&
    (!Number.isInteger(maxRedemptions) || maxRedemptions < 1)
  ) {
    return NextResponse.json(
      { error: "Invalid maxRedemptions" },
      { status: 400 },
    );
  }

  const maxPerUser =
    "maxPerUser" in body ? Number(body.maxPerUser) : undefined;
  if (
    maxPerUser !== undefined &&
    (!Number.isInteger(maxPerUser) || maxPerUser < 1)
  ) {
    return NextResponse.json({ error: "Invalid maxPerUser" }, { status: 400 });
  }

  try {
    const coupon = await updateAdminCoupon(id, {
      active: typeof body.active === "boolean" ? body.active : undefined,
      expiresAt,
      maxRedemptions,
      maxPerUser,
      description:
        "description" in body
          ? typeof body.description === "string" && body.description.trim()
            ? body.description.trim().slice(0, 300)
            : null
          : undefined,
    });
    if (!coupon) return notFoundJson();

    await writeAuditLog({
      actorUserId: gate.userId,
      action: "coupon.update",
      targetType: "coupon",
      targetId: coupon.id,
      details: {
        active: coupon.active,
        expires_at: coupon.expiresAt,
        max_redemptions: coupon.maxRedemptions,
      },
    });

    return NextResponse.json({ ok: true, coupon });
  } catch (err) {
    if (err instanceof CommerceInputError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/offers/[id]] PATCH", err);
    return NextResponse.json(
      { error: "Unable to update coupon" },
      { status: 500 },
    );
  }
}
