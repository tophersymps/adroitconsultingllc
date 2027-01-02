import type { BlueprintSlug } from "@/lib/blueprints";
import {
  topicByKey,
  topicPath,
  type FieldNotesCategoryKey,
} from "@/lib/field-notes-topics";

export type Modality = "structured" | "unstructured" | "conversational";
export type CommitSemantics = "all-or-nothing" | "partial-success-and-retry";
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
  commitSemantics: CommitSemantics;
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
  commitSemantics: [
    "all-or-nothing",
    "partial-success-and-retry",
  ] as readonly CommitSemantics[],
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
} as const;

/**
 * Questions whose answers change the disclosure copy but not the routed
 * pattern. The UI labels these as modifier inputs rather than constraints, and
 * the invariant suite requires ZERO routing flips for them, so the note the card
 * prints ("not the routed pattern") is literally true.
 */
export const SELECTOR_MODIFIER_QUESTION_KEYS = ["maintainer"] as const;

export type AutomationPatternId =
  | "flow-record-triggered"
  | "flow-scheduled"
  | "flow-approval"
  | "flow-invocable-apex"
  | "apex-queueable"
  | "apex-batch"
  | "ai-assisted";

export type CommitLaneId =
  | "declarative-single-transaction"
  | "apex-partial-success";

export type CommitEngineId =
  | "flow-dml"
  | "apex-invocable"
  | "apex-queueable"
  | "apex-batch";

/**
 * How the recommendation treats the object's record-triggered entry point.
 * Only record-triggered flows, record-triggered approval orchestrations and a
 * record-triggered flow that invokes an agent action are entry points; scheduled
 * flows, batch jobs and queueables add none.
 */
export type EntryPointStatementId =
  | "new-entry-point"
  | "extends-existing-handler"
  | "invoked-by-existing-handler"
  | "no-record-triggered-entry-point";

export type ExternalModifierId =
  | "none"
  | "needs-response"
  | "flow-async-path"
  | "batch-chunk-callout"
  | "platform-events"
  | "middleware-boundary";

export type ApprovalModifierId = "none" | "single-approver" | "multi-stage";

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
  entryPoint: EntryPointStatementId;
  entryPointLabel: string;
  entryPointDetail: string;
  stepWorkBucket: AutomationPatternId | null;
  stepWorkLabel: string | null;
  commitLane: CommitLaneId;
  commitLaneLabel: string;
  commitLaneGuidance: string;
  commitEngine: CommitEngineId;
  commitEngineLabel: string;
  prescribesApex: boolean;
  externalModifier: ExternalModifierId;
  externalModifierLabel: string | null;
  approvalModifier: ApprovalModifierId;
  approvalModifierLabel: string | null;
  licensingCaveat: string;
  maintainerWarning: string | null;
  maintainerGuidance: string;
  densityGuidance: string;
  batchTransactionWarning: string | null;
  aiGuidance: string | null;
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
      commitSemantics: "all-or-nothing",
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
    summary: "Staged human sign-off via Flow Approval Processes",
    answers: {
      modality: "structured",
      commitSemantics: "all-or-nothing",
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
    summary: "Unstructured email classification with deterministic commit",
    answers: {
      modality: "unstructured",
      commitSemantics: "all-or-nothing",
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
    summary: "Tens of thousands of records per run processed in chunks",
    answers: {
      modality: "structured",
      commitSemantics: "all-or-nothing",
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
  title: string;
  tagline: string;
  summary: string;
  blueprintSlug: BlueprintSlug;
  blueprintTitle: string;
  serviceName: "Salesforce Platform Strategy" | "Operational Intelligence";
  serviceHref: "/platform-strategy" | "/operational-intelligence";
  fieldNotesHref: string;
  fieldNotesLabel: string;
  watchOuts: readonly string[];
}

/**
 * Field Notes landing page for a selector outcome. Both selector categories
 * (Salesforce and AI) are populated, so each has a prerendered topic route at
 * /field-notes/topics/<slug> and links there instead of the legacy
 * /field-notes?category=<key> filter. The registry owns the key -> slug map.
 */
function topicRouteFor(key: FieldNotesCategoryKey): string {
  const topic = topicByKey(key);
  if (!topic) throw new Error(`Unknown Field Notes category key: ${key}`);
  return topicPath(topic.slug);
}

const PLATFORM_SERVICE = {
  blueprintSlug: "salesforce-agentforce-readiness" as BlueprintSlug,
  blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
  serviceName: "Salesforce Platform Strategy" as const,
  serviceHref: "/platform-strategy" as const,
  fieldNotesHref: topicRouteFor("sf"),
  fieldNotesLabel: "Explore Salesforce Field Notes",
};

const PATTERN_TEMPLATES: Record<AutomationPatternId, PatternTemplate> = {
  "flow-record-triggered": {
    id: "flow-record-triggered",
    title: "Record-Triggered Flow",
    tagline: "Keep structured, single-org record work declarative.",
    summary:
      "Structured CRM fields with a confined transaction. One record-triggered flow owns the save, commits inside the same transaction, and keeps the build in declarative hands.",
    ...PLATFORM_SERVICE,
    watchOuts: [
      "A flow runs inside the same transaction budget as everything else that fires on the save. You avoid writing Apex, not spending limits.",
      "One entry point per object. The cascade risk is a second flow or trigger re-firing on a record that this one updated.",
    ],
  },
  "flow-scheduled": {
    id: "flow-scheduled",
    title: "Schedule-Triggered Flow",
    tagline: "Sweep thousands of structured records on a cadence outside user saves.",
    summary:
      "Thousands of structured records per run cannot be processed inside one interactive save. A Schedule-Triggered Flow sweeps matching records on a cadence, and each record its query returns is processed in its own flow interview, so each record commits on its own. The platform allows up to 250,000 interviews per 24 hours, or 200 per user licence, whichever is greater, so size the schedule against that ceiling.",
    ...PLATFORM_SERVICE,
    watchOuts: [
      "Scheduled work is not a second record-triggered entry point, so it may run alongside an existing record-triggered flow.",
      "Keep entry criteria narrow so a scheduled batch does not re-touch rows that an upstream process already updated.",
    ],
  },
  "flow-approval": {
    id: "flow-approval",
    title: "Flow Approval Processes",
    tagline: "Put staged human sign-off in an approval orchestration.",
    summary:
      "Multi-stage sign-off is the process, so the approval layer is the entry point. Flow Approval Processes give you stages, steps, queue, user and group work items, recall paths and an Approval Trace. Each approval step runs a screen flow for the approver, or an autolaunched flow for background work.",
    ...PLATFORM_SERVICE,
    watchOuts: [
      "An approval step runs a screen flow or an autolaunched flow. It cannot run a scheduled flow, so heavy work has to be offloaded asynchronously from the step.",
      "Keep approval routing (stages, recall, escalation) separate from the automated work inside each step.",
    ],
  },
  "flow-invocable-apex": {
    id: "flow-invocable-apex",
    title: "Flow + Invocable Apex (Hybrid)",
    tagline: "Extend the existing Apex trigger handler instead of competing with it.",
    summary:
      "An Apex trigger already owns this object. The new record-triggered work belongs inside that handler: extend the handler, or have it invoke an autolaunched flow or an invocable Apex method. Adding a second record-triggered entry point on the same object is the failure mode.",
    ...PLATFORM_SERVICE,
    watchOuts: [
      "Never add a second record-triggered entry point on an object that already has an Apex trigger. That includes a new record-triggered flow, a record-triggered approval orchestration and a record-triggered flow that invokes an agent action.",
      "Bulkify invocable methods. A flow passes a list of request wrappers, so the Apex method has to accept and return collections.",
    ],
  },
  "apex-queueable": {
    id: "apex-queueable",
    title: "Apex Queueable",
    tagline: "Wait for an external response without holding the user's transaction open.",
    summary:
      "The process has to wait for an external API response, which cannot happen after uncommitted DML in the same transaction. A Queueable job moves the callout off the save, and a Finalizer gives the failed job a retry path with its own record of what happened.",
    ...PLATFORM_SERVICE,
    watchOuts: [
      "Do not perform DML before an external callout in the same transaction. Commit first, or enqueue the callout as its own job.",
      "Queueable shares the daily async limit and allows a bounded number of enqueues per synchronous transaction. Chain deliberately and watch the limit.",
    ],
  },
  "apex-batch": {
    id: "apex-batch",
    title: "Apex Batch",
    tagline: "Chunk a ten-thousand-record run into transactions that actually fit.",
    summary:
      "Tens of thousands of records in one run exceed what a single transaction or a single flow interview can hold. Batch Apex splits the run into chunks across start, execute and finish, and each chunk commits on its own. The chunk, not the run, is the unit of transaction.",
    ...PLATFORM_SERVICE,
    watchOuts: [
      "A batch run is not one transaction. A failed chunk does not roll back chunks that already committed. A savepoint inside a chunk rolls back that chunk only: it cannot span chunks, and it cannot be set before a callout in the same chunk.",
      "Batch Apex enforces a small org-wide concurrency limit and shares the daily async limit. Schedule recurring runs against both.",
    ],
  },
  "ai-assisted": {
    id: "ai-assisted",
    title: "AI-Assisted (AI Proposes, Deterministic Code Commits)",
    tagline: "Confine the model to extraction and triage. Deterministic code commits.",
    summary:
      "Unstructured text or conversational intent justifies a model in the proposal stage, provided the model never writes to production data. The model returns schema-validated fields with a confidence score, and a deterministic commit step performs every insert and update.",
    blueprintSlug: "workflow-automation-ai-guardrails",
    blueprintTitle: "Workflow Automation & AI Guardrail Blueprint",
    serviceName: "Operational Intelligence",
    serviceHref: "/operational-intelligence",
    fieldNotesHref: topicRouteFor("ai"),
    fieldNotesLabel: "Explore AI Systems Field Notes",
    watchOuts: [
      "Never let a model retry a state-changing call without an idempotency key on the target record.",
      "Audit permission sets before enabling retrieval so the model cannot surface rows the user is not allowed to see.",
    ],
  },
};

export function isCompleteAnswers(
  partial: PartialSelectorAnswers,
): partial is AutomationSelectorAnswers {
  return Boolean(
    partial.modality &&
      partial.commitSemantics &&
      partial.runSize &&
      partial.external &&
      partial.humanDecision &&
      partial.aiEntitlement &&
      partial.maintainer &&
      partial.density,
  );
}

/** The AI proposal lane needs unstructured or conversational input and an entitlement. */
function hasAiProposalLane(answers: AutomationSelectorAnswers): boolean {
  return answers.modality !== "structured" && answers.aiEntitlement !== "no";
}

function isBatchVolume(answers: AutomationSelectorAnswers): boolean {
  return answers.runSize === "tens-of-thousands-plus";
}

function needsExternalResponse(answers: AutomationSelectorAnswers): boolean {
  return answers.external === "needs-response";
}

/**
 * Primary pattern. Order matters and encodes four review findings:
 *  - density owns the entry point, so an existing Apex handler is never
 *    undercut by a new record-triggered entry point;
 *  - middleware is a boundary modifier, not a bucket, so an integration answer
 *    never swallows the Salesforce-side pattern or the approval layer;
 *  - an org without an AI entitlement never lands in the AI lane;
 *  - a tens-of-thousands-per-run volume is Batch Apex whatever else is true,
 *    because a Queueable is one async transaction and cannot hold that run.
 * The maintainer answer routes nothing: it is disclosure-only, so the team
 * question cannot silently decide an architecture the UI says it does not shape.
 */
export function resolvePrimaryBucket(
  answers: AutomationSelectorAnswers,
): AutomationPatternId {
  if (
    hasAiProposalLane(answers) &&
    !isBatchVolume(answers) &&
    !needsExternalResponse(answers)
  ) {
    return "ai-assisted";
  }

  // A multi-stage gate is the process itself when the input is structured, or
  // when no AI lane is available to carry the proposal stage.
  if (
    answers.humanDecision === "multi-stage" &&
    (answers.modality === "structured" || answers.aiEntitlement === "no")
  ) {
    return "flow-approval";
  }

  if (isBatchVolume(answers)) {
    // F1: tens of thousands of records per run is a Batch Apex shape no matter
    // what the external boundary is. A Queueable is ONE async transaction
    // (<=10,000 DML rows, 120s cumulative, no savepoints), so it cannot carry a
    // 10k+ run even when the run also has to wait on an external callout. Batch
    // Apex allows callouts per chunk, and the chunk is the atomic unit.
    return "apex-batch";
  }

  if (needsExternalResponse(answers)) {
    return "apex-queueable";
  }

  // Density guard: an existing Apex trigger handler already owns the object.
  if (answers.density === "existing-apex-trigger") {
    return "flow-invocable-apex";
  }

  if (answers.runSize === "thousands") {
    return "flow-scheduled";
  }

  return "flow-record-triggered";
}

/**
 * Card copy that depends on the answers, not just the pattern id.
 *
 * F2: the record-triggered pattern is the only route a non-structured prospect
 * with no AI entitlement can take, so its static "Structured CRM fields" summary
 * sat directly above a bullet explaining deterministic extraction of
 * unstructured input. The fallback now describes itself accurately.
 */
function resolvePatternCopy(
  bucket: AutomationPatternId,
  answers: AutomationSelectorAnswers,
): { tagline: string; summary: string } {
  const template = PATTERN_TEMPLATES[bucket];
  if (bucket === "flow-record-triggered" && answers.modality !== "structured") {
    return {
      tagline:
        "Deterministic extraction into a record-triggered flow, not a model.",
      summary:
        "No AI entitlement, so the extraction has to be deterministic: validation rules, formulas and regex derive the fields, and anything unmatchable goes to a human review queue. One record-triggered flow then owns the save, commits inside the same transaction, and keeps the build in declarative hands.",
    };
  }
  return { tagline: template.tagline, summary: template.summary };
}

/**
 * Work executed inside an approval step. An approval step runs a screen flow
 * or an autolaunched flow, never a scheduled flow, so thousands-per-run work
 * becomes an autolaunched step flow with an async offload or a batch enqueue.
 */
export function resolveStepWorkBucket(
  answers: AutomationSelectorAnswers,
): AutomationPatternId {
  if (hasAiProposalLane(answers)) return "ai-assisted";
  if (isBatchVolume(answers)) return "apex-batch";
  if (needsExternalResponse(answers)) return "apex-queueable";
  if (answers.density === "existing-apex-trigger") return "flow-invocable-apex";
  return "flow-record-triggered";
}

function resolveCommitEngine(
  bucket: AutomationPatternId,
  answers: AutomationSelectorAnswers,
): CommitEngineId {
  if (bucket === "apex-batch") return "apex-batch";
  if (bucket === "apex-queueable") return "apex-queueable";
  if (bucket === "flow-invocable-apex") return "apex-invocable";
  // An existing Apex trigger handler owns the commit on this object.
  if (answers.density === "existing-apex-trigger") return "apex-invocable";
  // Partial success is the only commit answer that requires Apex by itself.
  if (answers.commitSemantics === "partial-success-and-retry") {
    return "apex-invocable";
  }
  return "flow-dml";
}

const COMMIT_ENGINE_LABELS: Record<CommitEngineId, string> = {
  "flow-dml": "Record-triggered Flow DML (no Apex in the commit path)",
  "apex-invocable": "Invocable Apex method called from the entry point",
  "apex-queueable": "Apex Queueable job",
  "apex-batch": "Apex Batch chunk",
};

function resolveEntryPoint(
  bucket: AutomationPatternId,
  answers: AutomationSelectorAnswers,
): EntryPointStatementId {
  const isAsyncShape = bucket === "apex-batch" || bucket === "apex-queueable";

  if (answers.density === "existing-apex-trigger") {
    if (bucket === "flow-invocable-apex") return "extends-existing-handler";
    if (isAsyncShape) return "no-record-triggered-entry-point";
    return "invoked-by-existing-handler";
  }

  if (answers.density === "flows-only") {
    if (isAsyncShape) return "no-record-triggered-entry-point";
    if (bucket === "flow-approval") return "invoked-by-existing-handler";
    if (bucket === "flow-scheduled") return "no-record-triggered-entry-point";
    return "extends-existing-handler";
  }

  if (isAsyncShape || bucket === "flow-scheduled") {
    return "no-record-triggered-entry-point";
  }

  return "new-entry-point";
}

const ENTRY_POINT_LABELS: Record<EntryPointStatementId, string> = {
  "new-entry-point": "New entry point",
  "extends-existing-handler": "Extends the existing entry point",
  "invoked-by-existing-handler": "Invoked by the existing entry point",
  "no-record-triggered-entry-point": "No record-triggered entry point added",
};

/**
 * Round 3.7 (S1): the flow-scheduled card's entry-point LABEL has to agree with
 * the detail two lines below it. The EntryPointStatementId is deliberately left
 * untouched because it is part of the routing signature (the invariant suite
 * pins the id and the `density` flip count); only the sentence the card prints
 * changes, and it is true for every flow-scheduled row.
 */
function resolveEntryPointLabel(
  entryPoint: EntryPointStatementId,
  bucket: AutomationPatternId,
): string {
  if (bucket === "flow-scheduled") {
    return "No record-triggered entry point added";
  }
  return ENTRY_POINT_LABELS[entryPoint];
}

const ENTRY_POINT_DETAILS: Record<EntryPointStatementId, string> = {
  "new-entry-point":
    "The object has no automation yet, so one record-triggered entry point is chosen deliberately and nothing else may fire on the same save.",
  "extends-existing-handler":
    "The object already carries automation for this save. Extend that entry point rather than adding a second trigger, flow or approval orchestration.",
  "invoked-by-existing-handler":
    "The existing entry point invokes this work. A record-triggered flow can call an autolaunched flow. An Apex handler starts the work through an autolaunched flow or an invocable action where the release supports it, and for an approval orchestration the handler launches the autolaunched approval flow directly (the Request an Approval action, Apex, REST API, or a custom button/link), not a classic submit-for-approval call.",
  "no-record-triggered-entry-point":
    "Scheduled flows, batch jobs and queueables are async or time-based. They are not record-triggered entry points, so they do not compete with whatever already fires on the save.",
};

/**
 * F7: a scheduled flow on an object that already carries record-triggered flows
 * cannot be sold as a "scheduled path on the existing flow" — a Scheduled Path
 * fires offset from a specific record event and cannot sweep existing records.
 * Round 3.6 corrected this detail alone. Round 3.7 finished the correction across
 * the whole card (title, summary, entry-point label, density guidance, why-bullet
 * and commit-engine label), because every other statement still prescribed the
 * scheduled path the detail denies.
 */
function resolveEntryPointDetail(
  entryPoint: EntryPointStatementId,
  bucket: AutomationPatternId,
  density: ObjectDensity,
): string {
  if (bucket === "flow-scheduled" && density === "flows-only") {
    return "The object already carries record-triggered flows. A cadence sweep over existing records belongs in a Schedule-Triggered Flow, which adds no record-triggered entry point on save and therefore does not compete with them. A Scheduled Path is only for work offset from a specific record event, not for a nightly run.";
  }
  return ENTRY_POINT_DETAILS[entryPoint];
}

const STEP_WORK_LABELS: Record<AutomationPatternId, string> = {
  "flow-record-triggered": "Autolaunched step flow with a deterministic record update",
  "flow-scheduled": "Autolaunched step flow with an asynchronous offload",
  "flow-approval": "Screen flow step with an autolaunched follow-up",
  "flow-invocable-apex": "Autolaunched step flow calling an invocable Apex method",
  "apex-queueable": "Autolaunched step flow that enqueues Queueable work after approval",
  "apex-batch": "Autolaunched step flow that enqueues a Batch job for the volume",
  "ai-assisted": "Autolaunched step flow calling the extraction model before a deterministic commit",
};

function resolveExternalModifier(
  answers: AnswersWithOptionalBucket,
): ExternalModifierId {
  if (answers.external === "multi-system-owns-process") return "middleware-boundary";
  if (answers.external === "notify-only") return "platform-events";
  if (answers.external === "needs-response") {
    if (answers.bucket === "apex-batch") return "batch-chunk-callout";
    return answers.bucket === "apex-queueable" ? "needs-response" : "flow-async-path";
  }
  return "none";
}

type AnswersWithOptionalBucket = AutomationSelectorAnswers & {
  bucket: AutomationPatternId;
};

function resolveExternalModifierLabel(
  modifier: ExternalModifierId,
  stepWorkBucket: AutomationPatternId | null = null,
): string | null {
  if (modifier === "middleware-boundary") {
    // F5: Salesforce record locks are transaction-scoped and cannot span a
    // cross-system process, so the contract names a status/lock field (or an
    // approval Lock Record step) instead of an impossible lock.
    return "Boundary: external middleware orchestrates the cross-state work, while Salesforce keeps the contract: an External ID upsert, an outbound CDC or Platform Event, and a status or lock field (or an approval Lock Record step) so concurrent edits cannot race the external process.";
  }
  if (modifier === "platform-events") {
    return "Modifier: publish a Platform Event after the commit from a staging record. Delivery above the baseline allocation needs an add-on entitlement.";
  }
  if (modifier === "batch-chunk-callout") {
    // F1: the batch card owns the callout story now that a 10k+ run with an
    // external response routes here. The chunk, not the run, is the unit.
    // Round 3.6: the chunk is the transaction and failure boundary, but Batch
    // Apex does not queue a failed chunk for retry.
    return "Modifier: the callout runs inside each batch chunk, and Batch Apex is allowed to make callouts. The chunk is the transaction and failure boundary, but a failed chunk does not roll back chunks that already committed, and there is no automatic retry of a failed chunk. Capture failures with `Database.RaisesPlatformEvents` (BatchApexErrorEvent) or your own error log, and replay the failed records through the External ID key.";
  }
  if (modifier === "flow-async-path") {
    // Round 3.6: this modifier is only ever assigned to the flow-approval bucket,
    // whose step work is an AUTOLAUNCHED flow. Run Asynchronously is an after-save
    // record-triggered property, so it cannot exist on that step. The offload named
    // in the last clause follows the step's own work bucket: a tens-of-thousands
    // approval run reports Batch Apex step work, not a Queueable enqueue.
    // Round 3.7: a background step is synchronous or asynchronous depending on its
    // own content (a Wait or Subflow element makes it asynchronous), so the
    // modifier names both transaction scopes instead of asserting one.
    const enqueueTarget =
      stepWorkBucket === "apex-batch" ? "a Batch job" : "a Queueable";
    return `Modifier: the callout runs inside the approval step's autolaunched flow. That flow is not part of the user's save: a background step runs in its own transaction when it runs asynchronously (a Wait element forces that) and in the orchestration run's transaction when it doesn't, which is why callouts and DML belong in separate steps. Run Asynchronously is not a property of an autolaunched flow, so the step either calls out from its own step or enqueues ${enqueueTarget} from it.`;
  }
  if (modifier === "needs-response") {
    return "Modifier: the process waits on an external response, so the callout runs from a Queueable job after the commit, never with uncommitted DML in the same transaction. A Finalizer gives the failed job a retry path.";
  }
  return null;
}

/**
 * F4: an approval that arrives as a one-line modifier on a non-approval bucket
 * never said which surface launches it, and those cards also print "no
 * record-triggered entry point added". Name the surface explicitly.
 */
const APPROVAL_PLACEMENT_LINE =
  "Approval placement: the approval orchestration is launched from the same record ahead of the automated work, or it is autolaunched by the job or flow, in which case it adds no record-triggered entry point.";

function resolveApprovalModifierLabel(
  answers: AutomationSelectorAnswers,
  bucket: AutomationPatternId,
): string | null {
  const base = (() => {
    if (answers.humanDecision === "multi-stage") {
      return "Approval layer: multi-stage sign-off in a Flow approval orchestration with stages, steps and recall paths.";
    }
    if (answers.humanDecision === "single-approver") {
      return "Approval layer: one Flow approval work item before the final commit.";
    }
    return null;
  })();
  if (base === null || bucket === "flow-approval") return base;
  return `${base} ${APPROVAL_PLACEMENT_LINE}`;
}

export function evaluateAutomationArchitecture(
  answers: AutomationSelectorAnswers,
): AutomationRecommendation {
  const primaryId = resolvePrimaryBucket(answers);
  const template = PATTERN_TEMPLATES[primaryId];
  const copy = resolvePatternCopy(primaryId, answers);
  const stepWorkBucket =
    primaryId === "flow-approval" ? resolveStepWorkBucket(answers) : null;

  const commitEngine = resolveCommitEngine(stepWorkBucket ?? primaryId, answers);
  const prescribesApex = commitEngine !== "flow-dml";

  const commitLane: CommitLaneId =
    answers.commitSemantics === "partial-success-and-retry"
      ? "apex-partial-success"
      : "declarative-single-transaction";

  const commitLaneLabel =
    commitLane === "apex-partial-success"
      ? "Apex partial commit with retry + External ID idempotency key"
      : "Single transaction, all or nothing + External ID idempotency key";

  const commitLaneGuidance =
    commitLane === "apex-partial-success"
      ? "Apex is required only because some rows must commit while others fail. `Database.insert(records, false)` returns the failed rows instead of throwing, and a savepoint set after that insert lets a later failing step roll back without discarding rows that already committed. The External ID key keeps the retry idempotent."
      : "An Apex transaction and a flow interview are all-or-nothing by default: either every row commits or the whole transaction rolls back. No savepoint or partial-DML handling is needed. Keep callouts out of this transaction and carry an External ID key so a replay across transactions cannot duplicate records.";

  const entryPoint = resolveEntryPoint(primaryId, answers);

  const externalModifier = resolveExternalModifier({ ...answers, bucket: primaryId });
  const externalModifierLabel = resolveExternalModifierLabel(externalModifier, stepWorkBucket);

  const approvalModifier: ApprovalModifierId =
    answers.humanDecision === "multi-stage"
      ? "multi-stage"
      : answers.humanDecision === "single-approver"
        ? "single-approver"
        : "none";
  const approvalModifierLabel = resolveApprovalModifierLabel(answers, primaryId);

  // S3 (round 3.7): the commit-lane parenthetical reads as "the batch commits in
  // one transaction" when it is attached to "enqueues a Batch job for the volume",
  // which the card's own batch warning denies. Batch step work drops it; the lane
  // is still printed by Commit Lane and Commit Engine.
  const stepWorkLabel = stepWorkBucket
    ? stepWorkBucket === "apex-batch"
      ? STEP_WORK_LABELS[stepWorkBucket]
      : `${STEP_WORK_LABELS[stepWorkBucket]} (${
          commitLane === "apex-partial-success"
            ? "Apex partial-commit"
            : "single transaction"
        })`
    : null;

  const batchTransactionWarning =
    commitEngine === "apex-batch"
      ? commitLane === "apex-partial-success"
        ? "Each batch chunk commits on its own. A savepoint inside the chunk can roll back that chunk only: it cannot span chunks or undo one that already committed, and it cannot be set before a callout in the same chunk. Treat the chunk as the atomic unit and let the External ID key absorb replays."
        : "A batch run is never one transaction. The whole run cannot be all-or-nothing, so either the volume comes down to one transaction or the business has to accept that a failed chunk leaves earlier chunks committed."
      : null;

  const aiGuidance = (() => {
    if (primaryId === "ai-assisted") {
      return answers.modality === "conversational"
        ? "Conversational guardrail: scope narrow agent topics and permission sets, validate invocable action parameters, and escalate ambiguous intent to a human queue."
        : "Extraction guardrail: require strict JSON schema plus a confidence score, and route low-confidence parses to a human review queue instead of committing them.";
    }
    if (answers.modality !== "structured" && answers.aiEntitlement === "no") {
      return "No AI entitlement: extract deterministically with validation rules, formulas and regex in Flow or Apex, and route unmatched requests, messages and documents to a review queue. That queue is the number to watch for an Agentforce upgrade.";
    }
    return null;
  })();

  const licensingParts = [
    "Flow and Apex are included in Enterprise Edition and above.",
  ];
  if (approvalModifier !== "none") {
    licensingParts.push(
      // Round 3.7 (S6): the word "orchestration" invites the add-on objection, so
      // the line states the documented fact that closes it.
      "Flow Approval Processes (orchestration) are included in Enterprise Edition and above, and do not consume automation credits or orchestration runs.",
    );
  }
  if (primaryId === "ai-assisted") {
    licensingParts.push(
      answers.aiEntitlement === "unknown"
        ? "Verify the Agentforce entitlement before build: it is a consumption SKU (Flex Credits, per-conversation, or a metered per-user add-on)."
        : "Agentforce consumption is confirmed for this org. Track Flex Credits or conversation credits against extraction volume during the pilot.",
    );
  }
  if (answers.aiEntitlement === "no" && answers.modality !== "structured") {
    licensingParts.push(
      "No Agentforce SKU is required for this route. Agentforce becomes the upgrade path if unmatched extraction volume outgrows the deterministic rules, and the SKU is confirmed then, not now.",
    );
  }
  if (externalModifier === "platform-events") {
    licensingParts.push(
      "High-volume Platform Event delivery above the baseline allocation needs an add-on entitlement.",
    );
  }
  if (externalModifier === "middleware-boundary") {
    // F5: the middleware row publishes CDC / Platform Events too, so the
    // delivery caveat cannot live only on the notify-only branch.
    licensingParts.push(
      "An external middleware (iPaaS) entitlement sits alongside the Salesforce licences; the Salesforce-side Flow and Apex are covered. CDC and Platform Event delivery above the baseline allocation needs an add-on entitlement.",
    );
  }
  const licensingCaveat = licensingParts.join(" ");

  const maintainerWarning =
    answers.maintainer === "admins" && prescribesApex
      ? `Maintainer alert: this design needs ${
          commitEngine === "apex-batch"
            ? "Apex Batch"
            : commitEngine === "apex-queueable"
              ? "Apex Queueable"
              : "invocable Apex"
        } for an admin-only team. Plan a developer handoff, unit tests for the Apex, and ongoing maintenance.`
      : null;

  const maintainerGuidance = (() => {
    const posture =
      answers.maintainer === "admins"
        ? "Team posture: admin-maintained. Prefer declarative boundaries and keep any required invocable Apex strictly encapsulated."
        : answers.maintainer === "developers"
          ? "Team posture: developer-staffed. The team can own unit-tested Apex domains, Finalizers and CI gates."
          : "Team posture: hybrid admin and developer. Split declarative orchestration from Apex commits cleanly.";
    // F3: the admin alternative lives on the card instead of routing the answer.
    // The maintainer question is disclosure-only, so the two-team trade-off is a
    // modifier line on the routed pattern rather than a second recommendation.
    const declarativeAlternative =
      answers.maintainer === "admins" && primaryId === "apex-queueable"
        ? " An admin-only team can keep this declarative with a record-triggered flow Run Asynchronously path, at the cost of retry control."
        : "";
    return `${posture}${declarativeAlternative}`;
  })();

  const densityGuidance = (() => {
    if (answers.density === "existing-apex-trigger") {
      return "An Apex trigger handler already owns this object. Extend that handler and invoke the new work from it. Do not add a record-triggered flow, a record-triggered approval orchestration or a record-triggered flow that invokes an agent action to the same object.";
    }
    if (answers.density === "flows-only") {
      // S1 (round 3.7): on the flow-scheduled card "extend the existing flow"
      // contradicts the entry-point detail, which says a cadence sweep belongs in
      // a Schedule-Triggered Flow and adds no record-triggered entry point.
      return primaryId === "flow-scheduled"
        ? "Record-triggered flows already exist on this object. Leave them alone: a cadence sweep belongs in a Schedule-Triggered Flow, which adds no record-triggered entry point on save."
        : "Record-triggered flows already exist on this object. Extend the existing flow rather than adding a second entry point.";
    }
    return "The object has no automation yet, so one entry point can be chosen deliberately.";
  })();

  const whyThisFits: WhyFitBullet[] = [];

  if (answers.modality === "structured") {
    whyThisFits.push({
      constraint: "modality=structured",
      text: "Structured CRM or API fields make rule evaluation predictable and testable.",
    });
  } else if (answers.aiEntitlement === "no") {
    whyThisFits.push({
      constraint: `modality=${answers.modality}`,
      text: "Unstructured input without an AI entitlement means deterministic extraction: validation rules, formulas and regex, with unmatched requests, messages and documents routed to a review queue.",
    });
  } else {
    whyThisFits.push({
      constraint: `modality=${answers.modality}`,
      text: "Unstructured input justifies a model in the proposal stage that returns schema-validated fields before any deterministic write.",
    });
  }

  if (answers.humanDecision === "multi-stage") {
    whyThisFits.push({
      constraint: "humanDecision=multi-stage",
      text: "Multi-stage sign-off maps to a Flow approval orchestration with stages, steps and recall paths.",
    });
  } else if (answers.humanDecision === "single-approver") {
    whyThisFits.push({
      constraint: "humanDecision=single-approver",
      text: "One approval work item gives the gate a tracked owner without custom approval state in Apex.",
    });
  }

  if (answers.commitSemantics === "all-or-nothing") {
    // S2 (round 3.7): a batch engine also prints the warning that the run can
    // never be all-or-nothing, so it must not simultaneously claim the commit
    // needs no partial-commit handling. The chunk warning carries the boundary.
    if (commitEngine !== "apex-batch") {
      whyThisFits.push({
        constraint: "commitSemantics=all-or-nothing",
        text: "All-or-nothing is the default transaction behaviour, so the commit needs no extra rollback handling.",
      });
    }
  } else {
    whyThisFits.push({
      constraint: "commitSemantics=partial-success-and-retry",
      text: "Partial success needs `Database.insert(records, false)` in Apex so good rows commit while failed rows come back for retry.",
    });
  }

  if (answers.runSize === "tens-of-thousands-plus") {
    whyThisFits.push({
      constraint: "runSize=tens-of-thousands-plus",
      text: "A run this large exceeds one transaction and one flow interview, so the run is chunked and each chunk commits separately.",
    });
  } else if (answers.runSize === "thousands") {
    whyThisFits.push({
      constraint: "runSize=thousands",
      text: "Thousands per run need the work deferred out of the user's save so the save stays inside its transaction budget.",
    });
  } else {
    whyThisFits.push({
      constraint: "runSize=hundreds",
      text: "Hundreds of records per run stay inside the synchronous transaction budgets.",
    });
  }

  if (answers.external === "multi-system-owns-process") {
    whyThisFits.push({
      constraint: "external=multi-system-owns-process",
      text: "Cross-system state is orchestrated outside Salesforce, so Salesforce keeps only the contract: External ID upsert, outbound event and a status or lock field.",
    });
  } else if (answers.external === "needs-response") {
    whyThisFits.push({
      constraint: "external=needs-response",
      text: "A synchronous external response moves the callout out of the record transaction and into an async job.",
    });
  } else if (answers.external === "notify-only") {
    whyThisFits.push({
      constraint: "external=notify-only",
      text: "Fire-and-forget notification fits a Platform Event published after the commit.",
    });
  }

  whyThisFits.push({
    constraint: `density=${answers.density}`,
    text:
      answers.density === "existing-apex-trigger"
        ? "The existing Apex trigger handler stays the single entry point, so the new work is invoked from it."
        : answers.density === "flows-only"
          ? primaryId === "flow-scheduled"
            ? // S1 (round 3.7): the sweep does not extend or duplicate a
              // record-triggered flow; it runs alongside them on its own schedule.
              "Existing record-triggered flows are left untouched; the sweep runs on its own schedule."
            : "Existing record-triggered flows are extended rather than duplicated."
          : "No conflicting entry points exist on the target object, so one entry point can be chosen.",
  });

  const badge = (() => {
    const commitWord = prescribesApex ? "Apex commit" : "Flow commit";
    switch (primaryId) {
      case "ai-assisted":
        return `AI proposes · ${prescribesApex ? "Apex commits" : "Flow commits"}`;
      case "flow-invocable-apex":
        return "Hybrid · Single entry point";
      case "apex-queueable":
        return "Apex · Async callouts";
      case "apex-batch":
        return "Apex · Chunked sweep";
      case "flow-approval":
        return `Approval orchestration · ${commitWord}`;
      case "flow-scheduled":
        return `Scheduled entry point · ${commitWord}`;
      default:
        return `Declarative entry point · ${commitWord}`;
    }
  })();

  const watchOuts: readonly string[] = [
    ...template.watchOuts,
    // F1: a 10k+ run that also waits on an external response is Batch Apex, so
    // the callout belongs in the chunk. Scoped to rows that actually have the
    // boundary so the card never asserts a constraint the prospect denied.
    ...(commitEngine === "apex-batch" && needsExternalResponse(answers)
      ? [
          "Callouts are allowed inside a batch chunk, so run the external call there. The chunk is the transaction and the failure boundary, not an automatic retry: capture failures with BatchApexErrorEvent or an error log and replay the failed records idempotently.",
        ]
      : []),
  ];

  return {
    id: template.id,
    badge,
    title: template.title,
    tagline: copy.tagline,
    summary: copy.summary,
    scopeNotice: SCOPE_NOTICE_LINE,
    entryPoint,
    entryPointLabel: resolveEntryPointLabel(entryPoint, primaryId),
    entryPointDetail: resolveEntryPointDetail(entryPoint, primaryId, answers.density),
    stepWorkBucket,
    stepWorkLabel,
    commitLane,
    commitLaneLabel,
    commitLaneGuidance,
    commitEngine,
    // S1 (round 3.7): a schedule-triggered flow is not a record-triggered flow,
    // so the commit-engine label cannot read "Record-triggered Flow DML".
    commitEngineLabel:
      primaryId === "flow-scheduled" && commitEngine === "flow-dml"
        ? "Schedule-Triggered Flow DML (no Apex in the commit path)"
        : COMMIT_ENGINE_LABELS[commitEngine],
    prescribesApex,
    externalModifier,
    externalModifierLabel,
    approvalModifier,
    approvalModifierLabel,
    licensingCaveat,
    maintainerWarning,
    maintainerGuidance,
    densityGuidance,
    batchTransactionWarning,
    aiGuidance,
    whyThisFits,
    watchOuts,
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
  sp.set("c", answers.commitSemantics);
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
  const c = pickValid(sp.get("c"), SELECTOR_QUESTION_OPTIONS.commitSemantics);
  const r = pickValid(sp.get("r"), SELECTOR_QUESTION_OPTIONS.runSize);
  const e = pickValid(sp.get("e"), SELECTOR_QUESTION_OPTIONS.external);
  const h = pickValid(sp.get("h"), SELECTOR_QUESTION_OPTIONS.humanDecision);
  const a = pickValid(sp.get("a"), SELECTOR_QUESTION_OPTIONS.aiEntitlement);
  const t = pickValid(sp.get("t"), SELECTOR_QUESTION_OPTIONS.maintainer);
  const d = pickValid(sp.get("d"), SELECTOR_QUESTION_OPTIONS.density);

  if (m) out.modality = m;
  if (c) out.commitSemantics = c;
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
    `commit=${answers.commitSemantics ?? "unanswered"}`,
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
  }. Entry point: ${recommendation.entryPointLabel}. Constraints: ${fields}.`;
}
