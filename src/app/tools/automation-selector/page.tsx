import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";
import MarketingPage from "@/components/Marketing/MarketingPage";
import HeroSection from "@/components/Marketing/sections/HeroSection";
import SectionContainer from "@/components/Marketing/sections/SectionContainer";
import CTABlock from "@/components/Marketing/sections/CTABlock";
import AutomationSelector from "@/components/Tools/AutomationSelector";

export const dynamic = "force-static";

export const metadata: Metadata = buildMetadata({
  title: "Flow vs. Apex vs. Agentforce? Architecture Selector",
  description:
    "Interactive 5-question architecture decision tree for choosing between Record-Triggered Flow, Apex Queueables, Split-Lane AI Guardrails, and Bounded Agentforce.",
  path: "/tools/automation-selector",
  ogImage: "/tools/automation-selector/opengraph-image",
});

export default function AutomationSelectorPage() {
  return (
    <MarketingPage>
      <HeroSection
        title="Flow vs. Apex vs. Agentforce?"
        subtitle="Answer five concrete architectural questions to pick the right pattern—before writing prompts, Apex triggers, or sprint scope."
        compact
      />

      <SectionContainer>
        <div className="mb-8 max-w-2xl">
          <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
            Adroit Architecture Decision Tree
          </div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-3xl">
            Match Your Constraints to the Right Pattern
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--ink-muted)]">
            Over-engineering simple field logic in Apex wastes sprint velocity—and pointing autonomous prompts directly at unguarded DML breaks data integrity. Use these five trade-off checks to pick a defensible design.
          </p>
        </div>

        <AutomationSelector />
      </SectionContainer>

      <CTABlock
        headline="Want a second set of architectural eyes before build sprint one?"
        body="Bring your scenario output to a 45-minute discovery session or download our matching Architecture Blueprint checklists."
        ctaLabel="Explore Architecture Blueprints"
        ctaHref="/blueprints"
      />
    </MarketingPage>
  );
}
