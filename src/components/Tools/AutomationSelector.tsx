"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { trackEvent } from "@/lib/analytics";
import {
  SCOPE_NOTICE_LINE,
  SELECTOR_PRESETS,
  buildSelectorContextSummary,
  decodeSelectorParams,
  encodeSelectorParams,
  evaluateAutomationArchitecture,
  isCompleteAnswers,
  type AiEntitlement,
  type AutomationSelectorAnswers,
  type CommitAtomic,
  type ExternalBoundary,
  type HumanDecision,
  type MaintainerTeam,
  type Modality,
  type ObjectDensity,
  type PartialSelectorAnswers,
  type RunSize,
} from "@/lib/automation-selector";

function subscribeLocation(callback: () => void): () => void {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getSearchSnapshot(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getServerSearchSnapshot(): string {
  return "";
}

export default function AutomationSelector() {
  const urlSearch = useSyncExternalStore(
    subscribeLocation,
    getSearchSnapshot,
    getServerSearchSnapshot,
  );
  const urlAnswers = useMemo(
    () => decodeSelectorParams(urlSearch),
    [urlSearch],
  );
  const [userOverrides, setUserOverrides] =
    useState<PartialSelectorAnswers | null>(null);
  const [copied, setCopied] = useState(false);

  const answers: PartialSelectorAnswers = useMemo(
    () => (userOverrides !== null ? userOverrides : urlAnswers),
    [userOverrides, urlAnswers],
  );

  const answeredCount = Object.values(answers).filter(Boolean).length;
  const complete = isCompleteAnswers(answers);

  const recommendation = useMemo(
    () => (complete ? evaluateAutomationArchitecture(answers) : null),
    [complete, answers],
  );

  const contextSummary = buildSelectorContextSummary(answers, recommendation);

  const serviceParam = recommendation?.serviceName ?? "Multiple Services";
  const contactHref = `/contact?service=${encodeURIComponent(
    serviceParam,
  )}&context=${encodeURIComponent(contextSummary)}`;

  function applyNextAnswers(next: PartialSelectorAnswers) {
    setUserOverrides(next);
    setCopied(false);
    if (typeof window !== "undefined") {
      if (isCompleteAnswers(next)) {
        const qs = encodeSelectorParams(next);
        window.history.replaceState(null, "", `/tools/automation-selector?${qs}`);
      } else {
        window.history.replaceState(null, "", "/tools/automation-selector");
      }
    }
  }

  function setField<K extends keyof AutomationSelectorAnswers>(
    key: K,
    value: AutomationSelectorAnswers[K],
  ) {
    applyNextAnswers({ ...answers, [key]: value });
  }

  function handleReset() {
    setUserOverrides({});
    setCopied(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", "/tools/automation-selector");
    }
  }

  async function handleCopyShareLink() {
    if (!isCompleteAnswers(answers) || !recommendation) return;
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
            Example Scenarios (Optional Shortcuts)
          </div>
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-heading)] cursor-pointer"
            >
              Reset all answers
            </button>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {SELECTOR_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyNextAnswers(preset.answers)}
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
          {/* Q1: Modality */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              01 &middot; Input Modality
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              What kind of input triggers this workflow?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  { value: "structured", label: "Structured CRM / API Fields" },
                  { value: "unstructured", label: "Unstructured Docs / Emails" },
                  { value: "conversational", label: "Conversational Back-and-Forth" },
                ] as const satisfies readonly { value: Modality; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={answers.modality === opt.value}
                  onClick={() => setField("modality", opt.value)}
                  className={pillClass(answers.modality === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Q2: Commit Atomicity */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              02 &middot; Commit Semantics
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              How strict are database rollback and duplicate prevention guarantees?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  { value: "atomic-required", label: "All-or-Nothing Rollback + Idempotency" },
                  { value: "duplicates-tolerable", label: "Partial Success / Idempotent Replay OK" },
                ] as const satisfies readonly { value: CommitAtomic; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={answers.commitAtomic === opt.value}
                  onClick={() => setField("commitAtomic", opt.value)}
                  className={pillClass(answers.commitAtomic === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Q3: Run Size */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              03 &middot; Records Per Run
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              How many records execute in a single run or batch (not per day)?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  { value: "hundreds", label: "Hundreds (<=1k / run)" },
                  { value: "thousands", label: "Thousands (1k-10k / run)" },
                  { value: "tens-of-thousands-plus", label: "Tens of Thousands+ (10k+ / run)" },
                ] as const satisfies readonly { value: RunSize; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={answers.runSize === opt.value}
                  onClick={() => setField("runSize", opt.value)}
                  className={pillClass(answers.runSize === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Q4: External System Boundary */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              04 &middot; System Boundary
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              How does this process interact outside Salesforce?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  { value: "none", label: "Inside Salesforce Only" },
                  { value: "needs-response", label: "Outbound Callout Waiting on Response" },
                  { value: "notify-only", label: "Fire-and-Forget Event / Notification" },
                  { value: "multi-system-owns-process", label: "Multiple Systems Own Process (iPaaS)" },
                ] as const satisfies readonly { value: ExternalBoundary; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={answers.external === opt.value}
                  onClick={() => setField("external", opt.value)}
                  className={pillClass(answers.external === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Q5: Human Decision / Approvals */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              05 &middot; Human Approval Gate
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              Does the workflow pause for formal human sign-off?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  { value: "none", label: "No Human Approval Needed" },
                  { value: "single-approver", label: "Single Approver Sign-Off" },
                  { value: "multi-stage", label: "Multi-Stage / Parallel Approvals" },
                ] as const satisfies readonly { value: HumanDecision; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={answers.humanDecision === opt.value}
                  onClick={() => setField("humanDecision", opt.value)}
                  className={pillClass(answers.humanDecision === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Q6: AI Entitlement */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              06 &middot; Agentforce / AI Entitlement
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              Does your Salesforce org already carry an Agentforce / AI consumption entitlement?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  { value: "yes", label: "Yes — Entitlement Active" },
                  { value: "no", label: "No — Platform Licences Only" },
                  { value: "unknown", label: "Not Sure Yet" },
                ] as const satisfies readonly { value: AiEntitlement; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={answers.aiEntitlement === opt.value}
                  onClick={() => setField("aiEntitlement", opt.value)}
                  className={pillClass(answers.aiEntitlement === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Q7: Maintainer */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              07 &middot; Ongoing Maintainer Team
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              Who owns maintenance after launch?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  { value: "admins", label: "Salesforce Admins Only" },
                  { value: "developers", label: "Apex Developers" },
                  { value: "both", label: "Hybrid Admins + Developers" },
                ] as const satisfies readonly { value: MaintainerTeam; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={answers.maintainer === opt.value}
                  onClick={() => setField("maintainer", opt.value)}
                  className={pillClass(answers.maintainer === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>

          {/* Q8: Object Density */}
          <fieldset className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
            <legend className="px-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
              08 &middot; Object Automation Density
            </legend>
            <p className="mt-1 text-sm font-semibold text-[var(--ink-heading)]">
              What automation already exists on the primary target object?
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(
                [
                  { value: "none", label: "Clean Object (No Prior Triggers)" },
                  { value: "flows-only", label: "Existing Record-Triggered Flows Only" },
                  { value: "existing-apex-trigger", label: "Existing Apex Trigger Handler" },
                ] as const satisfies readonly { value: ObjectDensity; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={answers.density === opt.value}
                  onClick={() => setField("density", opt.value)}
                  className={pillClass(answers.density === opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        {/* Recommendation Card (gated until all 8 questions are answered) */}
        <aside
          role="status"
          aria-live="polite"
          className="lg:sticky lg:top-24 rounded-2xl border border-[var(--border-default)] border-t-[4px] border-t-[var(--accent-band)] bg-[var(--surface-card)] p-6 sm:p-7 shadow-[var(--shadow-card)]"
        >
          {!recommendation ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent-band)]">
                  Recommendation Pending
                </span>
                <span className="rounded-full bg-[var(--surface-sunken)] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[var(--ink-heading)]">
                  {answeredCount} / 8 answered
                </span>
              </div>

              <h2 className="text-xl font-bold tracking-tight text-[var(--ink-heading)]">
                Answer all eight constraints to see your first-pass pattern
              </h2>
              <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                Nothing is pre-selected. Choose each constraint on the left—or pick one of the example scenarios above—to inspect the recommended Salesforce entry point, commit lane, object density guardrails, and licensing notes.
              </p>

              <p className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-3.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                {SCOPE_NOTICE_LINE}
              </p>

              <div className="pt-2">
                <Link
                  href={contactHref}
                  onClick={() =>
                    trackEvent("automation_selector_contact_click", {
                      pattern: "incomplete",
                    })
                  }
                  className="inline-flex w-full items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-heading)] hover:border-[var(--accent-band)] transition-colors no-underline"
                >
                  Ask About Your Stack Directly &rarr;
                </Link>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--accent-band)]">
                  First-Pass Pattern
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

              {recommendation.stepWorkLabel && (
                <div className="mt-4 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-3.5">
                  <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--accent-band)]">
                    Work Inside Approval Steps
                  </div>
                  <div className="mt-1 text-xs font-semibold text-[var(--ink-heading)]">
                    {recommendation.stepWorkLabel}
                  </div>
                </div>
              )}

              {recommendation.maintainerWarning && (
                <div
                  role="note"
                  className="mt-4 rounded-xl border border-[var(--accent-band)]/40 bg-[var(--accent-band)]/10 p-3.5 text-xs font-medium leading-relaxed text-[var(--ink-heading)]"
                >
                  {recommendation.maintainerWarning}
                </div>
              )}

              {recommendation.batchAtomicWarning && (
                <div
                  role="note"
                  className="mt-4 rounded-xl border border-[var(--accent-band)]/40 bg-[var(--accent-band)]/10 p-3.5 text-xs font-medium leading-relaxed text-[var(--ink-heading)]"
                >
                  {recommendation.batchAtomicWarning}
                </div>
              )}

              <div className="mt-5 space-y-2.5 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed">
                <div>
                  <span className="font-mono font-bold uppercase tracking-[0.06em] text-[var(--ink-heading)]">
                    Commit Lane:{" "}
                  </span>
                  <span className="font-semibold text-[var(--ink-body)]">
                    {recommendation.commitLaneLabel}
                  </span>
                  <p className="mt-0.5 text-[var(--ink-muted)]">
                    {recommendation.commitLaneGuidance}
                  </p>
                </div>

                {recommendation.externalModifierLabel && (
                  <p className="text-[var(--ink-body)]">
                    <span className="font-mono font-bold uppercase tracking-[0.06em] text-[var(--ink-heading)]">
                      External:{" "}
                    </span>
                    {recommendation.externalModifierLabel}
                  </p>
                )}

                {recommendation.approvalModifierLabel && (
                  <p className="text-[var(--ink-body)]">
                    <span className="font-mono font-bold uppercase tracking-[0.06em] text-[var(--ink-heading)]">
                      Approval:{" "}
                    </span>
                    {recommendation.approvalModifierLabel}
                  </p>
                )}

                {recommendation.aiLowConfidenceGuidance && (
                  <p className="text-[var(--ink-muted)]">
                    {recommendation.aiLowConfidenceGuidance}
                  </p>
                )}

                <p className="text-[var(--ink-muted)]">
                  <span className="font-mono font-bold uppercase tracking-[0.06em] text-[var(--ink-heading)]">
                    Object Density:{" "}
                  </span>
                  {recommendation.densityGuidance}
                </p>

                <p className="text-[var(--ink-muted)]">
                  {recommendation.maintainerGuidance}
                </p>

                <p className="rounded-lg bg-[var(--surface-sunken)] p-3 text-[var(--ink-body)]">
                  <span className="font-mono font-bold uppercase tracking-[0.06em] text-[var(--ink-heading)]">
                    Licensing:{" "}
                  </span>
                  {recommendation.licensingCaveat}
                </p>
              </div>

              <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
                <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--ink-heading)]">
                  Why This Fits Your Inputs
                </h3>
                <ul className="mt-2 space-y-2">
                  {recommendation.whyThisFits.map((item) => (
                    <li
                      key={item.constraint}
                      className="flex items-start gap-2 text-xs leading-relaxed text-[var(--ink-body)]"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[var(--accent-band)]"
                      />
                      <span>{item.text}</span>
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

              <p className="mt-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-3 text-xs leading-relaxed text-[var(--ink-muted)]">
                {recommendation.scopeNotice}
              </p>

              <div className="mt-5 flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-5">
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
                    Related Blueprint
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
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
