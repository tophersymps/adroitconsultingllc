/**
 * SeasonalToggle — visitor opt-out switch for date-based seasonal effects.
 *
 * `variant="footer"`: compact dark-band pill in the site footer for guests and
 * signed-in readers.
 * `variant="settings"`: Appearance section control on `/settings` synced to
 * the same browser localStorage preference.
 */

"use client";

import { useSyncExternalStore } from "react";
import { useFeatureEnabled } from "@/lib/hooks/useFeatureFlags";
import {
  getActiveSeasonSnapshot,
  parseSeasonOverride,
  readReducedMotion,
  readSeasonalEnabled,
  SEASON_META,
  subscribeActiveSeason,
  subscribeReducedMotion,
  subscribeSeasonalEnabled,
  writeSeasonalEnabled,
  type Season,
} from "@/lib/seasonal";

const NO_SUBSCRIBE = () => () => {};

function isExplicitOffOverride(): boolean {
  if (typeof window === "undefined") return false;
  return parseSeasonOverride(window.location.search) === "off";
}

function SeasonIcon({ season }: { season: Season | null }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3.5 w-3.5 shrink-0"
      aria-hidden="true"
    >
      {season === "spring" ? (
        <>
          <circle cx="12" cy="12" r="2.2" />
          <path d="M12 4.5c1.8 0 2.5 2.4 1.2 4.3M19.5 12c0 1.8-2.4 2.5-4.3 1.2M12 19.5c-1.8 0-2.5-2.4-1.2-4.3M4.5 12c0-1.8 2.4-2.5 4.3-1.2" />
        </>
      ) : season === "autumn" ? (
        <>
          <path d="M19 5c-7 0-12 5-12 12 7 0 12-5 12-12z" />
          <path d="M7 17l6-6M5 19l2-2" />
        </>
      ) : (
        // winter snowflake (also fallback before hydration / quiet Summer months)
        <>
          <path d="M12 2v20M4.9 6.5l14.2 11M19.1 6.5L4.9 17.5" />
          <path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" />
        </>
      )}
    </svg>
  );
}

interface SeasonalToggleProps {
  variant?: "footer" | "settings";
}

export default function SeasonalToggle({
  variant = "footer",
}: SeasonalToggleProps) {
  const hydrated = useSyncExternalStore(
    NO_SUBSCRIBE,
    () => true,
    () => false,
  );
  const enabled = useSyncExternalStore(
    subscribeSeasonalEnabled,
    readSeasonalEnabled,
    () => true,
  );
  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false,
  );
  const activeSeason = useSyncExternalStore(
    subscribeActiveSeason,
    getActiveSeasonSnapshot,
    () => null,
  );
  const offOverride = useSyncExternalStore(
    subscribeActiveSeason,
    isExplicitOffOverride,
    () => false,
  );
  const seasonalFeatureEnabled = useFeatureEnabled("seasonal_effects");

  if (!seasonalFeatureEnabled) return null;

  const effectiveOn = hydrated ? enabled && !prefersReducedMotion : true;
  const seasonMeta = hydrated && activeSeason ? SEASON_META[activeSeason] : null;
  const quietSummer = hydrated && !activeSeason && !offOverride;

  function handleToggle() {
    if (prefersReducedMotion) return;
    writeSeasonalEnabled(!enabled);
  }

  if (variant === "settings") {
    return (
      <div className="border-t border-[var(--border-default)] mt-5 pt-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-semibold text-[var(--ink-body)]">
                Seasonal effects
              </span>
              {seasonMeta ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-card-soft)] border border-[var(--border-default)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  <SeasonIcon season={activeSeason} />
                  {seasonMeta.label} &middot; {seasonMeta.effect}
                </span>
              ) : quietSummer ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-card-soft)] border border-[var(--border-default)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                  Summer &middot; Quiet
                </span>
              ) : null}
            </div>
            <p className="text-xs text-[var(--ink-faint)] mt-1">
              {prefersReducedMotion
                ? "Paused automatically because your device prefers reduced motion."
                : "Subtle ambient animations for Winter, Spring, and Autumn (toned down on reading pages, off in Summer and on exams and cram sheets). Saved in this browser."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={effectiveOn}
            aria-label="Seasonal effects"
            disabled={prefersReducedMotion}
            onClick={handleToggle}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              effectiveOn
                ? "bg-[var(--accent)]"
                : "bg-[var(--border-strong)]"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                effectiveOn ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>
    );
  }

  const footerLabel = prefersReducedMotion
    ? "Seasonal: Reduced motion"
    : seasonMeta
      ? `${seasonMeta.label}: ${effectiveOn ? "On" : "Off"}`
      : `Seasonal: ${effectiveOn ? "On" : "Off"}`;

  const footerAriaLabel = prefersReducedMotion
    ? "Seasonal effects paused because reduced motion is enabled"
    : `Toggle seasonal effects (${seasonMeta ? `${seasonMeta.label} ${seasonMeta.effect}` : "Seasonal"}, currently ${effectiveOn ? "on" : "off"})`;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={effectiveOn}
      aria-label={footerAriaLabel}
      title={footerAriaLabel}
      disabled={prefersReducedMotion}
      onClick={handleToggle}
      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--border-band)] bg-[var(--surface-band-elev)] px-2.5 text-[11px] font-medium text-[var(--ink-band-muted)] transition-colors duration-150 hover:text-[var(--ink-band)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
    >
      <SeasonIcon season={hydrated ? activeSeason : null} />
      <span>{footerLabel}</span>
    </button>
  );
}
