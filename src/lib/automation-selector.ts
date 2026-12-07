import type { BlueprintSlug } from "@/lib/blueprints";

export type Modality = "structured" | "unstructured" | "conversational";
export type CommitAtomic = "atomic-required" | "duplicates-tolerable";
export type RunSize = "hundreds" | "thousands" | "tens-of-thousands-plus";
export type ExternalBoundary =
  | "none"
  | "needs-response"
  | "notify-only"
  | "multi-system-owns-process";
export type HumanDecision = "none" | "single-approver" | "multi-stage";
export type AiEntitlement = "yes" | "no" | "unknown";
export type MaintainerTeam = "admins" | "developers" | "both";
export type ObjectDensity = "none" | "flows-only" | "existing-apex-trigger";

export interface AutomationSelectorAnswers {
  modality: Modality;
  commitAtomic: CommitAtomic;
  runSize: RunSize;
  external: ExternalBoundary;
  humanDecision: HumanDecision;
  aiEntitlement: AiEntitlement;
  maintainer: MaintainerTeam;
  density: ObjectDensity;
}

export type PartialSelectorAnswers = Partial<AutomationSelectorAnswers>;

export const SELECTOR_PARAM_VERSION = "2";

export const SELECTOR_QUESTION_OPTIONS = {
  modality: ["structured", "unstructured", "conversational"] as readonly Modality[],
  commitAtomic: ["atomic-required", "duplicates-tolerable"] as readonly CommitAtomic[],
  runSize: ["hundreds", "thousands", "tens-of-thousands-plus"] as readonly RunSize[],
  external: [
    "none",
    "needs-response",
    "notify-only",
    "multi-system-owns-process",
  ] as readonly ExternalBoundary[],
  humanDecision: ["none", "single-approver", "multi-stage"] as readonly HumanDecision[],
  aiEntitlement: ["yes", "no", "unknown"] as readonly AiEntitlement[],
  maintainer: ["admins", "developers", "both"] as readonly MaintainerTeam[],
  density: ["none", "flows-only", "existing-apex-trigger"] as readonly ObjectDensity[],
};

export type AutomationPatternId =
  | "flow-record-triggered"
  | "flow-scheduled"
  | "flow-approval"
  | "flow-invocable-apex"
  | "apex-queueable"
  | "apex-batch"
  | "ai-assisted"
  | "middleware-out-of-scope";

export type CommitLaneId = "apex-savepoint" | "standard-dml";

export type ExternalModifierId =
  | "none"
  | "needs-response"
  | "platform-events"
  | "middleware";

export interface WhyFitBullet {
  constraint: string;
  text: string;
}

export interface AutomationRecommendation {
  id: AutomationPatternId;
  badge: string;
  title: string;
  tagline: string;
  summary: string;
  scopeNotice: string;
  stepWorkBucket: AutomationPatternId | null;
  stepWorkLabel: string | null;
  commitLane: CommitLaneId;
  commitLaneLabel: string;
  commitLaneGuidance: string;
  externalModifier: ExternalModifierId;
  externalModifierLabel: string | null;
  approvalModifierLabel: string | null;
  licensingCaveat: string;
  entitlementGuidance: string;
  maintainerWarning: string | null;
  maintainerGuidance: string;
  densityGuidance: string;
  batchAtomicWarning: string | null;
  aiLowConfidenceGuidance: string | null;
  whyThisFits: readonly WhyFitBullet[];
  watchOuts: readonly string[];
  blueprintSlug: BlueprintSlug;
  blueprintTitle: string;
  serviceName: string;
  serviceHref: "/platform-strategy" | "/operational-intelligence";
  fieldNotesHref: string;
  fieldNotesLabel: string;
}

export interface SelectorPreset {
  id: string;
  label: string;
  summary: string;
  answers: AutomationSelectorAnswers;
}

export const SCOPE_NOTICE_LINE =
  "A first-pass heuristic, not a design. Your object's automation density, transaction sizes and licence entitlements decide the real pattern.";

export const SELECTOR_PRESETS: readonly SelectorPreset[] = [
  {
    id: "crm-field-stamp",
    label: "Simple CRM Record Update",
    summary: "Structured fields inside Salesforce at modest volume (no new code)",
    answers: {
      modality: "structured",
      commitAtomic: "duplicates-tolerable",
      runSize: "hundreds",
      external: "none",
      humanDecision: "none",
      aiEntitlement: "unknown",
      maintainer: "admins",
      density: "none",
    },
  },
  {
    id: "discount-approval",
    label: "Multi-Stage Deal Approval",
    summary: "Parallel/staged human sign-off via Flow Approval Processes",
    answers: {
      modality: "structured",
      commitAtomic: "atomic-required",
      runSize: "hundreds",
      external: "none",
      humanDecision: "multi-stage",
      aiEntitlement: "no",
      maintainer: "both",
      density: "flows-only",
    },
  },
  {
    id: "case-triage-ai",
    label: "Inbound Case Triage (AI-Assisted)",
    summary: "Unstructured email classification with deterministic Flow/Apex commit",
    answers: {
      modality: "unstructured",
      commitAtomic: "atomic-required",
      runSize: "hundreds",
      external: "none",
      humanDecision: "single-approver",
      aiEntitlement: "unknown",
      maintainer: "both",
      density: "flows-only",
    },
  },
  {
    id: "bulk-erp-batch",
    label: "Nightly Bulk Data Run (10k+)",
    summary: "Tens of thousands of records per run processed asynchronously",
    answers: {
      modality: "structured",
      commitAtomic: "duplicates-tolerable",
      runSize: "tens-of-thousands-plus",
      external: "notify-only",
      humanDecision: "none",
      aiEntitlement: "no",
      maintainer: "developers",
      density: "existing-apex-trigger",
    },
  },
];

interface PatternTemplate {
  id: AutomationPatternId;
  badge: string;
  title: string;
  tagline: string;
  summary: string;
  usesApex: boolean;
  isAi: boolean;
  blueprintSlug: BlueprintSlug;
  blueprintTitle: string;
  serviceName: "Salesforce Platform Strategy" | "Operational Intelligence";
  serviceHref: "/platform-strategy" | "/operational-intelligence";
  fieldNotesHref: string;
  fieldNotesLabel: string;
  watchOuts: readonly string[];
}

const PATTERN_TEMPLATES: Record<AutomationPatternId, PatternTemplate> = {
  "flow-record-triggered": {
    id: "flow-record-triggered",
    badge: "Declarative · Included in Platform",
    title: "Record-Triggered Flow",
    tagline: "Keep structured single-org mutations declarative without adding Apex.",
    summary:
      "You probably do not need custom code or AI here. With structured CRM fields, modest per-run volume, and no external callouts or human approval stages, a single Record-Triggered Flow keeps maintenance in admin hands.",
    usesApex: false,
    isAi: false,
    blueprintSlug: "salesforce-agentforce-readiness",
    blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
    serviceName: "Salesforce Platform Strategy",
    serviceHref: "/platform-strategy",
    fieldNotesHref: "/field-notes?category=sf",
    fieldNotesLabel: "Explore Salesforce Field Notes",
    watchOuts: [
      "Flow runs in the same transaction budget as everything else that fires — you avoid writing Apex, not spending limits.",
      "One entry point per object. The cascade risk is a second flow or trigger re-firing on a record this one updated.",
    ],
  },
  "flow-scheduled": {
    id: "flow-scheduled",
    badge: "Declarative · Scheduled Execution",
    title: "Scheduled Flow or Scheduled Path",
    tagline: "Defer thousands-per-run structured updates out of interactive saves.",
    summary:
      "Your structured workload touches thousands of records per run inside Salesforce without needing synchronous external responses. Using Scheduled Flows or Record-Triggered Scheduled Paths smooths governor contention outside user saves.",
    usesApex: false,
    isAi: false,
    blueprintSlug: "salesforce-agentforce-readiness",
    blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
    serviceName: "Salesforce Platform Strategy",
    serviceHref: "/platform-strategy",
    fieldNotesHref: "/field-notes?category=sf",
    fieldNotesLabel: "Explore Salesforce Field Notes",
    watchOuts: [
      "Flow runs in the same transaction budget as everything else that fires — you avoid writing Apex, not spending limits.",
      "Keep entry criteria narrow so scheduled batches do not touch rows already updated by upstream processes.",
    ],
  },
  "flow-approval": {
    id: "flow-approval",
    badge: "Spring '25 Orchestration · Included",
    title: "Flow Approval Processes",
    tagline: "Coordinate staged human sign-offs first; run step work via the inner pattern.",
    summary:
      "Human sign-off belongs in Salesforce Flow Approval Processes (Spring '25 autolaunched and record-triggered orchestrations with stages, steps, queue/user/group work items, recall paths, and Approval Trace) rather than starting in async Apex.",
    usesApex: false,
    isAi: false,
    blueprintSlug: "salesforce-agentforce-readiness",
    blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
    serviceName: "Salesforce Platform Strategy",
    serviceHref: "/platform-strategy",
    fieldNotesHref: "/field-notes?category=sf",
    fieldNotesLabel: "Explore Salesforce Field Notes",
    watchOuts: [
      "Separate approval routing (stages, recall, escalation) from the automated work executing inside each step.",
      "One entry point per object. The cascade risk is a second flow or trigger re-firing on a record this one updated.",
    ],
  },
  "flow-invocable-apex": {
    id: "flow-invocable-apex",
    badge: "Hybrid · Single Entry Point",
    title: "Flow + Invocable Apex (Hybrid)",
    tagline: "Respect the existing Apex trigger handler without adding a second entry point.",
    summary:
      "This object already carries an Apex trigger. Avoid stacking another independent entry point alongside it: consolidate inside the existing orchestration or invoke targeted Apex methods cleanly from Flow.",
    usesApex: true,
    isAi: false,
    blueprintSlug: "salesforce-agentforce-readiness",
    blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
    serviceName: "Salesforce Platform Strategy",
    serviceHref: "/platform-strategy",
    fieldNotesHref: "/field-notes?category=sf",
    fieldNotesLabel: "Explore Salesforce Field Notes",
    watchOuts: [
      "Never add a second entry point (an unmanaged trigger alongside independent record-triggered Flows) on the same object.",
      "Bulkify Invocable methods cleanly; Flow passes a List of request wrappers across interview batches.",
    ],
  },
  "apex-queueable": {
    id: "apex-queueable",
    badge: "High Density / Transaction Control",
    title: "Apex Queueable + Finalizer",
    tagline: "Async callouts with responses, chaining, and Finalizer retry recovery.",
    summary:
      "Your workload either waits on external API responses or needs explicit asynchronous transaction control with chaining (up to 50 System.enqueueJob calls per transaction) and Queueable Finalizer retry handling.",
    usesApex: true,
    isAi: false,
    blueprintSlug: "salesforce-agentforce-readiness",
    blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
    serviceName: "Salesforce Platform Strategy",
    serviceHref: "/platform-strategy",
    fieldNotesHref: "/field-notes?category=sf",
    fieldNotesLabel: "Explore Salesforce Field Notes",
    watchOuts: [
      "Do not perform DML before an external callout in the same transaction; enqueue async work or commit after responses.",
      "Queueable shares the daily async cap (250,000 executions or 200 × licences) and allows 50 enqueues per sync transaction.",
    ],
  },
  "apex-batch": {
    id: "apex-batch",
    badge: "High Density / Transaction Control",
    title: "Apex Batch",
    tagline: "Isolate tens-of-thousands+ record sweeps within 5-job concurrency bounds.",
    summary:
      "Processing tens of thousands of records in a single sweep exceeds synchronous and Flow interview tolerances. Batch Apex chunks records across start/execute/finish scopes without exceeding per-transaction limits (up to 5 concurrent jobs; no native cross-chunk savepoints).",
    usesApex: true,
    isAi: false,
    blueprintSlug: "salesforce-agentforce-readiness",
    blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
    serviceName: "Salesforce Platform Strategy",
    serviceHref: "/platform-strategy",
    fieldNotesHref: "/field-notes?category=sf",
    fieldNotesLabel: "Explore Salesforce Field Notes",
    watchOuts: [
      "Apex Batch enforces 5 concurrent batch jobs org-wide, cannot chain endlessly without finish orchestration, and cannot use Database.setSavepoint.",
      "Monitor daily async limits (250,000 executions or 200 × licences) when scheduling recurring high-volume jobs.",
    ],
  },
  "ai-assisted": {
    id: "ai-assisted",
    badge: "AI Proposes · Code Commits",
    title: "AI-Assisted (AI Proposes, Deterministic Code Commits)",
    tagline: "Confine probabilistic language models to extraction/triage; let deterministic code mutate state.",
    summary:
      "Unstructured text or conversational triage justifies an AI lane, provided the model never writes directly to production data. The AI proposes schema-validated outputs via dynamic grounding and permission-aware retrieval with zero data retention (Einstein Trust Layer), while Flow or Apex performs every commit.",
    usesApex: false,
    isAi: true,
    blueprintSlug: "workflow-automation-ai-guardrails",
    blueprintTitle: "Workflow Automation & AI Guardrail Blueprint",
    serviceName: "Operational Intelligence",
    serviceHref: "/operational-intelligence",
    fieldNotesHref: "/field-notes?category=ai",
    fieldNotesLabel: "Explore AI Systems Field Notes",
    watchOuts: [
      "Never permit autonomous prompt loops to retry state-changing API calls without an idempotency key on the target record.",
      "Audit Permission Sets before enabling dynamic grounding so permission-aware retrieval cannot surface unintended rows.",
    ],
  },
  "middleware-out-of-scope": {
    id: "middleware-out-of-scope",
    badge: "Outside Salesforce-Only Build",
    title: "Middleware / iPaaS Orchestration (MuleSoft)",
    tagline: "Multi-system ownership belongs outside a single CRM org boundary.",
    summary:
      "When no single system owns the end-to-end process, trying to force cross-platform orchestration purely inside Salesforce Flow or Apex turns the CRM into brittle middleware. Use an integration layer such as MuleSoft to coordinate cross-system state, leaving Salesforce focused on domain records and approvals.",
    usesApex: false,
    isAi: false,
    blueprintSlug: "workflow-automation-ai-guardrails",
    blueprintTitle: "Workflow Automation & AI Guardrail Blueprint",
    serviceName: "Operational Intelligence",
    serviceHref: "/operational-intelligence",
    fieldNotesHref: "/field-notes?category=ai",
    fieldNotesLabel: "Explore AI Systems Field Notes",
    watchOuts: [
      "This pattern sits outside a Salesforce-only build — include integration architecture and iPaaS ownership upfront.",
      "Enforce idempotency keys (external IDs) on Salesforce target objects for safe replay from middleware.",
    ],
  },
};

export function isCompleteAnswers(
  partial: PartialSelectorAnswers,
): partial is AutomationSelectorAnswers {
  return Boolean(
    partial.modality &&
      partial.commitAtomic &&
      partial.runSize &&
      partial.external &&
      partial.humanDecision &&
      partial.aiEntitlement &&
      partial.maintainer &&
      partial.density,
  );
}

/** Resolve inner execution pattern (R3–R9) cleanly, reused for step work inside approvals. */
export function resolveStepWorkBucket(
  answers: AutomationSelectorAnswers,
): AutomationPatternId {
  if (
    answers.modality === "conversational" ||
    answers.modality === "unstructured"
  ) {
    return "ai-assisted";
  }
  if (answers.runSize === "tens-of-thousands-plus") {
    return "apex-batch";
  }
  if (answers.external === "needs-response") {
    return "apex-queueable";
  }
  if (answers.runSize === "thousands") {
    return "flow-scheduled";
  }
  if (answers.density === "existing-apex-trigger") {
    return "flow-invocable-apex";
  }
  return "flow-record-triggered";
}

export function evaluateAutomationArchitecture(
  answers: AutomationSelectorAnswers,
): AutomationRecommendation {
  let primaryId: AutomationPatternId;
  if (answers.external === "multi-system-owns-process") {
    primaryId = "middleware-out-of-scope";
  } else if (
    answers.humanDecision === "multi-stage" ||
    (answers.humanDecision === "single-approver" &&
      answers.modality === "structured")
  ) {
    primaryId = "flow-approval";
  } else {
    primaryId = resolveStepWorkBucket(answers);
  }

  const template = PATTERN_TEMPLATES[primaryId];
  const stepWorkBucket =
    primaryId === "flow-approval" ? resolveStepWorkBucket(answers) : null;
  const stepTemplate = stepWorkBucket ? PATTERN_TEMPLATES[stepWorkBucket] : null;

  const commitLane: CommitLaneId =
    answers.commitAtomic === "atomic-required" ? "apex-savepoint" : "standard-dml";
  const commitLaneLabel =
    commitLane === "apex-savepoint"
      ? "Apex Service Layer + Database.setSavepoint + External ID Idempotency"
      : "Standard Declarative / Partial-Success DML";
  const commitLaneGuidance =
    commitLane === "apex-savepoint"
      ? "`Database.setSavepoint` makes one transaction all-or-nothing; retries across transactions need an idempotency key on the target record."
      : "Standard Flow DML or partial-success `Database.insert/update(..., false)` handles mutations without savepoint rollback ceremony.";

  const batchAtomicWarning =
    (primaryId === "apex-batch" || stepWorkBucket === "apex-batch") &&
    commitLane === "apex-savepoint"
      ? "Batch Apex cannot use `Database.setSavepoint` across chunks — chunk the atomic unit rather than batching the transaction."
      : null;

  const externalModifier: ExternalModifierId =
    answers.external === "multi-system-owns-process"
      ? "middleware"
      : answers.external === "notify-only"
        ? "platform-events"
        : answers.external === "needs-response"
          ? "needs-response"
          : "none";

  const externalModifierLabel =
    externalModifier === "platform-events"
      ? "Modifier · Platform Events (staging record + Platform Event published after commit; add-on volume entitlement applies above baseline)"
      : externalModifier === "needs-response"
        ? stepWorkBucket === "apex-batch" || primaryId === "apex-batch"
          ? "Modifier · External API Responses require `Database.AllowsCallouts` on Batch or downstream Queueable workers"
          : "Modifier · External API Responses isolated via Queueable async callouts + `Finalizer` retry"
        : externalModifier === "middleware"
          ? "Boundary · Outside a Salesforce-only build (MuleSoft / iPaaS coordinates state across systems)"
          : null;

  const approvalModifierLabel =
    primaryId === "ai-assisted" && answers.humanDecision === "single-approver"
      ? "Human-in-the-Loop · Single-approver Flow Approval work item / exception queue before final commit"
      : null;

  const prescribesApex =
    template.usesApex ||
    Boolean(stepTemplate?.usesApex) ||
    commitLane === "apex-savepoint";

  const involvesAi = template.isAi || Boolean(stepTemplate?.isAi);
  let licensingCaveat: string;
  if (primaryId === "middleware-out-of-scope") {
    licensingCaveat =
      answers.modality === "structured"
        ? "Requires external middleware / iPaaS entitlement (such as MuleSoft) in addition to Salesforce platform licences. Flow and Apex inside Salesforce are included."
        : "Requires middleware / iPaaS entitlement plus an Agentforce consumption SKU (Flex Credits, per-conversation, or metered per-user add-on; confirm entitlement with your Salesforce AE).";
  } else if (involvesAi) {
    licensingCaveat =
      answers.aiEntitlement === "no"
        ? "Requires an Agentforce SKU entitlement (Flex Credits, per-conversation, or metered per-user add-on; a trial/free tier exists for evaluation) — confirm licensing with your Salesforce AE before scoping build."
        : answers.aiEntitlement === "unknown"
          ? "Verify org entitlement before build: Agentforce is a consumption SKU (Flex Credits, per-conversation, or metered per-user add-on; confirm current entitlements with your Salesforce AE)."
          : "Entitlement confirmed — monitor Agentforce consumption usage (Flex Credits or conversation credits) alongside dynamic grounding volume during pilot.";
  } else {
    licensingCaveat =
      externalModifier === "platform-events"
        ? "Flow and Apex are included in core Salesforce platform licences; high-volume Platform Event delivery above baseline requires an add-on entitlement."
        : "Flow and Apex are included in standard Salesforce platform licences (no separate AI consumption SKU required).";
  }

  const entitlementGuidance =
    answers.aiEntitlement === "yes"
      ? "Active AI entitlement confirmed"
      : answers.aiEntitlement === "no"
        ? "No active AI entitlement — factor SKU approval or deterministic fallback"
        : "AI entitlement unverified — check org licences before committing AI scope";

  const maintainerWarning =
    answers.maintainer === "admins" && prescribesApex
      ? "Maintainer alert: This design introduces Apex (" +
        (commitLane === "apex-savepoint" && !template.usesApex && !stepTemplate?.usesApex
          ? "savepoint commit layer"
          : "async/invocable Apex") +
        ") for an admin-only team — plan developer handoff, CI tests, and ongoing maintenance."
      : null;

  const maintainerGuidance =
    answers.maintainer === "admins"
      ? "Team posture: Admin-maintained — prefer declarative Flow boundaries and keep any required Invocable Apex strictly encapsulated."
      : answers.maintainer === "developers"
        ? "Team posture: Developer-staffed — team can own unit-tested Apex domains, Finalizers, and CI gates."
        : "Team posture: Hybrid Admin + Developer team — split declarative orchestration from Apex service commits cleanly.";

  const densityGuidance =
    answers.density === "existing-apex-trigger"
      ? "Existing Apex trigger detected on object — extend the single trigger handler or route through Flow + Invocable Apex; never add a second entry point."
      : answers.density === "flows-only"
        ? "Flows already exist on this object — consolidate under one entry point per object. The cascade risk is a second flow or trigger re-firing on a record this one updated."
        : "Clean object automation surface — establish one entry point per object from day one.";

  const aiLowConfidenceGuidance = involvesAi
    ? answers.modality === "conversational"
      ? "Conversational guardrail: scope narrow Agentforce topics + Permission Sets, validate invocable action parameters cleanly, and escalate ambiguous intent to a human queue."
      : "Unstructured guardrail: extract strict JSON schema + confidence score; route low-confidence parses to human review instead of guessing DML commits."
    : null;

  const whyThisFits: WhyFitBullet[] = [];

  if (answers.modality === "structured") {
    whyThisFits.push({
      constraint: "modality=structured",
      text: "Structured fields eliminate prompt ambiguity and keep rule evaluation fast and predictable.",
    });
  } else if (answers.modality === "conversational") {
    whyThisFits.push({
      constraint: "modality=conversational",
      text: "Conversational intent inside Salesforce fits bounded Agentforce topics backed by dynamic grounding and Einstein Trust Layer zero data retention.",
    });
  } else {
    whyThisFits.push({
      constraint: "modality=unstructured",
      text: "Unstructured documents or emails justify an AI extraction lane that proposes validated schema fields before deterministic writes.",
    });
  }

  if (answers.humanDecision === "multi-stage") {
    whyThisFits.push({
      constraint: "humanDecision=multi-stage",
      text: "Multi-stage sign-off maps directly to Spring '25 Flow Approval Processes (parallel steps, recall paths, and Approval Trace).",
    });
  } else if (answers.humanDecision === "single-approver") {
    whyThisFits.push({
      constraint: "humanDecision=single-approver",
      text: "Single-approver gate assigns a tracked Flow Approval work item without pushing approval state into custom async Apex.",
    });
  }

  if (answers.commitAtomic === "atomic-required") {
    whyThisFits.push({
      constraint: "commitAtomic=atomic-required",
      text: "Atomic requirement selects `Database.setSavepoint` inside the transaction plus an external-ID idempotency key for cross-transaction retries.",
    });
  } else {
    whyThisFits.push({
      constraint: "commitAtomic=duplicates-tolerable",
      text: "Duplicates-tolerable tolerance avoids unnecessary multi-object rollback locks.",
    });
  }

  if (answers.runSize === "tens-of-thousands-plus") {
    whyThisFits.push({
      constraint: "runSize=tens-of-thousands-plus",
      text: "Tens-of-thousands+ records per run stay safely within transaction limits via chunked async sweeps.",
    });
  } else if (answers.runSize === "thousands") {
    whyThisFits.push({
      constraint: "runSize=thousands",
      text: "Thousands of records per run stay below Batch thresholds when deferred out of interactive user saves.",
    });
  } else {
    whyThisFits.push({
      constraint: "runSize=hundreds",
      text: "Modest volume (hundreds per run) leaves headroom inside standard 100 SOQL / 150 DML per-transaction budgets.",
    });
  }

  if (answers.external === "multi-system-owns-process") {
    whyThisFits.push({
      constraint: "external=multi-system-owns-process",
      text: "Multi-system ownership keeps cross-platform orchestration in an iPaaS/MuleSoft tier instead of overloading Salesforce.",
    });
  } else if (answers.external === "needs-response") {
    whyThisFits.push({
      constraint: "external=needs-response",
      text: "Waiting on external API responses requires isolating callouts from uncommitted Salesforce DML transactions.",
    });
  } else if (answers.external === "notify-only") {
    whyThisFits.push({
      constraint: "external=notify-only",
      text: "Fire-and-forget outbound notification works cleanly via a staging record + Platform Event published after commit.",
    });
  }

  whyThisFits.push({
    constraint: `density=${answers.density}`,
    text:
      answers.density === "existing-apex-trigger"
        ? "Existing Apex trigger constraint keeps orchestration anchored to one entry point instead of adding competing triggers or flows."
        : answers.density === "flows-only"
          ? "Existing Flow footprint allows consolidating criteria under one entry point per object."
          : "No conflicting entry points exist on the target object, allowing a clean single-entry design.",
  });

  const stepWorkLabel = stepTemplate
    ? `${stepTemplate.title} (${commitLane === "apex-savepoint" ? "with Apex Savepoint commit" : "with standard DML"})`
    : null;

  return {
    id: template.id,
    badge: template.badge,
    title: template.title,
    tagline: template.tagline,
    summary: template.summary,
    scopeNotice: SCOPE_NOTICE_LINE,
    stepWorkBucket,
    stepWorkLabel,
    commitLane,
    commitLaneLabel,
    commitLaneGuidance,
    externalModifier,
    externalModifierLabel,
    approvalModifierLabel,
    licensingCaveat,
    entitlementGuidance,
    maintainerWarning,
    maintainerGuidance,
    densityGuidance,
    batchAtomicWarning,
    aiLowConfidenceGuidance,
    whyThisFits,
    watchOuts: template.watchOuts,
    blueprintSlug: template.blueprintSlug,
    blueprintTitle: template.blueprintTitle,
    serviceName: template.serviceName,
    serviceHref: template.serviceHref,
    fieldNotesHref: template.fieldNotesHref,
    fieldNotesLabel: template.fieldNotesLabel,
  };
}

export function encodeSelectorParams(
  answers: AutomationSelectorAnswers,
): string {
  const sp = new URLSearchParams();
  sp.set("v", SELECTOR_PARAM_VERSION);
  sp.set("m", answers.modality);
  sp.set("c", answers.commitAtomic);
  sp.set("r", answers.runSize);
  sp.set("e", answers.external);
  sp.set("h", answers.humanDecision);
  sp.set("a", answers.aiEntitlement);
  sp.set("t", answers.maintainer);
  sp.set("d", answers.density);
  return sp.toString();
}

function pickValid<T extends string>(
  raw: string | null,
  allowed: readonly T[],
): T | undefined {
  return raw && (allowed as readonly string[]).includes(raw)
    ? (raw as T)
    : undefined;
}

/**
 * Decode versioned (?v=2) share parameters cleanly without ever inventing defaults
 * for missing keys or accepting legacy unversioned links.
 */
export function decodeSelectorParams(search: string): PartialSelectorAnswers {
  const sp = new URLSearchParams(search);
  if (sp.get("v") !== SELECTOR_PARAM_VERSION) {
    return {};
  }

  const out: PartialSelectorAnswers = {};
  const m = pickValid(sp.get("m"), SELECTOR_QUESTION_OPTIONS.modality);
  const c = pickValid(sp.get("c"), SELECTOR_QUESTION_OPTIONS.commitAtomic);
  const r = pickValid(sp.get("r"), SELECTOR_QUESTION_OPTIONS.runSize);
  const e = pickValid(sp.get("e"), SELECTOR_QUESTION_OPTIONS.external);
  const h = pickValid(sp.get("h"), SELECTOR_QUESTION_OPTIONS.humanDecision);
  const a = pickValid(sp.get("a"), SELECTOR_QUESTION_OPTIONS.aiEntitlement);
  const t = pickValid(sp.get("t"), SELECTOR_QUESTION_OPTIONS.maintainer);
  const d = pickValid(sp.get("d"), SELECTOR_QUESTION_OPTIONS.density);

  if (m) out.modality = m;
  if (c) out.commitAtomic = c;
  if (r) out.runSize = r;
  if (e) out.external = e;
  if (h) out.humanDecision = h;
  if (a) out.aiEntitlement = a;
  if (t) out.maintainer = t;
  if (d) out.density = d;

  return out;
}

export function buildSelectorContextSummary(
  answers: PartialSelectorAnswers,
  recommendation: AutomationRecommendation | null,
): string {
  const fields = [
    `modality=${answers.modality ?? "unanswered"}`,
    `commit=${answers.commitAtomic ?? "unanswered"}`,
    `run_size=${answers.runSize ?? "unanswered"}`,
    `external=${answers.external ?? "unanswered"}`,
    `human_decision=${answers.humanDecision ?? "unanswered"}`,
    `ai_entitlement=${answers.aiEntitlement ?? "unanswered"}`,
    `maintainer=${answers.maintainer ?? "unanswered"}`,
    `density=${answers.density ?? "unanswered"}`,
  ].join(", ");

  if (!recommendation) {
    return `Automation Architecture Selector (incomplete): ${fields}.`;
  }

  return `Automation Architecture Selector result: ${recommendation.title}${
    recommendation.stepWorkLabel
      ? ` -> step work: ${recommendation.stepWorkLabel}`
      : ""
  }. Constraints: ${fields}.`;
}
