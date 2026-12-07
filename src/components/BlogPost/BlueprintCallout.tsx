import { getBlueprintBySlug, type BlueprintDefinition } from "@/lib/blueprints";
import BlueprintCalloutActions from "./BlueprintCalloutActions";

export interface PostBlueprintCandidate {
  slug?: string;
  category?: string;
  categoryColor?: string;
  tags?: readonly string[];
  title?: string;
}

export interface CompanionAtlasTrack {
  slug: "salesforce-architect" | "omni-studio-cert" | "agentic-ai" | "ai-at-work";
  name: string;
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

  if (post.categoryColor === "sf") {
    return getBlueprintBySlug("salesforce-agentforce-readiness") ?? null;
  }
  if (post.categoryColor === "ai") {
    return getBlueprintBySlug("workflow-automation-ai-guardrails") ?? null;
  }
  if (
    post.categoryColor === "react" ||
    post.categoryColor === "ux" ||
    post.categoryColor === "mkt"
  ) {
    return getBlueprintBySlug("digital-experience-lead-flow-audit") ?? null;
  }

  return null;
}

/** Pair Field Notes with a matching public free Atlas series (never stealth tracks). */
export function matchAtlasTrackForPost(
  post: PostBlueprintCandidate,
): CompanionAtlasTrack | null {
  const haystack = [
    post.category ?? "",
    post.title ?? "",
    ...(post.tags ?? []),
  ]
    .join(" ")
    .toLowerCase();

  if (/\b(omnistudio|flexcard|omniscript|integration\s*procedure|datamapper)\b/.test(haystack)) {
    return { slug: "omni-studio-cert", name: "OmniStudio Developer Certification" };
  }

  if (
    /\b(salesforce|agentforce|data\s*cloud|data\s*360|apex|lwc|flow)\b/.test(
      haystack,
    ) ||
    post.categoryColor === "sf"
  ) {
    return { slug: "salesforce-architect", name: "Salesforce System Architect Primer" };
  }

  if (
    /\b(agentic|guardrail|workflow|orchestration|llm|rag|prompt|ai)\b/.test(
      haystack,
    ) ||
    post.categoryColor === "ai"
  ) {
    return { slug: "agentic-ai", name: "Agentic AI Implementation Path" };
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
  const atlasTrack = matchAtlasTrackForPost(post);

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

          <BlueprintCalloutActions
            postSlug={post.slug}
            blueprintSlug={blueprint.slug}
            pdfPath={blueprint.pdfPath}
            serviceName={blueprint.serviceName}
            serviceHref={blueprint.serviceHref}
            atlasTrack={atlasTrack}
          />
        </div>
      </div>
    </aside>
  );
}
