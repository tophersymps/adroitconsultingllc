"use client";

import { useState, type FormEvent } from "react";
import type { BlueprintDefinition } from "@/lib/blueprints";
import {
  trackBlueprintDownload,
  trackBlueprintEmailRequest,
} from "@/lib/analytics";

type Props = {
  blueprint: BlueprintDefinition;
};

export default function BlueprintDownloadCard({ blueprint }: Props) {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{
    emailed: boolean;
    downloadUrl: string;
  } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/blueprints/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: blueprint.slug,
          email: email.trim(),
          website,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        emailed?: boolean;
        downloadUrl?: string;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setErrorMsg(
          json.error || "Unable to send email right now. Feel free to grab the PDF directly below.",
        );
        return;
      }
      trackBlueprintEmailRequest({ slug: blueprint.slug });
      setResult({
        emailed: json.emailed === true,
        downloadUrl: json.downloadUrl || blueprint.pdfPath,
      });
    } catch {
      setErrorMsg("Network error. Feel free to grab the PDF directly below.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--border-default)] border-t-[3px] border-t-[var(--accent-band)] bg-[var(--surface-card)] p-7 lg:p-8 shadow-[var(--shadow-card)]">
      <div className="font-mono text-xs font-semibold uppercase tracking-[0.08em] text-[var(--accent-band)]">
        {blueprint.eyebrow}
      </div>
      <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--ink-strong)]">
        Send the PDF to your inbox
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
        Drop your email and we&apos;ll send over a clean copy you can forward or keep handy—no marketing drip sequence attached.
      </p>

      {result ? (
        <div
          role="status"
          className="mt-6 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-5"
        >
          <p className="text-sm font-semibold text-[var(--ink-strong)]">
            {result.emailed
              ? "Sent — check your inbox (and feel free to grab it immediately below)."
              : "Your copy is ready below."}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a
              href={result.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              download
              onClick={() =>
                trackBlueprintDownload({
                  slug: blueprint.slug,
                  source: "email-confirm",
                })
              }
              className="inline-flex items-center justify-center rounded-lg bg-[var(--accent-band)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] transition-colors no-underline"
            >
              Download PDF ({blueprint.pages} pages) &rarr;
            </a>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="absolute -left-[9999px]" aria-hidden="true">
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div>
            <label
              htmlFor="blueprint-email"
              className="block text-sm font-medium text-[var(--ink-heading)]"
            >
              Work Email
            </label>
            <input
              id="blueprint-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              disabled={submitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="mt-1.5 block w-full rounded-lg border border-[var(--border-default)] bg-[var(--surface-page)] px-4 py-3 text-base text-[var(--ink-body)] placeholder:text-[var(--ink-faint)] focus:border-[var(--ink-icon-chip)] focus:ring-2 focus:ring-[var(--ink-icon-chip)]/40 focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
            />
          </div>

          {errorMsg ? (
            <div
              role="alert"
              className="rounded-lg border border-[var(--accent-band)]/20 bg-[var(--accent-band)]/5 px-4 py-2.5 text-sm text-[var(--accent-band)]"
            >
              {errorMsg}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center rounded-lg bg-[var(--accent-band)] px-6 py-3 text-base font-semibold text-[var(--accent-band-on)] transition-colors hover:bg-[var(--accent-band-hover)] disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Sending..." : "Email me the PDF"}
          </button>
        </form>
      )}

      <div className="mt-6 border-t border-[var(--border-default)] pt-5">
        <p className="text-sm font-semibold text-[var(--ink-strong)]">
          Just window shopping?
        </p>
        <p className="mt-1 text-sm leading-relaxed text-[var(--ink-muted)]">
          Don&apos;t want us to know who you are yet? That&apos;s okay —{" "}
          <a
            href={blueprint.pdfPath}
            target="_blank"
            rel="noopener noreferrer"
            download
            onClick={() =>
              trackBlueprintDownload({
                slug: blueprint.slug,
                source: "direct",
              })
            }
            className="font-semibold text-[var(--ink-icon-chip)] underline underline-offset-2 hover:text-[var(--accent-band)]"
          >
            download the PDF directly
          </a>
          , we don&apos;t mind.
        </p>
      </div>
    </div>
  );
}
