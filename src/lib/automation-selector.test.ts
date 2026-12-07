import { describe, it, expect } from "vitest";
import {
  SCOPE_NOTICE_LINE,
  SELECTOR_PRESETS,
  SELECTOR_QUESTION_OPTIONS,
  buildSelectorContextSummary,
  decodeSelectorParams,
  encodeSelectorParams,
  evaluateAutomationArchitecture,
  isCompleteAnswers,
  type AutomationPatternId,
  type AutomationSelectorAnswers,
} from "./automation-selector";

function enumerateAll5832(): AutomationSelectorAnswers[] {
  const out: AutomationSelectorAnswers[] = [];
  for (const modality of SELECTOR_QUESTION_OPTIONS.modality) {
    for (const commitAtomic of SELECTOR_QUESTION_OPTIONS.commitAtomic) {
      for (const runSize of SELECTOR_QUESTION_OPTIONS.runSize) {
        for (const external of SELECTOR_QUESTION_OPTIONS.external) {
          for (const humanDecision of SELECTOR_QUESTION_OPTIONS.humanDecision) {
            for (const aiEntitlement of SELECTOR_QUESTION_OPTIONS.aiEntitlement) {
              for (const maintainer of SELECTOR_QUESTION_OPTIONS.maintainer) {
                for (const density of SELECTOR_QUESTION_OPTIONS.density) {
                  out.push({
                    modality,
                    commitAtomic,
                    runSize,
                    external,
                    humanDecision,
                    aiEntitlement,
                    maintainer,
                    density,
                  });
                }
              }
            }
          }
        }
      }
    }
  }
  return out;
}

const ALL_PATTERNS: readonly AutomationPatternId[] = [
  "flow-record-triggered",
  "flow-scheduled",
  "flow-approval",
  "flow-invocable-apex",
  "apex-queueable",
  "apex-batch",
  "ai-assisted",
  "middleware-out-of-scope",
];

describe("automation-selector v2 architecture invariants", () => {
  const allCombos = enumerateAll5832();

  it("enumerates all 5,832 valid combinations and covers every preset target", () => {
    expect(allCombos).toHaveLength(5832);
    expect(evaluateAutomationArchitecture(SELECTOR_PRESETS[0].answers).id).toBe(
      "flow-record-triggered",
    );
    expect(evaluateAutomationArchitecture(SELECTOR_PRESETS[1].answers).id).toBe(
      "flow-approval",
    );
    expect(evaluateAutomationArchitecture(SELECTOR_PRESETS[2].answers).id).toBe(
      "ai-assisted",
    );
    expect(evaluateAutomationArchitecture(SELECTOR_PRESETS[3].answers).id).toBe(
      "apex-batch",
    );
  });

  it("reaches all 8 buckets with zero dead buckets and none exceeding 50% of answer space", () => {
    const counts = Object.fromEntries(
      ALL_PATTERNS.map((id) => [id, 0]),
    ) as Record<AutomationPatternId, number>;

    for (const c of allCombos) {
      counts[evaluateAutomationArchitecture(c).id] += 1;
    }

    for (const id of ALL_PATTERNS) {
      expect(counts[id], `bucket ${id} must be reachable`).toBeGreaterThan(0);
      expect(
        counts[id] / allCombos.length,
        `bucket ${id} must stay <= 50%`,
      ).toBeLessThanOrEqual(0.5);
    }
  });

  it("makes every single question Q1-Q8 load-bearing across the 5,832 answer space", () => {
    function signature(a: AutomationSelectorAnswers): string {
      const r = evaluateAutomationArchitecture(a);
      return [
        r.id,
        r.stepWorkBucket ?? "",
        r.commitLane,
        r.externalModifier,
        r.approvalModifierLabel ?? "",
        r.entitlementGuidance,
        r.maintainerWarning ?? "",
        r.maintainerGuidance,
        r.densityGuidance,
        r.batchAtomicWarning ?? "",
      ].join("|");
    }

    const keys = Object.keys(
      SELECTOR_QUESTION_OPTIONS,
    ) as (keyof AutomationSelectorAnswers)[];
    const flipCounts = Object.fromEntries(keys.map((k) => [k, 0])) as Record<
      keyof AutomationSelectorAnswers,
      number
    >;

    for (const c of allCombos) {
      const baseSig = signature(c);
      for (const k of keys) {
        const opts = SELECTOR_QUESTION_OPTIONS[k] as readonly string[];
        const changed = opts.some((alt) => {
          if (alt === c[k]) return false;
          const next = { ...c, [k]: alt } as AutomationSelectorAnswers;
          return signature(next) !== baseSig;
        });
        if (changed) flipCounts[k] += 1;
      }
    }

    for (const k of keys) {
      expect(
        flipCounts[k],
        `question ${k} must have non-zero load-bearing impact`,
      ).toBeGreaterThan(0);
    }
  });

  it("B1 & Density invariants: human approval never routes to Apex; existing Apex trigger never adds a second Flow entry point", () => {
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (c.humanDecision !== "none") {
        expect(rec.id).not.toBe("apex-queueable");
        expect(rec.id).not.toBe("apex-batch");
        expect(rec.id).not.toBe("flow-invocable-apex");
      }
      if (c.density === "existing-apex-trigger") {
        expect(rec.id).not.toBe("flow-record-triggered");
        expect(rec.stepWorkBucket).not.toBe("flow-record-triggered");
      }
    }
  });

  it("B2, B3, B5, B6 & Copy invariants: licensing caveat on every bucket, zero denied-constraint bullets, zero banned strings or prices", () => {
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      expect(rec.scopeNotice).toBe(SCOPE_NOTICE_LINE);
      expect(rec.licensingCaveat.length).toBeGreaterThan(20);

      const fullText = [
        rec.title,
        rec.badge,
        rec.tagline,
        rec.summary,
        rec.commitLaneGuidance,
        rec.licensingCaveat,
        rec.densityGuidance,
        rec.maintainerWarning ?? "",
        rec.batchAtomicWarning ?? "",
        ...rec.whyThisFits.map((b) => b.text),
        ...rec.watchOuts,
      ].join(" ");

      // Never quote dollar figures / Agentforce prices
      expect(fullText).not.toContain("$");
      // Banned inaccurate phrases replaced per review table
      expect(fullText).not.toMatch(/zero Apex governor ceremony/i);
      expect(fullText).not.toMatch(/Database\.Savepoint prevent partial/i);
      expect(fullText).not.toMatch(/outbox controls/i);
      expect(fullText).not.toMatch(/Enterprise Scale/);
      expect(fullText).not.toMatch(/RAG inheritance/i);
      expect(fullText).not.toMatch(/recursive updates never fire cascade/i);

      // AI buckets must mention Agentforce SKU & entitlement (no numbers)
      if (rec.id === "ai-assisted" || rec.stepWorkBucket === "ai-assisted") {
        expect(rec.licensingCaveat.toLowerCase()).toMatch(
          /sku|entitlement|flex credits|per-conversation|per-user/,
        );
      }

      // Maintainer alert required whenever admin-only team gets Apex
      const hasApex =
        rec.id === "apex-queueable" ||
        rec.id === "apex-batch" ||
        rec.id === "flow-invocable-apex" ||
        rec.stepWorkBucket === "apex-queueable" ||
        rec.stepWorkBucket === "apex-batch" ||
        rec.stepWorkBucket === "flow-invocable-apex" ||
        rec.commitLane === "apex-savepoint";
      if (c.maintainer === "admins" && hasApex) {
        expect(rec.maintainerWarning).not.toBeNull();
      } else {
        expect(rec.maintainerWarning).toBeNull();
      }

      // Batch + atomic warning required
      if (
        (rec.id === "apex-batch" || rec.stepWorkBucket === "apex-batch") &&
        c.commitAtomic === "atomic-required"
      ) {
        expect(rec.batchAtomicWarning).not.toBeNull();
      }

      // B3: whyThisFits never asserts a constraint the prospect denied
      const whyText = rec.whyThisFits.map((b) => b.text).join(" ");
      if (c.runSize === "hundreds") {
        expect(whyText).not.toMatch(/thousands|tens-of-thousands/i);
      }
      if (c.humanDecision === "none") {
        expect(whyText).not.toMatch(/approval|human sign-off/i);
      }
      if (c.commitAtomic === "duplicates-tolerable") {
        expect(whyText).not.toMatch(/Database\.setSavepoint|Atomic requirement/i);
      }
      if (c.external === "none") {
        expect(whyText).not.toMatch(/Platform Event|API response|MuleSoft/i);
      }
    }
  });

  it("URL codec uses v=2, rejects unversioned legacy params, and never fabricates missing fields", () => {
    const sample = SELECTOR_PRESETS[2].answers;
    const qs = encodeSelectorParams(sample);
    expect(qs).toContain("v=2");
    expect(decodeSelectorParams(`?${qs}`)).toEqual(sample);

    // Unversioned legacy share links degrade cleanly to empty state
    expect(decodeSelectorParams("?u=1&d=1&v=high&i=multi&h=hitl")).toEqual({});

    // Partial v=2 preserves only supplied keys and reports unanswered in context summary
    const partial = decodeSelectorParams("?v=2&m=structured");
    expect(partial).toEqual({ modality: "structured" });
    expect(isCompleteAnswers(partial)).toBe(false);

    const summary = buildSelectorContextSummary(partial, null);
    expect(summary).toContain("modality=structured");
    expect(summary).toContain("commit=unanswered");
    expect(summary).toContain("human_decision=unanswered");
  });
});
