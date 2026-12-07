"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { trackEvent } from "@/lib/analytics";
import {
  DEFAULT_SELECTOR_ANSWERS,
  SELECTOR_PRESETS,
  decodeSelectorParams,
  encodeSelectorParams,
  evaluateAutomationArchitecture,
  type AutomationSelectorAnswers,
} from "@/lib/automation-selector";

function initialAnswers(): AutomationSelectorAnswers {
  if (typeof window !== "undefined" && window.location.search) {
    return decodeSelectorParams(window.location.search);
  }
  return DEFAULT_SELECTOR_ANSWERS;
}

export default function AutomationSelector() {
  const [answers, setAnswers] = useState<AutomationSelectorAnswers>(initialAnswers);
  const [copied, setCopied] = useState(false);

  const recommendation = useMemo(
    () => evaluateAutomationArchitecture(answers),
    [answers],
  );

  const contextSummary = `Automation Architecture Selector result: ${recommendation.title} (${recommendation.badge}). Profile: unstructured=${answers.unstructuredInput ? "yes" : "no"}, deterministic_commit=${answers.deterministicCommit ? "yes" : "no"}, volume=${answers.volumeProfile}, boundary=${answers.integrationComplexity}, approval=${answers.humanApproval}.`;

  const contactHref = `/contact?service=${encodeURIComponent(
    recommendation.serviceName,
  )}&context=${encodeURIComponent(contextSummary)}`;

  function updateAnswers(next: AutomationSelectorAnswers) {
    setAnswers(next);
    setCopied(false);
    if (typeof window !== "undefined") {
      const qs = encodeSelectorParams(next);
      window.history.replaceState(null, "", `/tools/automation-selector?${qs}`);
    }
  }

  async function handleCopyShareLink() {
    const qs = encodeSelectorParams(answers);
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/tools/automation-selector?${qs}`
        : `/tools/automation-selector?${qs}`;
    try {
      await navigator.clipboard?.writeText(shareUrl);
    } catch {
      // ignore clipboard permissions error in constrained browsers
    }
    setCopied(true);
    trackEvent("automation_selector_share", { pattern: recommendation.id });
  }

  const pillClass = (active: boolean) =>
    `rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
      active
        ? "border-[var(--accent-band)] bg-[var(--accent-band)] text-[var(--accent-band-on)]"
        : "border-[var(--border-default)] bg-[var(--surface-page)] text-[var(--ink-body)] hover:border-[var(--border-strong)]"
    }`;

  return (
    <div className="space-y-8">
      {/* Quick Presets */}
      <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-5">
        <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
          Common Starting Scenarios
        </div>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {SELECTOR_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => updateAnswers(preset.answers)}
              className="rounded-full border border-[var(--border-default)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-heading)] hover:border-[var(--accent-band)] hover:text-[var(--accent-band)] transition-colors cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-column decision workbench */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-start">
        <div className="space-y-4">
          {/* Q1 */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              01 &middot; Input Structure
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              Does the workflow need to interpret unstructured emails, PDFs, or free-text requests?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={answers.unstructuredInput}
                onClick={() => updateAnswers({ ...answers, unstructuredInput: true })}
                className={pillClass(answers.unstructuredInput)}
              >
                Yes &mdash; Unstructured Text / Docs
              </button>
              <button
                type="button"
                aria-pressed={!answers.unstructuredInput}
                onClick={() => updateAnswers({ ...answers, unstructuredInput: false })}
                className={pillClass(!answers.unstructuredInput)}
              >
                No &mdash; Structured CRM / API Fields
              </button>
            </div>
          </fieldset>

          {/* Q2 */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              02 &middot; Transactional Integrity
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              Must downstream record commits enforce strict idempotency, schema checks, or rollback?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={answers.deterministicCommit}
                onClick={() => updateAnswers({ ...answers, deterministicCommit: true })}
                className={pillClass(answers.deterministicCommit)}
              >
                Yes &mdash; Strict Deterministic Commit
              </button>
              <button
                type="button"
                aria-pressed={!answers.deterministicCommit}
                onClick={() => updateAnswers({ ...answers, deterministicCommit: false })}
                className={pillClass(!answers.deterministicCommit)}
              >
                Advisory / Standard CRM Validation
              </button>
            </div>
          </fieldset>

          {/* Q3 */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              03 &middot; Daily Volume Profile
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              What execution scale will this workflow handle at peak load?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={answers.volumeProfile === "low"}
                onClick={() => updateAnswers({ ...answers, volumeProfile: "low" })}
                className={pillClass(answers.volumeProfile === "low")}
              >
                Steady (&lt;1k runs/day)
              </button>
              <button
                type="button"
                aria-pressed={answers.volumeProfile === "high"}
                onClick={() => updateAnswers({ ...answers, volumeProfile: "high" })}
                className={pillClass(answers.volumeProfile === "high")}
              >
                High / Bulk (1k&ndash;100k+/day)
              </button>
            </div>
          </fieldset>

          {/* Q4 */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              04 &middot; System Boundary
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              Where do records read and commit?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={answers.integrationComplexity === "single-org"}
                onClick={() =>
                  updateAnswers({ ...answers, integrationComplexity: "single-org" })
                }
                className={pillClass(answers.integrationComplexity === "single-org")}
              >
                Inside One Salesforce Org
              </button>
              <button
                type="button"
                aria-pressed={answers.integrationComplexity === "multi-system"}
                onClick={() =>
                  updateAnswers({ ...answers, integrationComplexity: "multi-system" })
                }
                className={pillClass(answers.integrationComplexity === "multi-system")}
              >
                Cross-System APIs / Webhooks
              </button>
            </div>
          </fieldset>

          {/* Q5 */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              05 &middot; Review &amp; Governance Posture
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              What happens when confidence is uncertain or customer-facing risk is high?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={answers.humanApproval === "hitl"}
                onClick={() => updateAnswers({ ...answers, humanApproval: "hitl" })}
                className={pillClass(answers.humanApproval === "hitl")}
              >
                Human Approval Queue on Exceptions
              </button>
              <button
                type="button"
                aria-pressed={answers.humanApproval === "autonomous"}
                onClick={() => updateAnswers({ ...answers, humanApproval: "autonomous" })}
                className={pillClass(answers.humanApproval === "autonomous")}
              >
                Fully Automated Inside Policy Rules
              </button>
            </div>
          </fieldset>
        </div>

        {/* Recommendation Card */}
        <aside
          role="status"
          aria-live="polite"
          className="lg:sticky lg:top-24 rounded-2xl border border-[var(--border-default)] border-t-[4px] border-t-[var(--accent-band)] bg-[var(--surface-card)] p-6 sm:p-7 shadow-[var(--shadow-card)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent-band)]">
              Recommended Architecture
            </span>
            <span className="rounded-full bg-[var(--surface-sunken)] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink-heading)]">
              {recommendation.badge}
            </span>
          </div>

          <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-[var(--ink-heading)]">
            {recommendation.title}
          </h2>
          <p className="mt-1 text-sm font-medium text-[var(--ink-strong)]">
            {recommendation.tagline}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)]">
            {recommendation.summary}
          </p>

          <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ink-heading)]">
              Why This Pattern Fits
            </h3>
            <ul className="mt-2 space-y-2">
              {recommendation.whyThisFits.map((item) => (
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

          <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ink-heading)]">
              Failure Modes to Guard Against
            </h3>
            <ul className="mt-2 space-y-2">
              {recommendation.watchOuts.map((item) => (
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

          <div className="mt-6 flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-5">
            <Link
              href={contactHref}
              onClick={() =>
                trackEvent("automation_selector_contact_click", {
                  pattern: recommendation.id,
                })
              }
              className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-band)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] transition-colors no-underline"
            >
              Walk Through This Architecture &rarr;
            </Link>

            <div className="grid gap-2 sm:grid-cols-2">
              <Link
                href={`/blueprints/${recommendation.blueprintSlug}`}
                className="inline-flex items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card-soft)] px-3 py-2 text-xs font-semibold text-[var(--ink-strong)] hover:border-[var(--ink-strong)] transition-colors no-underline text-center"
              >
                Open Matching Blueprint
              </Link>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-page)] px-3 py-2 text-xs font-semibold text-[var(--ink-heading)] hover:border-[var(--accent-band)] transition-colors cursor-pointer"
              >
                {copied ? "Copied Share Link" : "Copy Shareable Link"}
              </button>
            </div>

            <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
              <Link
                href={recommendation.serviceHref}
                className="hover:text-[var(--ink-heading)] no-underline font-medium"
              >
                Service: {recommendation.serviceName}
              </Link>
              <Link
                href={recommendation.fieldNotesHref}
                className="hover:text-[var(--ink-heading)] no-underline font-medium"
              >
                {recommendation.fieldNotesLabel}
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
