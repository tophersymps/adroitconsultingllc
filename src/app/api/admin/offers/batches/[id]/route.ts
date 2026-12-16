/**
 * PATCH /api/admin/offers/batches/[id] — revoke all unredeemed vouchers in a
 * batch (`action: "revoke_remaining"`).
 */
import { NextRequest, NextResponse } from "next/server";
import { notFoundJson, requireAdminApi, writeAuditLog } from "@/lib/admin";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import { revokeVoucherBatchRemaining } from "@/lib/db/payments";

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

  let body: { action?: unknown };
  try {
    body = (await req.json()) as { action?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body.action !== "revoke_remaining") {
    return NextResponse.json({ error: "Unsupported batch action" }, { status: 400 });
  }

  const { id } = await context.params;
  try {
    const res = await revokeVoucherBatchRemaining(id);
    if (!res.found) return notFoundJson();

    await writeAuditLog({
      actorUserId: gate.userId,
      action: "voucher_batch.revoke",
      targetType: "voucher_batch",
      targetId: id,
      details: { revoked_count: res.revokedCount },
    });

    return NextResponse.json({ ok: true, revokedCount: res.revokedCount });
  } catch (err) {
    console.error("[admin/offers/batches/[id]] PATCH", err);
    return NextResponse.json(
      { error: "Unable to revoke voucher batch" },
      { status: 500 },
    );
  }
}
