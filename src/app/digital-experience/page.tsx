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
  DIGITAL_EXPERIENCE_PROOF_SLUGS,
  PUBLIC_ATLAS_SPOTLIGHTS,
  resolveProofPosts,
} from "@/lib/marketing-proof";

const pageSEO = buildMetadata({
  title: "Digital Experience",
  description:
    "Build digital experiences that drive conversion and connect directly to your operational systems, backed by AI-enhanced personalization.",
  path: "/digital-experience",
});

export const metadata: Metadata = {
  ...pageSEO,
  openGraph: {
    ...pageSEO.openGraph,
    type: "website",
    title: "Digital Experience | Adroit Consulting",
    description:
      "Professional web development, Salesforce-integrated digital experiences, and AI-enhanced UX for businesses that need more than a brochure site.",
  },
};

const CONTACT_HREF = "/contact?service=Digital+Experience";

const TRIGGERS = [
  {
    title: "Your Site Feels Disconnected From Sales Ops",
    description:
      "Inbound leads land in a generic mailbox or broken Web-to-Lead queue without attribution, routing context, or clean CRM handoff.",
  },
  {
    title: "Slow Mobile Pages Hurting Conversion",
    description:
      "Heavy client bundles, unoptimized images, and render-blocking scripts degrade Core Web Vitals right where prospective buyers first evaluate you.",
  },
  {
    title: "Customer or Partner Portals Falling Behind",
    description:
      "Your Salesforce Experience Cloud LWR portal or Next.js web app lacks cohesive design patterns, reliable deployments, or clean auth boundaries.",
  },
  {
    title: "Accessibility and Security Treated as Afterthoughts",
    description:
      "No automated testing guards your forms, navigation, or contrast before release—creating legal exposure and brittle user flows.",
  },
];

const MODULES = [
  {
    title: "Strategy & Information Architecture",
    items: [
      "Audience and messaging alignment for your key buyers",
      "Conversion-oriented page structures and user flows",
      "Content hierarchy, navigation design, and SEO foundations",
    ],
  },
  {
    title: "Design & Front-End Development",
    items: [
      "Distinctive visual design with accessible, responsive UX",
      "Component systems built for maintainability and scale",
      "Performance optimization for Core Web Vitals and mobile",
    ],
  },
  {
    title: "CMS & Platform Delivery",
    items: [
      "React/Next.js, WordPress, or Salesforce Experience Cloud",
      "Authoring workflows and content governance",
      "SEO, analytics, and consent instrumentation",
    ],
  },
  {
    title: "Integration & Operations",
    items: [
      "Lead capture into Salesforce (Web-to-Lead, API, or middleware)",
      "Forms, automation pipelines, and routing logic",
      "Hosting, release management, and ongoing support model",
    ],
  },
  {
    title: "AI-Enhanced Experiences",
    items: [
      "Intelligent search and content recommendations",
      "Personalized user journeys based on behavior and context",
      "Chatbot integration and AI-driven conversion optimization",
    ],
  },
];

const OUTCOMES = [
  "Stronger brand perception and credibility with your buyers",
  "Higher quality inbound leads through optimized conversion flows",
  "Lower content publishing friction for internal teams",
  "Clean handoff from marketing to sales operations via Salesforce integration",
  "Digital experiences that personalize to each visitor and hold their performance under real traffic",
];

const FAQS = [
  {
    question: "How do we choose between Next.js and Salesforce Experience Cloud?",
    answer:
      "Public marketing and content-heavy sites usually belong on Next.js for speed, SEO, and deployment agility; authenticated partner or customer portals grounded directly in Salesforce records often fit Experience Cloud (LWR) or an integrated Next.js portal.",
  },
  {
    question: "Can we modernize incrementally without a disruptive full rebuild?",
    answer:
      "Yes. We frequently start by fixing conversion flows, CRM lead capture, Core Web Vitals, or high-traffic landing pages first—or shipping a new web surface alongside your existing stack.",
  },
  {
    question: "What does your audited delivery chain check before launch?",
    answer:
      "Every build runs through TypeScript strict checks, automated tests covering auth/forms and access controls, WCAG reflow and contrast checks, and Core Web Vitals bundle inspection.",
  },
  {
    question: "Do you handle Salesforce lead routing and analytics instrumentation too?",
    answer:
      "Yes. Form submissions, UTM attribution, server-side validation, anti-spam protection, and clean Salesforce CRM routing are built as one connected flow—not tossed across separate vendors.",
  },
];

export default function DigitalExperience() {
  const proofPosts = resolveProofPosts(DIGITAL_EXPERIENCE_PROOF_SLUGS);
  const atlasPaths = [
    PUBLIC_ATLAS_SPOTLIGHTS["sf-omni-consultant"],
    PUBLIC_ATLAS_SPOTLIGHTS["ai-adoption"],
  ];

  return (
    <MarketingPage>
      <HeroSection
        title="Build Digital Experiences That Drive Conversion and Connect to Your Systems"
        subtitle="We build digital experiences that generate qualified demand and connect directly to your business systems, on React, Next.js, or Salesforce Experience Cloud."
        primaryCta={{
          label: "Discuss Your Digital Strategy",
          href: CONTACT_HREF,
        }}
        compact
      />

      <SectionContainer>
        <ScrollReveal>
          <div className="mx-auto max-w-3xl">
            <h2 className="text-3xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-4xl">
              Your Digital Presence as a Business Asset
            </h2>
            <p className="mt-6 text-lg leading-relaxed text-[var(--ink-muted)]">
              Your digital experience should work as both a brand asset and an
              operational system. Adroit designs and builds experiences that
              stay fast under load and are maintainable, with the security and
              governance your business requires. We build sites that adapt to
              each visitor, personalize their path, and connect directly to your
              operational systems.
            </p>
          </div>
        </ScrollReveal>
      </SectionContainer>

      <SectionContainer bg="gray">
        <ScrollReveal>
          <TriggersSection
            heading="Where Websites and Portals Lose Momentum"
            subtitle="Most buyers decide whether they trust your execution from your web experience long before booking a call."
            triggers={TRIGGERS}
          />
        </ScrollReveal>
      </SectionContainer>

      <SectionContainer>
        <ScrollReveal>
          <StarterEngagementCard
            title="2-Week Digital Experience & Lead-Flow Audit"
            duration="2 Weeks · Fixed Scope"
            summary="A hands-on review of your conversion paths, Core Web Vitals, accessibility compliance, and CRM lead handoff—resulting in a prioritized ship plan instead of vague design opinions."
            examines={[
              "Information architecture, key buyer journeys, and CTA clarity across mobile and desktop",
              "Core Web Vitals, bundle composition, rendering strategy, and caching headers",
              "Form reliability, anti-bot safeguards, UTM tracking, and Salesforce lead integration",
              "WCAG 2.2 accessibility (keyboard focus, 320px reflow, contrast) and security headers",
            ]}
            deliverables={[
              "Prioritized conversion, UX, and technical remediation audit",
              "Target information architecture and Salesforce lead-routing specification",
              "High-impact quick-win list your engineering or marketing team can ship immediately",
              "Scoped Next.js or Experience Cloud build proposal with milestones",
            ]}
            ctaLabel="Request Digital Audit"
            ctaHref={CONTACT_HREF}
            secondaryCta={{
              label: "Get the Audit Checklist (PDF)",
              href: "/blueprints/digital-experience-lead-flow-audit",
            }}
            footnote="Built the way we ship adroit.io itself: Next.js static/ISR speed, strict automated testing, accessibility checks, and security headers verified on every release."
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
            heading="Related Web, LWR & Accessibility Writing"
            subtitle="Explore how we approach Experience Cloud publishing, Next.js bundle boundaries, and accessibility engineering."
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
          headline="A digital presence engineered like production software."
          body="Every build passes our audited delivery chain covering security, accessibility, and performance checks before release."
          ctaLabel="Request a Digital Strategy Session"
          ctaHref={CONTACT_HREF}
        />
      </ScrollReveal>
    </MarketingPage>
  );
}
