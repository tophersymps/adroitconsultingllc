/**
 * src/lib/feature-flags-server.ts — server-side cached reader for site feature
 * flags (`public.site_features`).
 *
 * Uses `unstable_cache` with tag `FEATURE_FLAGS_TAG` (`revalidate: 60`) and NO
 * request APIs (`cookies()`, `headers()`), so callers on public/ISR routes keep
 * full cacheability and never fall back to forced SSR. When `DATABASE_URL` is
 * absent or a query fails (e.g., pre-migration builds or offline CI), degrades
 * safely to `DEFAULT_FEATURE_FLAGS`.
 */

import "server-only";
import { unstable_cache } from "next/cache";
import { listSiteFeatures } from "@/lib/db/service";
import {
  DEFAULT_FEATURE_FLAGS,
  FEATURE_FLAGS_TAG,
  normalizeFeatureFlags,
  type FeatureFlagsMap,
} from "@/lib/feature-flags";

export async function readSiteFeaturesUncached(): Promise<FeatureFlagsMap> {
  if (!process.env.DATABASE_URL) {
    return { ...DEFAULT_FEATURE_FLAGS };
  }
  const { data, error } = await listSiteFeatures();
  if (error) {
    return { ...DEFAULT_FEATURE_FLAGS };
  }
  return normalizeFeatureFlags(data);
}

const readSiteFeaturesCached = unstable_cache(
  readSiteFeaturesUncached,
  ["site-features"],
  {
    revalidate: 60,
    tags: [FEATURE_FLAGS_TAG],
  },
);

/**
 * Read current feature flags with a 60s tag-revalidated server cache.
 * Falls back to `readSiteFeaturesUncached()` when invoked outside the Next.js
 * incremental cache runtime (such as direct Vitest route tests).
 */
export async function getSiteFeatures(): Promise<FeatureFlagsMap> {
  try {
    return await readSiteFeaturesCached();
  } catch {
    return readSiteFeaturesUncached();
  }
}
