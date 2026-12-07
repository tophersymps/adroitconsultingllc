"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  DEFAULT_FEATURE_FLAGS,
  isFeatureFlagKey,
  type FeatureFlagKey,
  type FeatureFlagsMap,
} from "@/lib/feature-flags";

export const FEATURE_FLAGS_CHANGED_EVENT = "adroit-feature-flags-changed";

let snapshot: FeatureFlagsMap = DEFAULT_FEATURE_FLAGS;
let hasFetched = false;
let inFlight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function notifyListeners(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): FeatureFlagsMap {
  return snapshot;
}

function getServerSnapshot(): FeatureFlagsMap {
  return DEFAULT_FEATURE_FLAGS;
}

function flagsEqual(a: FeatureFlagsMap, b: FeatureFlagsMap): boolean {
  return (
    a.salesforce_automation_selector === b.salesforce_automation_selector &&
    a.seasonal_effects === b.seasonal_effects
  );
}

function coerceFlags(raw: unknown): FeatureFlagsMap | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const next: FeatureFlagsMap = { ...DEFAULT_FEATURE_FLAGS };
  for (const key of Object.keys(DEFAULT_FEATURE_FLAGS)) {
    if (isFeatureFlagKey(key) && typeof record[key] === "boolean") {
      next[key] = record[key] as boolean;
    }
  }
  return next;
}

/** Update the shared client feature-flag cache (e.g. right after an admin toggle). */
export function setCachedFeatureFlags(next: FeatureFlagsMap): void {
  if (flagsEqual(snapshot, next)) return;
  snapshot = { ...next };
  notifyListeners();
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(FEATURE_FLAGS_CHANGED_EVENT));
  }
}

/** Test-only reset to restore default feature flags and clear fetch state. */
export function __resetFeatureFlagsCacheForTests(): void {
  snapshot = DEFAULT_FEATURE_FLAGS;
  hasFetched = false;
  inFlight = null;
}

async function ensureFeatureFlagsLoaded(): Promise<void> {
  if (hasFetched || inFlight) return inFlight ?? undefined;
  if (typeof window === "undefined" || typeof fetch !== "function") return;

  inFlight = (async () => {
    try {
      const res = await fetch("/api/features", { credentials: "same-origin" });
      if (!res?.ok) return;
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        features?: unknown;
      } | null;
      const next = coerceFlags(json?.features);
      if (json?.ok && next) {
        hasFetched = true;
        if (!flagsEqual(snapshot, next)) {
          snapshot = next;
          notifyListeners();
        }
      }
    } catch {
      // Fail open cleanly in offline/test environments without unhandled errors.
    } finally {
      inFlight = null;
    }
  })();

  return inFlight;
}

/**
 * Subscribe to site-wide admin-controlled feature flags with hydration-safe
 * defaults (`DEFAULT_FEATURE_FLAGS` on SSR and initial mount).
 */
export function useFeatureFlags(): FeatureFlagsMap {
  const flags = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    void ensureFeatureFlagsLoaded();
  }, []);

  return flags;
}

/** Convenience hook returning a single boolean flag. */
export function useFeatureEnabled(key: FeatureFlagKey): boolean {
  const flags = useFeatureFlags();
  return flags[key];
}
