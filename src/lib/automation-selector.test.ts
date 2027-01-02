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
import { posts } from "@/data/posts";
import {
  topicByKey,
  topicPath,
  topicPostCount,
} from "@/lib/field-notes-topics";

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
 * R3.7: the round-3.6 guards matched exact retired strings, so a rephrase could
 * walk past them ("batch doesn't support savepoints", "the platform re-queues
 * the chunk"). These are pattern families instead: any sentence that says a
 * savepoint is unavailable, or that a failed chunk is retried automatically,
 * fails the guard no matter how it is worded. The real boundaries stay legal
 * copy: a savepoint inside a chunk cannot span chunks, cannot undo a committed
 * chunk, and cannot be set before a callout in the same chunk.
 */
const SAVEPOINT_UNAVAILABLE: readonly RegExp[] = [
  /savepoints?[^.]{0,80}(not|un)(available|supported|allowed|permitted)/i,
  /(no|without) savepoint support/i,
  /(does not|doesn't|do not|cannot|can't) support savepoints?/i,
  /savepoints? (are|is) (unavailable|disallowed|forbidden)/i,
];

/**
 * R3.7: the same family treatment for the batch-retry claim. A chunk that fails
 * on an unhandled error is not queued for retry; the platform re-runs execute()
 * scopes only after a maintenance interruption, and that replay is why callouts
 * must be idempotent. A retry sentence is therefore only legal when it DENIES
 * the retry, so the guard scans sentences rather than matching whole strings:
 * "no automatic retry of a failed chunk" and "not an automatic retry" pass; "the
 * platform re-queues the chunk" or "auto retries" fail.
 */
const RETRY_CLAIM =
  /automatic(ally)? (retr(y|ies|ied)|re-?queue)|retr(y|ies|ied) (the|that|its) (failed )?chunk|re-?(queue|enqueue)s? the (failed )?chunk|chunk retry|retry unit/gi;
/** A negation that sits immediately before the claim, not anywhere in the sentence. */
const RETRY_LOCAL_NEGATION =
  /(?:^|\b)(?:no|not|never|cannot|can't|isn't|does not|doesn't|without|nor)\s+(?:an?\s+|the\s+|a\s+)?$/i;

function expectNoAutoRetryClaim(text: string, label: string): void {
  for (const match of text.matchAll(RETRY_CLAIM)) {
    const index = match.index ?? 0;
    // 60 characters of lead-in: enough for "and there is no " or "boundary, not an ".
    const lead = text.slice(Math.max(0, index - 60), index);
    expect(
      lead,
      `auto-retry claim (${label}): ${match[0]}`,
    ).toMatch(RETRY_LOCAL_NEGATION);
  }
}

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

  it("keeps every bucket between 5% and 30% of the coverage space", () => {
    // The upper bound was 25% until round 3.5. It was widened to 30%
    // deliberately: `apex-batch` is the only correct home for a 10k+ record run
    // that also waits on an external response (a Queueable is a single async
    // transaction and cannot hold that run), which is worth ~396 more rows.
    // Distorting the route to feed the old ceiling would re-introduce F1.
    const MAX_BUCKET_SHARE = 0.3;
    const MIN_BUCKET_SHARE = 0.05;
    const counts = Object.fromEntries(
      ALL_PATTERNS.map((id) => [id, 0]),
    ) as Record<AutomationPatternId, number>;

    for (const c of allCombos) {
      counts[evaluateAutomationArchitecture(c).id] += 1;
    }

    for (const id of ALL_PATTERNS) {
      const share = counts[id] / allCombos.length;
      expect(counts[id], `bucket ${id} must be reachable`).toBeGreaterThan(0);
      expect(share, `bucket ${id} must be >= ${MIN_BUCKET_SHARE * 100}%`).toBeGreaterThanOrEqual(
        MIN_BUCKET_SHARE,
      );
      expect(share, `bucket ${id} must be <= ${MAX_BUCKET_SHARE * 100}%`).toBeLessThanOrEqual(
        MAX_BUCKET_SHARE,
      );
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
      const isDeclaredModifier = (
        SELECTOR_MODIFIER_QUESTION_KEYS as readonly string[]
      ).includes(k);
      if (isDeclaredModifier) {
        // F3: the card tells the prospect this question shapes the guidance "not
        // the routed pattern", so zero flips is the only honest tolerance.
        expect(flipCounts[k], `${k} is disclosure-only and must not route`).toBe(0);
      } else {
        expect(flipCounts[k], `question ${k} must be load-bearing`).toBeGreaterThan(0);
        const share = flipCounts[k] / allCombos.length;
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

      // F3: the admin alternative is a modifier line on the routed pattern, so
      // an admin-only team keeps Apex Queueable and reads the declarative option.
      const rec = evaluateAutomationArchitecture(c);
      if (rec.id === "apex-queueable" && c.maintainer === "admins") {
        expect(rec.maintainerGuidance).toMatch(
          /An admin-only team can keep this declarative with a record-triggered flow Run Asynchronously path, at the cost of retry control\./,
        );
        expect(rec.maintainerWarning).not.toBeNull();
      } else {
        expect(rec.maintainerGuidance).not.toMatch(/at the cost of retry control/);
      }
    }
    expect(disclosureChanges).toBe(allCombos.length);
  });

  it("F1: a 10k+ run with an external callout is Apex Batch, never a Queueable", () => {
    // A Queueable is one async transaction (<=10,000 DML rows, 120s cumulative,
    // no savepoints), so it cannot hold a tens-of-thousands-per-run job even when
    // that job also waits on an external response.
    let calloutRunRows = 0;
    let batchCalloutRows = 0;
    for (const c of allCombos) {
      if (c.runSize !== "tens-of-thousands-plus" || c.external !== "needs-response") {
        continue;
      }
      calloutRunRows += 1;
      const rec = evaluateAutomationArchitecture(c);
      expect(rec.id, `10k+ callout run must not be Queueable: ${JSON.stringify(c)}`).not.toBe(
        "apex-queueable",
      );
      expect(rec.commitEngine).not.toBe("apex-queueable");

      if (rec.id === "apex-batch") {
        batchCalloutRows += 1;
        expect(rec.commitEngine).toBe("apex-batch");
        expect(rec.batchTransactionWarning).not.toBeNull();
        expect(rec.externalModifier).toBe("batch-chunk-callout");
        expect(rec.externalModifierLabel).toMatch(/batch chunk/);
        expect(rec.externalModifierLabel).toMatch(/chunk is the transaction and failure boundary/);
        expect(
          rec.watchOuts.some((w) => /Callouts are allowed inside a batch chunk/.test(w)),
        ).toBe(true);
      }

      // The approval variant keeps the approval card, and its step work is batch.
      if (rec.id === "flow-approval") {
        expect(rec.stepWorkBucket).toBe("apex-batch");
        expect(
          rec.watchOuts.some((w) => /Callouts are allowed inside a batch chunk/.test(w)),
        ).toBe(true);
      }
    }
    expect(calloutRunRows).toBe(486);
    expect(batchCalloutRows).toBe(396);

    // Nothing at that volume reaches Queueable by any other answer combination.
    for (const c of allCombos) {
      if (c.runSize !== "tens-of-thousands-plus") continue;
      expect(evaluateAutomationArchitecture(c).id).not.toBe("apex-queueable");
    }

    // The callout watch-out is scoped: a batch run with no external boundary
    // must not be told about callouts.
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.id !== "apex-batch" || c.external === "needs-response") continue;
      expect(rec.watchOuts.some((w) => /Callouts are allowed inside a batch chunk/.test(w))).toBe(
        false,
      );
    }
  });

  it("F2: the no-entitlement fallback describes deterministic extraction, not structured fields", () => {
    let fallbackRows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.id !== "flow-record-triggered" || c.modality === "structured") continue;
      fallbackRows += 1;
      // The fallback is only reachable without an entitlement; the card copy
      // depends on that coupling, so pin it.
      expect(c.aiEntitlement).toBe("no");
      expect(rec.summary).not.toMatch(/Structured CRM fields/);
      expect(rec.summary).toMatch(/deterministic/);
      expect(rec.tagline).not.toMatch(/Structured/i);
      expect(rec.aiGuidance).toMatch(/requests, messages and documents/);
    }
    expect(fallbackRows).toBeGreaterThan(0);
  });

  it("F4: an approval modifier on a non-approval bucket names the launching surface", () => {
    let modifierRows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.approvalModifier === "none") {
        expect(rec.approvalModifierLabel).toBeNull();
        continue;
      }
      expect(rec.approvalModifierLabel).toMatch(/Approval layer/);
      if (rec.id === "flow-approval") {
        // The approval IS the entry point here; no placement line needed.
        expect(rec.approvalModifierLabel).not.toMatch(/Approval placement/);
      } else {
        modifierRows += 1;
        expect(rec.approvalModifierLabel).toMatch(/Approval placement/);
        expect(rec.approvalModifierLabel).toMatch(/adds no record-triggered entry point/);
      }
    }
    // Round 3 recomputed 2,808 approval rows outside the flow-approval bucket.
    expect(modifierRows).toBe(2808);
  });

  it("F6: the existing-handler entry point does not assert an undocumented interview path", () => {
    let rows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.entryPoint !== "invoked-by-existing-handler") continue;
      rows += 1;
      expect(rec.entryPointDetail).toMatch(/autolaunched flow or an invocable action/);
      // Round 3.6: a classic Approval.ProcessSubmitRequest is NOT the handoff for
      // a Flow Approval Process — the autolaunched approval flow is launched
      // directly. The old assertion banned the phrase "flow interview" because
      // it was being asserted as an undocumented path; the phrase now appears
      // only inside the parenthetical naming the sanctioned launch surfaces, so
      // the guard moved to the claim itself.
      expect(rec.entryPointDetail).toMatch(/launches the autolaunched approval flow directly/);
      expect(rec.entryPointDetail).toMatch(/not a classic submit-for-approval call/);
      expect(rec.entryPointDetail).not.toMatch(/fallback handoff is a submit-for-approval/);
    }
    expect(rows).toBeGreaterThan(0);
  });

  it("F7: a scheduled flow on a flows-only object is a Schedule-Triggered Flow, not a scheduled path", () => {
    let rows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.id !== "flow-scheduled" || c.density !== "flows-only") continue;
      rows += 1;
      expect(rec.title).toBe("Schedule-Triggered Flow");
      expect(rec.entryPoint).toBe("no-record-triggered-entry-point");
      expect(rec.entryPointLabel).toBe("No record-triggered entry point added");
      expect(rec.summary).toMatch(/Schedule-Triggered Flow/);
      // Round 3.6: a Scheduled Path fires offset from a specific record event and
      // cannot sweep existing records, so the cadence sweep is a Schedule-
      // Triggered Flow, which adds no record-triggered entry point on save.
      expect(rec.entryPointDetail).toMatch(/belongs in a Schedule-Triggered Flow/);
      expect(rec.entryPointDetail).toMatch(/adds no record-triggered entry point on save/);
      expect(rec.entryPointDetail).toMatch(
        /Scheduled Path is only for work offset from a specific record event/,
      );
      expect(rec.entryPointDetail).not.toMatch(/scheduled path on the existing flow/i);
      expect(rec.entryPointDetail).not.toMatch(/not a second scheduled flow/i);
    }
    expect(rows).toBeGreaterThan(0);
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
        // F5: a record lock cannot span a cross-system process; the contract
        // names a status/lock field (or an approval Lock Record step) instead.
        expect(rec.externalModifierLabel).toMatch(/status or lock field/);
        expect(rec.externalModifierLabel).toMatch(/Lock Record/);
        expect(rec.externalModifierLabel).not.toMatch(/record lock while/i);
        // The delivery caveat belongs on this branch as well as notify-only.
        expect(rec.licensingCaveat).toMatch(/CDC and Platform Event delivery/);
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
      // F2: the modality answer is a denied-constraint axis too. A card for
      // unstructured or conversational input must never open with structured
      // CRM fields, in the summary or anywhere else it prints.
      if (c.modality !== "structured") {
        expect(fullText).not.toMatch(/Structured CRM fields/);
      }
    }
  });

  it("R3.6: no card states a platform capability the release does not have", () => {
    let flowAsyncRows = 0;
    let flowAsyncBatchStepRows = 0;
    let batchRows = 0;
    let batchCalloutRows = 0;
    let scheduledMechanismRows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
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

      // 1. Run Asynchronously is an after-save record-triggered property, so no
      // flow-approval card may prescribe it. (The sanctioned line NAMES it to say
      // it is unavailable, so the guard is on the prescription, not the token.)
      if (rec.id === "flow-approval") {
        expect(fullText, `flow-approval must not prescribe Run Asynchronously: ${JSON.stringify(c)}`)
          .not.toMatch(/Run Asynchronously path/);
        expect(fullText).not.toMatch(/runs on the flow's Run Asynchronously/);
        if (rec.externalModifier !== "none") {
          // Only the approval-step autolaunched flow can run the callout.
          if (rec.externalModifier === "flow-async-path") {
            flowAsyncRows += 1;
            expect(rec.externalModifierLabel).toMatch(/autolaunched flow/);
            // Round 3.7 (S4): the modifier now names both transaction scopes
            // instead of asserting the step always runs in its own, and it says
            // "calls out from its own step" rather than "calls out directly" (a
            // callout cannot follow uncommitted DML in the same transaction).
            expect(rec.externalModifierLabel).toMatch(
              /Run Asynchronously is not (available on|a property of) an autolaunched flow/,
            );
            expect(rec.externalModifierLabel).toMatch(
              /a background step runs in its own transaction when it runs asynchronously/,
            );
            expect(rec.externalModifierLabel).toMatch(/calls out from its own step/);
            expect(rec.externalModifierLabel).not.toMatch(/calls out directly/);
            // The offload named must match the step's own work bucket: a 10k+
            // approval run enqueues a Batch job, not a Queueable.
            if (rec.stepWorkBucket === "apex-batch") {
              flowAsyncBatchStepRows += 1;
              expect(rec.externalModifierLabel).toMatch(/enqueues a Batch job/);
              expect(rec.externalModifierLabel).not.toMatch(/enqueues a Queueable/);
            } else {
              expect(rec.externalModifierLabel).toMatch(/enqueues a Queueable/);
              expect(rec.externalModifierLabel).not.toMatch(/enqueues a Batch job/);
            }
          }
        } else {
          expect(fullText).not.toMatch(/Run Asynchronously is not available/);
        }
      }

      // 2. Database.setSavepoint IS available inside each execute() chunk. R3.7
      // guards the claim by pattern FAMILY, not one retired string, so a rephrase
      // ("batch doesn't support savepoints", "no savepoint support") fails too.
      // Batch rows may state the real boundaries (a savepoint cannot span chunks
      // or precede a callout in the same chunk); they may never say the statement
      // is unavailable.
      expect(fullText, `savepoint claim: ${JSON.stringify(c)}`).not.toContain(
        "setSavepoint is not available",
      );
      for (const re of SAVEPOINT_UNAVAILABLE) {
        expect(
          fullText,
          `savepoint availability claim (${re}): ${JSON.stringify(c)}`,
        ).not.toMatch(re);
      }

      // 3. Batch Apex does not automatically retry a failed chunk. R3.7 pattern
      // families again: "the platform re-queues the chunk" and "auto retries"
      // have to fail the guard, not only the two retired strings. Only a sentence
      // that denies the retry is legal.
      expect(fullText, `batch retry claim: ${JSON.stringify(c)}`).not.toContain(
        "retries with its chunk",
      );
      expect(fullText).not.toContain("replays with that chunk");
      expectNoAutoRetryClaim(fullText, JSON.stringify(c));
      if (rec.id === "apex-batch" || rec.commitEngine === "apex-batch") {
        batchRows += 1;
        if (rec.commitLane === "apex-partial-success") {
          expect(rec.batchTransactionWarning).toMatch(/savepoint/i);
          expect(rec.batchTransactionWarning).toMatch(/chunk as the atomic unit/);
        }
      }

      // 3b. The batch chunk modifier states the no-retry boundary positively, so
      // deleting the sentence is a failure rather than a silent omission. Scoped
      // by the MODIFIER, not the commit engine: an approval row with batch step
      // work carries the approval-step modifier, not the chunk one.
      if (rec.externalModifier === "batch-chunk-callout") {
        batchCalloutRows += 1;
        expect(rec.commitEngine).toBe("apex-batch");
        expect(rec.externalModifierLabel).toMatch(/no automatic retry of a failed chunk/);
        expect(rec.externalModifierLabel).toMatch(/replay the failed records/);
      }

      // 5b. A record save cannot invoke an agent topic.
      expect(fullText, `agent topic claim: ${JSON.stringify(c)}`).not.toContain(
        "record-triggered agent topic",
      );

      // 6. R3.7: the scheduled mechanism belongs to the scheduled card alone.
      // flow-approval may DENY it ("it cannot run a scheduled flow"); no other
      // card may name a Scheduled Path or a Schedule-Triggered Flow at all, so a
      // future copy edit cannot quietly re-advertise one on the wrong pattern.
      if (rec.id !== "flow-scheduled") {
        expect(
          fullText,
          `Scheduled Path on a non-scheduled card: ${JSON.stringify(c)}`,
        ).not.toMatch(/Scheduled Path/i);
        expect(
          fullText,
          `Schedule-Triggered Flow on a non-scheduled card: ${JSON.stringify(c)}`,
        ).not.toMatch(/Schedule-Triggered Flow/i);
      } else {
        scheduledMechanismRows += 1;
      }
    }
    expect(flowAsyncRows).toBe(270);
    expect(flowAsyncBatchStepRows).toBe(90);
    expect(batchRows).toBeGreaterThan(0);
    expect(batchCalloutRows).toBe(396);
    expect(scheduledMechanismRows).toBe(360);
  });

  it("R3.7 S1: every flow-scheduled card prescribes a Schedule-Triggered Flow, never a Scheduled Path", () => {
    // Round 3.6 corrected resolveEntryPointDetail alone, so the card argued with
    // itself on 180 of its 360 rows and still named "Scheduled Flow or Scheduled
    // Path" on all of them. This guards the prescription across the whole card.
    // The token "Scheduled Path" is allowed in entryPointDetail, which names it
    // in order to deny it for a cadence sweep.
    let rows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.id !== "flow-scheduled") continue;
      rows += 1;
      expect(rec.title).toMatch(/Schedule-Triggered Flow/);
      expect(rec.title).not.toMatch(/Scheduled Path/);
      expect(rec.summary).not.toMatch(/scheduled path/i);
      expect(rec.entryPointLabel).not.toMatch(/Extends the existing entry point/);
      expect(rec.entryPointLabel).toMatch(/No record-triggered entry point added/);
      expect(rec.densityGuidance).not.toMatch(/Extend the existing flow/);
      expect(rec.whyThisFits.some((w) => /extended rather than duplicated/.test(w.text))).toBe(false);
      expect(rec.commitEngineLabel).not.toMatch(/Record-triggered Flow DML/);

      // The prescription, stated positively, so a silent rephrase cannot pass.
      expect(rec.title).toBe("Schedule-Triggered Flow");
      if (rec.commitEngine === "flow-dml") {
        expect(rec.commitEngineLabel).toBe(
          "Schedule-Triggered Flow DML (no Apex in the commit path)",
        );
      }
      // Whole-card scan, every printed string except the entry-point detail that
      // names the Scheduled Path only to deny it. Without this, a future edit to
      // the tagline, badge, watch-out or licensing line could re-advertise a
      // Scheduled Path without touching any of the fields checked above.
      const printed = [
        rec.title,
        rec.badge,
        rec.tagline,
        rec.summary,
        rec.entryPointLabel,
        rec.stepWorkLabel ?? "",
        rec.commitLaneLabel,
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
      expect(
        printed,
        `Scheduled Path prescribed outside the denial: ${JSON.stringify(c)}`,
      ).not.toMatch(/Scheduled Path/i);
      if (c.density === "flows-only") {
        expect(rec.densityGuidance).toMatch(
          /a cadence sweep belongs in a Schedule-Triggered Flow/i,
        );
        expect(rec.whyThisFits.map((b) => b.text).join(" ")).toMatch(
          /Existing record-triggered flows are left untouched; the sweep runs on its own schedule\./,
        );
        // The detail keeps naming the Scheduled Path in order to deny it.
        expect(rec.entryPointDetail).toMatch(/A Scheduled Path is only for work offset/);
      }
    }
    expect(rows).toBe(360);
  });

  it("R3.7 S2: a batch commit engine never also claims the commit needs no rollback handling", () => {
    let batchRows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.commitEngine !== "apex-batch") continue;
      batchRows += 1;
      const whyText = rec.whyThisFits.map((b) => b.text).join(" ");
      expect(whyText).not.toMatch(/All-or-nothing is the default transaction behaviour/);
      expect(rec.batchTransactionWarning).not.toBeNull();
    }
    expect(batchRows).toBe(1944);

    // The suppression is scoped: every genuinely single-transaction
    // all-or-nothing row still prints the reasoning.
    let declarativeRows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);
      if (rec.commitEngine === "apex-batch" || c.commitSemantics !== "all-or-nothing") continue;
      declarativeRows += 1;
      expect(rec.whyThisFits.map((b) => b.text).join(" ")).toMatch(
        /All-or-nothing is the default transaction behaviour/,
      );
    }
    expect(declarativeRows).toBe(1944);
  });

  it("R3.7 S3-S8: step work, savepoint, licence and launch-surface copy states the mechanism", () => {
    let batchStepRows = 0;
    let partialRows = 0;
    let approvalLicenceRows = 0;
    let invokedRows = 0;
    for (const c of allCombos) {
      const rec = evaluateAutomationArchitecture(c);

      // S3: "(single transaction)" beside "enqueues a Batch job" reads as the
      // batch committing in one transaction, which the card's warning denies.
      if (rec.stepWorkBucket === "apex-batch") {
        batchStepRows += 1;
        expect(rec.stepWorkLabel).not.toMatch(/single transaction|Apex partial-commit/);
      }

      // S5: a savepoint set BEFORE the partial insert rolls the good rows back
      // with everything else, so the sentence has to say "after".
      if (rec.commitLane === "apex-partial-success") {
        partialRows += 1;
        expect(rec.commitLaneGuidance).toMatch(/savepoint set after that insert/);
        expect(rec.commitLaneGuidance).not.toMatch(/savepoint plus rollback/);
      }

      // S6: the licence line closes the orchestration add-on question.
      if (rec.approvalModifier !== "none") {
        approvalLicenceRows += 1;
        expect(rec.licensingCaveat).toMatch(
          /do not consume automation credits or orchestration runs/,
        );
      }

      // S8: name the documented launch surfaces, not runtime jargon.
      if (rec.entryPoint === "invoked-by-existing-handler") {
        invokedRows += 1;
        expect(rec.entryPointDetail).toMatch(
          /the Request an Approval action, Apex, REST API, or a custom button\/link/,
        );
        expect(rec.entryPointDetail).not.toMatch(/a flow interview or an invocable action/);
      }
    }
    expect(batchStepRows).toBe(360);
    expect(partialRows).toBe(2916);
    expect(approvalLicenceRows).toBe(3888);
    expect(invokedRows).toBe(1152);
  });

  it("links each outcome to its Field Notes topic route, never the legacy ?category= filter", () => {
    // Every recommendation resolves to one of the two selector categories.
    const hrefs = new Set<string>();
    for (const answers of enumerateAll5832()) {
      hrefs.add(evaluateAutomationArchitecture(answers).fieldNotesHref);
    }
    expect(hrefs.size).toBe(2);

    const expected = new Map<string, string>([
      ["sf", "/field-notes/topics/salesforce"],
      ["ai", "/field-notes/topics/ai-consulting"],
    ]);
    for (const [key, path] of expected) {
      // The registry owns the slug, and the topic has posts, so the
      // prerendered route exists (an empty category would 404).
      expect(topicPath(topicByKey(key)!.slug)).toBe(path);
      expect(topicPostCount(posts, key)).toBeGreaterThan(0);
      expect(hrefs.has(path)).toBe(true);
    }
    for (const href of hrefs) {
      expect(href).not.toContain("?");
      expect(href).not.toContain("category=");
      expect(href.startsWith(`/field-notes/topics/`)).toBe(true);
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
