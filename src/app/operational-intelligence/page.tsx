import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata } from "@/lib/seo";
import FeatureGate from "@/components/FeatureGate";
import HeroSection from "@/components/Marketing/sections/HeroSection";
import SectionContainer from "@/components/Marketing/sections/SectionContainer";
import ServiceModule from "@/components/Marketing/sections/ServiceModule";
import TriggersSection from "@/components/Marketing/sections/TriggersSection";
import StarterEngagementCard from "@/components/Marketing/sections/StarterEngagementCard";
import ProofOfCraftSection from "@/components/Marketing/sections/ProofOfCraftSection";
import ServiceFaqSection from "@/components/Marketing/sections/ServiceFaqSection";
import CTABlock from "@/components/Marketing/sections/CTABlock";
import ScrollReveal from "@/components/Marketing/effects/ScrollReveal";
import StaggerChildren from "@/components/Marketing/effects/StaggerChildren";
import MarketingPage from "@/components/Marketing/MarketingPage";
import {
  OPERATIONAL_INTELLIGENCE_PROOF_SLUGS,
  PUBLIC_ATLAS_SPOTLIGHTS,
  resolveProofPosts,
} from "@/lib/marketing-proof";

const pageSEO = buildMetadata({
  title: "Operational Intelligence",
  description:
    "Turn process complexity into operational advantage with intelligent automation, cross-system integration, and real-time operational analytics.",
  path: "/operational-intelligence",
});

export const metadata: Metadata = {
  ...pageSEO,
  openGraph: {
    ...pageSEO.openGraph,
    type: "website",
    title: "Operational Intelligence | Adroit Consulting",
    description:
      "Workflow automation, AI-augmented processes, and operational analytics for teams running operations at scale.",
  },
};

const CONTACT_HREF = "/contact?service=Operational+Intelligence";

const TRIGGERS = [
  {
    title: "Manual Spreadsheet Swivel-Chair Work",
    description:
      "Operations staff copy data between CRM, billing, ERP, and ticketing tools every week just to keep statuses in sync.",
  },
  {
    title: "Silent Sync Failures and Split State",
    description:
      "A record updates in one system and drops before the webhook or batch job lands, forcing engineers to reconcile mismatches by hand.",
  },
  {
    title: "Approval Queues With Zero SLA Visibility",
    description:
      "Deals, onboarding requests, and exceptions stall in inboxes because routing rules and escalation thresholds live in people's heads.",
  },
  {
    title: "Fragile AI Prototypes Without Guardrails",
    description:
      "Teams experiment with LLM prompts for triage or document extraction, but lack deterministic fallbacks, timeout budgets, and audit logs.",
  },
];

const MODULES = [
  {
    title: "Process Discovery & Prioritization",
    items: [
      "Current-state workflow mapping and stakeholder interviews",
      "ROI-based automation sequencing and opportunity scoring",
      "Risk, control, and compliance assessment",
    ],
  },
  {
    title: "Workflow Automation",
    items: [
      "Salesforce Flow, orchestration, and platform event design",
      "Approvals, routing, and exception handling patterns",
      "SLA-aware case and request management",
    ],
  },
  {
    title: "Cross-System Integration",
    items: [
      "Salesforce-ERP-service desk integration architecture",
      "Event-driven process triggers and middleware design",
      "Data synchronization rules and conflict safeguards",
    ],
  },
  {
    title: "Operational Analytics",
    items: [
      "KPI dashboard design and real-time operational visibility",
      "Alerting, threshold monitoring, and escalation rules",
      "Continuous improvement feedback loops and trend analysis",
    ],
  },
  {
    title: "AI-Augmented Workflows",
    items: [
      "Intelligent document processing and data extraction",
      "AI-assisted decision routing and case classification",
      "Predictive escalation, anomaly detection, and early warning systems",
    ],
  },
];

const OUTCOMES = [
  "Reduced manual processing effort across departments",
  "Fewer operational errors and rework cycles",
  "Faster response times for internal and external stakeholders",
  "Greater process transparency and real-time visibility for leadership",
  "Systems that resolve routine work automatically and escalate what needs a person",
];

const FAQS = [
  {
    question: "How do you decide what is worth automating first?",
    answer:
      "We score each candidate workflow by volume, manual rework cost, failure blast radius, and integration readiness, shipping the highest-leverage bottlenecks before touching edge cases.",
  },
  {
    question: "Where should AI sit inside an operational workflow vs. deterministic rules?",
    answer:
      "Use deterministic code and Flow for financial calculations, permissions, and state transitions, and confine AI to classification, extraction, and summarization behind explicit validation gates.",
  },
  {
    question: "Do you replace our ERP or ticketing system?",
    answer:
      "No. We treat Salesforce, your ERP, and service desk tools as a coordinated system, designing event-driven boundaries, outbox/retry safeguards, and clear ownership for every record.",
  },
  {
    question: "How do we monitor automations once they are live?",
    answer:
      "Every automated flow ships with explicit error paths, idempotency checks, SLA thresholds, and exception views so your ops team sees issues immediately instead of discovering them weeks later.",
  },
];

export default function OperationalIntelligence() {
  const proofPosts = resolveProofPosts(OPERATIONAL_INTELLIGENCE_PROOF_SLUGS);
  const atlasPaths = [
    PUBLIC_ATLAS_SPOTLIGHTS["agentic-ai"],
    PUBLIC_ATLAS_SPOTLIGHTS["sf-data360-consultant"],
  ];

  return (
    <MarketingPage>
      <HeroSection
        title="Turn Process Complexity into Operational Advantage"
        subtitle="We design and implement intelligent automation programs that eliminate repetitive effort, embed AI where it matters, and give your teams real-time visibility into what's working."
        primaryCta={{
          label: "Request an Operations Review",
          href: CONTACT_HREF,
        }}
        compact
      />

      <SectionContainer>
        <ScrollReveal>
          <div className="mx-auto max-w-3xl">
            <h2 className="text-3xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-4xl">
              Automation Judged by Decision Quality and Speed
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-[var(--ink-muted)]">
              Automation pays off when it improves decision quality and
              execution speed. Adroit maps processes end to end, finds the
              high-friction bottlenecks, and builds automation you can monitor.
              We embed intelligence into your workflows so systems handle the
              routine, flag the exceptions, and give your teams the insight to
              act.
            </p>
            <FeatureGate flag="workflow_savings_estimator">
              <div className="mt-8 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
                    Interactive Workload Model
                  </div>
                  <div className="mt-1 text-base font-bold text-[var(--ink-heading)]">
                    Workflow Savings &amp; Capacity Estimator
                  </div>
                  <p className="mt-1 text-sm text-[var(--ink-muted)]">
                    Estimate hours reclaimed and realistic savings potential, accounting for exceptions and human review.
                  </p>
                </div>
                <Link
                  href="/tools/workflow-savings-estimator"
                  className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[var(--accent-band)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] transition-colors no-underline"
                >
                  Open Estimator &rarr;
                </Link>
              </div>
            </FeatureGate>
          </div>
        </ScrollReveal>
      </SectionContainer>

      <SectionContainer bg="gray">
        <ScrollReveal>
          <TriggersSection
            heading="Bottlenecks Worth Fixing First"
            subtitle="If your operations team spends more time chasing status and reconciling exports than serving customers, start here."
            triggers={TRIGGERS}
          />
        </ScrollReveal>
      </SectionContainer>

      <SectionContainer>
        <ScrollReveal>
          <StarterEngagementCard
            title="2-Week Workflow Bottleneck & Automation Blueprint"
            duration="2 Weeks · Fixed Scope"
            summary="An end-to-end mapping of your highest-friction operational workflow across CRM, service desk, and back-office tools, identifying exactly where deterministic automation and AI earn their keep."
            examines={[
              "End-to-end handoffs, approval queues, and manual reconciliation steps across core teams",
              "Existing Flow triggers, API sync patterns, and failure recovery behavior",
              "Candidate steps for AI triage or document extraction alongside strict human escalation bounds",
              "Core KPI baselines, SLA gaps, and alert visibility requirements",
            ]}
            deliverables={[
              "Prioritized automation opportunity matrix ranked by effort vs. operational payback",
              "Target workflow & integration architecture specifying failure handling and retries",
              "AI guardrail specification separating deterministic business rules from model steps",
              "Implementation sprint plan with defined milestones and acceptance criteria",
            ]}
            ctaLabel="Request Operations Blueprint"
            ctaHref={CONTACT_HREF}
            secondaryCta={{
              label: "Get the Automation Blueprint (PDF)",
              href: "/blueprints/workflow-automation-ai-guardrails",
            }}
          />
        </ScrollReveal>
      </SectionContainer>

      <SectionContainer bg="gray">
        <ScrollReveal>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-4xl">
            Capabilities
          </h2>
        </ScrollReveal>
        <StaggerChildren className="mt-10 grid gap-8 md:grid-cols-2" stagger={0.12}>
          {MODULES.map((m) => (
            <ScrollReveal key={m.title} direction="up">
              <ServiceModule {...m} />
            </ScrollReveal>
          ))}
        </StaggerChildren>
      </SectionContainer>

      <SectionContainer>
        <ScrollReveal>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-4xl">
            Outcomes
          </h2>
        </ScrollReveal>
        <StaggerChildren className="mt-8 grid gap-4 md:grid-cols-2" stagger={0.1}>
          {OUTCOMES.map((item) => (
            <ScrollReveal key={item} direction="left">
              <div className="flex items-start gap-3 text-lg text-[var(--ink-muted)]">
                <svg className="mt-1 h-6 w-6 flex-shrink-0 text-[var(--accent-band)]" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>{item}</span>
              </div>
            </ScrollReveal>
          ))}
        </StaggerChildren>
      </SectionContainer>

      <SectionContainer bg="gray">
        <ScrollReveal>
          <ProofOfCraftSection
            heading="Related Automation & AI Playbooks"
            subtitle="See how we design deterministic failure recovery, Salesforce Flow execution boundaries, and deadline budgets for reliable AI workflows."
            posts={proofPosts}
            atlasPaths={atlasPaths}
          />
        </ScrollReveal>
      </SectionContainer>

      <SectionContainer>
        <ScrollReveal>
          <ServiceFaqSection items={FAQS} />
        </ScrollReveal>
      </SectionContainer>

      <ScrollReveal direction="none">
        <CTABlock
          headline="Complexity is the job. We'll help you run it."
          ctaLabel="Request an Operational Intelligence Workshop"
          ctaHref={CONTACT_HREF}
        />
      </ScrollReveal>
    </MarketingPage>
  );
}
