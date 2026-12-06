import Link from "next/link";
import { getBlueprintBySlug, type BlueprintDefinition } from "@/lib/blueprints";

export interface PostBlueprintCandidate {
  category?: string;
  tags?: readonly string[];
  title?: string;
}

export function matchBlueprintForPost(
  post: PostBlueprintCandidate,
): BlueprintDefinition | null {
  const haystack = [
    post.category ?? "",
    post.title ?? "",
    ...(post.tags ?? []),
  ]
    .join(" ")
    .toLowerCase();

  if (
    /\b(salesforce|agentforce|data\s*cloud|data\s*360|apex|lwc|omnistudio|flow)\b/.test(
      haystack,
    )
  ) {
    return getBlueprintBySlug("salesforce-agentforce-readiness") ?? null;
  }

  if (
    /\b(next\.?js|accessibility|wcag|experience\s*cloud|lwr|core\s*web\s*vitals|conversion|seo|digital\s*experience)\b/.test(
      haystack,
    )
  ) {
    return getBlueprintBySlug("digital-experience-lead-flow-audit") ?? null;
  }

  if (
    /\b(automation|guardrail|agentic|workflow|orchestration|operations|reliability|idempoten|governance)\b/.test(
      haystack,
    )
  ) {
    return getBlueprintBySlug("workflow-automation-ai-guardrails") ?? null;
  }

  return null;
}

export default function BlueprintCallout({
  post,
}: {
  post: PostBlueprintCandidate;
}) {
  const blueprint = matchBlueprintForPost(post);
  if (!blueprint) return null;

  return (
    <aside
      aria-label="Related architecture blueprint"
      className="max-w-[720px] mx-auto px-6 my-10 print:hidden"
    >
      <div className="rounded-2xl border border-[var(--border-default)] border-l-4 border-l-[var(--accent-band)] bg-[var(--surface-card-soft)] p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
              Companion Blueprint &middot; {blueprint.serviceName}
            </div>
            <h3 className="mt-1 text-lg font-bold text-[var(--ink-heading)]">
              {blueprint.title}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
              Score your own environment interactively or grab the {blueprint.pages}-page print-ready PDF rubric.
            </p>
          </div>

          <div className="flex flex-shrink-0 flex-col gap-2 sm:items-end">
            <Link
              href={`/blueprints/${blueprint.slug}`}
              className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-band)] px-4 py-2 text-xs font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] transition-colors no-underline whitespace-nowrap"
            >
              Score or Download PDF &rarr;
            </Link>
            <Link
              href={blueprint.serviceHref}
              className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-strong)] no-underline"
            >
              Explore {blueprint.serviceName}
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}
