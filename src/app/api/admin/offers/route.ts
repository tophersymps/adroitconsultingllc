/**
 * GET / POST /api/admin/offers — list campaign coupons + voucher batches, or
 * create a new campaign coupon (PR 5).
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi, writeAuditLog } from "@/lib/admin";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import {
  CommerceInputError,
  createAdminCoupon,
  listAdminCoupons,
  listAdminVoucherBatches,
} from "@/lib/db/payments";
import { maskVoucherCode, normalizeCouponCode } from "@/lib/payments/pricing";
import { hashCouponCode } from "@/lib/payments/voucher-codes";
import type {
  CouponKind,
  CouponScopeType,
  SubscriptionCouponDuration,
} from "@/shared/contracts-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CODE_RE = /^[A-Z0-9][A-Z0-9_-]{1,39}$/;

function isValidIsoOrNull(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "") return null;
  if (typeof raw !== "string") return undefined;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return undefined;
  return d.toISOString();
}

export async function GET(req: NextRequest) {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const query = req.nextUrl.searchParams.get("q") ?? undefined;
  try {
    const [coupons, batches] = await Promise.all([
      listAdminCoupons(query),
      listAdminVoucherBatches(),
    ]);
    return NextResponse.json({ ok: true, coupons, batches });
  } catch (err) {
    console.error("[admin/offers] GET", err);
    return NextResponse.json(
      { ok: false, error: "Unable to load offers" },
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

  const rawCode = typeof body.code === "string" ? body.code : "";
  const code = normalizeCouponCode(rawCode);
  if (!CODE_RE.test(code)) {
    return NextResponse.json(
      {
        error:
          "Coupon code must be 2 to 40 uppercase alphanumeric characters (- or _ allowed).",
      },
      { status: 400 },
    );
  }

  const kind = body.kind as CouponKind;
  if (kind !== "percent" && kind !== "fixed_cents" && kind !== "voucher_100") {
    return NextResponse.json({ error: "Invalid coupon kind" }, { status: 400 });
  }

  let percentOff: number | null = null;
  let amountOffCents: number | null = null;
  if (kind === "percent") {
    const val = Number(body.percentOff);
    if (!Number.isFinite(val) || val <= 0 || val >= 100) {
      return NextResponse.json(
        { error: "percentOff must be between 1 and 99 for percent coupons" },
        { status: 400 },
      );
    }
    percentOff = Math.round(val * 100) / 100;
  } else if (kind === "fixed_cents") {
    const val = Number(body.amountOffCents);
    if (!Number.isInteger(val) || val < 50) {
      return NextResponse.json(
        { error: "amountOffCents must be an integer >= 50 cents ($0.50)" },
        { status: 400 },
      );
    }
    amountOffCents = val;
  } else {
    percentOff = 100;
  }

  const scopeType = body.scopeType as CouponScopeType;
  if (
    scopeType !== "site_wide" &&
    scopeType !== "course" &&
    scopeType !== "bundle" &&
    scopeType !== "subscription"
  ) {
    return NextResponse.json({ error: "Invalid scopeType" }, { status: 400 });
  }

  const subDuration = (body.subDuration ?? "once") as SubscriptionCouponDuration;
  if (
    subDuration !== "once" &&
    subDuration !== "repeating" &&
    subDuration !== "forever"
  ) {
    return NextResponse.json({ error: "Invalid subDuration" }, { status: 400 });
  }

  let subDurationMonths: number | null = null;
  if (subDuration === "repeating") {
    const m = Number(body.subDurationMonths);
    if (!Number.isInteger(m) || m < 1 || m > 36) {
      return NextResponse.json(
        { error: "subDurationMonths must be an integer between 1 and 36" },
        { status: 400 },
      );
    }
    subDurationMonths = m;
  }

  const targetIds = Array.isArray(body.targetIds)
    ? body.targetIds.filter((id): id is string => typeof id === "string")
    : [];

  const startsAt = isValidIsoOrNull(body.startsAt);
  const expiresAt = isValidIsoOrNull(body.expiresAt);
  if (startsAt === undefined && body.startsAt !== undefined) {
    return NextResponse.json({ error: "Invalid startsAt date" }, { status: 400 });
  }
  if (expiresAt === undefined && body.expiresAt !== undefined) {
    return NextResponse.json({ error: "Invalid expiresAt date" }, { status: 400 });
  }
  if (startsAt && expiresAt && expiresAt <= startsAt) {
    return NextResponse.json(
      { error: "expiresAt must be after startsAt" },
      { status: 400 },
    );
  }

  const maxRedemptions =
    body.maxRedemptions === null || body.maxRedemptions === undefined || body.maxRedemptions === ""
      ? null
      : Number(body.maxRedemptions);
  if (
    maxRedemptions !== null &&
    (!Number.isInteger(maxRedemptions) || maxRedemptions < 1)
  ) {
    return NextResponse.json(
      { error: "maxRedemptions must be a positive integer or null" },
      { status: 400 },
    );
  }

  const maxPerUser =
    body.maxPerUser === undefined || body.maxPerUser === ""
      ? 1
      : Number(body.maxPerUser);
  if (!Number.isInteger(maxPerUser) || maxPerUser < 1) {
    return NextResponse.json(
      { error: "maxPerUser must be an integer >= 1" },
      { status: 400 },
    );
  }

  const active = typeof body.active === "boolean" ? body.active : true;
  const description =
    typeof body.description === "string" && body.description.trim()
      ? body.description.trim().slice(0, 300)
      : null;

  try {
    const coupon = await createAdminCoupon({
      code,
      codeHash: hashCouponCode(code),
      codeHint: maskVoucherCode(code),
      kind,
      percentOff,
      amountOffCents,
      subDuration,
      subDurationMonths,
      scopeType,
      targetIds,
      startsAt: startsAt ?? null,
      expiresAt: expiresAt ?? null,
      maxRedemptions,
      maxPerUser,
      active,
      description,
      actorUserId: gate.userId,
    });

    await writeAuditLog({
      actorUserId: gate.userId,
      action: "coupon.create",
      targetType: "coupon",
      targetId: coupon.id,
      details: {
        code_hint: coupon.codeHint,
        kind: coupon.kind,
        scope_type: coupon.scopeType,
      },
    });

    return NextResponse.json({ ok: true, coupon }, { status: 201 });
  } catch (err) {
    if (err instanceof CommerceInputError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/offers] POST", err);
    return NextResponse.json(
      { error: "Unable to create coupon" },
      { status: 500 },
    );
  }
}
