"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type {
  FeatureFlagCategory,
  FeatureFlagKey,
  FeatureFlagsMap,
} from "@/lib/feature-flags";
import { setCachedFeatureFlags } from "@/lib/hooks/useFeatureFlags";

export interface AdminFeatureItem {
  key: FeatureFlagKey;
  label: string;
  description: string;
  category: FeatureFlagCategory;
  defaultEnabled: boolean;
  affectedSurfaces: readonly string[];
  previewHref?: string;
  enabled: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

const CATEGORY_ORDER: readonly FeatureFlagCategory[] = [
  "Commerce",
  "Tools",
  "Site Experience",
];

function formatDate(iso: string | null): string {
  if (!iso) return "Default setting";
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function SiteFeaturesPanel() {
  const [features, setFeatures] = useState<AdminFeatureItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<FeatureFlagKey | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/features", {
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          features?: AdminFeatureItem[];
          flags?: FeatureFlagsMap;
          error?: string;
        };
        if (!res.ok || !json.ok || !Array.isArray(json.features)) {
          setLoadError(json.error || "Unable to load site features.");
          return;
        }
        setFeatures(json.features);
        if (json.flags) {
          setCachedFeatureFlags(json.flags);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoadError("Network error while loading site features.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [refreshTick]);

  const counts = useMemo(() => {
    const list = features ?? [];
    const visible = list.filter((item) => item.enabled).length;
    return {
      total: list.length,
      visible,
      hidden: list.length - visible,
    };
  }, [features]);

  const grouped = useMemo(() => {
    const list = features ?? [];
    return CATEGORY_ORDER.map((category) => ({
      category,
      items: list.filter((item) => item.category === category),
    })).filter((group) => group.items.length > 0);
  }, [features]);

  function handleRefresh() {
    setLoading(true);
    setLoadError(null);
    setMutationError(null);
    setRefreshTick((t) => t + 1);
  }

  async function handleToggle(item: AdminFeatureItem) {
    if (pendingKey) return;
    const nextEnabled = !item.enabled;
    setPendingKey(item.key);
    setMutationError(null);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/admin/features", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ key: item.key, enabled: nextEnabled }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        feature?: AdminFeatureItem;
        flags?: FeatureFlagsMap;
        error?: string;
      };
      if (!res.ok || !json.ok || !json.feature) {
        setMutationError(json.error || `Failed to update ${item.label}.`);
        return;
      }

      const updatedFeature = json.feature;
      setFeatures((prev) =>
        prev
          ? prev.map((entry) =>
              entry.key === updatedFeature.key ? updatedFeature : entry,
            )
          : prev,
      );
      if (json.flags) {
        setCachedFeatureFlags(json.flags);
      }
      setStatusMessage(
        `${updatedFeature.label} is now ${updatedFeature.enabled ? "visible" : "hidden"} on the site.`,
      );
    } catch {
      setMutationError(`Network error while updating ${item.label}.`);
    } finally {
      setPendingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--ink-strong)] tracking-tight">
            Site Features
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Toggle site-wide tools and ambient experiences without a code deploy. Admin-only.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="px-3.5 py-2 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-card-soft)] disabled:opacity-60 cursor-pointer"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
        >
          {loadError}
        </div>
      ) : null}

      {mutationError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
        >
          {mutationError}
        </div>
      ) : null}

      {statusMessage ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {statusMessage}
        </div>
      ) : null}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Managed Features
          </div>
          <div className="text-3xl font-extrabold text-[var(--ink-strong)] mt-1">
            {features ? counts.total : "—"}
          </div>
          <div className="text-xs text-[var(--ink-faint)] mt-1">
            Registered in feature flag catalog
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Visible
          </div>
          <div className="text-3xl font-extrabold text-[var(--signal-live)] mt-1">
            {features ? counts.visible : "—"}
          </div>
          <div className="text-xs text-[var(--ink-faint)] mt-1">
            Active across public surfaces
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Hidden
          </div>
          <div className="text-3xl font-extrabold text-[var(--ink-strong)] mt-1">
            {features ? counts.hidden : "—"}
          </div>
          <div className="text-xs text-[var(--ink-faint)] mt-1">
            Suppressed from nav, search, or overlay
          </div>
        </div>
      </div>

      {loading && !features ? (
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
          Loading site feature settings...
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map((group) => (
            <section
              key={group.category}
              aria-labelledby={`feature-group-${group.category}`}
              className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 space-y-4"
            >
              <div className="border-b border-[var(--border-default)] pb-3">
                <h2
                  id={`feature-group-${group.category}`}
                  className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ink-muted)]"
                >
                  {group.category}
                </h2>
              </div>

              <div className="divide-y divide-[var(--border-default)]">
                {group.items.map((item) => {
                  const isBusy = pendingKey === item.key;
                  return (
                    <div
                      key={item.key}
                      className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4"
                    >
                      <div className="space-y-2 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-[var(--ink-strong)]">
                            {item.label}
                          </h3>
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              item.enabled
                                ? "bg-emerald-500/15 text-[var(--signal-live)]"
                                : "bg-slate-500/15 text-[var(--ink-muted)]"
                            }`}
                          >
                            {item.enabled ? "Visible" : "Hidden"}
                          </span>
                          <code className="rounded bg-[var(--surface-page)] border border-[var(--border-default)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--ink-muted)]">
                            {item.key}
                          </code>
                          {item.previewHref && item.enabled ? (
                            <Link
                              href={item.previewHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-xs font-semibold text-[var(--accent)] hover:underline no-underline"
                            >
                              Open page ↗
                            </Link>
                          ) : null}
                        </div>

                        <p className="text-sm text-[var(--ink-muted)] max-w-2xl">
                          {item.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          {item.affectedSurfaces.map((surface) => (
                            <span
                              key={surface}
                              className="inline-flex items-center rounded-md border border-[var(--border-default)] bg-[var(--surface-page)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]"
                            >
                              {surface}
                            </span>
                          ))}
                        </div>

                        <div className="text-xs text-[var(--ink-faint)]">
                          Last updated: {formatDate(item.updatedAt)}
                          {item.updatedBy
                            ? ` · Actor ${item.updatedBy.slice(0, 8)}`
                            : ""}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0 sm:pt-1">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={item.enabled}
                          aria-label={`Toggle ${item.label}`}
                          disabled={isBusy || pendingKey !== null}
                          onClick={() => handleToggle(item)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            item.enabled
                              ? "bg-[var(--accent)]"
                              : "bg-[var(--border-strong)]"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                              item.enabled ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
