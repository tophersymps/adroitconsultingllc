import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildMetadata } from "@/lib/seo";
import { BLUEPRINTS, getBlueprintBySlug } from "@/lib/blueprints";
import MarketingPage from "@/components/Marketing/MarketingPage";
import HeroSection from "@/components/Marketing/sections/HeroSection";
import SectionContainer from "@/components/Marketing/sections/SectionContainer";
import CTABlock from "@/components/Marketing/sections/CTABlock";
import BlueprintDownloadCard from "@/components/Marketing/BlueprintDownloadCard";
import BlueprintDiagnosticWidget from "@/components/Marketing/BlueprintDiagnosticWidget";

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamic = "force-static";

export async function generateStaticParams() {
  return BLUEPRINTS.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const blueprint = getBlueprintBySlug(slug);
  if (!blueprint) return {};
  return buildMetadata({
    title: blueprint.title,
    description: blueprint.summary,
    path: `/blueprints/${blueprint.slug}`,
    ogImage: `/blueprints/${blueprint.slug}/opengraph-image`,
  });
}

export default async function BlueprintPage({ params }: Props) {
  const { slug } = await params;
  const blueprint = getBlueprintBySlug(slug);
  if (!blueprint) notFound();

  return (
    <MarketingPage>
      <HeroSection
        title={blueprint.title}
        subtitle={blueprint.summary}
        compact
      />

      <SectionContainer>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <Link
            href={blueprint.serviceHref}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink-strong)] transition-colors no-underline"
          >
            &larr; Back to {blueprint.serviceName}
          </Link>
          <Link
            href="/blueprints"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--ink-strong)] transition-colors no-underline"
          >
            View all blueprints &rarr;
          </Link>
        </div>

        <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
          <div>
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
              Inside This {blueprint.pages}-Page Guide
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-3xl">
              What&apos;s Covered
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--ink-muted)]">
              Built as a working internal rubric you can score yourself or share with engineering, RevOps, and leadership—not a sales brochure.
            </p>

            <ul className="mt-6 space-y-4">
              {blueprint.highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-base leading-relaxed text-[var(--ink-body)]"
                >
                  <svg
                    className="mt-1 h-5 w-5 flex-shrink-0 text-[var(--accent-band)]"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-6">
              <div className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ink-strong)]">
                Format &amp; Next Step
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                {blueprint.pages}-page print-ready US Letter PDF. Already know your top bottlenecks and want an objective external review?{" "}
                <Link
                  href={blueprint.contactHref}
                  className="font-semibold text-[var(--ink-icon-chip)] hover:underline no-underline"
                >
                  Request a 2-week diagnostic &rarr;
                </Link>
              </p>
            </div>
          </div>

          <BlueprintDownloadCard blueprint={blueprint} />
        </div>

        <BlueprintDiagnosticWidget blueprint={blueprint} />
      </SectionContainer>

      <CTABlock
        headline="Want us to run this audit across your live environment?"
        body="Request a 45-minute discovery session or kick off our fixed-scope 2-week diagnostic."
        ctaLabel={`Discuss ${blueprint.serviceName}`}
        ctaHref={blueprint.contactHref}
      />
    </MarketingPage>
  );
}
