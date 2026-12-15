/**
 * GET / POST /api/admin/bundles — list bundles + course bundle memberships, or
 * create a multi-course track bundle (SEC-01, SEC-02).
 */
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi, writeAuditLog } from "@/lib/admin";
import { checkStrictMutationOrigin } from "@/lib/api-security";
import {
  CommerceInputError,
  createAdminBundle,
  listAdminBundles,
  listCourseBundleMemberships,
} from "@/lib/db/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,79}$/;

export async function GET() {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  try {
    const [bundles, courseBundlesByCourseId] = await Promise.all([
      listAdminBundles(),
      listCourseBundleMemberships(),
    ]);
    return NextResponse.json({ ok: true, bundles, courseBundlesByCourseId });
  } catch (err) {
    console.error("[admin/bundles] GET", err);
    return NextResponse.json(
      { ok: false, error: "Unable to load bundles" },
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
      { error: "Bundle slug must be 2 to 80 lowercase alphanumeric characters or hyphens" },
      { status: 400 },
    );
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length < 2 || title.length > 140) {
    return NextResponse.json(
      { error: "Bundle title must be 2 to 140 characters" },
      { status: 400 },
    );
  }

  const status = (body.status ?? "draft") as "draft" | "live" | "archived";
  if (status !== "draft" && status !== "live" && status !== "archived") {
    return NextResponse.json({ error: "Invalid bundle status" }, { status: 400 });
  }

  const priceCents = Number(body.priceCents);
  const sortOrder =
    body.sortOrder === undefined ? 0 : Math.trunc(Number(body.sortOrder) || 0);
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const courseIds = Array.isArray(body.courseIds)
    ? body.courseIds.filter((id): id is string => typeof id === "string")
    : [];

  try {
    const bundle = await createAdminBundle({
      slug,
      title,
      description,
      status,
      priceCents,
      sortOrder,
      courseIds,
    });

    await writeAuditLog({
      actorUserId: gate.userId,
      action: "bundle.create",
      targetType: "bundle",
      targetId: bundle.id,
      details: {
        slug: bundle.slug,
        status: bundle.status,
        price_cents: bundle.priceCents,
        course_count: bundle.courses.length,
      },
    });

    return NextResponse.json({ ok: true, bundle }, { status: 201 });
  } catch (err) {
    if (err instanceof CommerceInputError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/bundles] POST", err);
    return NextResponse.json(
      { error: "Unable to create bundle" },
      { status: 500 },
    );
  }
}
