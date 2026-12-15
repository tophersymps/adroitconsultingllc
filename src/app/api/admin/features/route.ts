/**
 * GET / PATCH /api/admin/features — admin-only read/toggle for site feature
 * flags (`public.site_features`).
 *
 * Security:
 *  - Gates FIRST with `requireAdminApi()`.
 *  - `PATCH` validates request origin, rate limit, flag key against
 *    `FEATURE_FLAG_REGISTRY`, and boolean `enabled`.
 *  - Writes an `admin_audit_log` row (`action: "feature.toggle"`).
 *  - Immediately invalidates `site-features` tag + dependent public paths.
 */

import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { requireAdminApi, writeAuditLog } from "@/lib/admin";
import { checkOrigin, checkRateLimit, getClientIp } from "@/lib/api-security";
import {
  listSiteFeatures,
  upsertSiteFeature,
  type SiteFeatureRow,
} from "@/lib/db/service";
import {
  FEATURE_FLAGS_TAG,
  FEATURE_FLAG_REGISTRY,
  getFeatureFlagDefinition,
  isFeatureFlagKey,
  normalizeFeatureFlags,
  type FeatureFlagDefinition,
  type FeatureFlagsMap,
} from "@/lib/feature-flags";

export const dynamic = "force-dynamic";

export interface AdminSiteFeatureItem extends FeatureFlagDefinition {
  enabled: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

function buildFeaturePayload(rows: readonly SiteFeatureRow[]): {
  features: AdminSiteFeatureItem[];
  flags: FeatureFlagsMap;
} {
  const rowByKey = new Map(rows.map((r) => [r.feature_key, r]));
  const features: AdminSiteFeatureItem[] = FEATURE_FLAG_REGISTRY.map((def) => {
    const row = rowByKey.get(def.key);
    return {
      ...def,
      enabled: row ? row.enabled : def.defaultEnabled,
      updatedAt: row?.updated_at ?? null,
      updatedBy: row?.updated_by ?? null,
    };
  });
  return {
    features,
    flags: normalizeFeatureFlags(rows),
  };
}

export async function GET() {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const { data, error } = await listSiteFeatures();
  if (error) {
    console.error("[admin] GET features", error);
    return NextResponse.json(
      { ok: false, error: "Unable to load site features" },
      { status: 500 },
    );
  }

  const payload = buildFeaturePayload(data);
  return NextResponse.json({
    ok: true,
    ...payload,
  });
}

export async function PATCH(req: NextRequest) {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const originErr = checkOrigin(req);
  if (originErr) {
    return NextResponse.json({ error: originErr }, { status: 403 });
  }
  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: { key?: unknown; enabled?: unknown };
  try {
    body = (await req.json()) as { key?: unknown; enabled?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!isFeatureFlagKey(body.key)) {
    return NextResponse.json({ error: "Unknown feature key" }, { status: 400 });
  }
  if (typeof body.enabled !== "boolean") {
    return NextResponse.json(
      { error: "enabled must be a boolean" },
      { status: 400 },
    );
  }

  const key = body.key;
  const enabled = body.enabled;
  const definition = getFeatureFlagDefinition(key)!;

  const currentRes = await listSiteFeatures();
  if (currentRes.error) {
    console.error("[admin] PATCH features read", currentRes.error);
    return NextResponse.json(
      { ok: false, error: "Unable to read current feature state" },
      { status: 500 },
    );
  }
  const existingRow = currentRes.data.find((r) => r.feature_key === key);
  const previousEnabled = existingRow
    ? existingRow.enabled
    : definition.defaultEnabled;

  const updatedRes = await upsertSiteFeature(key, enabled, gate.userId);
  if (updatedRes.error || !updatedRes.data) {
    console.error("[admin] PATCH features write", updatedRes.error);
    return NextResponse.json(
      { ok: false, error: "Unable to save site feature state" },
      { status: 500 },
    );
  }

  if (previousEnabled !== enabled) {
    await writeAuditLog({
      actorUserId: gate.userId,
      action: "feature.toggle",
      targetType: "feature",
      targetId: key,
      details: {
        from: previousEnabled,
        to: enabled,
      },
    });
  }

  const nextRows = [
    ...currentRes.data.filter((r) => r.feature_key !== key),
    updatedRes.data,
  ];
  const { features, flags } = buildFeaturePayload(nextRows);
  const feature = features.find((item) => item.key === key)!;

  try {
    revalidateTag(FEATURE_FLAGS_TAG, { expire: 0 });
    revalidatePath("/");
    revalidatePath("/sitemap.xml");
    revalidatePath("/api/features");
    revalidatePath("/api/search");
    revalidatePath("/operational-intelligence");
    for (const def of FEATURE_FLAG_REGISTRY) {
      if (def.previewHref) {
        revalidatePath(def.previewHref);
      }
    }
  } catch {
    // Revalidation hooks may throw outside Next.js server runtime (e.g. Vitest).
  }

  return NextResponse.json({
    ok: true,
    feature,
    flags,
  });
}
