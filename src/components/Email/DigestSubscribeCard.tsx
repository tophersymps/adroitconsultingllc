"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/hooks/useAuth";

type SubState = "loading" | "subscribed" | "unsubscribed";

export interface DigestSubscribeCardProps {
  variant?: "article" | "hub";
}

export default function DigestSubscribeCard({
  variant = "article",
}: DigestSubscribeCardProps = {}) {
  const wrapperClass =
    variant === "hub"
      ? "max-w-[1100px] mx-auto px-6 pb-12 print:hidden"
      : "max-w-[720px] mx-auto px-6 pb-8 print:hidden";
  const { user, isLoading, unavailable } = useAuth();
  const [subState, setSubState] = useState<SubState>("loading");
  const [saving, setSaving] = useState(false);
  const [justSubscribed, setJustSubscribed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;

    const controller = new AbortController();
    fetch("/api/email/subscription", {
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error("Unable to load preference");
        }
        const data = (await res.json()) as { emailNewPosts?: unknown };
        setSubState(data.emailNewPosts === true ? "subscribed" : "unsubscribed");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSubState("unsubscribed");
        }
      });

    return () => controller.abort();
  }, [user]);

  if (isLoading || unavailable) {
    return null;
  }

  async function handleSubscribe() {
    if (saving || !user) return;
    setSaving(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/email/subscription", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailNewPosts: true }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        emailNewPosts?: unknown;
        error?: string;
      };

      if (!response.ok) {
        setErrorMessage(
          payload.error || "Unable to subscribe right now. Please try again.",
        );
        return;
      }

      if (payload.emailNewPosts === true) {
        setJustSubscribed(true);
        setSubState("subscribed");
      } else {
        setErrorMessage("Unable to subscribe right now. Please try again.");
      }
    } catch {
      setErrorMessage("Unable to subscribe right now. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!user) {
    return (
      <section
        aria-label="Weekly Field Notes digest"
        className={wrapperClass}
      >
        <div className="bg-[var(--surface-card)] rounded-[20px] border border-[var(--border-default)] shadow-card p-6">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold text-[var(--accent)] uppercase tracking-[0.08em] mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
            Weekly Digest &middot; Field Notes
          </div>
          <h2 className="text-[18px] font-bold text-[var(--ink-primary)] tracking-[-0.015em] mb-1.5">
            Get new Field Notes in one Monday email
          </h2>
          <p className="text-[13.5px] text-[var(--ink-muted)] leading-relaxed mb-4 max-w-[540px]">
            No daily noise — one weekly roundup of new Salesforce, architecture, and AI posts.
            Unsubscribe in one click anytime.
          </p>
          <Link
            href="/login?next=/settings"
            className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-2.5 text-[13px] font-semibold text-white hover:opacity-90 transition-opacity no-underline"
          >
            Sign in to subscribe
          </Link>
        </div>
      </section>
    );
  }

  if (subState === "loading") {
    return null;
  }

  if (subState === "subscribed") {
    return (
      <section
        aria-label="Weekly Field Notes digest"
        className={wrapperClass}
      >
        <div className="bg-[var(--surface-card)] rounded-2xl border border-[var(--border-default)] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div
            role={justSubscribed ? "status" : undefined}
            className="inline-flex items-center gap-2 text-[13px] font-medium text-[var(--ink-primary)]"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="h-4 w-4 text-[var(--signal-done)] shrink-0"
              aria-hidden="true"
            >
              <path d="M20 6L9 17l-5-5" />
            </svg>
            <span>
              {justSubscribed
                ? "Subscribed! Look for your first roundup Monday."
                : "You're subscribed to the Monday Field Notes digest."}
            </span>
          </div>
          <Link
            href="/settings"
            className="text-[12.5px] font-semibold text-[var(--accent)] hover:underline no-underline"
          >
            Manage in Settings
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Weekly Field Notes digest"
      className={wrapperClass}
    >
      <div className="bg-[var(--surface-card)] rounded-[20px] border border-[var(--border-default)] shadow-card p-6">
        <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold text-[var(--accent)] uppercase tracking-[0.08em] mb-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
          Weekly Digest &middot; Field Notes
        </div>
        <h2 className="text-[18px] font-bold text-[var(--ink-primary)] tracking-[-0.015em] mb-1.5">
          Get new Field Notes in one Monday email
        </h2>
        <p className="text-[13.5px] text-[var(--ink-muted)] leading-relaxed mb-4 max-w-[540px]">
          No daily noise — one weekly roundup of new Salesforce, architecture, and AI posts.
          Unsubscribe in one click anytime.
        </p>

        {errorMessage ? (
          <div
            role="alert"
            className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12.5px] text-red-600 dark:text-red-400"
          >
            {errorMessage}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSubscribe}
            disabled={saving}
            className="inline-flex items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-2.5 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            {saving ? "Subscribing..." : "Subscribe to weekly digest"}
          </button>
        </div>

        <p className="text-[12px] text-[var(--ink-faint)] mt-3">
          Delivered Mondays to {user.email}. Unsubscribe in one click anytime.
        </p>
      </div>
    </section>
  );
}
