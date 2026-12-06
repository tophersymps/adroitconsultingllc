import Link from "next/link";
import Button from "@/components/Marketing/ui/Button";

type Props = {
  eyebrow?: string;
  title: string;
  duration: string;
  summary: string;
  examines: readonly string[];
  deliverables: readonly string[];
  ctaLabel: string;
  ctaHref: string;
  secondaryCta?: {
    label: string;
    href: string;
  };
  footnote?: string;
};

export default function StarterEngagementCard({
  eyebrow = "Starter Engagement",
  title,
  duration,
  summary,
  examines,
  deliverables,
  ctaLabel,
  ctaHref,
  secondaryCta,
  footnote,
}: Props) {
  return (
    <div className="rounded-2xl border border-[var(--border-default)] border-t-[3px] border-t-[var(--accent-band)] bg-[var(--surface-card)] p-8 lg:p-10 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
          {eyebrow}
        </span>
        <span className="rounded-full bg-[var(--accent-icon-chip)] px-3 py-1 font-mono text-xs font-semibold text-[var(--ink-icon-chip)]">
          {duration}
        </span>
      </div>

      <h2 className="mt-4 text-2xl font-bold tracking-tight text-[var(--ink-strong)] sm:text-3xl">
        {title}
      </h2>
      <p className="mt-3 max-w-3xl text-lg leading-relaxed text-[var(--ink-muted)]">
        {summary}
      </p>

      <div className="mt-8 grid gap-8 border-t border-[var(--border-default)] pt-8 md:grid-cols-2">
        <div>
          <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ink-strong)]">
            What we review
          </h3>
          <ul className="mt-4 space-y-3">
            {examines.map((item) => (
              <li key={item} className="flex items-start gap-3 text-[var(--ink-muted)]">
                <svg className="mt-1 h-5 w-5 flex-shrink-0 text-[var(--ink-icon-chip)]" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                </svg>
                <span className="text-base leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--ink-strong)]">
            What you walk away with
          </h3>
          <ul className="mt-4 space-y-3">
            {deliverables.map((item) => (
              <li key={item} className="flex items-start gap-3 text-[var(--ink-muted)]">
                <svg className="mt-1 h-5 w-5 flex-shrink-0 text-[var(--accent-band)]" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-base leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-default)] pt-6">
        <div className="text-sm text-[var(--ink-muted)] max-w-xl">
          {footnote ?? "Every deliverable belongs to your team whether you continue with Adroit or execute internally."}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {secondaryCta && (
            <Link
              href={secondaryCta.href}
              className="inline-flex items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-page)] px-5 py-3 text-sm font-semibold text-[var(--ink-strong)] transition-colors hover:bg-[var(--surface-card-soft)] no-underline"
            >
              {secondaryCta.label}
            </Link>
          )}
          <Button variant="primary" href={ctaHref}>
            {ctaLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
