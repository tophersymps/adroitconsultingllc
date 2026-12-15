"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  formatIntervalLabel,
  formatShortDate,
  formatUsdCents,
} from "@/lib/payments/format";
import type { LearnerBillingResponse } from "@/shared/contracts-payments";

const kicker =
  "inline-flex items-center gap-2 font-mono text-[11px] font-semibold text-[var(--accent)] uppercase tracking-[0.08em] mb-3";

function sourceBadgeLabel(
  source: "granted" | "one-time" | "bundle" | "voucher",
): string {
  switch (source) {
    case "voucher":
      return "Voucher";
    case "bundle":
      return "Bundle";
    case "one-time":
      return "Purchased";
    case "granted":
      return "Granted";
  }
}

function orderStatusBadge(
  status: LearnerBillingResponse["orders"][number]["status"],
  provider: LearnerBillingResponse["orders"][number]["provider"],
): { label: string; className: string } {
  if (provider === "internal_voucher" && status === "paid") {
    return {
      label: "Voucher",
      className:
        "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    };
  }
  switch (status) {
    case "paid":
      return {
        label: "Paid",
        className:
          "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
      };
    case "refunded":
    case "partially_refunded":
      return {
        label: status === "refunded" ? "Refunded" : "Partially refunded",
        className:
          "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25",
      };
    case "disputed":
      return {
        label: "Disputed",
        className:
          "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/25",
      };
    default:
      return {
        label: status,
        className:
          "bg-gray-500/10 text-[var(--ink-muted)] border-[var(--border-default)]",
      };
  }
}

export default function SettingsBillingSection({
  initialBilling,
}: {
  initialBilling: LearnerBillingResponse | null;
}) {
  const portalInFlightRef = useRef(false);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [portalError, setPortalError] = useState<string | null>(null);

  async function handleOpenPortal() {
    if (portalInFlightRef.current) return;
    portalInFlightRef.current = true;
    setOpeningPortal(true);
    setPortalError(null);

    try {
      const res = await fetch("/api/payments/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ returnPath: "/settings#billing" }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        portalUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.portalUrl) {
        setPortalError(
          data.error ?? "Unable to open the billing portal right now.",
        );
        return;
      }
      window.location.assign(data.portalUrl);
    } catch {
      setPortalError("Network error opening the billing portal.");
    } finally {
      portalInFlightRef.current = false;
      setOpeningPortal(false);
    }
  }

  const sub = initialBilling?.subscription ?? null;
  const subIsPastDue = sub?.status === "past_due";
  const subIsCanceling =
    (sub?.status === "active" || sub?.status === "trialing") &&
    sub.cancelAtPeriodEnd;
  const subStatusText = !sub
    ? "No active All-Access membership"
    : subIsPastDue
      ? "Past due"
      : subIsCanceling
        ? "Canceling at period end"
        : sub.status === "active" || sub.status === "trialing"
          ? "Active"
          : "Canceled";

  return (
    <section
      id="billing"
      aria-labelledby="sec-billing"
      className="scroll-mt-24 bg-[var(--surface-card)] rounded-[20px] border border-[var(--border-default)] shadow-card p-6 mb-6 space-y-6"
    >
      <div>
        <h2 id="sec-billing" className={kicker}>
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
          Billing &amp; Access
        </h2>
        <p className="text-[13.5px] text-[var(--ink-muted)]">
          Manage your membership, unlocked courses, and downloadable receipts.
        </p>
      </div>

      {!initialBilling ? (
        <div
          role="status"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-4 text-[13.5px] text-[var(--ink-muted)]"
        >
          Billing details could not be loaded right now. Try reloading in a moment.
        </div>
      ) : (
        <>
          {/* 1. Subscription Card */}
          <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-[15px] font-bold text-[var(--ink-primary)]">
                  All-Access Membership
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[var(--ink-muted)]">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] ${
                      subIsPastDue
                        ? "bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/30"
                        : subIsCanceling
                          ? "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/30"
                          : sub && (sub.status === "active" || sub.status === "trialing")
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                            : "bg-gray-500/10 text-[var(--ink-muted)] border-[var(--border-default)]"
                    }`}
                  >
                    {subStatusText}
                  </span>
                  {sub ? (
                    <span>
                      Billed per {formatIntervalLabel(sub.billingInterval)}
                      {sub.currentPeriodEnd
                        ? ` (${subIsCanceling ? "ends" : "renews"} ${formatShortDate(sub.currentPeriodEnd)})`
                        : ""}
                    </span>
                  ) : null}
                </div>
              </div>

              {initialBilling.hasBillingPortal ? (
                <button
                  type="button"
                  disabled={openingPortal}
                  onClick={() => void handleOpenPortal()}
                  className={
                    subIsPastDue
                      ? "rounded-xl bg-[var(--color-red)] px-4 min-h-[44px] text-[13px] font-bold text-white hover:bg-[var(--color-red-dark)] disabled:opacity-55"
                      : "rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] px-4 min-h-[44px] text-[13px] font-semibold text-[var(--ink-primary)] hover:border-[var(--accent)] disabled:opacity-55"
                  }
                >
                  {openingPortal
                    ? "Opening portal..."
                    : subIsPastDue
                      ? "Update payment method"
                      : "Manage subscription & payment methods"}
                </button>
              ) : null}
            </div>

            {portalError ? (
              <p role="alert" className="text-[13px] text-red-600 dark:text-red-300">
                {portalError}
              </p>
            ) : null}
          </div>

          {/* 2. Active Direct Course Access */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.07em] text-[var(--ink-faint)]">
                Active Course Access
              </h3>
              <Link
                href="/atlas/redeem"
                className="text-[12.5px] font-semibold text-[var(--accent)] underline"
              >
                Redeem a voucher
              </Link>
            </div>
            {initialBilling.activeDirectCourses.length === 0 ? (
              <p className="text-[13px] text-[var(--ink-muted)]">
                No direct course purchases or vouchers active yet.
              </p>
            ) : (
              <ul className="space-y-2">
                {initialBilling.activeDirectCourses.map((course) => (
                  <li
                    key={`${course.courseId}-${course.source}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] px-4 py-3"
                  >
                    <Link
                      href={`/atlas/${course.seriesSlug}`}
                      className="text-[14px] font-semibold text-[var(--ink-primary)] no-underline hover:text-[var(--accent)]"
                    >
                      {course.title}
                    </Link>
                    <span className="inline-flex items-center gap-2">
                      <span className="rounded-full border border-[var(--border-default)] px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-[var(--ink-muted)]">
                        {sourceBadgeLabel(course.source)}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--ink-faint)]">
                        {formatShortDate(course.grantedAt)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 3. Billing History & Receipts */}
          <div className="space-y-2.5">
            <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.07em] text-[var(--ink-faint)]">
              Billing History &amp; Receipts
            </h3>
            {initialBilling.orders.length === 0 ? (
              <p className="text-[13px] text-[var(--ink-muted)]">
                No completed orders or voucher redemptions yet.
              </p>
            ) : (
              <>
                {/* Desktop table (>= 640px) */}
                <div className="hidden sm:block overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full text-left text-[13px]">
                    <thead className="bg-[var(--surface-card-soft)] font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                      <tr>
                        <th className="px-4 py-3">Item</th>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Amount</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Documents</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {initialBilling.orders.map((order) => {
                        const badge = orderStatusBadge(
                          order.status,
                          order.provider,
                        );
                        const itemTitle =
                          order.items.map((i) => i.titleSnapshot).join(", ") ||
                          order.orderKind;
                        return (
                          <tr key={order.id}>
                            <td className="px-4 py-3 font-medium text-[var(--ink-primary)]">
                              <div>{itemTitle}</div>
                              {order.couponHint ? (
                                <div className="font-mono text-[11px] text-[var(--ink-faint)]">
                                  Code: {order.couponHint}
                                </div>
                              ) : null}
                            </td>
                            <td className="px-4 py-3 text-[var(--ink-muted)] whitespace-nowrap">
                              {formatShortDate(order.paidAt ?? order.createdAt)}
                            </td>
                            <td className="px-4 py-3 font-mono text-[var(--ink-primary)] whitespace-nowrap">
                              {formatUsdCents(order.totalCents)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-3">
                              {order.invoiceUrl ? (
                                <a
                                  href={order.invoiceUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[12.5px] font-semibold text-[var(--accent)] underline"
                                >
                                  Invoice PDF
                                </a>
                              ) : null}
                              {order.receiptUrl ? (
                                <a
                                  href={order.receiptUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[12.5px] font-semibold text-[var(--accent)] underline"
                                >
                                  Receipt
                                </a>
                              ) : null}
                              {!order.invoiceUrl && !order.receiptUrl ? (
                                <span className="text-[12px] text-[var(--ink-faint)]">
                                  Zero-card
                                </span>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile stacked cards (< 640px) */}
                <div className="sm:hidden space-y-2.5">
                  {initialBilling.orders.map((order) => {
                    const badge = orderStatusBadge(order.status, order.provider);
                    const itemTitle =
                      order.items.map((i) => i.titleSnapshot).join(", ") ||
                      order.orderKind;
                    return (
                      <div
                        key={order.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-[14px] font-semibold text-[var(--ink-primary)]">
                            {itemTitle}
                          </div>
                          <span
                            className={`inline-flex shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[12.5px] text-[var(--ink-muted)]">
                          <span>
                            {formatShortDate(order.paidAt ?? order.createdAt)}
                          </span>
                          <span className="font-mono font-semibold text-[var(--ink-primary)]">
                            {formatUsdCents(order.totalCents)}
                          </span>
                        </div>
                        {order.couponHint ? (
                          <div className="font-mono text-[11px] text-[var(--ink-faint)]">
                            Code: {order.couponHint}
                          </div>
                        ) : null}
                        {(order.invoiceUrl || order.receiptUrl) ? (
                          <div className="flex gap-3 pt-1">
                            {order.invoiceUrl ? (
                              <a
                                href={order.invoiceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[12.5px] font-semibold text-[var(--accent)] underline"
                              >
                                Invoice PDF
                              </a>
                            ) : null}
                            {order.receiptUrl ? (
                              <a
                                href={order.receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[12.5px] font-semibold text-[var(--accent)] underline"
                              >
                                Receipt
                              </a>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
