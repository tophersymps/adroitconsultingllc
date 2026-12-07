import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildMetadata } from "@/lib/seo";
import { getSiteFeatures } from "@/lib/feature-flags-server";
import MarketingPage from "@/components/Marketing/MarketingPage";
import HeroSection from "@/components/Marketing/sections/HeroSection";
import SectionContainer from "@/components/Marketing/sections/SectionContainer";
import CTABlock from "@/components/Marketing/sections/CTABlock";
import AutomationSelector from "@/components/Tools/AutomationSelector";

export const revalidate = 60;

export const metadata: Metadata = buildMetadata({
  title: "Flow vs. Apex vs. Agentforce? Architecture Selector",
  description:
    "Interactive 8-constraint first-pass heuristic spanning Record-Triggered Flow, Scheduled Flow, Flow Approval Processes, Hybrid Invocable Apex, Queueable, Batch, and AI-Assisted patterns.",
  path: "/tools/automation-selector",
  ogImage: "/tools/automation-selector/opengraph-image",
});

export default async function AutomationSelectorPage() {
  const features = await getSiteFeatures();
  if (!features.salesforce_automation_selector) {
    notFound();
  }

  return (
    <MarketingPage>
      <HeroSection
        title="Flow vs. Apex vs. Agentforce?"
        subtitle="A first-pass heuristic across eight concrete constraints, before writing prompts, Apex triggers or sprint scope."
        compact
      />

      <SectionContainer>
        <div className="mb-8 max-w-2xl">
          <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
            Adroit Architecture Heuristic
          </div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-3xl">
            Pressure-Test Entry Point, Commit Lane &amp; Team Fit
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--ink-muted)]">
            Over-engineering simple field updates wastes sprint budget, while starting approvals or multi-system integration inside the wrong Salesforce entry point locks in rework. Step through all eight constraints to see which starting pattern fits.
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
