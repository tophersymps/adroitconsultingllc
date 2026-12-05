"use client";

import { useState } from "react";

interface EmailUpdatesToggleProps {
  initialEnabled: boolean;
  email?: string | null;
}

export default function EmailUpdatesToggle({
  initialEnabled,
  email,
}: EmailUpdatesToggleProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleToggle() {
    if (saving) return;
    const previous = enabled;
    const next = !previous;

    setEnabled(next);
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/email/subscription", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailNewPosts: next }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        emailNewPosts?: unknown;
        error?: string;
      };

      if (!response.ok) {
        setEnabled(previous);
        setErrorMessage(
          payload.error || "Unable to save preference. Please try again.",
        );
        return;
      }

      const confirmed =
        typeof payload.emailNewPosts === "boolean" ? payload.emailNewPosts : next;
      setEnabled(confirmed);
      setStatusMessage(
        confirmed
          ? "Subscribed to the weekly Field Notes digest."
          : "Unsubscribed from the weekly Field Notes digest.",
      );
    } catch {
      setEnabled(previous);
      setErrorMessage("Unable to save preference. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="py-3">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-[14px] font-semibold text-[var(--ink-body)]">
            Weekly Field Notes digest
          </div>
          <div className="text-xs text-[var(--ink-faint)]">
            One Monday email rounding up new posts published that week.
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Weekly Field Notes digest"
          disabled={saving}
          onClick={handleToggle}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer disabled:opacity-60 ${
            enabled ? "bg-[var(--accent)]" : "bg-[var(--border-strong)]"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-[var(--surface-card)] shadow-sm transition-transform ${
              enabled ? "translate-x-4" : "translate-x-0.5"
            }`}
          />
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="mt-2 text-xs text-red-600 dark:text-red-400"
        >
          {errorMessage}
        </div>
      ) : statusMessage ? (
        <div
          role="status"
          className="mt-2 text-xs text-[var(--signal-done)]"
        >
          {statusMessage}
        </div>
      ) : null}

      <div className="text-[12px] text-[var(--ink-faint)] mt-2.5">
        {enabled && email
          ? `Delivered Mondays to ${email}. Unsubscribe in one click anytime.`
          : "Saved to your account. One-click unsubscribe included in every digest."}
      </div>
    </div>
  );
}
