import type { BlueprintSlug } from "@/lib/blueprints";

export type VolumeProfile = "low" | "high";
export type IntegrationComplexity = "single-org" | "multi-system";
export type HumanApprovalMode = "autonomous" | "hitl";

export interface AutomationSelectorAnswers {
  unstructuredInput: boolean;
  deterministicCommit: boolean;
  volumeProfile: VolumeProfile;
  integrationComplexity: IntegrationComplexity;
  humanApproval: HumanApprovalMode;
}

export type AutomationPatternId =
  | "record-triggered-flow"
  | "apex-queueable"
  | "split-lane-guardrails"
  | "bounded-agentforce";

export interface AutomationRecommendation {
  id: AutomationPatternId;
  badge: string;
  title: string;
  tagline: string;
  summary: string;
  whyThisFits: readonly string[];
  watchOuts: readonly string[];
  blueprintSlug: BlueprintSlug;
  blueprintTitle: string;
  serviceName: string;
  serviceHref: string;
  fieldNotesHref: string;
  fieldNotesLabel: string;
}

export interface SelectorPreset {
  id: string;
  label: string;
  summary: string;
  answers: AutomationSelectorAnswers;
}

export const DEFAULT_SELECTOR_ANSWERS: AutomationSelectorAnswers = {
  unstructuredInput: true,
  deterministicCommit: true,
  volumeProfile: "low",
  integrationComplexity: "multi-system",
  humanApproval: "hitl",
};

export const SELECTOR_PRESETS: readonly SelectorPreset[] = [
  {
    id: "case-triage",
    label: "Inbound Case Triage",
    summary: "Classify free-text support emails & route inside Salesforce",
    answers: {
      unstructuredInput: true,
      deterministicCommit: false,
      volumeProfile: "low",
      integrationComplexity: "single-org",
      humanApproval: "hitl",
    },
  },
  {
    id: "invoice-routing",
    label: "Order & Invoice Exception Routing",
    summary: "Extract PDF/email exceptions & sync safely to ERP + CRM",
    answers: {
      unstructuredInput: true,
      deterministicCommit: true,
      volumeProfile: "high",
      integrationComplexity: "multi-system",
      humanApproval: "hitl",
    },
  },
  {
    id: "lead-lifecycle",
    label: "CRM Field & Ownership Stamp",
    summary: "Structured field updates triggered cleanly on record save",
    answers: {
      unstructuredInput: false,
      deterministicCommit: true,
      volumeProfile: "low",
      integrationComplexity: "single-org",
      humanApproval: "autonomous",
    },
  },
  {
    id: "nightly-erp-sync",
    label: "Bulk Quote-to-ERP Sync",
    summary: "High-volume structured sync across APIs with retry control",
    answers: {
      unstructuredInput: false,
      deterministicCommit: true,
      volumeProfile: "high",
      integrationComplexity: "multi-system",
      humanApproval: "autonomous",
    },
  },
];

const PATTERNS: Record<AutomationPatternId, AutomationRecommendation> = {
  "record-triggered-flow": {
    id: "record-triggered-flow",
    badge: "Declarative First",
    title: "Record-Triggered or Scheduled Flow",
    tagline: "Keep structured single-org mutations declarative and visible.",
    summary:
      "Your inputs are structured and execute inside Salesforce at manageable scale. Declarative Flow gives admins transparent maintenance with zero Apex governor ceremony or LLM latency.",
    whyThisFits: [
      "Deterministic field inputs mean a prompt layer would only add latency and nondeterminism.",
      "Single-org record boundaries let before-save Flows mutate fields with minimal DML cost.",
      "Clear entry criteria and Fault Paths keep lifecycle ownership auditable for CRM admins.",
    ],
    watchOuts: [
      "Enforce strict entry conditions so recursive updates never fire cascade Flow interviews.",
      "Keep one clear orchestration boundary per object instead of scattering multiple overlapping triggers.",
    ],
    blueprintSlug: "salesforce-agentforce-readiness",
    blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
    serviceName: "Salesforce Platform Strategy",
    serviceHref: "/platform-strategy",
    fieldNotesHref: "/field-notes?category=sf",
    fieldNotesLabel: "Explore Salesforce Field Notes",
  },
  "apex-queueable": {
    id: "apex-queueable",
    badge: "Enterprise Scale",
    title: "Apex Service + Queueable / Batch Pipeline",
    tagline: "Protect governor limits, bulkification, and cross-system retries.",
    summary:
      "Structured inputs paired with high volume or cross-system callouts quickly outgrow declarative Flows. A modular Apex domain/service layer with Queueable workers gives you strict transaction boundaries and retry control.",
    whyThisFits: [
      "Bulk DML, map-based query patterns, and Database.Savepoint prevent partial state corruption under load.",
      "Async Queueable or Finalizer workers isolate external API callouts from synchronous user saves.",
      "Idempotency keys and Dead-Letter logging keep multi-system retries safe when downstream endpoints flake.",
    ],
    watchOuts: [
      "Do not invoke non-bulkified subflows inside loops or fire external callouts from synchronous triggers.",
      "Separate integration retry logs from business records so ops teams can replay cleanly.",
    ],
    blueprintSlug: "salesforce-agentforce-readiness",
    blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
    serviceName: "Salesforce Platform Strategy",
    serviceHref: "/platform-strategy",
    fieldNotesHref: "/field-notes?category=sf",
    fieldNotesLabel: "Explore Salesforce Field Notes",
  },
  "split-lane-guardrails": {
    id: "split-lane-guardrails",
    badge: "Bounded AI + Deterministic Commit",
    title: "Split-Lane AI Extraction + Deterministic Commit",
    tagline: "Confine probabilistic AI to a schema lane; let deterministic code commit.",
    summary:
      "You need AI to interpret messy text or documents, yet strict transactional integrity, high volume, or external systems forbid autonomous writes. Isolate LLM extraction behind JSON schema validation and commit through deterministic Flow/Apex + outbox controls.",
    whyThisFits: [
      "AI proposes structured fields and confidence scores—never raw SQL/DML or unvalidated mutations.",
      "Strict deterministic validation & idempotency keys guard ERP/CRM writes and prevent duplicate side effects.",
      "Low-confidence or policy-flagged items automatically pause in a Human-in-the-Loop review queue.",
    ],
    watchOuts: [
      "Never allow an autonomous prompt loop to retry state-changing API calls without an idempotency key.",
      "Version prompts and golden regression suites alongside your deployment pipeline before rollout.",
    ],
    blueprintSlug: "workflow-automation-ai-guardrails",
    blueprintTitle: "Workflow Automation & AI Guardrail Blueprint",
    serviceName: "Operational Intelligence",
    serviceHref: "/operational-intelligence",
    fieldNotesHref: "/field-notes?category=ai",
    fieldNotesLabel: "Explore AI Systems Field Notes",
  },
  "bounded-agentforce": {
    id: "bounded-agentforce",
    badge: "Scoped Agentforce",
    title: "Bounded Agentforce Topic & Deterministic Actions",
    tagline: "Use reasoning inside Salesforce backed by narrow Flow/Apex tools.",
    summary:
      "Unstructured case or employee requests stay inside your Salesforce org at manageable scale. Bounded Agentforce works well here—provided topics stay tightly scoped, Permission Sets enforce least privilege, and every action routes through deterministic Flow or Apex.",
    whyThisFits: [
      "Conversational classification and summarization reduce manual triage inside Service/Sales Cloud.",
      "Invocable Flow and Apex actions constrain every mutation to tested business validation rules.",
      "Clear human escalation instructions prevent agents from guessing across ambiguous edge cases.",
    ],
    watchOuts: [
      "Audit profile and Permission Set sprawl before turning on agent grounding (Data 360 / RAG inheritance).",
      "Measure resolution rate against escalation false-confidence during a narrow sandbox pilot first.",
    ],
    blueprintSlug: "salesforce-agentforce-readiness",
    blueprintTitle: "Salesforce & Agentforce Readiness Checklist",
    serviceName: "AI & Agentforce",
    serviceHref: "/platform-strategy",
    fieldNotesHref: "/field-notes?category=sf",
    fieldNotesLabel: "Explore Salesforce Field Notes",
  },
};

export function evaluateAutomationArchitecture(
  answers: AutomationSelectorAnswers,
): AutomationRecommendation {
  if (!answers.unstructuredInput) {
    if (
      answers.volumeProfile === "high" ||
      answers.integrationComplexity === "multi-system" ||
      answers.humanApproval === "hitl"
    ) {
      return PATTERNS["apex-queueable"];
    }
    return PATTERNS["record-triggered-flow"];
  }

  if (
    answers.deterministicCommit ||
    answers.volumeProfile === "high" ||
    answers.integrationComplexity === "multi-system"
  ) {
    return PATTERNS["split-lane-guardrails"];
  }

  return PATTERNS["bounded-agentforce"];
}

export function encodeSelectorParams(
  answers: AutomationSelectorAnswers,
): string {
  const sp = new URLSearchParams();
  sp.set("u", answers.unstructuredInput ? "1" : "0");
  sp.set("d", answers.deterministicCommit ? "1" : "0");
  sp.set("v", answers.volumeProfile);
  sp.set("i", answers.integrationComplexity);
  sp.set("h", answers.humanApproval);
  return sp.toString();
}

export function decodeSelectorParams(
  search: string,
): AutomationSelectorAnswers {
  const sp = new URLSearchParams(search);
  const u = sp.get("u");
  const d = sp.get("d");
  const v = sp.get("v");
  const i = sp.get("i");
  const h = sp.get("h");

  return {
    unstructuredInput:
      u === "0"
        ? false
        : u === "1"
          ? true
          : DEFAULT_SELECTOR_ANSWERS.unstructuredInput,
    deterministicCommit:
      d === "0"
        ? false
        : d === "1"
          ? true
          : DEFAULT_SELECTOR_ANSWERS.deterministicCommit,
    volumeProfile:
      v === "low" || v === "high" ? v : DEFAULT_SELECTOR_ANSWERS.volumeProfile,
    integrationComplexity:
      i === "single-org" || i === "multi-system"
        ? i
        : DEFAULT_SELECTOR_ANSWERS.integrationComplexity,
    humanApproval:
      h === "autonomous" || h === "hitl"
        ? h
        : DEFAULT_SELECTOR_ANSWERS.humanApproval,
  };
}
