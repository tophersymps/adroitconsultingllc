"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { BlueprintDefinition } from "@/lib/blueprints";
import { trackBlueprintDiagnosticClick } from "@/lib/analytics";

interface Props {
  blueprint: BlueprintDefinition;
}

interface ToggleCheck {
  id: string;
  domain: string;
  label: string;
}

const SALESFORCE_CHECKS: readonly ToggleCheck[] = [
  { id: "sf-1", domain: "Data Hygiene", label: "Accounts, Contacts & Cases have clear owners and zero orphan queues" },
  { id: "sf-2", domain: "Data Hygiene", label: "External IDs and duplicate rules cleanly link ERP/billing systems" },
  { id: "sf-3", domain: "Permissions", label: "Access uses Permission Set Groups—never sprawling cloned Profiles" },
  { id: "sf-4", domain: "Permissions", label: "PII, margin & sensitive fields are locked down via FLS & least-privilege API users" },
  { id: "sf-5", domain: "Flow & Apex", label: "One predictable Flow/Apex pattern per object (Workflow/PB retired)" },
  { id: "sf-6", domain: "Flow & Apex", label: "200+ record bulk loads and outbound callouts run with explicit retry logs" },
  { id: "sf-7", domain: "Agentforce", label: "Knowledge articles & RAG grounding records are curated and de-duplicated" },
  { id: "sf-8", domain: "Agentforce", label: "Agent actions validate inputs, strip internal context & have sandbox eval tests" },
];

const DIGITAL_CHECKS: readonly ToggleCheck[] = [
  { id: "dx-1", domain: "Clarity & UX", label: "Above-the-fold copy clearly names buyer ICP, problem & next step without jargon" },
  { id: "dx-2", domain: "Clarity & UX", label: "Mobile navigation & sticky controls work at 320px with zero horizontal overflow" },
  { id: "dx-3", domain: "Performance", label: "Public marketing/article routes serve static or ISR CDN HTML without DB stalls" },
  { id: "dx-4", domain: "Performance", label: "Images lock aspect ratios cleanly (zero CLS) and heavy charts lazy-load" },
  { id: "dx-5", domain: "A11y & Security", label: "Keyboard navigation, focus restoration & WCAG AA contrast pass end to end" },
  { id: "dx-6", domain: "A11y & Security", label: "Forms enforce CSP/origin checks, rate limits & fail-closed bot protection" },
  { id: "dx-7", domain: "CRM Routing", label: "Form submissions persist durably even if a CRM webhook blips transiently" },
  { id: "dx-8", domain: "CRM Routing", label: "Service CTAs pre-scope intent & UTMs cleanly into Salesforce Lead fields" },
];

const WORKFLOW_FACTORS = [
  { key: "volume", label: "Weekly Volume", low: "Rare edge tasks", high: "Daily/hourly triage" },
  { key: "rework", label: "Manual Rework Cost", low: "Single-click check", high: "Swivel-chair CRM/ERP copy" },
  { key: "safety", label: "Blast Radius Safety", low: "Irreversible finance risk", high: "Reversible, rule-bounded" },
  { key: "data", label: "Data & Key Readiness", low: "Missing IDs, free text", high: "Clean external keys & SLAs" },
] as const;

type WorkflowFactorKey = (typeof WORKFLOW_FACTORS)[number]["key"];

export default function BlueprintDiagnosticWidget({ blueprint }: Props) {
  const [workflowScores, setWorkflowScores] = useState<Record<WorkflowFactorKey, number>>({
    volume: 4,
    rework: 4,
    safety: 4,
    data: 3,
  });

  const checklistItems = useMemo(
    () =>
      blueprint.slug === "salesforce-agentforce-readiness"
        ? SALESFORCE_CHECKS
        : blueprint.slug === "digital-experience-lead-flow-audit"
          ? DIGITAL_CHECKS
          : ([] as readonly ToggleCheck[]),
    [blueprint.slug],
  );

  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  function toggleItem(id: string) {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  const assessment = useMemo(() => {
    if (blueprint.slug === "workflow-automation-ai-guardrails") {
      const total =
        workflowScores.volume +
        workflowScores.rework +
        workflowScores.safety +
        workflowScores.data;
      const tier =
        total >= 16
          ? "Automate First (Bounded AI + Deterministic Commit)"
          : total >= 11
            ? "Clean Data Keys First"
            : "Defer / Keep Manual";
      const summaryContext = `Blueprint self-score (${blueprint.title}): ${total}/20 — ${tier} [Volume ${workflowScores.volume}/5, Rework ${workflowScores.rework}/5, Safety ${workflowScores.safety}/5, Data ${workflowScores.data}/5].`;

      // Compute SVG marker coords on 320x220 quadrant plot:
      // X = readiness (safety + data -> range 2..10 mapped across plot x=46..298)
      // Y = effort/pain (volume + rework -> range 2..10 mapped across plot y=190..26)
      const xRatio = (workflowScores.safety + workflowScores.data - 2) / 8;
      const yRatio = (workflowScores.volume + workflowScores.rework - 2) / 8;
      const markerX = Math.round(46 + xRatio * 252);
      const markerY = Math.round(190 - yRatio * 164);

      return { total, max: 20, tier, summaryContext, markerX, markerY };
    }

    const passed = checklistItems.filter((item) => checkedIds[item.id]).length;
    const totalChecks = checklistItems.length;
    const failingDomains = Array.from(
      new Set(
        checklistItems
          .filter((item) => !checkedIds[item.id])
          .map((item) => item.domain),
      ),
    );

    const tier =
      blueprint.slug === "salesforce-agentforce-readiness"
        ? passed >= 7
          ? "Pilot Ready (Scoped Agentforce)"
          : passed >= 4
            ? "Stabilize & Sequence Target Domain"
            : "Foundation First (2-Week Org Audit)"
        : passed >= 7
          ? "Launch Ready (P2 Polish)"
          : passed >= 4
            ? "Sprint 1 Hardening Needed"
            : "P0 Pipeline Blockers Detected";

    const gapNote =
      failingDomains.length > 0
        ? ` Unchecked areas: ${failingDomains.join(", ")}.`
        : " All 8 quick checks passed.";
    const summaryContext = `Blueprint quick-check (${blueprint.title}): ${passed}/${totalChecks} passing — ${tier}.${gapNote}`;

    return {
      total: passed,
      max: totalChecks,
      tier,
      summaryContext,
      markerX: 0,
      markerY: 0,
    };
  }, [blueprint.slug, blueprint.title, checklistItems, checkedIds, workflowScores]);

  const contactHrefWithContext = `${blueprint.contactHref}&context=${encodeURIComponent(
    assessment.summaryContext,
  )}`;

  return (
    <section
      aria-labelledby="interactive-diagnostic-heading"
      className="mt-14 rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-6 sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
            Interactive 60-Second Self-Assessment
          </div>
          <h2
            id="interactive-diagnostic-heading"
            className="mt-1.5 text-xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-2xl"
          >
            Test Your Current Posture Before Downloading
          </h2>
        </div>
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] px-4 py-2.5 text-right"
        >
          <div className="font-mono text-xs uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Live Score: {assessment.total} / {assessment.max}
          </div>
          <div className="mt-0.5 text-sm font-bold text-[var(--ink-heading)]">
            {assessment.tier}
          </div>
        </div>
      </div>

      {blueprint.slug === "workflow-automation-ai-guardrails" ? (
        <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="space-y-4">
            {WORKFLOW_FACTORS.map((factor) => (
              <div
                key={factor.key}
                className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor={`factor-${factor.key}`}
                    className="text-sm font-semibold text-[var(--ink-heading)]"
                  >
                    {factor.label}
                  </label>
                  <span className="font-mono text-xs font-bold text-[var(--accent-band)]">
                    {workflowScores[factor.key]} / 5
                  </span>
                </div>
                <input
                  id={`factor-${factor.key}`}
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={workflowScores[factor.key]}
                  onChange={(e) =>
                    setWorkflowScores((prev) => ({
                      ...prev,
                      [factor.key]: Number(e.target.value),
                    }))
                  }
                  className="mt-2.5 w-full accent-[var(--accent-band)] cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[11px] text-[var(--ink-faint)]">
                  <span>1: {factor.low}</span>
                  <span>5: {factor.high}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-[var(--border-default)] bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0B1D3A]">
                Live Automation Priority Quadrant
              </span>
              <span className="font-mono text-[11px] font-bold text-[#C8102E]">
                Candidate Marker
              </span>
            </div>
            <svg
              viewBox="0 0 320 220"
              className="w-full h-auto"
              role="img"
              aria-label={`Priority quadrant plotting score ${assessment.total} out of 20 in ${assessment.tier}`}
            >
              <rect x="40" y="14" width="132" height="94" fill="#FEF7F8" stroke="#E2E8F0" />
              <rect x="172" y="14" width="134" height="94" fill="#EEF3FA" stroke="#0B1D3A" strokeWidth="1.2" />
              <rect x="40" y="108" width="132" height="92" fill="#F8FAFC" stroke="#E2E8F0" />
              <rect x="172" y="108" width="134" height="92" fill="#F4F6FA" stroke="#DCE3EE" />

              <text x="48" y="29" fontSize="8" fontWeight="700" fill="#C8102E">CLEAN DATA FIRST</text>
              <text x="180" y="29" fontSize="8" fontWeight="700" fill="#0B1D3A">AUTOMATE FIRST</text>
              <text x="48" y="122" fontSize="8" fontWeight="700" fill="#64748B">DEFER / MANUAL</text>
              <text x="180" y="122" fontSize="8" fontWeight="700" fill="#132D54">CODE / FLOW SCRIPT</text>

              <line x1="172" y1="14" x2="172" y2="200" stroke="#0B1D3A" strokeDasharray="3,3" />
              <line x1="40" y1="108" x2="306" y2="108" stroke="#0B1D3A" strokeDasharray="3,3" />

              <text x="173" y="214" textAnchor="middle" fontSize="7.5" fontWeight="700" fill="#0B1D3A">
                SAFETY &amp; DATA READINESS &rarr;
              </text>
              <text
                x="14"
                y="108"
                textAnchor="middle"
                transform="rotate(-90 14 108)"
                fontSize="7.5"
                fontWeight="700"
                fill="#0B1D3A"
              >
                VOLUME &amp; REWORK &rarr;
              </text>

              <circle cx={assessment.markerX} cy={assessment.markerY} r="9" fill="#C8102E" fillOpacity="0.2" />
              <circle cx={assessment.markerX} cy={assessment.markerY} r="5.5" fill="#C8102E" stroke="#FFFFFF" strokeWidth="1.5" />
            </svg>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {checklistItems.map((item) => {
            const checked = Boolean(checkedIds[item.id]);
            return (
              <label
                key={item.id}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
                  checked
                    ? "border-[var(--accent-band)] bg-[var(--surface-card)]"
                    : "border-[var(--border-default)] bg-[var(--surface-card)] hover:border-[var(--border-strong)]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleItem(item.id)}
                  className="mt-1 h-4 w-4 rounded border-[var(--border-strong)] accent-[var(--accent-band)]"
                />
                <span>
                  <span className="block font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--accent-band)]">
                    {item.domain}
                  </span>
                  <span className="mt-0.5 block text-sm leading-snug text-[var(--ink-body)]">
                    {item.label}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      )}

      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-relaxed text-[var(--ink-muted)] sm:text-sm">
          Want to walk through your gaps together? Your diagnostic result pre-fills the conversation context cleanly.
        </p>
        <Link
          href={contactHrefWithContext}
          onClick={() =>
            trackBlueprintDiagnosticClick({
              slug: blueprint.slug,
              score: assessment.total,
              max: assessment.max,
              tier: assessment.tier,
            })
          }
          className="inline-flex flex-shrink-0 items-center justify-center rounded-lg bg-[var(--accent-band)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] transition-colors no-underline"
        >
          Bring results to a discovery call &rarr;
        </Link>
      </div>
    </section>
  );
}
