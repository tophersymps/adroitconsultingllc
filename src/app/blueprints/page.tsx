import type { Metadata } from "next";
import Link from "next/link";
import { buildMetadata } from "@/lib/seo";
import { BLUEPRINTS } from "@/lib/blueprints";
import MarketingPage from "@/components/Marketing/MarketingPage";
import HeroSection from "@/components/Marketing/sections/HeroSection";
import SectionContainer from "@/components/Marketing/sections/SectionContainer";
import CTABlock from "@/components/Marketing/sections/CTABlock";
import TrackedBlueprintLink from "@/components/Marketing/TrackedBlueprintLink";

export const dynamic = "force-static";

export const metadata: Metadata = buildMetadata({
  title: "Architecture Blueprints & Checklists",
  description:
    "Download practical 3-page Salesforce, operational automation, and digital experience checklists—each with an interactive self-score diagnostic.",
  path: "/blueprints",
  ogImage: "/blueprints/opengraph-image",
});

export default function BlueprintsHubPage() {
  return (
    <MarketingPage>
      <HeroSection
        title="Architecture Blueprints & Checklists"
        subtitle="Practical field rubrics you can score interactively online or download as print-ready 3-page PDFs—no sales call required."
        compact
      />

      <SectionContainer>
        <div className="mb-10 max-w-2xl">
          <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
            Adroit Field Guides
          </div>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-3xl">
            Score Your Stack Before Committing Sprint Budget
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--ink-muted)]">
            Each blueprint pairs an interactive 60-second self-score diagnostic with a print-ready 3-page PDF spec. Read or score directly in your browser, grab the ungated PDF, or have a clean copy emailed to share internally.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          {BLUEPRINTS.map((bp, idx) => (
            <article
              key={bp.slug}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 shadow-sm transition-shadow hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
                    0{idx + 1} &middot; {bp.serviceName}
                  </span>
                  <span className="rounded bg-[var(--surface-sunken)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink-muted)]">
                    {bp.pages}-Page PDF
                  </span>
                </div>

                <h3 className="mt-3 text-xl font-bold leading-snug text-[var(--ink-heading)]">
                  <Link
                    href={`/blueprints/${bp.slug}`}
                    className="hover:text-[var(--accent-band)] transition-colors no-underline"
                  >
                    {bp.title}
                  </Link>
                </h3>

                <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                  {bp.summary}
                </p>

                <ul className="mt-4 space-y-2 border-t border-[var(--border-subtle)] pt-4">
                  {bp.highlights.slice(0, 2).map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-xs leading-relaxed text-[var(--ink-body)]"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[var(--accent-band)]"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-4">
                <Link
                  href={`/blueprints/${bp.slug}`}
                  className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-band)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] transition-colors no-underline"
                >
                  Open Diagnostic &amp; Preview &rarr;
                </Link>
                <TrackedBlueprintLink
                  slug={bp.slug}
                  href={bp.pdfPath}
                  source="hub"
                  className="inline-flex items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card-soft)] px-4 py-2 text-xs font-semibold text-[var(--ink-strong)] hover:border-[var(--ink-strong)] transition-colors no-underline"
                >
                  Download PDF Directly
                </TrackedBlueprintLink>
              </div>
            </article>
          ))}
        </div>
      </SectionContainer>

      <CTABlock
        headline="Want an engineering lead to walk your environment against these checks?"
        body="Bring your diagnostic summary to a 45-minute discovery session or scope a fixed 2-week architecture audit."
        ctaLabel="Request a Discovery Session"
        ctaHref="/contact?service=Multiple+Services"
      />
    </MarketingPage>
  );
}
