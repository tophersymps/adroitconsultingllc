/**
 * POST /api/admin/offers/batches — mint 1..500 single-use 100%-off voucher
 * codes (`SEC-05`, `SEC-10`) and return an immediate one-time sanitized CSV.
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi, writeAuditLog } from "@/lib/admin";
import {
  canonicalSiteOrigin,
  checkStrictMutationOrigin,
} from "@/lib/api-security";
import { CommerceInputError, mintVoucherBatch } from "@/lib/db/payments";
import { escapeCsvCell, maskVoucherCode } from "@/lib/payments/pricing";
import {
  generateVoucherCode,
  hashCouponCode,
} from "@/lib/payments/voucher-codes";
import type { AdminVoucherMintResultDto } from "@/shared/contracts-payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PREFIX_RE = /^[A-Z0-9]{2,12}$/;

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

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 2 || name.length > 120) {
    return NextResponse.json(
      { error: "Batch name must be 2 to 120 characters" },
      { status: 400 },
    );
  }

  const rawPrefix =
    typeof body.prefix === "string" ? body.prefix.trim().toUpperCase() : "";
  if (!PREFIX_RE.test(rawPrefix)) {
    return NextResponse.json(
      { error: "Prefix must be 2 to 12 uppercase alphanumeric characters" },
      { status: 400 },
    );
  }

  const quantity = Number(body.quantity);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 500) {
    return NextResponse.json(
      { error: "Quantity must be an integer between 1 and 500" },
      { status: 400 },
    );
  }

  const scopeType = body.scopeType as "site_wide" | "course" | "bundle";
  if (
    scopeType !== "site_wide" &&
    scopeType !== "course" &&
    scopeType !== "bundle"
  ) {
    return NextResponse.json({ error: "Invalid scopeType" }, { status: 400 });
  }

  const targetId =
    typeof body.targetId === "string" && body.targetId.trim()
      ? body.targetId.trim()
      : null;

  let expiresAt: string | null = null;
  if (typeof body.expiresAt === "string" && body.expiresAt.trim()) {
    const d = new Date(body.expiresAt);
    if (Number.isNaN(d.getTime())) {
      return NextResponse.json({ error: "Invalid expiresAt date" }, { status: 400 });
    }
    expiresAt = d.toISOString();
  }

  const notes =
    typeof body.notes === "string" && body.notes.trim()
      ? body.notes.trim().slice(0, 500)
      : null;

  // Generate CSPRNG codes cleanly; deduplicate defensively against birthday collisions
  const codeSet = new Set<string>();
  while (codeSet.size < quantity) {
    codeSet.add(generateVoucherCode(rawPrefix));
  }
  const codes = Array.from(codeSet);
  const vouchers = codes.map((code) => ({
    codeHash: hashCouponCode(code),
    codeHint: maskVoucherCode(code),
  }));

  try {
    const batch = await mintVoucherBatch({
      name,
      prefix: rawPrefix,
      quantity,
      scopeType,
      targetId,
      expiresAt,
      notes,
      actorUserId: gate.userId,
      vouchers,
    });

    const siteOrigin = canonicalSiteOrigin(req);
    const targetLabel = batch.targetName ?? "All Commercial Courses";
    const csvLines = [
      ["code", "redeem_url", "target_name", "expires_at", "batch_note"]
        .map(escapeCsvCell)
        .join(","),
      ...codes.map((code) =>
        [
          code,
          `${siteOrigin}/atlas/redeem?code=${encodeURIComponent(code)}`,
          targetLabel,
          expiresAt ?? "",
          notes ?? name,
        ]
          .map(escapeCsvCell)
          .join(","),
      ),
    ];
    const csvContent = csvLines.join("\r\n");

    await writeAuditLog({
      actorUserId: gate.userId,
      action: "voucher_batch.mint",
      targetType: "voucher_batch",
      targetId: batch.id,
      details: {
        prefix: batch.prefix,
        quantity: batch.quantity,
        scope_type: batch.scopeType,
        target_name: batch.targetName,
      },
    });

    return NextResponse.json(
      {
        ok: true,
        batch,
        codes,
        csvContent,
      } satisfies AdminVoucherMintResultDto,
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof CommerceInputError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/offers/batches] POST", err);
    return NextResponse.json(
      { error: "Unable to mint voucher batch" },
      { status: 500 },
    );
  }
}
