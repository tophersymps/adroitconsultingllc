"use client";

import { useEffect, useRef, useState } from "react";
import { formatUsdCents } from "@/lib/payments/format";
import type { AdminOrderRefundPreviewDto } from "@/shared/contracts-payments";

export default function RefundOrderModal({
  orderId,
  onClose,
  onRefunded,
}: {
  orderId: string;
  onClose: () => void;
  onRefunded: (message: string) => void;
}) {
  const inFlightRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<AdminOrderRefundPreviewDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [reason, setReason] = useState("");
  const [stripeReason, setStripeReason] = useState<
    "requested_by_customer" | "duplicate" | "fraudulent"
  >("requested_by_customer");
  const [confirmed, setConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadPreview() {
      try {
        const res = await fetch(`/api/admin/orders/${orderId}/refund`, {
          cache: "no-store",
        });
        const data = (await res.json()) as
          | AdminOrderRefundPreviewDto
          | { error?: string };
        if (cancelled) return;
        if (!res.ok || !("ok" in data)) {
          setLoadError(
            ("error" in data && data.error) ||
              "Unable to load refund impact preview.",
          );
          return;
        }
        setPreview(data);
      } catch {
        if (!cancelled) {
          setLoadError("Network error loading refund preview.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadPreview();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, submitting]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!preview?.refundable || !confirmed || reason.trim().length < 3) return;
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmed: true,
          reason: reason.trim(),
          stripeReason,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        refundedCents?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setSubmitError(data.error ?? "Refund failed. Check Stripe status.");
        return;
      }
      onRefunded(
        `Refunded ${formatUsdCents(data.refundedCents ?? preview.order.totalCents)} for ${preview.order.customerEmailSnapshot}.`,
      );
    } catch {
      setSubmitError("Network error submitting refund.");
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="refund-modal-title"
    >
      <div className="w-full max-w-[540px] rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)] p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--color-red)]">
              Two-Step Refund Control
            </div>
            <h2
              id="refund-modal-title"
              className="text-lg font-extrabold text-[var(--ink-primary)]"
            >
              Issue Full Refund &amp; Revoke Access
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close refund dialog"
            className="rounded-lg px-2.5 py-1.5 text-xs font-mono text-[var(--ink-muted)] hover:bg-[var(--surface-sunken)] min-h-[36px]"
          >
            Close
          </button>
        </div>

        {loading ? (
          <p role="status" className="text-sm text-[var(--ink-muted)] py-6">
            Inspecting order entitlements and subscription impact...
          </p>
        ) : loadError || !preview ? (
          <div className="space-y-4">
            <div
              role="alert"
              className="rounded-xl border border-red-500/35 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300"
            >
              {loadError ?? "Order not found."}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[var(--admin-table-border)] px-4 min-h-[44px] text-sm font-semibold"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] p-4 text-[13px] space-y-1.5">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-muted)]">Learner</span>
                <span className="font-semibold text-[var(--ink-primary)]">
                  {preview.order.customerEmailSnapshot}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-muted)]">Refund Amount</span>
                <strong className="font-mono text-[var(--ink-primary)]">
                  {formatUsdCents(preview.order.totalCents)}
                </strong>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--ink-muted)]">Order Kind</span>
                <span className="font-mono text-[12px]">
                  {preview.order.orderKind}
                </span>
              </div>
            </div>

            {preview.willCancelSubscription ? (
              <div
                role="status"
                className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-[12.5px] text-amber-900 dark:text-amber-200"
              >
                <strong>Subscription warning:</strong> This order is linked to an
                active subscription. Confirming cancels the Stripe subscription
                immediately so future cycles are not billed.
              </div>
            ) : null}

            <div className="space-y-1.5">
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.07em] text-[var(--ink-faint)]">
                Courses to be revoked from this order
              </div>
              {preview.coursesToRevoke.length === 0 ? (
                <p className="text-[12.5px] text-[var(--ink-muted)]">
                  No direct course entitlements are tied to this order.
                </p>
              ) : (
                <ul className="space-y-1 text-[13px] text-[var(--ink-primary)]">
                  {preview.coursesToRevoke.map((c) => (
                    <li
                      key={c.courseId}
                      className="flex items-center justify-between rounded-lg border border-[var(--admin-table-border)] px-3 py-1.5"
                    >
                      <span>{c.title}</span>
                      <span className="font-mono text-[11px] text-[var(--ink-faint)]">
                        {c.seriesSlug}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {preview.retainedViaOtherGrantOrSub.length > 0 ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-[12.5px] text-amber-900 dark:text-amber-200">
                <strong>Access retention notice:</strong> The learner holds another
                active subscription or separate manual grant and will keep access to{" "}
                {preview.retainedViaOtherGrantOrSub.length} course(s) after this
                refund.
              </div>
            ) : null}

            {!preview.refundable ? (
              <div
                role="alert"
                className="rounded-xl border border-red-500/35 bg-red-500/10 p-3.5 text-[13px] text-red-700 dark:text-red-300"
              >
                {preview.ineligibleReason}
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="refund-reason-input"
                    className="block text-[12.5px] font-semibold text-[var(--ink-primary)]"
                  >
                    Refund reason (recorded in audit log and email)
                  </label>
                  <input
                    id="refund-reason-input"
                    type="text"
                    required
                    minLength={3}
                    maxLength={300}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Customer requested refund"
                    className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3.5 min-h-[44px] text-[13.5px] text-[var(--ink-primary)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="stripe-refund-reason"
                    className="block text-[12.5px] font-semibold text-[var(--ink-primary)]"
                  >
                    Stripe refund classification
                  </label>
                  <select
                    id="stripe-refund-reason"
                    value={stripeReason}
                    onChange={(e) =>
                      setStripeReason(
                        e.target.value as
                          | "requested_by_customer"
                          | "duplicate"
                          | "fraudulent",
                      )
                    }
                    className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-[13px] text-[var(--ink-primary)]"
                  >
                    <option value="requested_by_customer">
                      Requested by customer
                    </option>
                    <option value="duplicate">Duplicate charge</option>
                    <option value="fraudulent">Fraudulent transaction</option>
                  </select>
                </div>

                <label className="flex items-start gap-2.5 text-[12.5px] text-[var(--ink-primary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[var(--color-red)]"
                  />
                  <span>
                    I confirm issuing a full monetary refund in Stripe and revoking
                    order-linked access.
                  </span>
                </label>

                {submitError ? (
                  <p
                    role="alert"
                    className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-[13px] text-red-700 dark:text-red-300"
                  >
                    {submitError}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onClose}
                    className="rounded-xl border border-[var(--admin-table-border)] px-4 min-h-[44px] text-[13px] font-semibold text-[var(--ink-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      submitting || !confirmed || reason.trim().length < 3
                    }
                    className="rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-[13.5px] font-bold text-white hover:bg-[var(--color-red-dark)] disabled:opacity-50"
                  >
                    {submitting
                      ? "Issuing refund..."
                      : "Issue Full Refund & Revoke Access"}
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
