export type BlueprintSlug =
  | "salesforce-agentforce-readiness"
  | "workflow-automation-ai-guardrails"
  | "digital-experience-lead-flow-audit";

export interface BlueprintDefinition {
  slug: BlueprintSlug;
  title: string;
  shortLabel: string;
  eyebrow: string;
  serviceName: string;
  serviceHref: string;
  contactHref: string;
  pdfPath: string;
  pages: number;
  summary: string;
  highlights: readonly string[];
}

export const BLUEPRINTS: readonly BlueprintDefinition[] = [
  {
    slug: "salesforce-agentforce-readiness",
    title: "Salesforce & Agentforce Readiness Checklist",
    shortLabel: "Readiness Checklist (PDF)",
    eyebrow: "Salesforce Platform Strategy · 3-Page PDF",
    serviceName: "Salesforce Platform Strategy",
    serviceHref: "/platform-strategy",
    contactHref: "/contact?service=Salesforce+Platform+Strategy",
    pdfPath: "/resources/adroit-salesforce-agentforce-readiness-checklist.pdf",
    pages: 3,
    summary:
      "A 20-point architecture and governance rubric to evaluate whether your Salesforce data model, Flow/Apex surface, and permission boundaries are ready for Agentforce.",
    highlights: [
      "4-layer Agentforce readiness dependency diagram + 20 concrete checks across Object Hygiene, Permissions & Sharing, Flow/Apex Debt, and Data 360 prerequisites",
      "Common pre-Agentforce failure modes (permission sprawl leakage, cascade Flow collisions, stale RAG grounding) with concrete remediation fixes",
      "Visual readiness score scale (0–9, 10–15, 16–20) and 90-day phased hardening roadmap with sandbox exit gates",
      "Exact 2-week fixed-scope org audit checklist and pre-engagement preparation guide for IT and RevOps",
    ],
  },
  {
    slug: "workflow-automation-ai-guardrails",
    title: "Workflow Automation & AI Guardrail Blueprint",
    shortLabel: "Automation Blueprint (PDF)",
    eyebrow: "Operational Intelligence · 3-Page PDF",
    serviceName: "Operational Intelligence",
    serviceHref: "/operational-intelligence",
    contactHref: "/contact?service=Operational+Intelligence",
    pdfPath: "/resources/adroit-workflow-automation-ai-guardrail-blueprint.pdf",
    pages: 3,
    summary:
      "A scoring rubric and reference pattern for prioritizing high-leverage operational workflows while confining AI strictly inside deterministic guardrails.",
    highlights: [
      "2×2 automation priority quadrant + fillable 4-factor candidate scoring worksheet and worked inbound exception triage example",
      "Split-lane architecture schematic separating probabilistic AI extraction and schema gates from deterministic systems of truth",
      "12-point reliability sign-off checklist covering idempotency keys, post-commit outbox, confidence routing, and golden regression tests",
      "End-to-end exception-driven pipeline schematic, production failure-mode mitigations, and 2-week Operations Blueprint deliverables",
    ],
  },
  {
    slug: "digital-experience-lead-flow-audit",
    title: "Digital Experience & Salesforce Lead-Flow Audit Checklist",
    shortLabel: "Digital Audit Checklist (PDF)",
    eyebrow: "Digital Experience · 3-Page PDF",
    serviceName: "Digital Experience",
    serviceHref: "/digital-experience",
    contactHref: "/contact?service=Digital+Experience",
    pdfPath: "/resources/adroit-digital-experience-lead-flow-audit-checklist.pdf",
    pages: 3,
    summary:
      "A 20-point pre-launch and conversion audit covering buyer clarity, Core Web Vitals, WCAG 2.2 accessibility, and clean Salesforce lead capture.",
    highlights: [
      "End-to-end lead-flow delivery diagram + 20 audit checks across Buyer Clarity, Core Web Vitals, WCAG 2.2 Accessibility, and CRM Routing",
      "Architectural fit comparison between Next.js + Vercel and Salesforce Experience Cloud (LWR) plus high-cost pipeline leak fixes",
      "P0–P2 priority triage ladder separating immediate lead-pipeline blockers from Sprint 1 performance and Sprint 2 attribution work",
      "Adroit's audited release gates and exact scope of a 2-week Digital Experience & Lead-Flow Audit",
    ],
  },
] as const;

const BLUEPRINT_MAP = new Map<string, BlueprintDefinition>(
  BLUEPRINTS.map((item) => [item.slug, item]),
);

export function getBlueprintBySlug(slug: string): BlueprintDefinition | undefined {
  return BLUEPRINT_MAP.get(slug);
}
