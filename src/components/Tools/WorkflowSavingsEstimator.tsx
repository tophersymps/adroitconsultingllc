"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  trackEstimatorContactClick,
  trackEstimatorPresetSelect,
  trackEstimatorShareCopy,
} from "@/lib/analytics";
import {
  ESTIMATOR_BOUNDS,
  ESTIMATOR_PRESETS,
  buildEstimatorContactContext,
  buildEstimatorSummaryText,
  calculateWorkflowSavings,
  clampEstimatorInput,
  decodeEstimatorParams,
  encodeEstimatorParams,
  formatHours,
  formatUsd,
  type EstimatorInput,
  type EstimatorPreset,
  type EstimatorResult,
} from "@/lib/savings-estimator";

function subscribeLocation(callback: () => void): () => void {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getSearchSnapshot(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getServerSearchSnapshot(): string {
  return "";
}

function syncUrlQuery(nextInput: EstimatorInput): void {
  if (typeof window === "undefined") return;
  const qs = encodeEstimatorParams(nextInput);
  const url = `${window.location.pathname}?${qs}`;
  window.history.replaceState(window.history.state, "", url);
}

interface SliderControlProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unitPrefix?: string;
  unitSuffix?: string;
  helperText: string;
  onChange: (value: number) => void;
}

function SliderControl({
  id,
  label,
  value,
  min,
  max,
  step,
  unitPrefix,
  unitSuffix,
  helperText,
  onChange,
}: SliderControlProps) {
  return (
    <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] p-4">
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={id}
          className="text-sm font-semibold text-[var(--ink-heading)]"
        >
          {label}
        </label>
        <div className="flex items-center gap-1 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-2.5 py-1">
          {unitPrefix ? (
            <span className="font-mono text-xs text-[var(--ink-muted)]">
              {unitPrefix}
            </span>
          ) : null}
          <input
            id={`${id}-number`}
            aria-label={`${label} numeric input`}
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isFinite(parsed)) onChange(parsed);
            }}
            className="w-20 bg-transparent text-right font-mono text-sm font-bold text-[var(--ink-primary)] focus:outline-none"
          />
          {unitSuffix ? (
            <span className="font-mono text-xs text-[var(--ink-muted)]">
              {unitSuffix}
            </span>
          ) : null}
        </div>
      </div>

      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--accent-band)] cursor-pointer"
      />

      <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
        {helperText}
      </p>
    </div>
  );
}

function SavingsComparisonChart({ result }: { result: EstimatorResult }) {
  const width = 460;
  const height = 180;
  const padLeft = 56;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxY = Math.max(
    1,
    result.baselineAnnualCost,
    result.residualAnnualCost,
  );

  const xForMonth = (month: number) =>
    padLeft + ((month - 1) / 11) * plotW;
  const yForValue = (val: number) =>
    padTop + plotH - (Math.max(0, val) / maxY) * plotH;

  const baselinePoints = result.monthlyCurve
    .map((pt) => `${xForMonth(pt.month).toFixed(1)},${yForValue(pt.cumulativeBaselineCost).toFixed(1)}`)
    .join(" ");

  const residualPoints = result.monthlyCurve
    .map((pt) => `${xForMonth(pt.month).toFixed(1)},${yForValue(pt.cumulativeResidualCost).toFixed(1)}`)
    .join(" ");

  const residualReversed = [...result.monthlyCurve]
    .reverse()
    .map((pt) => `${xForMonth(pt.month).toFixed(1)},${yForValue(pt.cumulativeResidualCost).toFixed(1)}`)
    .join(" ");

  const shadedArea = `${baselinePoints} ${residualReversed}`;
  const last = result.monthlyCurve[result.monthlyCurve.length - 1]!;

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
          12-Month Cumulative Workload Trajectory
        </span>
        <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--ink-faint)]" />
            Status quo ({formatUsd(result.baselineAnnualCost)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[var(--accent-band)]" />
            With exceptions ({formatUsd(result.residualAnnualCost)})
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`12-month cumulative workflow comparison showing ${formatUsd(result.baselineAnnualCost)} current manual annual cost vs ${formatUsd(result.residualAnnualCost)} residual exception cost, reclaiming ${formatUsd(result.annualSavingsPotential)} and ${formatHours(result.annualHoursReclaimed)} per year.`}
        className="w-full h-auto overflow-visible"
      >
        {[0, 0.5, 1].map((tick) => {
          const y = padTop + plotH * (1 - tick);
          const labelVal = maxY * tick;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.12}
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
                opacity={0.65}
              >
                {labelVal >= 1_000
                  ? `$${Math.round(labelVal / 1_000)}k`
                  : `$${Math.round(labelVal)}`}
              </text>
            </g>
          );
        })}

        <polygon
          points={shadedArea}
          fill="var(--accent-band)"
          fillOpacity={0.12}
        />

        <polyline
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.45}
          strokeWidth="2"
          strokeDasharray="5 4"
          points={baselinePoints}
        />

        <polyline
          fill="none"
          stroke="var(--accent-band)"
          strokeWidth="2.5"
          points={residualPoints}
        />

        <circle
          cx={xForMonth(12)}
          cy={yForValue(last.cumulativeBaselineCost)}
          r="3.5"
          fill="currentColor"
          opacity={0.65}
        />
        <circle
          cx={xForMonth(12)}
          cy={yForValue(last.cumulativeResidualCost)}
          r="4"
          fill="var(--accent-band)"
        />

        {[1, 4, 8, 12].map((m) => (
          <text
            key={m}
            x={xForMonth(m)}
            y={height - 6}
            textAnchor="middle"
            fontSize="10"
            fill="currentColor"
            opacity={0.65}
          >
            Mo {m}
          </text>
        ))}
      </svg>
    </div>
  );
}

export default function WorkflowSavingsEstimator() {
  const search = useSyncExternalStore(
    subscribeLocation,
    getSearchSnapshot,
    getServerSearchSnapshot,
  );
  const urlDecoded = useMemo(() => decodeEstimatorParams(search), [search]);
  const [overrideInput, setOverrideInput] = useState<EstimatorInput | null>(null);
  const [copiedKind, setCopiedKind] = useState<"link" | "summary" | null>(null);

  const input = overrideInput ?? urlDecoded.input;
  const activePreset = useMemo(() => {
    const inferred = decodeEstimatorParams(`?${encodeEstimatorParams(input)}`).presetId;
    return inferred;
  }, [input]);

  const activePresetMeta: EstimatorPreset =
    ESTIMATOR_PRESETS.find((p) => p.id === activePreset) ??
    ESTIMATOR_PRESETS[ESTIMATOR_PRESETS.length - 1]!;

  const result = useMemo(() => calculateWorkflowSavings(input), [input]);

  function commitInput(next: EstimatorInput) {
    const clamped = clampEstimatorInput(next);
    setOverrideInput(clamped);
    syncUrlQuery(clamped);
  }

  function handlePresetSelect(preset: EstimatorPreset) {
    trackEstimatorPresetSelect({ preset: preset.id });
    commitInput(preset.input);
  }

  async function handleCopy(kind: "link" | "summary") {
    const text =
      kind === "link"
        ? `${typeof window !== "undefined" ? `${window.location.origin}${window.location.pathname}` : "https://adroit.io/tools/workflow-savings-estimator"}?${encodeEstimatorParams(input)}`
        : buildEstimatorSummaryText(activePresetMeta.label, input, result);

    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard restrictions in headless tests
    }
    setCopiedKind(kind);
    trackEstimatorShareCopy({
      kind,
      annualSavings: result.annualSavingsPotential,
      hoursReclaimed: result.annualHoursReclaimed,
    });
    window.setTimeout(() => setCopiedKind(null), 2000);
  }

  const contactHref = `/contact?service=Operational+Intelligence&context=${encodeURIComponent(
    buildEstimatorContactContext(input, result),
  )}`;

  return (
    <div className="space-y-8">
      {/* Preset bar */}
      <div
        role="group"
        aria-label="Workflow presets"
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
            Starting Workflow Scenarios
          </span>
          <span className="text-xs text-[var(--ink-muted)]">
            {activePresetMeta.description}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {ESTIMATOR_PRESETS.map((preset) => {
            const active = preset.id === activePreset;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => handlePresetSelect(preset)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-[var(--accent-band)] bg-[var(--accent-band)] text-[var(--accent-band-on)]"
                    : "border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--ink-body)] hover:border-[var(--border-strong)]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main two-column grid */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-start">
        {/* Left: Operational Inputs */}
        <div className="space-y-4">
          <SliderControl
            id="est-volume"
            label="Monthly workflow volume"
            value={input.volumePerMonth}
            min={ESTIMATOR_BOUNDS.volumePerMonth.min}
            max={ESTIMATOR_BOUNDS.volumePerMonth.max}
            step={ESTIMATOR_BOUNDS.volumePerMonth.step}
            unitSuffix="items"
            helperText="Cases, leads, orders, approvals, or reconciliations handled per month."
            onChange={(volumePerMonth) =>
              commitInput({ ...input, volumePerMonth })
            }
          />

          <SliderControl
            id="est-manual-mins"
            label="Current manual handling time"
            value={input.manualMinutes}
            min={ESTIMATOR_BOUNDS.manualMinutes.min}
            max={ESTIMATOR_BOUNDS.manualMinutes.max}
            step={ESTIMATOR_BOUNDS.manualMinutes.step}
            unitSuffix="min"
            helperText="Average end-to-end human minutes per item including system switching and follow-up."
            onChange={(manualMinutes) => commitInput({ ...input, manualMinutes })}
          />

          <SliderControl
            id="est-hourly-rate"
            label="Loaded internal hourly cost"
            value={input.hourlyRate}
            min={ESTIMATOR_BOUNDS.hourlyRate.min}
            max={ESTIMATOR_BOUNDS.hourlyRate.max}
            step={ESTIMATOR_BOUNDS.hourlyRate.step}
            unitPrefix="$"
            unitSuffix="/hr"
            helperText="Blended salary + benefits cost per hour for the team handling this work today."
            onChange={(hourlyRate) => commitInput({ ...input, hourlyRate })}
          />

          <SliderControl
            id="est-exception-rate"
            label="Exception / escalation rate"
            value={input.exceptionRatePct}
            min={ESTIMATOR_BOUNDS.exceptionRatePct.min}
            max={ESTIMATOR_BOUNDS.exceptionRatePct.max}
            step={ESTIMATOR_BOUNDS.exceptionRatePct.step}
            unitSuffix="%"
            helperText="Share of items still requiring human review, missing-data fixes, or approvals."
            onChange={(exceptionRatePct) =>
              commitInput({ ...input, exceptionRatePct })
            }
          />

          <SliderControl
            id="est-review-mins"
            label="Human review time on exceptions"
            value={input.reviewMinutes}
            min={ESTIMATOR_BOUNDS.reviewMinutes.min}
            max={ESTIMATOR_BOUNDS.reviewMinutes.max}
            step={ESTIMATOR_BOUNDS.reviewMinutes.step}
            unitSuffix="min"
            helperText="Average human triage or resolution minutes spent per escalated item."
            onChange={(reviewMinutes) => commitInput({ ...input, reviewMinutes })}
          />

          <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] p-4">
            <summary className="cursor-pointer text-xs font-semibold text-[var(--ink-heading)]">
              Optional: subtract known monthly software / runtime cost
            </summary>
            <div className="mt-3">
              <SliderControl
                id="est-run-rate"
                label="Monthly tool or runtime cost (if known)"
                value={input.monthlyRunRate}
                min={ESTIMATOR_BOUNDS.monthlyRunRate.min}
                max={ESTIMATOR_BOUNDS.monthlyRunRate.max}
                step={ESTIMATOR_BOUNDS.monthlyRunRate.step}
                unitPrefix="$"
                unitSuffix="/mo"
                helperText="Defaults to $0/mo unless you already know a monthly licensing or compute cost to net out."
                onChange={(monthlyRunRate) =>
                  commitInput({ ...input, monthlyRunRate })
                }
              />
            </div>
          </details>
        </div>

        {/* Right: Insight Card & Comparison Chart */}
        <div
          aria-live="polite"
          className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 space-y-5 shadow-sm lg:sticky lg:top-24"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
              Operational Impact Model
            </span>
            <span className="rounded-full border border-[var(--border-default)] bg-[var(--surface-page)] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[var(--ink-muted)]">
              {result.signal.badge}
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] p-4">
              <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Est. Annual Savings Potential
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[var(--ink-heading)]">
                {formatUsd(result.annualSavingsPotential)}
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  /yr
                </span>
              </div>
              <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                {formatUsd(result.monthlySavingsPotential)}/mo net of exceptions
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-page)] p-4">
              <div className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                Annual Capacity Reclaimed
              </div>
              <div className="mt-1 font-mono text-2xl font-extrabold text-[var(--ink-heading)]">
                {formatHours(result.annualHoursReclaimed)}
              </div>
              <div className="mt-0.5 text-xs text-[var(--ink-muted)]">
                ~{result.fteEquivalent.toFixed(1)} FTE equivalent ({Math.round(result.effortReductionPct)}% effort cut)
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] px-4 py-3">
            <div>
              <div className="text-[var(--ink-muted)]">Current annual manual cost</div>
              <div className="font-mono text-sm font-bold text-[var(--ink-primary)] mt-0.5">
                {formatUsd(result.baselineAnnualCost)}/yr
              </div>
            </div>
            <div>
              <div className="text-[var(--ink-muted)]">Residual exception + HITL cost</div>
              <div className="font-mono text-sm font-bold text-[var(--ink-primary)] mt-0.5">
                {formatUsd(result.residualAnnualCost)}/yr
              </div>
            </div>
          </div>

          <SavingsComparisonChart result={result} />

          {/* Insight callout */}
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-4 space-y-2.5">
            <div className="text-sm font-bold text-[var(--ink-heading)]">
              {result.signal.headline}
            </div>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              {result.signal.explanation}
            </p>

            {result.exceptionSensitivity ? (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-page)] px-3 py-2 text-xs text-[var(--ink-body)]">
                <strong>Exception sensitivity:</strong> Lowering exceptions from{" "}
                {result.exceptionSensitivity.fromPct}% to{" "}
                {result.exceptionSensitivity.toPct}% unlocks an additional{" "}
                <strong>
                  {formatUsd(result.exceptionSensitivity.extraAnnualSavings)}/yr
                </strong>{" "}
                ({formatHours(result.exceptionSensitivity.extraAnnualHours)}).
              </div>
            ) : null}

            <ul className="space-y-1.5 pt-1">
              {result.signal.validationChecks.map((check) => (
                <li
                  key={check}
                  className="flex items-start gap-2 text-xs text-[var(--ink-body)]"
                >
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-band)]"
                  />
                  <span>{check}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-[11px] leading-relaxed text-[var(--ink-faint)]">
            Illustrative operational estimate based solely on your inputs — reflects recurring workload and exception overhead only.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => void handleCopy("link")}
              className="rounded-lg border border-[var(--border-default)] bg-[var(--surface-page)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] cursor-pointer transition-colors"
            >
              {copiedKind === "link" ? "Copied Link" : "Copy Shareable Link"}
            </button>
            <button
              type="button"
              onClick={() => void handleCopy("summary")}
              className="rounded-lg border border-[var(--border-default)] bg-[var(--surface-page)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] cursor-pointer transition-colors"
            >
              {copiedKind === "summary" ? "Copied Summary" : "Copy Summary"}
            </button>
            <Link
              href={contactHref}
              onClick={() =>
                trackEstimatorContactClick({
                  signal: result.signal.kind,
                  annualSavings: result.annualSavingsPotential,
                  hoursReclaimed: result.annualHoursReclaimed,
                })
              }
              className="ml-auto inline-flex items-center justify-center rounded-lg bg-[var(--accent-band)] px-4 py-2 text-xs font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] transition-colors no-underline"
            >
              Discuss This Workflow &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
