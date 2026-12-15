"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";
import {
  DEFAULT_FEATURE_FLAGS,
  isFeatureFlagKey,
  type FeatureFlagKey,
  type FeatureFlagsMap,
} from "@/lib/feature-flags";

export const FEATURE_FLAGS_CHANGED_EVENT = "adroit-feature-flags-changed";
const FLAGS_TTL_MS = 60_000;

export const FeatureFlagsContext = createContext<FeatureFlagsMap | null>(null);

interface StoreState {
  ready: boolean;
  flags: FeatureFlagsMap;
}

const SERVER_FALLBACK_STATE: StoreState = {
  ready: false,
  flags: DEFAULT_FEATURE_FLAGS,
};

let storeState: StoreState = SERVER_FALLBACK_STATE;
let lastFetchedAt = 0;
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

function getSnapshot(): StoreState {
  return storeState;
}

function getServerSnapshot(): StoreState {
  return SERVER_FALLBACK_STATE;
}

function flagsEqual(a: FeatureFlagsMap, b: FeatureFlagsMap): boolean {
  return (Object.keys(DEFAULT_FEATURE_FLAGS) as FeatureFlagKey[]).every(
    (key) => a[key] === b[key],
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
  const changed = !storeState.ready || !flagsEqual(storeState.flags, next);
  lastFetchedAt = Date.now();
  storeState = { ready: true, flags: { ...next } };
  if (changed) {
    notifyListeners();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(FEATURE_FLAGS_CHANGED_EVENT));
    }
  }
}

/** Test-only reset to restore default feature flags and clear fetch state. */
export function __resetFeatureFlagsCacheForTests(): void {
  storeState = SERVER_FALLBACK_STATE;
  lastFetchedAt = 0;
  inFlight = null;
}

async function ensureFeatureFlagsLoaded(): Promise<void> {
  if (inFlight) return inFlight;
  if (storeState.ready && Date.now() - lastFetchedAt < FLAGS_TTL_MS) {
    return undefined;
  }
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
        const changed = !storeState.ready || !flagsEqual(storeState.flags, next);
        lastFetchedAt = Date.now();
        storeState = { ready: true, flags: next };
        if (changed) {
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
 * Subscribe to site-wide admin-controlled feature flags.
 * Uses SSR-seeded flags from FeatureFlagsProvider until the client store
 * resolves `/api/features` (or receives an explicit admin update), avoiding
 * hydration flicker when default-ON flags are disabled.
 */
export function useFeatureFlags(): FeatureFlagsMap {
  const serverInitial = useContext(FeatureFlagsContext);
  const state = useSyncExternalStore(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    void ensureFeatureFlagsLoaded();
  }, []);

  return state.ready ? state.flags : (serverInitial ?? state.flags);
}

/** Convenience hook returning a single boolean flag. */
export function useFeatureEnabled(key: FeatureFlagKey): boolean {
  const flags = useFeatureFlags();
  return flags[key];
}
