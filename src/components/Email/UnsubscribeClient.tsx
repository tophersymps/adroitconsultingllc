"use client";

import { useState } from "react";
import Link from "next/link";

interface UnsubscribeClientProps {
  token: string | null;
}

type Status = "idle" | "submitting" | "done" | "error";

export default function UnsubscribeClient({ token }: UnsubscribeClientProps) {
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleUnsubscribe() {
    if (!token || status === "submitting") return;
    setStatus("submitting");
    setErrorMessage(null);

    try {
      const response = await fetch("/api/email/unsubscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
      };

      if (!response.ok) {
        setStatus("error");
        setErrorMessage(
          payload.error || "Unable to unsubscribe right now. Please try again.",
        );
        return;
      }

      setStatus("done");
    } catch {
      setStatus("error");
      setErrorMessage("Network error while unsubscribing. Please try again.");
    }
  }

  if (!token) {
    return (
      <section className="bg-[var(--surface-card)] rounded-[20px] border border-[var(--border-default)] shadow-card p-6">
        <h2 className="text-lg font-bold text-[var(--ink-primary)] mb-2">
          Invalid unsubscribe link
        </h2>
        <p className="text-[14px] text-[var(--ink-muted)] mb-5">
          This unsubscribe link is missing a token or appears incomplete. If you are
          signed in, you can manage your email notification preference directly in
          Settings.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/settings"
            className="inline-flex items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90 transition-opacity"
          >
            Go to Settings
          </Link>
          <Link
            href="/field-notes"
            className="text-[13px] font-semibold text-[var(--accent)] hover:underline"
          >
            Browse Field Notes
          </Link>
        </div>
      </section>
    );
  }

  if (status === "done") {
    return (
      <section className="bg-[var(--surface-card)] rounded-[20px] border border-[var(--border-default)] shadow-card p-6">
        <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[var(--signal-done)] mb-2">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="h-4 w-4"
            aria-hidden="true"
          >
            <path d="M20 6L9 17l-5-5" />
          </svg>
          Preference updated
        </div>
        <h2 className="text-lg font-bold text-[var(--ink-primary)] mb-2">
          You have been unsubscribed from the weekly Field Notes digest.
        </h2>
        <p className="text-[14px] text-[var(--ink-muted)] mb-5">
          You will no longer receive the weekly email digest when new articles are
          published. You can re-enable updates anytime from your account Settings.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/field-notes"
            className="inline-flex items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90 transition-opacity"
          >
            Back to Field Notes
          </Link>
          <Link
            href="/settings"
            className="text-[13px] font-semibold text-[var(--accent)] hover:underline"
          >
            Manage in Settings
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-[var(--surface-card)] rounded-[20px] border border-[var(--border-default)] shadow-card p-6">
      <h2 className="text-lg font-bold text-[var(--ink-primary)] mb-2">
        Unsubscribe from the weekly Field Notes digest?
      </h2>
      <p className="text-[14px] text-[var(--ink-muted)] mb-5">
        Confirm below to stop receiving the weekly email roundup of new Field Notes
        published on Adroit Consulting.
      </p>

      {errorMessage ? (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-[13px] text-red-600 dark:text-red-400"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={handleUnsubscribe}
          disabled={status === "submitting"}
          className="inline-flex items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2.5 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
        >
          {status === "submitting"
            ? "Unsubscribing..."
            : "Unsubscribe from weekly digest emails"}
        </button>
        <Link
          href="/field-notes"
          className="text-[13px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
        >
          Keep receiving updates
        </Link>
      </div>
    </section>
  );
}
