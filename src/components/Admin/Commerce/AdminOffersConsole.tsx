"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { formatShortDate, formatUsdCents } from "@/lib/payments/format";
import RefundOrderModal from "./RefundOrderModal";
import type { AdminCourseListRow } from "@/shared/contracts-course-catalog";
import type {
  AdminBundleDto,
  AdminCouponDto,
  AdminOrderDto,
  AdminSubscriptionPlanDto,
  AdminVoucherBatchDto,
  AdminVoucherMintResultDto,
  CouponKind,
  CouponScopeType,
  SubscriptionCouponDuration,
  SubscriptionInterval,
} from "@/shared/contracts-payments";

type OffersTab = "coupons" | "bundles" | "plans" | "orders";

const TABS: Array<{ id: OffersTab; label: string }> = [
  { id: "coupons", label: "Coupons & Vouchers" },
  { id: "bundles", label: "Track Bundles" },
  { id: "plans", label: "Subscription Plans" },
  { id: "orders", label: "Orders & Refunds" },
];

function triggerCsvDownload(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AdminOffersConsole() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const rawTab = (searchParams.get("tab") ?? "coupons") as OffersTab;
  const activeTab: OffersTab = TABS.some((t) => t.id === rawTab)
    ? rawTab
    : "coupons";
  const initialQuery = searchParams.get("q") ?? "";

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [coupons, setCoupons] = useState<AdminCouponDto[]>([]);
  const [batches, setBatches] = useState<AdminVoucherBatchDto[]>([]);
  const [bundles, setBundles] = useState<AdminBundleDto[]>([]);
  const [plans, setPlans] = useState<AdminSubscriptionPlanDto[]>([]);
  const [orders, setOrders] = useState<AdminOrderDto[]>([]);
  const [courses, setCourses] = useState<AdminCourseListRow[]>([]);

  const [orderSearch, setOrderSearch] = useState(initialQuery);
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [refundOrderId, setRefundOrderId] = useState<string | null>(null);

  // Modals & One-time Mint Result
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [mintResult, setMintResult] = useState<AdminVoucherMintResultDto | null>(
    null,
  );
  const [revokeConfirmBatchId, setRevokeConfirmBatchId] = useState<
    string | null
  >(null);

  const [bundleModal, setBundleModal] = useState<
    { mode: "create" } | { mode: "edit"; bundle: AdminBundleDto } | null
  >(null);
  const [planModal, setPlanModal] = useState<
    { mode: "create" } | { mode: "edit"; plan: AdminSubscriptionPlanDto } | null
  >(null);

  const refreshAll = useCallback(async (ordersQ?: string, ordersStatus?: string) => {
    try {
      const qParam = ordersQ !== undefined ? ordersQ : "";
      const stParam = ordersStatus ?? "all";
      const ordersParams = new URLSearchParams();
      if (qParam.trim()) ordersParams.set("q", qParam.trim());
      if (stParam !== "all") ordersParams.set("status", stParam);

      const [offersRes, bundlesRes, plansRes, ordersRes, coursesRes] =
        await Promise.all([
          fetch("/api/admin/offers", { cache: "no-store" }),
          fetch("/api/admin/bundles", { cache: "no-store" }),
          fetch("/api/admin/plans", { cache: "no-store" }),
          fetch(`/api/admin/orders?${ordersParams.toString()}`, {
            cache: "no-store",
          }),
          fetch("/api/admin/courses", { cache: "no-store" }),
        ]);

      const [offersJson, bundlesJson, plansJson, ordersJson, coursesJson] =
        await Promise.all([
          offersRes?.ok ? offersRes.json() : null,
          bundlesRes?.ok ? bundlesRes.json() : null,
          plansRes?.ok ? plansRes.json() : null,
          ordersRes?.ok ? ordersRes.json() : null,
          coursesRes?.ok ? coursesRes.json() : null,
        ]);

      if (offersJson?.ok) {
        setCoupons(offersJson.coupons ?? []);
        setBatches(offersJson.batches ?? []);
      }
      if (bundlesJson?.ok) {
        setBundles(bundlesJson.bundles ?? []);
      }
      if (plansJson?.ok) {
        setPlans(plansJson.plans ?? []);
      }
      if (ordersJson?.ok) {
        setOrders(ordersJson.orders ?? []);
      }
      if (coursesJson?.data) {
        setCourses(coursesJson.data ?? []);
      }
    } catch {
      setErrorMsg("Unable to load commerce data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) {
        void refreshAll(initialQuery, "all");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [refreshAll, initialQuery]);

  function switchTab(nextTab: OffersTab) {
    const sp = new URLSearchParams(searchParams.toString());
    sp.set("tab", nextTab);
    router.replace(`/admin/offers?${sp.toString()}`, { scroll: false });
  }

  const commercialCourses = useMemo(
    () =>
      courses.filter(
        ({ course }) =>
          course.status === "live" &&
          (course.access_model === "one-time" ||
            course.access_model === "sub-or-one-time") &&
          (course.price_cents ?? 0) >= 50,
      ),
    [courses],
  );

  async function toggleCouponActive(coupon: AdminCouponDto) {
    setErrorMsg(null);
    const res = await fetch(`/api/admin/offers/${coupon.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !coupon.active }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      setErrorMsg(data.error ?? "Failed to update coupon.");
      return;
    }
    setToast(
      `Coupon ${coupon.code ?? coupon.codeHint} ${!coupon.active ? "activated" : "paused"}.`,
    );
    await refreshAll(orderSearch, orderStatusFilter);
  }

  async function handleRevokeBatchRemaining(batchId: string) {
    setErrorMsg(null);
    const res = await fetch(`/api/admin/offers/batches/${batchId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke_remaining" }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      revokedCount?: number;
      error?: string;
    };
    setRevokeConfirmBatchId(null);
    if (!res.ok || !data.ok) {
      setErrorMsg(data.error ?? "Unable to revoke voucher batch.");
      return;
    }
    setToast(`Revoked ${data.revokedCount ?? 0} unredeemed vouchers.`);
    await refreshAll(orderSearch, orderStatusFilter);
  }

  async function togglePlanActive(plan: AdminSubscriptionPlanDto) {
    setErrorMsg(null);
    const res = await fetch(`/api/admin/plans/${plan.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !plan.active }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !data.ok) {
      setErrorMsg(data.error ?? "Failed to update subscription plan.");
      return;
    }
    setToast(`Plan ${plan.name} ${!plan.active ? "activated" : "paused"}.`);
    await refreshAll(orderSearch, orderStatusFilter);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            Offers, Bundles, Plans &amp; Orders
          </h1>
          <p className="text-[13.5px] text-[var(--ink-muted)] mt-1">
            Manage promotional coupons, single-use 100% voucher batches, multi-course
            track bundles, subscriptions, and Stripe refunds.
          </p>
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-[13px] font-medium text-emerald-800 dark:text-emerald-200"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="font-mono text-[11px] uppercase underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {errorMsg ? (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-[13px] font-medium text-red-700 dark:text-red-300"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-mono text-[11px] uppercase underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* One-time CSV Mint Banner */}
      {mintResult ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-amber-500/45 bg-amber-500/10 p-5 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.07em] text-amber-800 dark:text-amber-200">
                One-Time Raw Code Export
              </div>
              <h2 className="text-[16px] font-extrabold text-[var(--ink-primary)]">
                Minted {mintResult.codes.length} vouchers ({mintResult.batch.prefix})
              </h2>
              <p className="text-[12.5px] text-[var(--ink-muted)] mt-1">
                Download this CSV now. Raw voucher codes are stored as keyed hashes and
                cannot be re-exported once this banner is closed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMintResult(null)}
              className="rounded-lg border border-[var(--admin-table-border)] px-3 py-1.5 text-xs font-semibold"
            >
              Done
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                triggerCsvDownload(
                  `${mintResult.batch.prefix.toLowerCase()}-vouchers.csv`,
                  mintResult.csvContent,
                )
              }
              className="rounded-xl bg-[var(--color-red)] px-4 min-h-[44px] text-[13px] font-bold text-white hover:bg-[var(--color-red-dark)]"
            >
              Download Vouchers CSV
            </button>
            <span className="font-mono text-[11.5px] text-[var(--ink-muted)]">
              First code: {mintResult.codes[0]}
            </span>
          </div>
        </div>
      ) : null}

      {/* Tabs */}
      <div
        className="flex flex-wrap gap-2 border-b pb-3"
        style={{ borderColor: "var(--admin-table-border)" }}
        role="tablist"
        aria-label="Commerce sections"
      >
        {TABS.map((t) => {
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => switchTab(t.id)}
              className={`rounded-xl px-4 min-h-[44px] text-[13px] font-bold transition-colors ${
                isActive
                  ? "bg-[#132D54] text-white"
                  : "bg-[var(--surface-sunken)] text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <p role="status" className="text-sm text-[var(--ink-muted)] py-8">
          Loading commerce console...
        </p>
      ) : null}

      {/* TAB 1: COUPONS & VOUCHERS */}
      {!loading && activeTab === "coupons" ? (
        <div className="space-y-8">
          {/* Campaign Coupons */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[var(--ink-primary)]">
                  Campaign Coupons
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Reusable percentage or fixed-dollar promo codes enforced at checkout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCouponModalOpen(true)}
                className="rounded-xl bg-[#132D54] px-4 min-h-[44px] text-[13px] font-bold text-white hover:opacity-90"
              >
                + New Campaign Coupon
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)]">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[var(--surface-sunken)] font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                  <tr>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Discount</th>
                    <th className="px-4 py-3">Scope</th>
                    <th className="px-4 py-3">Usage</th>
                    <th className="px-4 py-3">Expires</th>
                    <th className="px-4 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-table-border)]">
                  {coupons.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-6 text-center text-[var(--ink-muted)]"
                      >
                        No campaign coupons created yet.
                      </td>
                    </tr>
                  ) : (
                    coupons.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-mono font-bold text-[var(--ink-primary)]">
                          {c.code ?? c.codeHint}
                        </td>
                        <td className="px-4 py-3">
                          {c.kind === "percent"
                            ? `${c.percentOff}% off`
                            : c.kind === "fixed_cents"
                              ? `${formatUsdCents(c.amountOffCents ?? 0)} off`
                              : "100% off"}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] text-[var(--ink-muted)]">
                          {c.scopeType}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px]">
                          {c.committedCount} / {c.maxRedemptions ?? "Unlimited"}
                        </td>
                        <td className="px-4 py-3 text-[12px] text-[var(--ink-muted)]">
                          {c.expiresAt ? formatShortDate(c.expiresAt) : "Never"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => void toggleCouponActive(c)}
                            className={`rounded-lg border px-3 py-1 font-mono text-[11px] font-bold ${
                              c.active
                                ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : "border-[var(--admin-table-border)] bg-[var(--surface-sunken)] text-[var(--ink-muted)]"
                            }`}
                          >
                            {c.active ? "Active" : "Paused"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Voucher Batches */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-[var(--ink-primary)]">
                  Single-Use 100% Voucher Batches
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  Generate 1 to 500 zero-card full-course vouchers for enterprise
                  cohorts and events.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBatchModalOpen(true)}
                className="rounded-xl bg-[var(--color-red)] px-4 min-h-[44px] text-[13px] font-bold text-white hover:bg-[var(--color-red-dark)]"
              >
                + Generate Voucher Batch
              </button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)]">
              <table className="w-full text-left text-[13px]">
                <thead className="bg-[var(--surface-sunken)] font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                  <tr>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Redeemed</th>
                    <th className="px-4 py-3">Active Left</th>
                    <th className="px-4 py-3">Expires</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-table-border)]">
                  {batches.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-6 text-center text-[var(--ink-muted)]"
                      >
                        No voucher batches minted yet.
                      </td>
                    </tr>
                  ) : (
                    batches.map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {b.name}
                          </div>
                          <div className="font-mono text-[11px] text-[var(--ink-faint)]">
                            Prefix: {b.prefix}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[12.5px]">
                          {b.targetName ?? "Site-wide"}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px]">
                          {b.redeemedCount} / {b.quantity}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px]">
                          {b.activeCount}
                        </td>
                        <td className="px-4 py-3 text-[12px] text-[var(--ink-muted)]">
                          {b.expiresAt ? formatShortDate(b.expiresAt) : "Never"}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <a
                            href={`/api/admin/offers/batches/${b.id}/export`}
                            className="inline-flex items-center rounded-lg border border-[var(--admin-table-border)] px-2.5 py-1 text-[12px] font-semibold text-[var(--ink-primary)] no-underline hover:bg-[var(--surface-sunken)]"
                          >
                            Status CSV
                          </a>
                          {b.activeCount > 0 ? (
                            revokeConfirmBatchId === b.id ? (
                              <button
                                type="button"
                                onClick={() => void handleRevokeBatchRemaining(b.id)}
                                className="rounded-lg bg-red-600 px-2.5 py-1 text-[12px] font-bold text-white"
                              >
                                Confirm revoke ({b.activeCount})
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setRevokeConfirmBatchId(b.id)}
                                className="rounded-lg border border-red-500/35 px-2.5 py-1 text-[12px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-500/10"
                              >
                                Revoke remaining
                              </button>
                            )
                          ) : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}

      {/* TAB 2: TRACK BUNDLES */}
      {!loading && activeTab === "bundles" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[var(--ink-primary)]">
                Track Bundles
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Bundle two or more live paid courses at a combined price.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBundleModal({ mode: "create" })}
              className="rounded-xl bg-[var(--color-red)] px-4 min-h-[44px] text-[13px] font-bold text-white hover:bg-[var(--color-red-dark)]"
            >
              + New Bundle
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {bundles.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">
                No track bundles configured yet.
              </p>
            ) : (
              bundles.map((b) => (
                <div
                  key={b.id}
                  className="rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                        {b.status} · /atlas/bundles/{b.slug}
                      </span>
                      <h3 className="text-[16px] font-extrabold text-[var(--ink-primary)]">
                        {b.title}
                      </h3>
                    </div>
                    <div className="text-right">
                      <div className="font-mono text-base font-extrabold text-[var(--ink-primary)]">
                        {formatUsdCents(b.priceCents, { trimWholeDollars: true })}
                      </div>
                      {b.savingsCents > 0 ? (
                        <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                          Saves {formatUsdCents(b.savingsCents, { trimWholeDollars: true })}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <p className="text-[12.5px] text-[var(--ink-muted)]">
                    Courses ({b.courses.length}):{" "}
                    {b.courses.map((c) => c.title).join(", ") || "None"}
                  </p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setBundleModal({ mode: "edit", bundle: b })}
                      className="rounded-xl border border-[var(--admin-table-border)] px-3.5 min-h-[40px] text-xs font-semibold hover:bg-[var(--surface-sunken)]"
                    >
                      Edit bundle
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      ) : null}

      {/* TAB 3: SUBSCRIPTION PLANS */}
      {!loading && activeTab === "plans" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-[var(--ink-primary)]">
                Subscription Plans
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                All-Access membership tiers linked to Stripe recurring Price IDs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlanModal({ mode: "create" })}
              className="rounded-xl bg-[var(--color-red)] px-4 min-h-[44px] text-[13px] font-bold text-white hover:bg-[var(--color-red-dark)]"
            >
              + New Plan
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)]">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[var(--surface-sunken)] font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                <tr>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Interval</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Provider Price ID</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-table-border)]">
                {plans.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-[var(--ink-muted)]"
                    >
                      No subscription plans configured yet.
                    </td>
                  </tr>
                ) : (
                  plans.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--ink-primary)]">
                          {p.name}
                        </div>
                        <div className="font-mono text-[11px] text-[var(--ink-faint)]">
                          {p.slug}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px]">
                        {p.billingInterval}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold">
                        {formatUsdCents(p.priceCents, { trimWholeDollars: true })}
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] text-[var(--ink-muted)]">
                        {p.providerPriceId}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => void togglePlanActive(p)}
                          className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold ${
                            p.active
                              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "border-[var(--admin-table-border)] bg-[var(--surface-sunken)] text-[var(--ink-muted)]"
                          }`}
                        >
                          {p.active ? "Active" : "Paused"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPlanModal({ mode: "edit", plan: p })}
                          className="rounded-lg border border-[var(--admin-table-border)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--surface-sunken)]"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* TAB 4: ORDERS & REFUNDS */}
      {!loading && activeTab === "orders" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search learner email, order ID, Stripe PI, or code..."
              aria-label="Search orders"
              className="flex-1 min-w-[240px] rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-card)] px-3.5 min-h-[44px] text-[13px]"
            />
            <select
              value={orderStatusFilter}
              onChange={(e) => {
                setOrderStatusFilter(e.target.value);
                void refreshAll(orderSearch, e.target.value);
              }}
              aria-label="Filter order status"
              className="rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-card)] px-3 min-h-[44px] text-[13px]"
            >
              <option value="all">All statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="refunded">Refunded</option>
              <option value="disputed">Disputed</option>
              <option value="expired">Expired</option>
            </select>
            <button
              type="button"
              onClick={() => void refreshAll(orderSearch, orderStatusFilter)}
              className="rounded-xl bg-[#132D54] px-4 min-h-[44px] text-[13px] font-bold text-white"
            >
              Search
            </button>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)]">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-[var(--surface-sunken)] font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                <tr>
                  <th className="px-4 py-3">Learner &amp; Item</th>
                  <th className="px-4 py-3">Kind</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-table-border)]">
                {orders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-6 text-center text-[var(--ink-muted)]"
                    >
                      No orders match your filter.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const expanded = expandedOrderId === order.id;
                    const itemTitle =
                      order.items.map((i) => i.titleSnapshot).join(", ") ||
                      order.orderKind;
                    return (
                      <tr key={order.id} className="align-top">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[var(--ink-primary)]">
                            {order.customerEmailSnapshot}
                          </div>
                          <div className="text-[12px] text-[var(--ink-muted)]">
                            {itemTitle}
                          </div>
                          {expanded ? (
                            <div className="mt-2 space-y-1 rounded-lg bg-[var(--surface-sunken)] p-2.5 font-mono text-[11px] text-[var(--ink-muted)]">
                              <div>Order ID: {order.id}</div>
                              {order.providerPaymentIntentId ? (
                                <div>
                                  Payment Intent: {order.providerPaymentIntentId}
                                </div>
                              ) : null}
                              {order.couponHint ? (
                                <div>Coupon/Voucher: {order.couponHint}</div>
                              ) : null}
                              {order.refundReason ? (
                                <div>Refund Reason: {order.refundReason}</div>
                              ) : null}
                              <div className="flex flex-wrap gap-3 pt-1">
                                {order.providerPaymentIntentId ? (
                                  <a
                                    href={`https://dashboard.stripe.com/payments/${encodeURIComponent(order.providerPaymentIntentId)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[var(--accent)] underline"
                                  >
                                    Open in Stripe Dashboard
                                  </a>
                                ) : null}
                                {order.invoiceUrl ? (
                                  <a
                                    href={order.invoiceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[var(--accent)] underline"
                                  >
                                    Invoice PDF
                                  </a>
                                ) : null}
                                {order.receiptUrl ? (
                                  <a
                                    href={order.receiptUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[var(--accent)] underline"
                                  >
                                    Receipt
                                  </a>
                                ) : null}
                              </div>
                            </div>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11.5px] text-[var(--ink-muted)]">
                          {order.orderKind}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold">
                          {formatUsdCents(order.totalCents)}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11.5px]">
                          {order.status}
                        </td>
                        <td className="px-4 py-3 text-[12px] text-[var(--ink-muted)] whitespace-nowrap">
                          {formatShortDate(order.paidAt ?? order.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOrderId(expanded ? null : order.id)
                            }
                            className="rounded-lg border border-[var(--admin-table-border)] px-2.5 py-1 text-xs font-semibold hover:bg-[var(--surface-sunken)]"
                          >
                            {expanded ? "Hide" : "Details"}
                          </button>
                          {order.status === "paid" &&
                          order.provider !== "internal_voucher" ? (
                            <button
                              type="button"
                              onClick={() => setRefundOrderId(order.id)}
                              className="rounded-lg border border-red-500/40 bg-red-500/10 px-2.5 py-1 text-xs font-bold text-red-700 dark:text-red-300 hover:bg-red-600 hover:text-white"
                            >
                              Issue Refund...
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {/* Dialogs */}
      {couponModalOpen ? (
        <CreateCouponModal
          courses={commercialCourses}
          bundles={bundles}
          plans={plans}
          onClose={() => setCouponModalOpen(false)}
          onCreated={async (msg) => {
            setCouponModalOpen(false);
            setToast(msg);
            await refreshAll(orderSearch, orderStatusFilter);
          }}
        />
      ) : null}

      {batchModalOpen ? (
        <MintVoucherBatchModal
          courses={commercialCourses}
          bundles={bundles}
          onClose={() => setBatchModalOpen(false)}
          onMinted={async (result) => {
            setBatchModalOpen(false);
            setMintResult(result);
            setToast(
              `Minted ${result.codes.length} vouchers in batch ${result.batch.name}.`,
            );
            await refreshAll(orderSearch, orderStatusFilter);
          }}
        />
      ) : null}

      {bundleModal ? (
        <BundleEditorModal
          mode={bundleModal}
          courses={courses}
          onClose={() => setBundleModal(null)}
          onSaved={async (msg) => {
            setBundleModal(null);
            setToast(msg);
            await refreshAll(orderSearch, orderStatusFilter);
          }}
        />
      ) : null}

      {planModal ? (
        <PlanEditorModal
          mode={planModal}
          onClose={() => setPlanModal(null)}
          onSaved={async (msg) => {
            setPlanModal(null);
            setToast(msg);
            await refreshAll(orderSearch, orderStatusFilter);
          }}
        />
      ) : null}

      {refundOrderId ? (
        <RefundOrderModal
          orderId={refundOrderId}
          onClose={() => setRefundOrderId(null)}
          onRefunded={async (msg) => {
            setRefundOrderId(null);
            setToast(msg);
            await refreshAll(orderSearch, orderStatusFilter);
          }}
        />
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sub-Modals                                                        */
/* ------------------------------------------------------------------ */

function CreateCouponModal({
  courses,
  bundles,
  plans,
  onClose,
  onCreated,
}: {
  courses: AdminCourseListRow[];
  bundles: AdminBundleDto[];
  plans: AdminSubscriptionPlanDto[];
  onClose: () => void;
  onCreated: (message: string) => void;
}) {
  const inFlightRef = useRef(false);
  const [code, setCode] = useState("");
  const [kind, setKind] = useState<CouponKind>("percent");
  const [percentOff, setPercentOff] = useState("25");
  const [amountOffDollars, setAmountOffDollars] = useState("25");
  const [scopeType, setScopeType] = useState<CouponScopeType>("site_wide");
  const [targetIds, setTargetIds] = useState<string[]>([]);
  const [subDuration, setSubDuration] =
    useState<SubscriptionCouponDuration>("once");
  const [subDurationMonths, setSubDurationMonths] = useState("3");
  const [maxRedemptions, setMaxRedemptions] = useState("");
  const [maxPerUser, setMaxPerUser] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const scopeOptions = useMemo(() => {
    if (scopeType === "course") {
      return courses.map(({ course }) => ({ id: course.id, label: course.title }));
    }
    if (scopeType === "bundle") {
      return bundles
        .filter((b) => b.status === "live")
        .map((b) => ({ id: b.id, label: b.title }));
    }
    if (scopeType === "subscription") {
      return plans.map((p) => ({
        id: p.id,
        label: `${p.name} (${p.billingInterval})`,
      }));
    }
    return [];
  }, [scopeType, courses, bundles, plans]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSaving(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/admin/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          kind,
          percentOff: kind === "percent" ? Number(percentOff) : null,
          amountOffCents:
            kind === "fixed_cents"
              ? Math.round(Number(amountOffDollars) * 100)
              : null,
          scopeType,
          targetIds,
          subDuration,
          subDurationMonths:
            subDuration === "repeating" ? Number(subDurationMonths) : null,
          maxRedemptions: maxRedemptions.trim() ? Number(maxRedemptions) : null,
          maxPerUser: Number(maxPerUser) || 1,
          expiresAt: expiresAt.trim() ? expiresAt.trim() : null,
          description: description.trim() || null,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrMsg(data.error ?? "Unable to create coupon.");
        return;
      }
      onCreated(`Created campaign coupon ${code.trim().toUpperCase()}.`);
    } catch {
      setErrMsg("Network error creating coupon.");
    } finally {
      inFlightRef.current = false;
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="New Campaign Coupon"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-[540px] rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)] p-6 shadow-2xl space-y-4 my-auto"
      >
        <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
          New Campaign Coupon
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Code</label>
            <input
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="SPRING25"
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Discount Type</label>
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as CouponKind)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
            >
              <option value="percent">Percent off (%)</option>
              <option value="fixed_cents">Fixed dollar off ($)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              {kind === "percent" ? "Percent Off (1-99)" : "Amount Off (USD)"}
            </label>
            <input
              type="number"
              min={kind === "percent" ? 1 : 0.5}
              max={kind === "percent" ? 99 : undefined}
              step={kind === "percent" ? 1 : 0.01}
              required
              value={kind === "percent" ? percentOff : amountOffDollars}
              onChange={(e) =>
                kind === "percent"
                  ? setPercentOff(e.target.value)
                  : setAmountOffDollars(e.target.value)
              }
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Scope</label>
            <select
              value={scopeType}
              onChange={(e) => {
                setScopeType(e.target.value as CouponScopeType);
                setTargetIds([]);
              }}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
            >
              <option value="site_wide">Site-wide (courses &amp; bundles)</option>
              <option value="course">Specific course(s)</option>
              <option value="bundle">Specific bundle(s)</option>
              <option value="subscription">Subscription plan(s)</option>
            </select>
          </div>
        </div>

        {scopeOptions.length > 0 ? (
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold">Select targets</span>
            <div className="max-h-36 overflow-y-auto rounded-xl border border-[var(--admin-table-border)] p-2.5 space-y-1.5">
              {scopeOptions.map((opt) => (
                <label
                  key={opt.id}
                  className="flex items-center gap-2 text-xs cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={targetIds.includes(opt.id)}
                    onChange={(e) =>
                      setTargetIds((prev) =>
                        e.target.checked
                          ? [...prev, opt.id]
                          : prev.filter((id) => id !== opt.id),
                      )
                    }
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>
        ) : null}

        {scopeType === "subscription" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Subscription Duration
              </label>
              <select
                value={subDuration}
                onChange={(e) =>
                  setSubDuration(e.target.value as SubscriptionCouponDuration)
                }
                className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
              >
                <option value="once">Once (first invoice)</option>
                <option value="repeating">Repeating (N months)</option>
                <option value="forever">Forever</option>
              </select>
            </div>
            {subDuration === "repeating" ? (
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Months (1-36)
                </label>
                <input
                  type="number"
                  min={1}
                  max={36}
                  value={subDurationMonths}
                  onChange={(e) => setSubDurationMonths(e.target.value)}
                  className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Max total uses</label>
            <input
              type="number"
              min={1}
              value={maxRedemptions}
              onChange={(e) => setMaxRedemptions(e.target.value)}
              placeholder="Unlimited"
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Max per user</label>
            <input
              type="number"
              min={1}
              value={maxPerUser}
              onChange={(e) => setMaxPerUser(e.target.value)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Expires (optional)</label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Description (optional)</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Spring launch campaign"
            className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
          />
        </div>

        {errMsg ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-300">
            {errMsg}
          </p>
        ) : null}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--admin-table-border)] px-4 min-h-[44px] text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-xs font-bold text-white hover:bg-[var(--color-red-dark)] disabled:opacity-55"
          >
            {saving ? "Saving..." : "Create Coupon"}
          </button>
        </div>
      </form>
    </div>
  );
}

function MintVoucherBatchModal({
  courses,
  bundles,
  onClose,
  onMinted,
}: {
  courses: AdminCourseListRow[];
  bundles: AdminBundleDto[];
  onClose: () => void;
  onMinted: (result: AdminVoucherMintResultDto) => void;
}) {
  const inFlightRef = useRef(false);
  const [name, setName] = useState("");
  const [prefix, setPrefix] = useState("COHORT");
  const [quantity, setQuantity] = useState("25");
  const [scopeType, setScopeType] = useState<"course" | "bundle" | "site_wide">(
    courses.length > 0 ? "course" : "site_wide",
  );
  const [targetId, setTargetId] = useState(courses[0]?.course.id ?? "");
  const [expiresAt, setExpiresAt] = useState("");
  const [notes, setNotes] = useState("");
  const [minting, setMinting] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setMinting(true);
    setErrMsg(null);
    try {
      const res = await fetch("/api/admin/offers/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          prefix: prefix.trim().toUpperCase(),
          quantity: Number(quantity),
          scopeType,
          targetId: scopeType === "site_wide" ? null : targetId || null,
          expiresAt: expiresAt.trim() ? expiresAt.trim() : null,
          notes: notes.trim() || null,
        }),
      });
      const data = (await res.json()) as
        | AdminVoucherMintResultDto
        | { error?: string };
      if (!res.ok || !("ok" in data)) {
        setErrMsg(
          ("error" in data && data.error) || "Unable to mint voucher batch.",
        );
        return;
      }
      onMinted(data);
    } catch {
      setErrMsg("Network error minting voucher batch.");
    } finally {
      inFlightRef.current = false;
      setMinting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Generate Voucher Batch"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-[520px] rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)] p-6 shadow-2xl space-y-4 my-auto"
      >
        <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
          Generate 100%-Off Voucher Batch
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Batch Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Acme Corp Q1 Cohort"
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Code Prefix (2-12 alnum)
            </label>
            <input
              required
              value={prefix}
              onChange={(e) => setPrefix(e.target.value.toUpperCase())}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm uppercase"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Quantity (1 to 500)
            </label>
            <input
              type="number"
              min={1}
              max={500}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Scope</label>
            <select
              value={scopeType}
              onChange={(e) => {
                const next = e.target.value as "course" | "bundle" | "site_wide";
                setScopeType(next);
                if (next === "course") {
                  setTargetId(courses[0]?.course.id ?? "");
                } else if (next === "bundle") {
                  setTargetId(bundles.find((b) => b.status === "live")?.id ?? "");
                } else {
                  setTargetId("");
                }
              }}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
            >
              <option value="course">Single course</option>
              <option value="bundle">Track bundle</option>
              <option value="site_wide">Any commercial course or bundle</option>
            </select>
          </div>
        </div>

        {scopeType === "course" ? (
          <div>
            <label className="block text-xs font-semibold mb-1">Target Course</label>
            <select
              required
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
            >
              {courses.map(({ course }) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {scopeType === "bundle" ? (
          <div>
            <label className="block text-xs font-semibold mb-1">Target Bundle</label>
            <select
              required
              value={targetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
            >
              {bundles
                .filter((b) => b.status === "live")
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
            </select>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">Expires (optional)</label>
            <input
              type="datetime-local"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Notes</label>
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Client / workshop ref"
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
            />
          </div>
        </div>

        {errMsg ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-300">
            {errMsg}
          </p>
        ) : null}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--admin-table-border)] px-4 min-h-[44px] text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={minting}
            className="rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-xs font-bold text-white hover:bg-[var(--color-red-dark)] disabled:opacity-55"
          >
            {minting ? "Minting..." : "Mint Vouchers & Prepare CSV"}
          </button>
        </div>
      </form>
    </div>
  );
}

function BundleEditorModal({
  mode,
  courses,
  onClose,
  onSaved,
}: {
  mode: { mode: "create" } | { mode: "edit"; bundle: AdminBundleDto };
  courses: AdminCourseListRow[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const isEdit = mode.mode === "edit";
  const initial = isEdit ? mode.bundle : null;
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [priceDollars, setPriceDollars] = useState(
    initial ? String(initial.priceCents / 100) : "299",
  );
  const [status, setStatus] = useState<"draft" | "live" | "archived">(
    initial?.status ?? "draft",
  );
  const [courseIds, setCourseIds] = useState<string[]>(
    initial?.courses.map((c) => c.courseId) ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const eligibleCourses = useMemo(
    () =>
      courses.filter(
        ({ course }) =>
          (course.access_model === "one-time" ||
            course.access_model === "sub-or-one-time") &&
          (course.price_cents ?? 0) >= 50,
      ),
    [courses],
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrMsg(null);
    const priceCents = Math.round(Number(priceDollars) * 100);
    try {
      const endpoint = isEdit
        ? `/api/admin/bundles/${initial!.id}`
        : "/api/admin/bundles";
      const res = await fetch(endpoint, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? {} : { slug: slug.trim().toLowerCase() }),
          title: title.trim(),
          description: description.trim(),
          status,
          priceCents,
          courseIds,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrMsg(data.error ?? "Unable to save bundle.");
        return;
      }
      onSaved(isEdit ? `Updated bundle ${title.trim()}.` : `Created bundle ${title.trim()}.`);
    } catch {
      setErrMsg("Network error saving bundle.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? "Edit Track Bundle" : "New Track Bundle"}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-[540px] rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)] p-6 shadow-2xl space-y-4 my-auto"
      >
        <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
          {isEdit ? `Edit ${initial!.title}` : "New Track Bundle"}
        </h2>

        {!isEdit ? (
          <div>
            <label className="block text-xs font-semibold mb-1">Slug</label>
            <input
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              placeholder="hermes-track"
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
            />
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold mb-1">Title</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Hermes Consultant Track"
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Price (USD)</label>
            <input
              type="number"
              min={0.5}
              step={0.01}
              required
              value={priceDollars}
              onChange={(e) => setPriceDollars(e.target.value)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Status</label>
          <select
            value={status}
            onChange={(e) =>
              setStatus(e.target.value as "draft" | "live" | "archived")
            }
            className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
          >
            <option value="draft">Draft</option>
            <option value="live">Live (requires &gt;= 2 live priced courses)</option>
            <option value="archived">Archived</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] p-3 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-semibold">Included commercial courses</span>
          <div className="max-h-40 overflow-y-auto rounded-xl border border-[var(--admin-table-border)] p-3 space-y-1.5">
            {eligibleCourses.map(({ course }) => (
              <label
                key={course.id}
                className="flex items-center justify-between gap-2 text-xs cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={courseIds.includes(course.id)}
                    onChange={(e) =>
                      setCourseIds((prev) =>
                        e.target.checked
                          ? [...prev, course.id]
                          : prev.filter((id) => id !== course.id),
                      )
                    }
                  />
                  <span>
                    {course.title} ({course.status})
                  </span>
                </span>
                <span className="font-mono text-[11px] text-[var(--ink-faint)]">
                  {formatUsdCents(course.price_cents ?? 0, {
                    trimWholeDollars: true,
                  })}
                </span>
              </label>
            ))}
          </div>
        </div>

        {errMsg ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-300">
            {errMsg}
          </p>
        ) : null}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--admin-table-border)] px-4 min-h-[44px] text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-xs font-bold text-white hover:bg-[var(--color-red-dark)] disabled:opacity-55"
          >
            {saving ? "Saving..." : isEdit ? "Save Bundle" : "Create Bundle"}
          </button>
        </div>
      </form>
    </div>
  );
}

function PlanEditorModal({
  mode,
  onClose,
  onSaved,
}: {
  mode: { mode: "create" } | { mode: "edit"; plan: AdminSubscriptionPlanDto };
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const isEdit = mode.mode === "edit";
  const initial = isEdit ? mode.plan : null;
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [name, setName] = useState(initial?.name ?? "All-Access Membership");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [billingInterval, setBillingInterval] = useState<SubscriptionInterval>(
    initial?.billingInterval ?? "month",
  );
  const [priceDollars, setPriceDollars] = useState(
    initial ? String(initial.priceCents / 100) : "39",
  );
  const [providerPriceId, setProviderPriceId] = useState(
    initial?.providerPriceId ?? "",
  );
  const [active, setActive] = useState(initial?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrMsg(null);
    const priceCents = Math.round(Number(priceDollars) * 100);
    try {
      const endpoint = isEdit
        ? `/api/admin/plans/${initial!.id}`
        : "/api/admin/plans";
      const res = await fetch(endpoint, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit
            ? {}
            : { slug: slug.trim().toLowerCase(), billingInterval }),
          name: name.trim(),
          description: description.trim(),
          priceCents,
          providerPriceId: providerPriceId.trim(),
          active,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setErrMsg(data.error ?? "Unable to save plan.");
        return;
      }
      onSaved(isEdit ? `Updated plan ${name.trim()}.` : `Created plan ${name.trim()}.`);
    } catch {
      setErrMsg("Network error saving plan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? "Edit Subscription Plan" : "New Subscription Plan"}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="w-full max-w-[480px] rounded-2xl border border-[var(--admin-table-border)] bg-[var(--surface-card)] p-6 shadow-2xl space-y-4"
      >
        <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
          {isEdit ? `Edit ${initial!.name}` : "New Subscription Plan"}
        </h2>

        {!isEdit ? (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Slug</label>
              <input
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder="all-access-monthly"
                className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Interval</label>
              <select
                value={billingInterval}
                onChange={(e) =>
                  setBillingInterval(e.target.value as SubscriptionInterval)
                }
                className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
              >
                <option value="month">Monthly</option>
                <option value="year">Annual</option>
              </select>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="block text-xs font-semibold mb-1">Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Price (USD)</label>
            <input
              type="number"
              min={0.5}
              step={0.01}
              required
              value={priceDollars}
              onChange={(e) => setPriceDollars(e.target.value)}
              className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">
            Stripe Price ID
          </label>
          <input
            required
            value={providerPriceId}
            onChange={(e) => setProviderPriceId(e.target.value)}
            placeholder="price_12345"
            className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] font-mono text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Description</label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Full Adroit Academy catalog"
            className="w-full rounded-xl border border-[var(--admin-table-border)] bg-[var(--surface-sunken)] px-3 min-h-[44px] text-sm"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
          />
          <span>Active for learner checkout</span>
        </label>

        {errMsg ? (
          <p role="alert" className="text-xs text-red-600 dark:text-red-300">
            {errMsg}
          </p>
        ) : null}

        <div className="flex justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[var(--admin-table-border)] px-4 min-h-[44px] text-xs font-semibold"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-xs font-bold text-white hover:bg-[var(--color-red-dark)] disabled:opacity-55"
          >
            {saving ? "Saving..." : isEdit ? "Save Plan" : "Create Plan"}
          </button>
        </div>
      </form>
    </div>
  );
}
