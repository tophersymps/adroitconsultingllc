"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { formatUsdCents } from "@/lib/payments/format";
import type { CheckoutStatusResponse } from "@/shared/contracts-payments";

const POLL_BACKOFF_MS = [1500, 2000, 2500, 3000, 3000, 3000];

export default function CheckoutReturnClient({
  sessionId,
}: {
  sessionId: string | null;
}) {
  const [statusData, setStatusData] = useState<CheckoutStatusResponse | null>(
    null,
  );
  const [stillConfirming, setStillConfirming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pollRunKey, setPollRunKey] = useState(0);

  const fetchStatusOnce = useCallback(async (sid: string) => {
    const res = await fetch(
      `/api/payments/checkout-status?session_id=${encodeURIComponent(sid)}`,
      { cache: "no-store" },
    );
    const body = (await res.json()) as
      | CheckoutStatusResponse
      | { error?: string };
    if (!res.ok || !("ok" in body)) {
      throw new Error(
        ("error" in body && body.error) ||
          "Could not verify checkout session status.",
      );
    }
    return body;
  }, []);

  useEffect(() => {
    if (!sessionId) return;

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    async function runLoop(attemptIndex: number) {
      if (cancelled || !sessionId) return;
      try {
        const data = await fetchStatusOnce(sessionId);
        if (cancelled) return;
        setStatusData(data);

        if (
          data.status === "paid" ||
          data.status === "expired" ||
          data.status === "failed" ||
          data.status === "refunded" ||
          data.status === "disputed"
        ) {
          return;
        }

        if (attemptIndex < POLL_BACKOFF_MS.length) {
          const delay = POLL_BACKOFF_MS[attemptIndex];
          timerId = setTimeout(() => {
            void runLoop(attemptIndex + 1);
          }, delay);
        } else {
          setStillConfirming(true);
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Unable to read checkout status right now.",
        );
      }
    }

    void runLoop(0);

    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [sessionId, pollRunKey, fetchStatusOnce]);

  if (
    !sessionId ||
    errorMsg ||
    statusData?.status === "expired" ||
    statusData?.status === "failed"
  ) {
    const headline =
      statusData?.status === "expired"
        ? "Checkout session expired"
        : statusData?.status === "failed"
          ? "Payment was not completed"
          : "Unable to confirm checkout status";
    const resolvedError =
      errorMsg ??
      (!sessionId ? "Missing checkout session reference." : null);

    return (
      <div className="max-w-[600px] mx-auto px-6 py-16">
        <div
          role="alert"
          className="rounded-[20px] border border-red-400/40 bg-[var(--surface-card)] p-8 shadow-card space-y-5"
        >
          <h1 className="text-2xl font-extrabold text-[var(--ink-primary)]">
            {headline}
          </h1>
          <p className="text-[14px] text-[var(--ink-muted)] leading-relaxed">
            {resolvedError ??
              "No completed payment was found for this checkout session. If you were charged, check Billing & Access or contact support."}
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/atlas"
              className="inline-flex items-center justify-center rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-[13.5px] font-bold text-white no-underline hover:bg-[var(--color-red-dark)]"
            >
              Return to courses
            </Link>
            <Link
              href="/settings#billing"
              className="inline-flex items-center justify-center rounded-xl border border-[var(--border-default)] px-4 min-h-[44px] text-[13px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent)]"
            >
              View billing history
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // State A: Paid / Enrolled
  if (statusData?.status === "paid") {
    const firstCourse = statusData.unlockedCourses[0] ?? null;
    return (
      <div className="max-w-[640px] mx-auto px-6 py-16">
        <div
          role="status"
          aria-live="polite"
          className="rounded-[20px] border border-emerald-500/35 bg-[var(--surface-card)] p-8 shadow-card space-y-5"
        >
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.07em] text-emerald-700 dark:text-emerald-300">
            You are enrolled
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--ink-primary)] tracking-[-0.02em]">
            {statusData.targetTitle}
          </h1>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-4 text-[13.5px] text-[var(--ink-muted)] space-y-1.5">
            <div className="flex justify-between">
              <span>Amount paid</span>
              <strong className="text-[var(--ink-primary)]">
                {formatUsdCents(statusData.totalCents)}
              </strong>
            </div>
            {statusData.discountCents > 0 ? (
              <div className="flex justify-between">
                <span>Discount applied</span>
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                  -{formatUsdCents(statusData.discountCents)}
                </span>
              </div>
            ) : null}
            {statusData.taxCents > 0 ? (
              <div className="flex justify-between">
                <span>Tax</span>
                <span>{formatUsdCents(statusData.taxCents)}</span>
              </div>
            ) : null}
            <p className="pt-1.5 text-[12.5px] text-[var(--ink-faint)]">
              Receipt and invoice sent to {statusData.customerEmail}.
            </p>
          </div>

          {statusData.unlockedCourses.length > 1 ? (
            <div className="space-y-2">
              <div className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                Unlocked courses
              </div>
              <ul className="space-y-1.5">
                {statusData.unlockedCourses.map((c) => (
                  <li key={c.courseId}>
                    <Link
                      href={`/atlas/${c.seriesSlug}`}
                      className="text-[14px] font-semibold text-[var(--accent)] underline"
                    >
                      {c.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href={
                firstCourse ? `/atlas/${firstCourse.seriesSlug}` : "/atlas"
              }
              className="inline-flex items-center justify-center rounded-xl bg-[var(--color-red)] px-6 min-h-[48px] text-[14.5px] font-bold text-white no-underline hover:bg-[var(--color-red-dark)]"
            >
              Start Lesson 1
            </Link>
            <Link
              href="/settings#billing"
              className="inline-flex items-center justify-center rounded-xl border border-[var(--border-default)] px-4 min-h-[44px] text-[13px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent)]"
            >
              Billing &amp; receipts
            </Link>
            {statusData.invoiceUrl ? (
              <a
                href={statusData.invoiceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[13px] font-semibold text-[var(--accent)] underline ml-auto"
              >
                Invoice PDF
              </a>
            ) : statusData.receiptUrl ? (
              <a
                href={statusData.receiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[13px] font-semibold text-[var(--accent)] underline ml-auto"
              >
                Stripe Receipt
              </a>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  // State C: 15s+ Still Confirming
  if (stillConfirming && statusData) {
    return (
      <div className="max-w-[600px] mx-auto px-6 py-16">
        <div
          role="status"
          aria-live="polite"
          className="rounded-[20px] border border-amber-400/45 bg-[var(--surface-card)] p-8 shadow-card space-y-5"
        >
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.07em] text-amber-700 dark:text-amber-300">
            Still confirming payment
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--ink-primary)]">
            Your payment is being finalized
          </h1>
          <p className="text-[14px] text-[var(--ink-muted)] leading-relaxed">
            Please do not submit another payment. Stripe confirmation is taking a
            little longer than usual; check status again below or visit Billing &amp;
            Access in a moment.
          </p>
          <div className="font-mono text-[12px] text-[var(--ink-faint)]">
            Ref: {statusData.orderId}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setStillConfirming(false);
                setErrorMsg(null);
                setPollRunKey((k) => k + 1);
              }}
              className="inline-flex items-center justify-center rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-[13.5px] font-bold text-white hover:bg-[var(--color-red-dark)]"
            >
              Check status again
            </button>
            <Link
              href="/settings#billing"
              className="inline-flex items-center justify-center rounded-xl border border-[var(--border-default)] px-4 min-h-[44px] text-[13px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent)]"
            >
              Open billing history
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // State B: Polling (0-15s)
  return (
    <div className="max-w-[600px] mx-auto px-6 py-16">
      <div
        role="status"
        aria-live="polite"
        className="rounded-[20px] border border-[var(--border-default)] bg-[var(--surface-card)] p-8 shadow-card space-y-4"
      >
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className="h-5 w-5 rounded-full border-2 border-[var(--accent)] border-t-transparent animate-spin motion-reduce:hidden"
          />
          <span
            aria-hidden
            className="hidden motion-reduce:inline-block h-3 w-3 rounded-full bg-[var(--accent)]"
          />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.07em] text-[var(--accent)]">
            Confirming enrollment
          </span>
        </div>
        <h1 className="text-2xl font-extrabold text-[var(--ink-primary)]">
          Payment received by Stripe. Activating your access now.
        </h1>
        <p className="text-[14px] text-[var(--ink-muted)] leading-relaxed">
          This usually finishes within a couple of seconds. Keep this tab open and we
          will show your unlocked course links automatically.
        </p>
      </div>
    </div>
  );
}
