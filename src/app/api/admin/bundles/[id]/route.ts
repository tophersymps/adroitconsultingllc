/**
 * PATCH /api/admin/bundles/[id] — update a track bundle's title, price, status,
 * or included courses.
 */
import { NextRequest, NextResponse } from "next/server";
import { notFoundJson, requireAdminApi, writeAuditLog } from "@/lib/admin";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import { CommerceInputError, updateAdminBundle } from "@/lib/db/payments";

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
  if (
    body.status !== undefined &&
    body.status !== "draft" &&
    body.status !== "live" &&
    body.status !== "archived"
  ) {
    return NextResponse.json({ error: "Invalid bundle status" }, { status: 400 });
  }

  try {
    const bundle = await updateAdminBundle(id, {
      title: typeof body.title === "string" ? body.title.trim() : undefined,
      description:
        typeof body.description === "string"
          ? body.description.trim()
          : undefined,
      status: body.status as "draft" | "live" | "archived" | undefined,
      priceCents:
        body.priceCents !== undefined ? Number(body.priceCents) : undefined,
      sortOrder:
        body.sortOrder !== undefined ? Math.trunc(Number(body.sortOrder)) : undefined,
      courseIds: Array.isArray(body.courseIds)
        ? body.courseIds.filter((cid): cid is string => typeof cid === "string")
        : undefined,
    });

    if (!bundle) return notFoundJson();

    await writeAuditLog({
      actorUserId: gate.userId,
      action: "bundle.update",
      targetType: "bundle",
      targetId: bundle.id,
      details: {
        status: bundle.status,
        price_cents: bundle.priceCents,
        course_count: bundle.courses.length,
      },
    });

    return NextResponse.json({ ok: true, bundle });
  } catch (err) {
    if (err instanceof CommerceInputError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/bundles/[id]] PATCH", err);
    return NextResponse.json(
      { error: "Unable to update bundle" },
      { status: 500 },
    );
  }
}
