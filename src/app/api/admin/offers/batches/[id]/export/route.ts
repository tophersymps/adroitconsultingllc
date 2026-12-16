/**
 * GET /api/admin/offers/batches/[id]/export — sanitized masked status CSV
 * export for a voucher batch (SEC-10: formula injection neutralized via
 * `escapeCsvCell`, plaintext secrets never persisted or re-exposed).
 */
import { NextRequest, NextResponse } from "next/server";
import { notFoundJson, requireAdminApi } from "@/lib/admin";
import { listBatchVouchersForExport } from "@/lib/db/payments";
import { escapeCsvCell } from "@/lib/payments/pricing";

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
    const exported = await listBatchVouchersForExport(id);
    if (!exported) return notFoundJson();

    const header = [
      "code_hint",
      "status",
      "target_name",
      "expires_at",
      "redeemed_at",
      "batch_note",
    ]
      .map(escapeCsvCell)
      .join(",");

    const lines = exported.rows.map((row) =>
      [
        row.codeHint,
        row.status,
        exported.batch.targetName ?? "Site-wide",
        row.expiresAt ?? "",
        row.redeemedAt ?? "",
        exported.batch.notes ?? exported.batch.name,
      ]
        .map(escapeCsvCell)
        .join(","),
    );

    const csv = [header, ...lines].join("\r\n");
    const safePrefix = exported.batch.prefix.replace(/[^A-Z0-9_-]/gi, "") || "vouchers";

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safePrefix}-status.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[admin/offers/batches/[id]/export] GET", err);
    return NextResponse.json(
      { error: "Unable to export batch status CSV" },
      { status: 500 },
    );
  }
}
