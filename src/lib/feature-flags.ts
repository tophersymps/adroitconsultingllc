/**
 * src/lib/feature-flags.ts — typed registry and normalization helpers for
 * admin-controlled site features (migration 012_site_features.sql).
 *
 * Pure and runtime-agnostic (safe in both client and server modules).
 * Adding a new toggleable feature only requires extending `FeatureFlagKey`
 * and adding one entry to `FEATURE_FLAG_REGISTRY`.
 */

export const FEATURE_FLAGS_TAG = "site-features";

export type FeatureFlagKey =
  | "salesforce_automation_selector"
  | "workflow_savings_estimator"
  | "seasonal_effects"
  | "course_payments";

export type FeatureFlagCategory = "Tools" | "Site Experience" | "Commerce";

export interface FeatureFlagDefinition {
  key: FeatureFlagKey;
  label: string;
  description: string;
  category: FeatureFlagCategory;
  defaultEnabled: boolean;
  affectedSurfaces: readonly string[];
  previewHref?: string;
}

export type FeatureFlagsMap = Record<FeatureFlagKey, boolean>;

export const FEATURE_FLAG_REGISTRY: readonly FeatureFlagDefinition[] = [
  {
    key: "salesforce_automation_selector",
    label: "Salesforce Automation Selector",
    description:
      "Interactive Flow vs. Apex vs. Agentforce architecture selector under Salesforce Platform Strategy.",
    category: "Tools",
    defaultEnabled: true,
    affectedSurfaces: [
      "Header Services menu",
      "Mobile nav drawer",
      "Footer Services links",
      "Site search index",
      "/tools/automation-selector",
    ],
    previewHref: "/tools/automation-selector",
  },
  {
    key: "workflow_savings_estimator",
    label: "Workflow Savings Estimator",
    description:
      "Interactive workflow automation savings and FTE capacity estimator under Operational Intelligence (hidden by default until enabled).",
    category: "Tools",
    defaultEnabled: false,
    affectedSurfaces: [
      "Header Services menu",
      "Mobile nav drawer",
      "Footer Services links",
      "Operational Intelligence page",
      "Site search index",
      "/tools/workflow-savings-estimator",
    ],
    previewHref: "/tools/workflow-savings-estimator",
  },
  {
    key: "seasonal_effects",
    label: "Seasonal Effects",
    description:
      "Site-wide ambient snow, blossom, and autumn leaf canvas overlay plus visitor theme switches.",
    category: "Site Experience",
    defaultEnabled: true,
    affectedSurfaces: [
      "Global canvas overlay",
      "Footer seasonal pill",
      "/settings Appearance toggle",
    ],
  },
  {
    key: "course_payments",
    label: "Course Payments & Vouchers",
    description:
      "Paid course checkouts, bundles, subscriptions, coupons, and 100%-off voucher redemption (disabled until live verification passes).",
    category: "Commerce",
    defaultEnabled: false,
    affectedSurfaces: [
      "Course paywall checkout",
      "/atlas/redeem voucher redemption",
      "/api/payments/* checkout & coupon APIs",
    ],
  },
] as const;

export const DEFAULT_FEATURE_FLAGS: FeatureFlagsMap = {
  salesforce_automation_selector: true,
  workflow_savings_estimator: false,
  seasonal_effects: true,
  course_payments: false,
};

const DEFINITION_BY_KEY: Record<FeatureFlagKey, FeatureFlagDefinition> =
  Object.fromEntries(
    FEATURE_FLAG_REGISTRY.map((def) => [def.key, def]),
  ) as Record<FeatureFlagKey, FeatureFlagDefinition>;

export function isFeatureFlagKey(value: unknown): value is FeatureFlagKey {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(DEFINITION_BY_KEY, value)
  );
}

export function getFeatureFlagDefinition(
  key: string,
): FeatureFlagDefinition | null {
  return isFeatureFlagKey(key) ? DEFINITION_BY_KEY[key] : null;
}

export function normalizeFeatureFlags(
  rows: readonly { feature_key: string; enabled: boolean }[],
): FeatureFlagsMap {
  const result: FeatureFlagsMap = { ...DEFAULT_FEATURE_FLAGS };
  for (const row of rows) {
    if (isFeatureFlagKey(row.feature_key) && typeof row.enabled === "boolean") {
      result[row.feature_key] = row.enabled;
    }
  }
  return result;
}
