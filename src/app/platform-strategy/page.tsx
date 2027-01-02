import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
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
  PLATFORM_STRATEGY_PROOF_SLUGS,
  PUBLIC_ATLAS_SPOTLIGHTS,
  resolveProofPosts,
} from "@/lib/marketing-proof";

const pageSEO = buildMetadata({
  title: "Salesforce Platform Strategy",
  description:
    "Salesforce implementation, architecture, and optimization: org design, integrations, AI readiness, and Agentforce planning.",
  path: "/platform-strategy",
});

export const metadata: Metadata = {
  ...pageSEO,
  openGraph: {
    ...pageSEO.openGraph,
    type: "website",
    title: "Salesforce Platform Strategy | Adroit Consulting",
    description:
      "Salesforce architecture, integration, adoption, and AI-readiness consulting for growing businesses with complex, real-world environments.",
  },
};

const CONTACT_HREF = "/contact?service=Salesforce+Platform+Strategy";

const TRIGGERS = [
  {
    title: "Org Sprawl and Slow Releases",
    description:
      "Overlapping Flows, legacy workflow rules, and unmanaged triggers make small changes risky and release cycles drag on.",
  },
  {
    title: "Agentforce Ambition Without Data Readiness",
    description:
      "Leadership wants to pilot Agentforce, but account hierarchies, duplicate records, and overly permissive sharing would expose the wrong context.",
  },
  {
    title: "Permission Creep Across Teams",
    description:
      "Cloned profiles and ad-hoc permission sets leave security boundaries unclear and compliance reviews painful to audit.",
  },
  {
    title: "Low Sales or Service Adoption",
    description:
      "Reps keep side spreadsheets because logging deals or resolving cases in Salesforce takes too many clicks and manual lookups.",
  },
];

const MODULES = [
  {
    title: "Salesforce Architecture & Roadmapping",
    items: [
      "Org assessment and platform maturity evaluation",
      "Capability gap analysis across Sales, Service, and Experience Clouds",
      "Multi-release implementation roadmap tied to business milestones",
    ],
  },
  {
    title: "Implementation & Optimization",
    items: [
      "Sales Cloud, Service Cloud, and Experience Cloud architecture",
      "Object model design and automation patterns (Flow, Apex, triggers)",
      "Legacy process redesign and technical debt reduction",
    ],
  },
  {
    title: "Integration & Data Strategy",
    items: [
      "API-led integration design (MuleSoft, middleware, direct API)",
      "Data migration, cleansing, and governance frameworks",
      "Reporting and analytics enablement (CRM Analytics, dashboards)",
    ],
  },
  {
    title: "Adoption & Governance",
    items: [
      "Role-based enablement programs and training",
      "Admin center of excellence setup",
      "Release governance, sandbox strategy, and change control",
    ],
  },
  {
    title: "AI Readiness & Agentforce",
    items: [
      "AI maturity assessment and data readiness evaluation",
      "Agentforce planning, agent design workshops, and early implementation",
      "Einstein feature enablement and predictive capability rollout",
    ],
  },
];

const OUTCOMES = [
  "A Salesforce org that moves from system of record to system of action",
  "Faster cycle times across sales and service motions",
  "Improved data quality, reporting confidence, and decision speed",
  "Higher user adoption through process-fit design",
  "AI-ready data and architecture, with a clear path to Agentforce",
];

const FAQS = [
  {
    question: "Do we need a full-time Salesforce admin before working with you?",
    answer:
      "No. Many engagements start without dedicated internal staff. We stabilize the org, establish release and permission conventions, and train your operations lead or future admin on how to run it safely.",
  },
  {
    question: "Can you work alongside our existing internal IT or RevOps team?",
    answer:
      "Yes. We treat internal admins and engineers as peers: pairing on architecture decisions, code reviews, and sandbox governance rather than locking changes behind a black-box vendor model.",
  },
  {
    question: "Are we too early for Agentforce if our org still has legacy automation?",
    answer:
      "Often yes, and telling you where to clean up first saves wasted licensing and failed pilots. Our readiness diagnostic maps exact prerequisites across data model, permissions, and Flow/Apex boundaries before enabling agents.",
  },
  {
    question: "How are engagements structured: fixed scope or retainer?",
    answer:
      "We start with a fixed-scope 2-week diagnostic so deliverables, timeline, and budget are explicit upfront. Ongoing implementation runs in bounded 4-to-12-week delivery sprints.",
  },
];

export default function PlatformStrategy() {
  const proofPosts = resolveProofPosts(PLATFORM_STRATEGY_PROOF_SLUGS);
  const atlasPaths = [
    PUBLIC_ATLAS_SPOTLIGHTS["salesforce-architect"],
    PUBLIC_ATLAS_SPOTLIGHTS["sf-agentforce-specialist"],
  ];

  return (
    <MarketingPage>
      <HeroSection
        title="Architect the Salesforce Foundation Your Business Runs On"
        subtitle="We design and implement Salesforce orgs that unify data, automate processes, and make AI adoption practical."
        primaryCta={{
          label: "Request a Salesforce Assessment",
          href: CONTACT_HREF,
        }}
        compact
      />

      <SectionContainer>
        <ScrollReveal>
          <div className="mx-auto max-w-3xl">
            <h2 className="text-3xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-4xl">
              Salesforce Strategy That Connects Capability to Outcomes
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-[var(--ink-muted)]">
              Adroit delivers Salesforce engagements that connect platform
              capabilities to the business processes they serve. We focus on
              clear data models, automation logic, and user experience so teams
              work faster with confidence. As your org matures, we help you
              evaluate and adopt AI capabilities like Agentforce on a realistic
              timeline.
            </p>
          </div>
        </ScrollReveal>
      </SectionContainer>

      <SectionContainer bg="gray">
        <ScrollReveal>
          <TriggersSection
            heading="Signs Your Org Needs Architectural Attention"
            subtitle="Teams usually reach out when Salesforce growth outpaces the decisions made during initial setup."
            triggers={TRIGGERS}
          />
        </ScrollReveal>
      </SectionContainer>

      <SectionContainer>
        <ScrollReveal>
          <StarterEngagementCard
            title="2-Week Salesforce Org & Agentforce Readiness Audit"
            duration="2 Weeks · Fixed Scope"
            summary="A bounded diagnostic of your production org, automation surface, permission boundaries, and AI prerequisites, built for leadership teams planning their next 90 days."
            examines={[
              "Core object model, data hygiene, and integration touchpoints across Sales and Service Clouds",
              "Flow, Apex, and trigger execution order alongside technical debt hotspots",
              "Profile, Permission Set Group, and sharing boundaries required before Agentforce rollout",
              "Release workflow, sandbox strategy, and deployment failure points",
            ]}
            deliverables={[
              "Architecture health scorecard with concrete security and data-model findings",
              "Prioritized 90-day remediation and modernization roadmap tied to business impact",
              "Agentforce readiness brief outlining safe first use cases and data prerequisites",
              "Executive readout walkthrough with clear build-vs-defer recommendations",
            ]}
            ctaLabel="Request Readiness Audit"
            ctaHref={CONTACT_HREF}
            secondaryCta={{
              label: "Get the Readiness Checklist (PDF)",
              href: "/blueprints/salesforce-agentforce-readiness",
            }}
          />
        </ScrollReveal>
      </SectionContainer>

      <SectionContainer bg="gray">
        <ScrollReveal>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-4xl">
            Service Modules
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
            heading="Related Salesforce Writing & Curricula"
            subtitle="Read the technical playbooks we apply in client orgs across API failure modes, permission migrations, Shield boundaries, and Agentforce architecture."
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
          headline="Build a Salesforce org your teams actually use, with the governance to keep it that way."
          ctaLabel="Request a Salesforce Assessment"
          ctaHref={CONTACT_HREF}
        />
      </ScrollReveal>
    </MarketingPage>
  );
}
