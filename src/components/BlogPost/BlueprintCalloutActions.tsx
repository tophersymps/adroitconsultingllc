"use client";

import Link from "next/link";
import { trackEvent } from "@/lib/analytics";

interface BlueprintCalloutActionsProps {
  postSlug?: string;
  blueprintSlug: string;
  pdfPath: string;
  serviceName: string;
  serviceHref: string;
  atlasTrack: { slug: string; name: string } | null;
}

export default function BlueprintCalloutActions({
  postSlug,
  blueprintSlug,
  pdfPath,
  serviceName,
  serviceHref,
  atlasTrack,
}: BlueprintCalloutActionsProps) {
  function track(action: "diagnostic" | "direct-pdf" | "service" | "atlas", target: string) {
    trackEvent("blueprint_bridge_click", {
      post_slug: postSlug ?? "unknown",
      blueprint_slug: blueprintSlug,
      action,
      target,
    });
  }

  return (
    <div className="flex flex-shrink-0 flex-col gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        <Link
          href={`/blueprints/${blueprintSlug}`}
          onClick={() => track("diagnostic", `/blueprints/${blueprintSlug}`)}
          className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-band)] px-4 py-2 text-xs font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] transition-colors no-underline whitespace-nowrap"
        >
          Score or Download PDF &rarr;
        </Link>
        <a
          href={pdfPath}
          download
          onClick={() => track("direct-pdf", pdfPath)}
          className="inline-flex items-center justify-center rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-3 py-2 text-xs font-semibold text-[var(--ink-strong)] hover:border-[var(--ink-strong)] transition-colors no-underline whitespace-nowrap"
        >
          Download PDF Directly
        </a>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:justify-end">
        {atlasTrack && (
          <Link
            href={`/atlas/${atlasTrack.slug}`}
            onClick={() => track("atlas", `/atlas/${atlasTrack.slug}`)}
            className="text-xs font-semibold text-[var(--accent-band)] hover:underline no-underline"
          >
            Course: {atlasTrack.name} &rarr;
          </Link>
        )}
        <Link
          href={serviceHref}
          onClick={() => track("service", serviceHref)}
          className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink-strong)] no-underline"
        >
          Explore {serviceName}
        </Link>
      </div>
    </div>
  );
}
