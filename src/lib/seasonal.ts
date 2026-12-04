/**
 * Date-based seasonal effects calendar, route intensity rules, and visitor
 * opt-out store.
 *
 * Resolved strictly on the client so statically cached pages switch seasons
 * automatically when the calendar rolls over without rebuilding HTML.
 */

export type Season = "winter" | "spring" | "summer" | "autumn";
export type SeasonalIntensity = "off" | "subtle" | "full";

export const SEASONAL_STORAGE_KEY = "adroit-seasonal-effects";
export const SEASONAL_CHANGE_EVENT = "adroit-seasonal-change";

export const SEASON_META: Record<Season, { label: string; effect: string }> = {
  winter: { label: "Winter", effect: "Snowfall" },
  spring: { label: "Spring", effect: "Blossom petals" },
  summer: { label: "Summer", effect: "Fireflies" },
  autumn: { label: "Autumn", effect: "Falling leaves" },
};

const VALID_SEASONS: ReadonlySet<string> = new Set<Season>([
  "winter",
  "spring",
  "summer",
  "autumn",
]);

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/** Map a local calendar date onto the 4-season meteorological year. */
export function getSeasonForDate(date: Date = new Date()): Season {
  const month = date.getMonth();
  if (month === 11 || month <= 1) return "winter";
  if (month >= 2 && month <= 4) return "spring";
  if (month >= 5 && month <= 7) return "summer";
  return "autumn";
}

/** Parse an explicit `?season=winter|spring|summer|autumn|off` preview override. */
export function parseSeasonOverride(search: string): Season | "off" | null {
  if (!search) return null;
  const raw = new URLSearchParams(search).get("season")?.trim().toLowerCase();
  if (!raw) return null;
  if (raw === "off") return "off";
  return VALID_SEASONS.has(raw) ? (raw as Season) : null;
}

/** Resolve the effective season from query override first, then local date. */
export function resolveSeason(
  date: Date = new Date(),
  search = "",
): Season | null {
  const override = parseSeasonOverride(search);
  if (override === "off") return null;
  if (override) return override;
  return getSeasonForDate(date);
}

/**
 * Determine seasonal effect intensity for a given pathname.
 *
 * - "off": exams, cram sheets, checks, certificates, admin, and labs
 * - "subtle": long-form reading routes (lessons, articles, previews)
 * - "full": landing, catalog, listing, and account pages
 */
export function getSeasonalIntensity(pathname: string): SeasonalIntensity {
  const normalized = pathname.replace(/\/+$/, "") || "/";

  if (
    normalized === "/admin" ||
    normalized.startsWith("/admin/") ||
    normalized === "/lab" ||
    normalized.startsWith("/lab/") ||
    /^\/atlas\/[^/]+\/(exam|cram|certificate)$/.test(normalized) ||
    /^\/atlas\/[^/]+\/check(\/.*)?$/.test(normalized)
  ) {
    return "off";
  }

  if (
    /^\/atlas\/[^/]+\/[^/]+$/.test(normalized) ||
    (/^\/field-notes\/[^/]+$/.test(normalized) &&
      normalized !== "/field-notes/categories") ||
    normalized.startsWith("/preview/atlas/") ||
    normalized.startsWith("/preview/field-notes/")
  ) {
    return "subtle";
  }

  return "full";
}

/** Read the persisted seasonal opt-out preference (defaults to enabled). */
export function readSeasonalEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(SEASONAL_STORAGE_KEY);
    return raw !== "off" && raw !== "false";
  } catch {
    return true;
  }
}

/** Persist the seasonal preference and notify active listeners in this tab. */
export function writeSeasonalEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SEASONAL_STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // ignore storage errors in restricted environments
  }
  try {
    window.dispatchEvent(new CustomEvent(SEASONAL_CHANGE_EVENT));
  } catch {
    // ignore if window is unavailable
  }
}

/** Subscribe to same-tab custom events and cross-tab storage updates. */
export function subscribeSeasonalEnabled(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SEASONAL_STORAGE_KEY) onChange();
  };
  window.addEventListener(SEASONAL_CHANGE_EVENT, onChange);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(SEASONAL_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", handleStorage);
  };
}

/** Read OS reduced-motion preference safely on the client. */
export function readReducedMotion(): boolean {
  try {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  } catch {
    return false;
  }
}

/** Subscribe to OS `prefers-reduced-motion` changes. */
export function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

const SEASON_CHECK_INTERVAL_MS = 15 * 60 * 1000;

/** Read the current client season from clock and URL query override. */
export function getActiveSeasonSnapshot(): Season | null {
  if (typeof window === "undefined") return null;
  return resolveSeason(new Date(), window.location.search);
}

/** Subscribe to date rollovers, visibility resume, and URL history changes. */
export function subscribeActiveSeason(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const intervalId = window.setInterval(onChange, SEASON_CHECK_INTERVAL_MS);
  window.addEventListener("popstate", onChange);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(intervalId);
    window.removeEventListener("popstate", onChange);
    document.removeEventListener("visibilitychange", onChange);
  };
}
