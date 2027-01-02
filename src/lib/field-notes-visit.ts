/**
 * Last-visit timestamp store for the /field-notes hub (UX pass part 3).
 *
 * The "new since your last visit" strip needs the timestamp from the PREVIOUS
 * visit while the current visit is already being recorded. Reading the value
 * through `useSyncExternalStore` with a cached client snapshot gives both:
 *
 * - `getServerLastVisitSnapshot()` returns null, so the server prerender and
 *   the hydration render agree (no row, no hydration mismatch); the stored
 *   value is adopted right after hydration.
 * - `getLastVisitSnapshot()` reads localStorage once and caches it for the
 *   rest of the page session, so writing the new timestamp on mount does not
 *   flip the snapshot and make the strip disappear on the next re-render.
 *
 * The key is `adroit:`-prefixed and the value is JSON (a millisecond epoch
 * number); corrupt or non-numeric values are treated as "no previous visit".
 */
export const LAST_VISIT_KEY = "adroit:field-notes:last-visit";

/** Read the stored visit timestamp, or null when absent/corrupt/unreadable. */
export function readLastVisit(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LAST_VISIT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "number" || !Number.isFinite(parsed) || parsed <= 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Record the current visit. Storage failures are non-fatal (no row next time). */
export function writeLastVisit(timestamp: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_VISIT_KEY, JSON.stringify(timestamp));
  } catch {
    // storage blocked or full: the next visit simply sees no previous one
  }
}

let cachedSnapshot: number | null | undefined;

/** No cross-tab subscription needed: the snapshot is frozen for the session. */
export function subscribeLastVisit(): () => void {
  return () => {};
}

export function getLastVisitSnapshot(): number | null {
  if (cachedSnapshot === undefined) cachedSnapshot = readLastVisit();
  return cachedSnapshot;
}

export function getServerLastVisitSnapshot(): number | null {
  return null;
}

/** Test hook: forget the cached snapshot so a new mount re-reads storage. */
export function __resetLastVisitSnapshotForTest(): void {
  cachedSnapshot = undefined;
}
