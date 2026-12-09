import { describe, it, expect } from "vitest";
import {
  DEFAULT_ESTIMATOR_INPUT,
  ESTIMATOR_BOUNDS,
  ESTIMATOR_PRESETS,
  buildEstimatorContactContext,
  buildEstimatorSummaryText,
  calculateWorkflowSavings,
  clampEstimatorInput,
  decodeEstimatorParams,
  encodeEstimatorParams,
} from "./savings-estimator";

describe("savings-estimator math and serialization", () => {
  it("computes conservative workload savings, FTE capacity, and sensitivity for presets", () => {
    const support = ESTIMATOR_PRESETS.find((p) => p.id === "support-triage")!;
    const res = calculateWorkflowSavings(support.input);

    // 2500 * 11 / 60 * 65 = $29,791.67/mo -> $357,500/yr baseline
    expect(Math.round(res.baselineAnnualCost)).toBe(357_500);
    // after mins = 0.8 * 0.25 + 0.2 * 4 = 1.0 min
    expect(res.afterMinutesPerItem).toBeCloseTo(1.0, 5);
    // residual = 2500 * 1 / 60 * 65 = $2,708.33/mo -> $32,500/yr
    expect(Math.round(res.residualAnnualCost)).toBe(32_500);
    expect(Math.round(res.annualSavingsPotential)).toBe(325_000);
    // hours = 12 * 2500 * (11 - 1) / 60 = 5000 hrs -> ~2.4038 FTE
    expect(Math.round(res.annualHoursReclaimed)).toBe(5_000);
    expect(res.fteEquivalent).toBeCloseTo(5_000 / 2_080, 4);
    expect(res.effortReductionPct).toBeCloseTo((10 / 11) * 100, 2);
    expect(res.signal.kind).toBe("high-leverage");
    expect(res.monthlyCurve).toHaveLength(12);
    expect(res.exceptionSensitivity).not.toBeNull();
    expect(res.exceptionSensitivity!.fromPct).toBe(20);
    expect(res.exceptionSensitivity!.toPct).toBe(15);
    expect(res.exceptionSensitivity!.extraAnnualSavings).toBeGreaterThan(0);
  });

  it("floors savings at 0 when optional run-rate + exceptions exceed baseline", () => {
    const res = calculateWorkflowSavings({
      volumePerMonth: 200,
      manualMinutes: 3,
      hourlyRate: 40,
      exceptionRatePct: 50,
      reviewMinutes: 10,
      monthlyRunRate: 2_000,
    });
    expect(res.annualSavingsPotential).toBe(0);
    expect(res.monthlySavingsPotential).toBe(0);
    expect(res.annualHoursReclaimed).toBe(0);
    expect(res.signal.kind).toBe("process-first");
  });

  it("clamps invalid values cleanly inside bounds", () => {
    const clamped = clampEstimatorInput({
      volumePerMonth: -50,
      manualMinutes: 999,
      hourlyRate: Number.NaN,
      exceptionRatePct: 1,
      reviewMinutes: 100,
      monthlyRunRate: 99_999,
    });
    expect(clamped).toEqual({
      volumePerMonth: ESTIMATOR_BOUNDS.volumePerMonth.min,
      manualMinutes: ESTIMATOR_BOUNDS.manualMinutes.max,
      hourlyRate: DEFAULT_ESTIMATOR_INPUT.hourlyRate,
      exceptionRatePct: ESTIMATOR_BOUNDS.exceptionRatePct.min,
      reviewMinutes: ESTIMATOR_BOUNDS.reviewMinutes.max,
      monthlyRunRate: ESTIMATOR_BOUNDS.monthlyRunRate.max,
    });
  });

  it("round-trips scenario query parameters and omits run when 0", () => {
    const qs = encodeEstimatorParams(DEFAULT_ESTIMATOR_INPUT);
    expect(qs).not.toContain("run=");
    expect(decodeEstimatorParams(qs).input).toEqual(DEFAULT_ESTIMATOR_INPUT);

    const withRun = {
      ...DEFAULT_ESTIMATOR_INPUT,
      volumePerMonth: 4_000,
      monthlyRunRate: 500,
    };
    const qs2 = encodeEstimatorParams(withRun);
    expect(qs2).toContain("run=500");
    expect(decodeEstimatorParams(qs2).input).toEqual(withRun);
  });

  it("formats operational summary and /contact context without pricing or timeline commitments", () => {
    const res = calculateWorkflowSavings(DEFAULT_ESTIMATOR_INPUT);
    const summary = buildEstimatorSummaryText(
      "Inbound Support & Case Triage",
      DEFAULT_ESTIMATOR_INPUT,
      res,
    );
    const context = buildEstimatorContactContext(DEFAULT_ESTIMATOR_INPUT, res);

    for (const text of [summary, context]) {
      expect(text).not.toMatch(/2-week|4-week|fixed-scope|payback|quote|budget/i);
    }
    expect(summary).toContain("5,000 hrs/yr");
    expect(context).toContain("Workflow Savings Estimator");
  });
});
