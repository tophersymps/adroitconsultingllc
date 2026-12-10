import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { buildMetadata } from "@/lib/seo";
import { getSiteFeatures } from "@/lib/feature-flags-server";
import MarketingPage from "@/components/Marketing/MarketingPage";
import HeroSection from "@/components/Marketing/sections/HeroSection";
import SectionContainer from "@/components/Marketing/sections/SectionContainer";
import CTABlock from "@/components/Marketing/sections/CTABlock";
import WorkflowSavingsEstimator from "@/components/Tools/WorkflowSavingsEstimator";

export const revalidate = 60;

export const metadata: Metadata = buildMetadata({
  title: "Workflow Savings & Capacity Estimator",
  description:
    "Interactive operational workload model estimating annual savings potential and team capacity reclaimed across CRM, RevOps, Finance, and AI workflows—accounting for exceptions and human review.",
  path: "/tools/workflow-savings-estimator",
  ogImage: "/tools/workflow-savings-estimator/opengraph-image",
});

export default async function WorkflowSavingsEstimatorPage() {
  const features = await getSiteFeatures();
  if (!features.workflow_savings_estimator) {
    notFound();
  }

  return (
    <MarketingPage>
      <HeroSection
        title="Workflow Savings & Capacity Estimator"
        subtitle="Model realistic annual savings potential and team hours reclaimed—subtracting exception handling and human review overhead."
        compact
      />

      <SectionContainer>
        <div className="mb-8 max-w-2xl">
          <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
            Operational Intelligence Model
          </div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-3xl">
            Quantify Manual Drag Before Choosing What to Automate
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--ink-muted)]">
            Most automation calculators assume zero exceptions. Adjust volume, handling time, escalation rate, and human review effort to see where capacity actually opens up across Salesforce, RevOps, back-office, or AI-assisted workflows.
          </p>
        </div>

        <WorkflowSavingsEstimator />
      </SectionContainer>

      <CTABlock
        headline="Want to pressure-test exception drivers on your live workflow?"
        body="Bring your scenario summary to a discovery conversation or explore our Architecture Blueprints."
        ctaLabel="Explore Architecture Blueprints"
        ctaHref="/blueprints"
      />
    </MarketingPage>
  );
}
