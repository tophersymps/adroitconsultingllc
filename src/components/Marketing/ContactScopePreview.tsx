"use client";

import Link from "next/link";
import { getContactScopeProfile } from "@/lib/contact-scopes";

interface ContactScopePreviewProps {
  service: string;
}

export default function ContactScopePreview({
  service,
}: ContactScopePreviewProps) {
  const profile = getContactScopeProfile(service);

  return (
    <aside
      aria-label="Engagement deliverable preview"
      aria-live="polite"
      className="rounded-2xl border border-[var(--border-default)] border-t-[4px] border-t-[var(--accent-band)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
          {profile.badge}
        </span>
        <span className="rounded bg-[var(--surface-sunken)] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink-muted)]">
          {profile.durationLabel}
        </span>
      </div>

      <h2 className="mt-2.5 text-lg font-bold tracking-tight text-[var(--ink-heading)]">
        {profile.headline}
      </h2>

      <div className="mt-4 space-y-4 border-t border-[var(--border-subtle)] pt-4">
        <div>
          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-heading)]">
            Week 1 Focus
          </h3>
          <ul className="mt-1.5 space-y-1.5">
            {profile.weekOne.map((item) => (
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

        <div>
          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-heading)]">
            Week 2 Deliverables
          </h3>
          <ul className="mt-1.5 space-y-1.5">
            {profile.weekTwo.map((item) => (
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

        <div className="border-t border-[var(--border-subtle)] pt-3">
          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
            What the Initial 45-Min Call Covers
          </h3>
          <ul className="mt-1.5 space-y-1.5">
            {profile.discoveryAgenda.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-xs leading-relaxed text-[var(--ink-muted)]"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[var(--ink-faint)]"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-t border-[var(--border-subtle)] pt-3">
          <h3 className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-muted)]">
            Helpful Context to Share (Optional)
          </h3>
          <ul className="mt-1.5 space-y-1">
            {profile.helpfulToBring.map((item) => (
              <li
                key={item}
                className="text-xs leading-relaxed text-[var(--ink-muted)]"
              >
                &middot; {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
        <Link
          href={profile.blueprintHref}
          className="inline-flex w-full items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-heading)] hover:border-[var(--accent-band)] hover:text-[var(--accent-band)] transition-colors no-underline"
        >
          {profile.blueprintLabel} &rarr;
        </Link>
      </div>
    </aside>
  );
}
