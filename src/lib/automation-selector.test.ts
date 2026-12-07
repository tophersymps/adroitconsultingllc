import { describe, it, expect } from "vitest";
import {
  SCOPE_NOTICE_LINE,
  SELECTOR_MODIFIER_QUESTION_KEYS,
  SELECTOR_PRESETS,
  SELECTOR_QUESTION_OPTIONS,
  buildSelectorContextSummary,
  decodeSelectorParams,
  encodeSelectorParams,
  evaluateAutomationArchitecture,
  isCompleteAnswers,
  type AutomationPatternId,
  type AutomationRecommendation,
  type AutomationSelectorAnswers,
} from "./automation-selector";

function enumerateAll5832(): AutomationSelectorAnswers[] {
  const out: AutomationSelectorAnswers[] = [];
  for (const modality of SELECTOR_QUESTION_OPTIONS.modality) {
    for (const commitSemantics of SELECTOR_QUESTION_OPTIONS.commitSemantics) {
      for (const runSize of SELECTOR_QUESTION_OPTIONS.runSize) {
        for (const external of SELECTOR_QUESTION_OPTIONS.external) {
          for (const humanDecision of SELECTOR_QUESTION_OPTIONS.humanDecision) {
            for (const aiEntitlement of SELECTOR_QUESTION_OPTIONS.aiEntitlement) {
              for (const maintainer of SELECTOR_QUESTION_OPTIONS.maintainer) {
                for (const density of SELECTOR_QUESTION_OPTIONS.density) {
                  out.push({
                    modality,
                    commitSemantics,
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
];

const ANSWER_KEYS = Object.keys(
  SELECTOR_QUESTION_OPTIONS,
) as (keyof AutomationSelectorAnswers)[];

/**
 * ROUTING signature: only fields that decide which pattern, entry point and
 * commit path a prospect is handed. Disclosure copy (caveats, guidance, why
 * bullets) is deliberately excluded so a copy edit can never be mistaken for a
 * routing change, and a routing change can never hide behind copy.
 */
function routingSignature(a: AutomationSelectorAnswers): string {
  const r = evaluateAutomationArchitecture(a);
  return [
    r.id,
    r.entryPoint,
    r.stepWorkBucket ?? "",
    r.commitLane,
    r.commitEngine,
    r.externalModifier,
    r.approvalModifier,
  ].join("|");
}

/** DISCLOSURE signature: every string the card prints as caveat or guidance. */
function disclosureSignature(a: AutomationSelectorAnswers): string {
  const r = evaluateAutomationArchitecture(a);
  return [
    r.badge,
    r.tagline,
    r.summary,
    r.entryPointLabel,
    r.entryPointDetail,
    r.stepWorkLabel ?? "",
    r.commitLaneLabel,
    r.commitLaneGuidance,
    r.commitEngineLabel,
    r.externalModifierLabel ?? "",
    r.approvalModifierLabel ?? "",
    r.licensingCaveat,
    r.maintainerWarning ?? "",
    r.maintainerGuidance,
    r.densityGuidance,
    r.batchTransactionWarning ?? "",
    r.aiGuidance ?? "",
  ].join("|");
}

/** Rows where some answer other than the commit answer routes into Apex. */

describe("automation-selector v2 architecture invariants", () => {
  const allCombos = enumerateAll5832();

  it("enumerates all 5,832 valid combinations and maps each preset to a distinct bucket", () => {
    expect(allCombos).toHaveLength(5832);
    const presetBuckets = SELECTOR_PRESETS.map(
      (p) => evaluateAutomationArchitecture(p.answers).id,
    );
    expect(presetBuckets).toEqual([
      "flow-record-triggered",
      "flow-approval",
      "ai-assisted",
      "apex-batch",
    ]);
    expect(new Set(presetBuckets).size).toBe(SELECTOR_PRESETS.length);
    for (const preset of SELECTOR_PRESETS) {
      expect(isCompleteAnswers(preset.answers), preset.id).toBe(true);
    }
  });

  it("keeps every bucket between 5% and 25% of the answer space", () => {
    const counts = Object.fromEntries(
      ALL_PATTERNS.map((id) => [id, 0]),
    ) as Record<AutomationPatternId, number>;

    for (const c of allCombos) {
      counts[evaluateAutomationArchitecture(c).id] += 1;
    }

    for (const id of ALL_PATTERNS) {
      const share = counts[id] / allCombos.length;
      expect(counts[id], `bucket ${id} must be reachable`).toBeGreaterThan(0);
      expect(share, `bucket ${id} must be >= 5%`).toBeGreaterThanOrEqual(0.05);
      expect(share, `bucket ${id} must be <= 25%`).toBeLessThanOrEqual(0.25);
    }
  });

  it("makes every question load-bearing on routing, and pins the modifier inputs", () => {
    const flipCounts = Object.fromEntries(ANSWER_KEYS.map((k) => [k, 0])) as Record<
      keyof AutomationSelectorAnswers,
      number
    >;

    for (const c of allCombos) {
      const base = routingSignature(c);
      for (const k of ANSWER_KEYS) {
        const opts = SELECTOR_QUESTION_OPTIONS[k] as readonly string[];
        const changed = opts.some((alt) => {
          if (alt === c[k]) return false;
          const next = { ...c, [k]: alt } as AutomationSelectorAnswers;
          return routingSignature(next) !== base;
        });
        if (changed) flipCounts[k] += 1;
      }
    }

    for (const k of ANSWER_KEYS) {
      expect(flipCounts[k], `question ${k} must be load-bearing`).toBeGreaterThan(0);
      const share = flipCounts[k] / allCombos.length;
      const isDeclaredModifier = (
        SELECTOR_MODIFIER_QUESTION_KEYS as readonly string[]
      ).includes(k);
      if (isDeclaredModifier) {
        expect(share, `${k} is declared a modifier input`).toBeLessThan(0.1);
      } else {
        expect(share, `${k} routes the recommendation`).toBeGreaterThanOrEqual(0.1);
      }
    }
  });

  it("keeps the maintainer answer a disclosure input that still changes what the card prints", () => {
    // Routing neutrality is deliberate (see SELECTOR_MODIFIER_QUESTION_KEYS),
    // so prove instead that the answer always changes the printed guidance and
    // therefore is not a dead question.
    let disclosureChanges = 0;
    for (const c of allCombos) {
      const flipped: AutomationSelectorAnswers = {
        ...c,
        maintainer: c.maintainer === "admins" ? "developers" : "admins",
      };
      if (disclosureSignature(flipped) !== disclosureSignature(c)) {
        disclosureChanges += 1;
      }
      // And the disclosure signature is not the routing signature: team-fit
      // text moves without pretending the pattern changed.
      expect(disclosureSignature(c)).not.toBe(routingSignature(c));
    }
    expect(disclosureChanges).toBe(allCombos.length);
  });

  it("BL-1: an all-or-nothing commit answer never requires Apex by itself", () => {
    const APEX_NATIVE_BUCKETS: readonly AutomationPatternId[] = [
      "apex-batch",
      "apex-queueable",
      "flow-invocable-apex",
    ];
    let allOrNothingRows = 0;

    for (const c of allCombos) {
      if (c.commitSemantics !== "all-or-nothing") continue;
      allOrNothingRows += 1;
      const rec = evaluateAutomationArchitecture(c);

      // The commit answer alone keeps the commit declarative.
      expect(rec.commitLane).toBe("declarative-single-transaction");
      // It never sells Apex as the way to get atomicity.
      expect(rec.commitLaneGuidance).not.toMatch(/requires? (an )?Apex/i);
      expect(rec.commitLaneLabel).not.toMatch(/Apex/i);
      expect(rec.commitLaneGuidance).toMatch(/all-or-nothing by default|all-or-nothing/i);

      // A fully declarative context must not prescribe Apex at all.
      const declarativeContext =
        c.modality === "structured" &&
        c.runSize === "hundreds" &&
        c.external === "none" &&
        c.humanDecision === "none" &&
        c.density !== "existing-apex-trigger";
      if (declarativeContext) {
        expect(rec.prescribesApex, JSON.stringify(c)).toBe(false);
      }

      // When Apex is prescribed, some other answer is why.
      if (rec.prescribesApex) {
        const apexFromBucket =
          APEX_NATIVE_BUCKETS.includes(rec.id) ||
          (rec.stepWorkBucket !== null && APEX_NATIVE_BUCKETS.includes(rec.stepWorkBucket));
        expect(
          apexFromBucket || c.density === "existing-apex-trigger",
          `Apex must come from another answer: ${JSON.stringify(c)}`,
        ).toBe(true);
      }
    }
    expect(allOrNothingRows).toBe(2916);

    // The partial-success branch is the only commit answer that adds Apex.
    for (const c of allCombos) {
      if (c.commitSemantics !== "partial-success-and-retry") continue;
      const rec = evaluateAutomationArchitecture(c);
      expect(rec.commitLane).toBe("apex-partial-success");
      expect(rec.prescribesApex).toBe(true);
      expect(rec.commitLaneGuidance).toMatch(/Database\.insert\(records, false\)/);
    }
  });

  it("H-1/M-2: an existing Apex trigger handler never gets a competing record-triggered entry point", () => {
    let densityRows = 0;
    for (const c of allCombos) {
      if (c.density !== "existing-apex-trigger") continue;
      densityRows += 1;
      const rec = evaluateAutomationArchitecture(c);
      expect(rec.id, "existing trigger must not route to a new record-triggered flow").not.toBe(
        "flow-record-triggered",
      );
      expect(rec.stepWorkBucket).not.toBe("flow-record-triggered");
      expect(
        ["extends-existing-handler", "invoked-by-existing-handler", "no-record-triggered-entry-point"],
        `entry point statement for ${JSON.stringify(c)}`,
      ).toContain(rec.entryPoint);
    }
    expect(densityRows).toBe(1944);

    // And the reverse: a clean or flows-only object is never described as
    // extending or invoking an entry point that does not exist.
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (c.density === "flows-only") {
        expect(rec.entryPoint).not.toBe("new-entry-point");
      }
      if (c.density === "none") {
        expect(
          ["new-entry-point", "no-record-triggered-entry-point"],
          `entry point statement for a clean object: ${JSON.stringify(c)}`,
        ).toContain(rec.entryPoint);
      }
    }
  });

  it("H-2: middleware is a boundary modifier and never removes the approval layer", () => {
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);

      if (c.external === "multi-system-owns-process") {
        expect(rec.externalModifier).toBe("middleware-boundary");
        expect(rec.externalModifierLabel).toMatch(/External ID/);
        expect(rec.externalModifierLabel).toMatch(/Platform Event/);
        expect(rec.externalModifierLabel).toMatch(/record lock/);
      }

      if (c.humanDecision !== "none") {
        expect(rec.approvalModifier).not.toBe("none");
        expect(rec.approvalModifierLabel).not.toBeNull();
        // Approval survives the boundary answer.
        if (c.external === "multi-system-owns-process") {
          expect(rec.approvalModifierLabel).toMatch(/Approval layer/);
        }
        expect(rec.approvalModifier).toBe(
          c.humanDecision === "multi-stage" ? "multi-stage" : "single-approver",
        );
      } else {
        expect(rec.approvalModifier).toBe("none");
        expect(rec.approvalModifierLabel).toBeNull();
      }
    }
  });

  it("H-3: no AI entitlement never returns the AI lane and never demands the SKU", () => {
    let noEntitlementRows = 0;
    let aiLaneRows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.id === "ai-assisted" || rec.stepWorkBucket === "ai-assisted") {
        aiLaneRows += 1;
        expect(c.aiEntitlement, "AI lane requires an entitlement").not.toBe("no");
        expect(rec.licensingCaveat).toMatch(/Agentforce/);
      }
      if (c.aiEntitlement === "no") {
        noEntitlementRows += 1;
        expect(rec.id).not.toBe("ai-assisted");
        expect(rec.stepWorkBucket).not.toBe("ai-assisted");
        expect(rec.licensingCaveat).not.toMatch(/requires an Agentforce|SKU entitlement/i);
        if (c.modality !== "structured") {
          expect(rec.licensingCaveat).toMatch(/No Agentforce SKU is required/i);
          expect(rec.licensingCaveat).toMatch(/upgrade path/i);
          expect(rec.aiGuidance).toMatch(/deterministic/i);
        }
      }
    }
    expect(noEntitlementRows).toBe(1944);
    expect(aiLaneRows).toBeGreaterThan(0);
    // A human gate plus deterministic extraction keeps the approval layer.
    const noAiGated = allCombos.filter(
      (c) =>
        c.aiEntitlement === "no" &&
        c.humanDecision === "multi-stage" &&
        (c as AutomationSelectorAnswers).modality === "structured",
    );
    for (const c of noAiGated) {
      expect(evaluateAutomationArchitecture(c).id).toBe("flow-approval");
    }
  });

  it("M-1: approval step work is executable inside an approval step", () => {
    let approvalRows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.stepWorkBucket !== null) {
        approvalRows += 1;
        expect(
          [
            "flow-record-triggered",
            "flow-invocable-apex",
            "apex-queueable",
            "apex-batch",
            "ai-assisted",
          ],
          "an approval step runs an autolaunched or screen flow, never a scheduled flow",
        ).toContain(rec.stepWorkBucket);
        expect(rec.stepWorkLabel).not.toMatch(/Scheduled Flow/);
      }
    }
    expect(approvalRows).toBeGreaterThan(0);
  });

  it("M-5: the AI lane names a committer and the badge agrees with the commit path", () => {
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.id !== "ai-assisted") continue;
      expect(rec.commitEngineLabel.length).toBeGreaterThan(10);
      // Badge and commit path cannot disagree.
      if (rec.prescribesApex) {
        expect(rec.badge).toMatch(/Apex commit/);
        expect(rec.badge).not.toMatch(/Flow commit/);
      } else {
        expect(rec.badge).toMatch(/Flow commit/);
        expect(rec.badge).not.toMatch(/Apex commit/);
      }
      // The badge never claims a declarative commit when the lane is Apex.
      if (rec.commitLane === "apex-partial-success") {
        expect(rec.prescribesApex).toBe(true);
      }
    }
  });

  it("L-1/L-3: licence caveats name Enterprise and above, and copy carries no denied constraint", () => {
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      expect(rec.scopeNotice).toBe(SCOPE_NOTICE_LINE);
      expect(rec.licensingCaveat.length).toBeGreaterThan(20);
      expect(rec.licensingCaveat).toMatch(/Enterprise Edition and above/);
      if (rec.approvalModifier !== "none") {
        expect(rec.licensingCaveat).toMatch(/Flow Approval Processes/);
        expect(rec.licensingCaveat).toMatch(/Enterprise Edition and above/);
      }
      // Queueable "chaining" was unreachable; it must not be sold as rationale.
      expect(rec.summary).not.toMatch(/transaction control with chaining/i);

      const fullText = [
        rec.title,
        rec.badge,
        rec.tagline,
        rec.summary,
        rec.entryPointLabel,
        rec.entryPointDetail,
        rec.stepWorkLabel ?? "",
        rec.commitLaneGuidance,
        rec.commitEngineLabel,
        rec.externalModifierLabel ?? "",
        rec.approvalModifierLabel ?? "",
        rec.licensingCaveat,
        rec.densityGuidance,
        rec.maintainerWarning ?? "",
        rec.maintainerGuidance,
        rec.batchTransactionWarning ?? "",
        rec.aiGuidance ?? "",
        ...rec.whyThisFits.map((b) => b.text),
        ...rec.watchOuts,
      ].join(" ");

      // Never quote dollar figures.
      expect(fullText).not.toContain("$");
      // House copy standard: no em-dashes in anything the card prints.
      expect(fullText).not.toContain("\u2014");
      // Inaccurate stock phrases retired by review rounds 1 and 2.
      expect(fullText).not.toMatch(/zero Apex governor ceremony/i);
      expect(fullText).not.toMatch(/savepoint[^.]*makes? (one transaction )?all-or-nothing/i);
      expect(fullText).not.toMatch(/outbox controls/i);
      expect(fullText).not.toMatch(/Enterprise Scale/);
      expect(fullText).not.toMatch(/RAG inheritance/i);
      expect(fullText).not.toMatch(/recursive updates never fire cascade/i);

      // Maintainer alert required whenever an admin-only team gets Apex.
      if (c.maintainer === "admins" && rec.prescribesApex) {
        expect(rec.maintainerWarning).not.toBeNull();
      } else {
        expect(rec.maintainerWarning).toBeNull();
      }

      // A batch commit path always carries the chunk warning.
      if (rec.commitEngine === "apex-batch") {
        expect(rec.batchTransactionWarning).not.toBeNull();
      } else {
        expect(rec.batchTransactionWarning).toBeNull();
      }

      // B3: whyThisFits never asserts a constraint the prospect denied.
      const whyText = rec.whyThisFits.map((b) => b.text).join(" ");
      if (c.runSize === "hundreds") {
        expect(whyText).not.toMatch(/thousands|tens of thousands/i);
      }
      if (c.humanDecision === "none") {
        expect(whyText).not.toMatch(/approval|sign-off/i);
      }
      if (c.commitSemantics === "all-or-nothing") {
        expect(whyText).not.toMatch(/Database\.insert\(records, false\)/);
      }
      if (c.external === "none") {
        expect(whyText).not.toMatch(/Platform Event|API response|middleware/i);
      }
      if (c.aiEntitlement === "no") {
        expect(whyText).not.toMatch(/model in the proposal stage/);
      }
    }
  });

  it("URL codec uses v=2, rejects unversioned legacy params, and never fabricates missing fields", () => {
    for (const preset of SELECTOR_PRESETS) {
      const qs = encodeSelectorParams(preset.answers);
      expect(qs).toContain("v=2");
      expect(decodeSelectorParams(`?${qs}`)).toEqual(preset.answers);
    }

    // Unversioned legacy share links degrade cleanly to empty state.
    expect(decodeSelectorParams("?u=1&d=1&v=high&i=multi&h=hitl")).toEqual({});

    // Partial v=2 preserves only supplied keys and reports unanswered.
    const partial = decodeSelectorParams("?v=2&m=structured");
    expect(partial).toEqual({ modality: "structured" });
    expect(isCompleteAnswers(partial)).toBe(false);

    const summary = buildSelectorContextSummary(partial, null);
    expect(summary).toContain("modality=structured");
    expect(summary).toContain("commit=unanswered");
    expect(summary).toContain("human_decision=unanswered");
  });

  it("context summary names the routed pattern, step work and entry point for the contact handoff", () => {
    const answers = SELECTOR_PRESETS[1].answers;
    const rec: AutomationRecommendation = evaluateAutomationArchitecture(answers);
    const summary = buildSelectorContextSummary(answers, rec);
    expect(summary).toContain("Flow Approval Processes");
    expect(summary).toContain(`Entry point: ${rec.entryPointLabel}`);
    expect(summary).toContain("step work:");
    // The approval step work is an autolaunched flow, never a scheduled flow.
    expect(rec.stepWorkLabel).toMatch(/autolaunched/i);
    expect(summary.toLowerCase()).toContain("autolaunched");
  });
});
