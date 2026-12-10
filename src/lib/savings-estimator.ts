/**
 * Pure deterministic calculations, presets, URL serialization, and operational
 * insights for the Workflow Automation Savings & Capacity Estimator
 * (`/tools/workflow-savings-estimator`).
 *
 * Scope discipline: strictly models internal workload cost of manual status quo,
 * realistic capacity reclaimed (hours & FTE), and exception sensitivity.
 * Deliberately excludes project fees, build budgets, payback-against-price,
 * fixed delivery timelines, and vendor pricing claims.
 */

export type EstimatorPresetId =
  | "support-triage"
  | "revops-exceptions"
  | "finance-reconciliation"
  | "custom";

export type OperationalSignalKind =
  | "high-leverage"
  | "exception-sensitive"
  | "process-first";

export interface EstimatorInput {
  volumePerMonth: number;
  manualMinutes: number;
  hourlyRate: number;
  exceptionRatePct: number;
  reviewMinutes: number;
  monthlyRunRate: number;
}

export interface EstimatorPreset {
  id: EstimatorPresetId;
  label: string;
  scopeTag: string;
  description: string;
  input: EstimatorInput;
}

export interface EstimatorMonthlyPoint {
  month: number;
  cumulativeBaselineCost: number;
  cumulativeResidualCost: number;
  cumulativeSavings: number;
}

export interface ExceptionSensitivityInsight {
  fromPct: number;
  toPct: number;
  extraAnnualSavings: number;
  extraAnnualHours: number;
}

export interface EstimatorSignalMeta {
  kind: OperationalSignalKind;
  badge: string;
  headline: string;
  explanation: string;
  validationChecks: readonly string[];
}

export interface EstimatorResult {
  baselineMonthlyCost: number;
  baselineAnnualCost: number;
  afterMinutesPerItem: number;
  residualMonthlyCost: number;
  residualAnnualCost: number;
  monthlySavingsPotential: number;
  annualSavingsPotential: number;
  annualHoursReclaimed: number;
  fteEquivalent: number;
  effortReductionPct: number;
  exceptionSensitivity: ExceptionSensitivityInsight | null;
  monthlyCurve: EstimatorMonthlyPoint[];
  signal: EstimatorSignalMeta;
}

export const ESTIMATOR_BOUNDS = {
  volumePerMonth: { min: 200, max: 50_000, step: 100, default: 2_500 },
  manualMinutes: { min: 2, max: 45, step: 1, default: 11 },
  hourlyRate: { min: 35, max: 180, step: 5, default: 65 },
  exceptionRatePct: { min: 5, max: 50, step: 1, default: 20 },
  reviewMinutes: { min: 1, max: 20, step: 1, default: 4 },
  monthlyRunRate: { min: 0, max: 5_000, step: 50, default: 0 },
} as const;

export const DEFAULT_ESTIMATOR_INPUT: EstimatorInput = {
  volumePerMonth: ESTIMATOR_BOUNDS.volumePerMonth.default,
  manualMinutes: ESTIMATOR_BOUNDS.manualMinutes.default,
  hourlyRate: ESTIMATOR_BOUNDS.hourlyRate.default,
  exceptionRatePct: ESTIMATOR_BOUNDS.exceptionRatePct.default,
  reviewMinutes: ESTIMATOR_BOUNDS.reviewMinutes.default,
  monthlyRunRate: ESTIMATOR_BOUNDS.monthlyRunRate.default,
};

export const ESTIMATOR_PRESETS: readonly EstimatorPreset[] = [
  {
    id: "support-triage",
    label: "Inbound Support & Case Triage",
    scopeTag: "CRM + AI Routing",
    description:
      "Classifying incoming tickets, enriching account context, and escalating edge cases.",
    input: {
      volumePerMonth: 2_500,
      manualMinutes: 11,
      hourlyRate: 65,
      exceptionRatePct: 20,
      reviewMinutes: 4,
      monthlyRunRate: 0,
    },
  },
  {
    id: "revops-exceptions",
    label: "RevOps Lead & Quote Exceptions",
    scopeTag: "Deterministic Flow + Ops",
    description:
      "Routing non-standard quotes, territory mismatches, and CRM-to-billing handoffs.",
    input: {
      volumePerMonth: 1_200,
      manualMinutes: 14,
      hourlyRate: 85,
      exceptionRatePct: 15,
      reviewMinutes: 5,
      monthlyRunRate: 0,
    },
  },
  {
    id: "finance-reconciliation",
    label: "Finance Order-to-Cash Reconciliation",
    scopeTag: "Cross-System Back Office",
    description:
      "Matching invoices, usage exports, and ERP exceptions with audit trails.",
    input: {
      volumePerMonth: 3_500,
      manualMinutes: 9,
      hourlyRate: 75,
      exceptionRatePct: 12,
      reviewMinutes: 4,
      monthlyRunRate: 0,
    },
  },
  {
    id: "custom",
    label: "Custom Workflow",
    scopeTag: "Any Repeatable Process",
    description:
      "Adjust all operational inputs to model your specific workflow bottleneck.",
    input: { ...DEFAULT_ESTIMATOR_INPUT },
  },
] as const;

const AMORTIZED_SPOT_AUDIT_MINS = 0.25;
const HOURS_PER_FTE = 2_080;

function clampField(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function clampEstimatorInput(
  raw: Partial<EstimatorInput>,
): EstimatorInput {
  return {
    volumePerMonth: clampField(
      raw.volumePerMonth ?? DEFAULT_ESTIMATOR_INPUT.volumePerMonth,
      ESTIMATOR_BOUNDS.volumePerMonth.min,
      ESTIMATOR_BOUNDS.volumePerMonth.max,
      DEFAULT_ESTIMATOR_INPUT.volumePerMonth,
    ),
    manualMinutes: clampField(
      raw.manualMinutes ?? DEFAULT_ESTIMATOR_INPUT.manualMinutes,
      ESTIMATOR_BOUNDS.manualMinutes.min,
      ESTIMATOR_BOUNDS.manualMinutes.max,
      DEFAULT_ESTIMATOR_INPUT.manualMinutes,
    ),
    hourlyRate: clampField(
      raw.hourlyRate ?? DEFAULT_ESTIMATOR_INPUT.hourlyRate,
      ESTIMATOR_BOUNDS.hourlyRate.min,
      ESTIMATOR_BOUNDS.hourlyRate.max,
      DEFAULT_ESTIMATOR_INPUT.hourlyRate,
    ),
    exceptionRatePct: clampField(
      raw.exceptionRatePct ?? DEFAULT_ESTIMATOR_INPUT.exceptionRatePct,
      ESTIMATOR_BOUNDS.exceptionRatePct.min,
      ESTIMATOR_BOUNDS.exceptionRatePct.max,
      DEFAULT_ESTIMATOR_INPUT.exceptionRatePct,
    ),
    reviewMinutes: clampField(
      raw.reviewMinutes ?? DEFAULT_ESTIMATOR_INPUT.reviewMinutes,
      ESTIMATOR_BOUNDS.reviewMinutes.min,
      ESTIMATOR_BOUNDS.reviewMinutes.max,
      DEFAULT_ESTIMATOR_INPUT.reviewMinutes,
    ),
    monthlyRunRate: clampField(
      raw.monthlyRunRate ?? DEFAULT_ESTIMATOR_INPUT.monthlyRunRate,
      ESTIMATOR_BOUNDS.monthlyRunRate.min,
      ESTIMATOR_BOUNDS.monthlyRunRate.max,
      DEFAULT_ESTIMATOR_INPUT.monthlyRunRate,
    ),
  };
}

function inputsEqual(a: EstimatorInput, b: EstimatorInput): boolean {
  return (
    a.volumePerMonth === b.volumePerMonth &&
    a.manualMinutes === b.manualMinutes &&
    a.hourlyRate === b.hourlyRate &&
    a.exceptionRatePct === b.exceptionRatePct &&
    a.reviewMinutes === b.reviewMinutes &&
    a.monthlyRunRate === b.monthlyRunRate
  );
}

export function inferPresetId(input: EstimatorInput): EstimatorPresetId {
  for (const preset of ESTIMATOR_PRESETS) {
    if (preset.id !== "custom" && inputsEqual(input, preset.input)) {
      return preset.id;
    }
  }
  return "custom";
}

function buildOperationalSignal(params: {
  annualHoursReclaimed: number;
  effortReductionPct: number;
  annualSavingsPotential: number;
}): EstimatorSignalMeta {
  const { annualHoursReclaimed, effortReductionPct, annualSavingsPotential } = params;

  if (
    annualHoursReclaimed >= 1_000 &&
    effortReductionPct >= 55 &&
    annualSavingsPotential > 0
  ) {
    return {
      kind: "high-leverage",
      badge: "High-Leverage Candidate",
      headline: "Substantial recurring effort concentrated in repeatable steps.",
      explanation:
        "Routine handling volume dominates exception overhead, creating meaningful annual capacity room when data keys and escalation rules are clear.",
      validationChecks: [
        "Confirm source-of-truth field completeness across systems involved.",
        "Catalog the top 5 exception reasons before writing automation logic.",
        "Define human escalation ownership, audit trail, and fallback paths.",
      ],
    };
  }

  if (annualHoursReclaimed >= 300 && annualSavingsPotential > 0) {
    return {
      kind: "exception-sensitive",
      badge: "Exception-Sensitive Candidate",
      headline: "Reclaimed capacity hinges on keeping exception rate and review time tight.",
      explanation:
        "Moderate volume or higher exception handling absorbs part of the gain. Tightening upstream intake quality before automating protects the upside.",
      validationChecks: [
        "Inspect why items fail straight-through processing today.",
        "Standardize required input fields to cut preventable exceptions first.",
        "Isolate high-volume routine variants from messy manual edge cases.",
      ],
    };
  }

  return {
    kind: "process-first",
    badge: "Process-First Candidate",
    headline: "Upstream SOP simplification likely beats automation at these numbers.",
    explanation:
      "At current volume, exception frequency, or review overhead, streamlining handoffs and intake rules will return more capacity than building complex automation.",
    validationChecks: [
      "Audit whether duplicate approvals or manual re-entry can be eliminated directly.",
      "Clarify field validation at the entry point before considering system orchestration.",
      "Re-evaluate once monthly volume or standardization crosses higher leverage.",
    ],
  };
}

function computeRawMetrics(input: EstimatorInput) {
  const e = input.exceptionRatePct / 100;
  const baselineMonthlyCost =
    ((input.volumePerMonth * input.manualMinutes) / 60) * input.hourlyRate;
  const baselineAnnualCost = baselineMonthlyCost * 12;

  const afterMinutesPerItem =
    (1 - e) * AMORTIZED_SPOT_AUDIT_MINS + e * input.reviewMinutes;
  const residualMonthlyCost =
    ((input.volumePerMonth * afterMinutesPerItem) / 60) * input.hourlyRate +
    input.monthlyRunRate;
  const residualAnnualCost = residualMonthlyCost * 12;

  const annualSavingsPotential = Math.max(
    0,
    baselineAnnualCost - residualAnnualCost,
  );
  const monthlySavingsPotential = annualSavingsPotential / 12;
  const annualHoursReclaimed = Math.max(
    0,
    12 * ((input.volumePerMonth * (input.manualMinutes - afterMinutesPerItem)) / 60),
  );
  const fteEquivalent = annualHoursReclaimed / HOURS_PER_FTE;
  const effortReductionPct =
    input.manualMinutes > 0
      ? Math.max(
          0,
          ((input.manualMinutes - afterMinutesPerItem) / input.manualMinutes) *
            100,
        )
      : 0;

  return {
    baselineMonthlyCost,
    baselineAnnualCost,
    afterMinutesPerItem,
    residualMonthlyCost,
    residualAnnualCost,
    monthlySavingsPotential,
    annualSavingsPotential,
    annualHoursReclaimed,
    fteEquivalent,
    effortReductionPct,
  };
}

export function calculateWorkflowSavings(rawInput: EstimatorInput): EstimatorResult {
  const input = clampEstimatorInput(rawInput);
  const base = computeRawMetrics(input);

  let exceptionSensitivity: ExceptionSensitivityInsight | null = null;
  if (input.exceptionRatePct > ESTIMATOR_BOUNDS.exceptionRatePct.min) {
    const improvedExc = Math.max(
      ESTIMATOR_BOUNDS.exceptionRatePct.min,
      input.exceptionRatePct - 5,
    );
    const improved = computeRawMetrics({
      ...input,
      exceptionRatePct: improvedExc,
    });
    exceptionSensitivity = {
      fromPct: input.exceptionRatePct,
      toPct: improvedExc,
      extraAnnualSavings: Math.max(
        0,
        improved.annualSavingsPotential - base.annualSavingsPotential,
      ),
      extraAnnualHours: Math.max(
        0,
        improved.annualHoursReclaimed - base.annualHoursReclaimed,
      ),
    };
  }

  const monthlyCurve: EstimatorMonthlyPoint[] = [];
  for (let month = 1; month <= 12; month++) {
    const cumulativeBaselineCost = base.baselineMonthlyCost * month;
    const cumulativeResidualCost = base.residualMonthlyCost * month;
    monthlyCurve.push({
      month,
      cumulativeBaselineCost,
      cumulativeResidualCost,
      cumulativeSavings: Math.max(
        0,
        cumulativeBaselineCost - cumulativeResidualCost,
      ),
    });
  }

  return {
    ...base,
    exceptionSensitivity,
    monthlyCurve,
    signal: buildOperationalSignal({
      annualHoursReclaimed: base.annualHoursReclaimed,
      effortReductionPct: base.effortReductionPct,
      annualSavingsPotential: base.annualSavingsPotential,
    }),
  };
}

export function encodeEstimatorParams(input: EstimatorInput): string {
  const clamped = clampEstimatorInput(input);
  const usp = new URLSearchParams();
  usp.set("vol", String(clamped.volumePerMonth));
  usp.set("mins", String(clamped.manualMinutes));
  usp.set("rate", String(clamped.hourlyRate));
  usp.set("exc", String(clamped.exceptionRatePct));
  usp.set("rev", String(clamped.reviewMinutes));
  if (clamped.monthlyRunRate > 0) {
    usp.set("run", String(clamped.monthlyRunRate));
  }
  const preset = inferPresetId(clamped);
  if (preset !== "custom") {
    usp.set("p", preset);
  }
  return usp.toString();
}

export function decodeEstimatorParams(search: string): {
  presetId: EstimatorPresetId;
  input: EstimatorInput;
} {
  const usp = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const presetParam = usp.get("p") as EstimatorPresetId | null;
  const matchedPreset = ESTIMATOR_PRESETS.find((p) => p.id === presetParam);

  const hasExplicitNumerics =
    usp.has("vol") ||
    usp.has("mins") ||
    usp.has("rate") ||
    usp.has("exc") ||
    usp.has("rev") ||
    usp.has("run");

  if (!hasExplicitNumerics && matchedPreset) {
    return {
      presetId: matchedPreset.id,
      input: { ...matchedPreset.input },
    };
  }

  const fallback = matchedPreset?.input ?? DEFAULT_ESTIMATOR_INPUT;
  const parseNum = (key: string, fb: number): number => {
    const raw = usp.get(key);
    if (raw === null || raw.trim() === "") return fb;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fb;
  };

  const input = clampEstimatorInput({
    volumePerMonth: parseNum("vol", fallback.volumePerMonth),
    manualMinutes: parseNum("mins", fallback.manualMinutes),
    hourlyRate: parseNum("rate", fallback.hourlyRate),
    exceptionRatePct: parseNum("exc", fallback.exceptionRatePct),
    reviewMinutes: parseNum("rev", fallback.reviewMinutes),
    monthlyRunRate: parseNum("run", fallback.monthlyRunRate),
  });

  return {
    presetId: inferPresetId(input),
    input,
  };
}

export function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString("en-US")}`;
}

export function formatHours(hours: number): string {
  return `${Math.round(hours).toLocaleString("en-US")} hrs`;
}

export function buildEstimatorSummaryText(
  presetLabel: string,
  input: EstimatorInput,
  result: EstimatorResult,
): string {
  return [
    `Workflow Estimate (${presetLabel})`,
    `- Current annual manual cost: ${formatUsd(result.baselineAnnualCost)} (${input.volumePerMonth.toLocaleString("en-US")}/mo @ ${input.manualMinutes}m avg, $${input.hourlyRate}/hr)`,
    `- Residual exception & HITL cost: ${formatUsd(result.residualAnnualCost)} (${input.exceptionRatePct}% exceptions @ ${input.reviewMinutes}m review${input.monthlyRunRate > 0 ? `, incl. ${formatUsd(input.monthlyRunRate)}/mo tool cost` : ""})`,
    `- Est. capacity reclaimed: ${formatHours(result.annualHoursReclaimed)}/yr (${result.fteEquivalent.toFixed(1)} FTE) | Est. annual savings potential: ${formatUsd(result.annualSavingsPotential)}/yr`,
  ].join("\n");
}

export function buildEstimatorContactContext(
  input: EstimatorInput,
  result: EstimatorResult,
): string {
  const raw = `Workflow Savings Estimator: ${input.volumePerMonth.toLocaleString("en-US")}/mo items, ${input.manualMinutes}m manual handling, ${input.exceptionRatePct}% exception rate, est. ${formatHours(result.annualHoursReclaimed)}/yr (${result.fteEquivalent.toFixed(1)} FTE) & ${formatUsd(result.annualSavingsPotential)}/yr savings potential (${result.signal.badge}).`;
  return raw.slice(0, 480);
}
