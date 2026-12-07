export interface ContactScopeProfile {
  key: string;
  badge: string;
  headline: string;
  durationLabel: string;
  weekOne: readonly string[];
  weekTwo: readonly string[];
  discoveryAgenda: readonly string[];
  helpfulToBring: readonly string[];
  blueprintHref: string;
  blueprintLabel: string;
}

const DEFAULT_SCOPE: ContactScopeProfile = {
  key: "default",
  badge: "No-Obligation Kickoff",
  headline: "What Happens After You Reach Out",
  durationLabel: "45-Min Discovery + Scoped 2-Week Blueprint",
  weekOne: [
    "Review your active Salesforce org, automation flows, and bottleneck metrics.",
    "Map permission boundaries, data dependencies, and failure-mode risks.",
  ],
  weekTwo: [
    "Deliver a prioritized build roadmap with explicit acceptance gates.",
    "Leave you with a clear Phase 1 execution spec your team owns outright.",
  ],
  discoveryAgenda: [
    "Pinpoint which workflow or org bottleneck has the clearest 90-day leverage.",
    "Spot hidden prerequisites (sharing sprawl, brittle flows, or data hygiene gaps).",
    "Agree whether a 2-week architecture blueprint or targeted sprint makes sense.",
  ],
  helpfulToBring: [
    "Top 1-2 bottlenecks slowing down RevOps, Service, or Engineering",
    "Rough team footprint or active Salesforce / web stack overview (optional)",
  ],
  blueprintHref: "/blueprints",
  blueprintLabel: "Preview All 3 Architecture Blueprints",
};

const SERVICE_SCOPES: Record<string, ContactScopeProfile> = {
  "Salesforce Platform Strategy": {
    key: "Salesforce Platform Strategy",
    badge: "Platform Strategy",
    headline: "Typical 2-Week Org & Architecture Audit",
    durationLabel: "2-Week Fixed-Scope Deliverable",
    weekOne: [
      "Audit custom objects, Flow vs. Apex trigger collisions, and permission sprawl.",
      "Trace governor pressure points, integration boundaries, and test coverage debt.",
    ],
    weekTwo: [
      "Deliver prioritized remediation sequencing before new Agentforce or Cloud rollouts.",
      "Hand over target data-model diagrams and sandbox release gates.",
    ],
    discoveryAgenda: [
      "Walk through current org pain (slow releases, Flow collisions, or tech debt).",
      "Clarify upcoming initiatives (Agentforce, Data 360, or CPQ/Billing shifts).",
      "Scope sandbox read access vs. artifact review milestones.",
    ],
    helpfulToBring: [
      "Recent deployment pain points or governor limit incidents",
      "Any planned Salesforce releases over the next 2 quarters",
    ],
    blueprintHref: "/blueprints/salesforce-agentforce-readiness",
    blueprintLabel: "Readiness Checklist Blueprint",
  },
  "Operational Intelligence": {
    key: "Operational Intelligence",
    badge: "Operational Intelligence",
    headline: "Typical 2-Week Automation & Guardrails Blueprint",
    durationLabel: "2-Week Fixed-Scope Deliverable",
    weekOne: [
      "Score candidate workflows across rework volume, exception rate, and data keys.",
      "Separate probabilistic AI extraction steps from deterministic system commits.",
    ],
    weekTwo: [
      "Design JSON schema gates, idempotency keys, and Human-in-the-Loop queues.",
      "Deliver end-to-end architecture spec + golden regression test plan.",
    ],
    discoveryAgenda: [
      "Examine manual handoffs and exception queues eating ops capacity today.",
      "Identify where deterministic rules belong vs. bounded LLM classification.",
      "Confirm auditability and rollback criteria before Phase 1 build.",
    ],
    helpfulToBring: [
      "1-2 repetitive workflows with frequent exceptions or manual copy-paste",
      "Systems of record involved (Salesforce, ERP, billing, email queues)",
    ],
    blueprintHref: "/blueprints/workflow-automation-ai-guardrails",
    blueprintLabel: "AI Guardrail Blueprint",
  },
  "Digital Experience": {
    key: "Digital Experience",
    badge: "Digital Experience",
    headline: "Typical 2-Week Lead-Flow & Core Web Vitals Audit",
    durationLabel: "2-Week Fixed-Scope Deliverable",
    weekOne: [
      "Trace end-to-end form attribution, CRM routing latency, and silent drop-offs.",
      "Benchmark Core Web Vitals, SSR caching hygiene, and WCAG accessibility.",
    ],
    weekTwo: [
      "Deliver prioritized conversion & technical SEO remediation backlog.",
      "Specify clean CRM instrumentation so marketing-to-sales handoffs never vanish.",
    ],
    discoveryAgenda: [
      "Inspect high-intent landing/conversion flows losing leads or attribution.",
      "Identify rendering bottlenecks across Next.js, Experience Cloud, or CMS layers.",
      "Prioritize quick wins shippable in Sprint 1 without a full rebuild.",
    ],
    helpfulToBring: [
      "Key conversion URLs (lead forms, booking pages, or portals)",
      "Current analytics & CRM routing tools (HubSpot, Salesforce, GA4)",
    ],
    blueprintHref: "/blueprints/digital-experience-lead-flow-audit",
    blueprintLabel: "Lead-Flow Audit Blueprint",
  },
  "AI & Agentforce": {
    key: "AI & Agentforce",
    badge: "AI & Agentforce",
    headline: "Typical 2-Week Agentforce Readiness & Pilot Spec",
    durationLabel: "2-Week Fixed-Scope Deliverable",
    weekOne: [
      "Validate Data 360 grounding freshness, Permission Sets, and topic boundaries.",
      "Identify deterministic Flow/Apex actions an agent may safely invoke.",
    ],
    weekTwo: [
      "Deliver pilot topic design, human escalation rules, and evaluation rubric.",
      "Define measurable acceptance thresholds before sandbox-to-prod promotion.",
    ],
    discoveryAgenda: [
      "Pressure-test candidate Agentforce use cases against org readiness.",
      "Separate high-signal bounded topics from risky open-ended automation.",
      "Confirm evaluation dataset and HITL escalation posture.",
    ],
    helpfulToBring: [
      "Candidate service or sales workflow you want to augment",
      "High-level security/compliance guardrails your team requires",
    ],
    blueprintHref: "/blueprints/salesforce-agentforce-readiness",
    blueprintLabel: "Agentforce Readiness Blueprint",
  },
  "Multiple Services": {
    key: "Multiple Services",
    badge: "Cross-Stack Advisory",
    headline: "Typical 2-Week Cross-System Sequence Plan",
    durationLabel: "2-Week Fixed-Scope Deliverable",
    weekOne: [
      "Audit handoffs across CRM, operational automation pipelines, and web intake.",
      "Identify which foundational fix unlocks downstream initiatives first.",
    ],
    weekTwo: [
      "Deliver sequenced 90-day roadmap aligning platform, AI, and experience work.",
      "Define clean boundaries between internal owners and sprint deliverables.",
    ],
    discoveryAgenda: [
      "Untangle competing priorities across Salesforce, AI tooling, and web intake.",
      "Establish dependency order so Sprint 1 unblocks rather than adds rework.",
      "Align leadership and engineering on measurable milestone criteria.",
    ],
    helpfulToBring: [
      "Top 2-3 competing initiatives fighting for engineering bandwidth",
      "Target go-live milestones or board/executive commitments",
    ],
    blueprintHref: "/blueprints",
    blueprintLabel: "Browse Architecture Blueprints",
  },
};

export function getContactScopeProfile(service: string): ContactScopeProfile {
  return SERVICE_SCOPES[service] ?? DEFAULT_SCOPE;
}
