/**
 * GET /api/features — public cached feature flag flags map for client chrome
 * (`Header`, `Footer`, `SeasonalEffects`).
 *
 * Reads no request cookies or headers so it stays statically cacheable at the
 * CDN (`s-maxage=60, stale-while-revalidate=300`) and is actively invalidated
 * via `revalidateTag("site-features", { expire: 0 })` + `revalidatePath`
 * whenever an admin toggles a flag.
 */

import { NextResponse } from "next/server";
import { getSiteFeatures } from "@/lib/feature-flags-server";

export const dynamic = "force-static";
export const revalidate = 60;

const CACHE_HEADERS = {
  "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
};

export async function GET(): Promise<Response> {
  const features = await getSiteFeatures();
  return NextResponse.json(
    { ok: true, features },
    { headers: CACHE_HEADERS },
  );
}
