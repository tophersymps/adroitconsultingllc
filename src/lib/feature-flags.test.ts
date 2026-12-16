import { describe, it, expect } from "vitest";
import {
  DEFAULT_FEATURE_FLAGS,
  FEATURE_FLAG_REGISTRY,
  getFeatureFlagDefinition,
  isFeatureFlagKey,
  normalizeFeatureFlags,
} from "./feature-flags";

describe("feature-flags registry", () => {
  it("defines unique keys with matching default flags", () => {
    const keys = FEATURE_FLAG_REGISTRY.map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const def of FEATURE_FLAG_REGISTRY) {
      expect(DEFAULT_FEATURE_FLAGS[def.key]).toBe(def.defaultEnabled);
      expect(def.affectedSurfaces.length).toBeGreaterThan(0);
    }
  });

  it("validates known feature flag keys and rejects unknown keys", () => {
    expect(isFeatureFlagKey("salesforce_automation_selector")).toBe(true);
    expect(isFeatureFlagKey("workflow_savings_estimator")).toBe(true);
    expect(isFeatureFlagKey("seasonal_effects")).toBe(true);
    expect(isFeatureFlagKey("course_payments")).toBe(true);
    expect(isFeatureFlagKey("unknown_flag")).toBe(false);
    expect(isFeatureFlagKey(null)).toBe(false);
    expect(isFeatureFlagKey(123)).toBe(false);

    expect(getFeatureFlagDefinition("seasonal_effects")?.label).toBe(
      "Seasonal Effects",
    );
    expect(getFeatureFlagDefinition("missing")).toBeNull();
  });

  it("normalizes DB rows over defaults and ignores unknown entries", () => {
    expect(normalizeFeatureFlags([])).toEqual(DEFAULT_FEATURE_FLAGS);

    expect(
      normalizeFeatureFlags([
        { feature_key: "salesforce_automation_selector", enabled: false },
        { feature_key: "legacy_removed_flag", enabled: false },
      ]),
    ).toEqual({
      salesforce_automation_selector: false,
      workflow_savings_estimator: false,
      seasonal_effects: true,
      course_payments: false,
    });
  });
});
