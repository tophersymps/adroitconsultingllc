"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";

interface SubscriberRow {
  user_id: string;
  email: string | null;
  name: string | null;
  email_verified: boolean;
  updated_at: string;
}

interface DeliverySummaryRow {
  post_slug: string;
  recipient_count: number;
  last_sent_at: string;
}

interface QueuedPostRow {
  slug: string;
  title: string;
  category: string;
  date: string;
  readTime: string;
}

interface AdminDigestData {
  activeSubscribers: number;
  verifiedActiveSubscribers: number;
  totalDeliveries: number;
  subscribers: SubscriberRow[];
  recentDeliveries: DeliverySummaryRow[];
  upcomingPosts: QueuedPostRow[];
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function AdminEmailDigestPage() {
  const [data, setData] = useState<AdminDigestData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [previewTo, setPreviewTo] = useState("");
  const [previewDays, setPreviewDays] = useState(7);
  const [sending, setSending] = useState(false);
  const [previewStatus, setPreviewStatus] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/email/digest", {
      credentials: "same-origin",
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          data?: AdminDigestData;
          error?: string;
        };
        if (!res.ok || !json.ok || !json.data) {
          setLoadError(json.error || "Unable to load email digest data.");
          return;
        }
        setData(json.data);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setLoadError("Network error while loading email digest data.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [refreshTick]);

  function handleRefresh() {
    setLoading(true);
    setLoadError(null);
    setRefreshTick((t) => t + 1);
  }

  async function handleSendPreview(e: FormEvent) {
    e.preventDefault();
    if (sending) return;
    setSending(true);
    setPreviewStatus(null);
    setPreviewError(null);

    try {
      const res = await fetch("/api/admin/email/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: previewTo.trim() || undefined,
          days: previewDays,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        to?: string;
        postsCount?: number;
        resendId?: string | null;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setPreviewError(json.error || "Failed to send preview email.");
        return;
      }
      setPreviewStatus(
        `Sent preview (${json.postsCount ?? 0} posts) to ${json.to ?? "recipient"}.`,
      );
    } catch {
      setPreviewError("Network error while sending preview email.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[var(--ink-strong)] tracking-tight">
            Weekly Email Digest
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Automated Mondays at 14:00 UTC via <code className="text-xs">/api/cron/weekly-digest</code>.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="px-3.5 py-2 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-card-soft)] disabled:opacity-60 cursor-pointer"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400"
        >
          {loadError}
        </div>
      ) : null}

      {/* KPI cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Verified Subscribers
          </div>
          <div className="text-3xl font-extrabold text-[var(--ink-strong)] mt-1">
            {data ? data.verifiedActiveSubscribers : "—"}
          </div>
          <div className="text-xs text-[var(--ink-faint)] mt-1">
            {data ? `${data.activeSubscribers} total opted-in` : "Loading"}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Queued for Monday
          </div>
          <div className="text-3xl font-extrabold text-[var(--ink-strong)] mt-1">
            {data ? data.upcomingPosts.length : "—"}
          </div>
          <div className="text-xs text-[var(--ink-faint)] mt-1">
            Published in last 7 UTC days
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-5">
          <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
            Recorded Deliveries
          </div>
          <div className="text-3xl font-extrabold text-[var(--ink-strong)] mt-1">
            {data ? data.totalDeliveries : "—"}
          </div>
          <div className="text-xs text-[var(--ink-faint)] mt-1">
            Total post-user receipts logged
          </div>
        </div>
      </div>

      {/* Send Preview card */}
      <section
        aria-labelledby="admin-digest-preview-heading"
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6"
      >
        <h2
          id="admin-digest-preview-heading"
          className="text-base font-bold text-[var(--ink-strong)]"
        >
          Send Preview Email
        </h2>
        <p className="text-xs text-[var(--ink-muted)] mt-1 mb-4">
          Sends one un-tracked <code className="text-[11px]">[Preview]</code> digest email via Resend without writing to <code className="text-[11px]">email_post_deliveries</code>.
        </p>

        <form onSubmit={handleSendPreview} className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label
              htmlFor="digest-preview-to"
              className="block text-xs font-semibold text-[var(--ink-body)] mb-1"
            >
              Recipient email (optional)
            </label>
            <input
              id="digest-preview-to"
              type="email"
              value={previewTo}
              onChange={(e) => setPreviewTo(e.target.value)}
              placeholder="Leave blank to use your signed-in admin email"
              className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--surface-page)] px-3 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)]"
            />
          </div>

          <div className="w-36">
            <label
              htmlFor="digest-preview-days"
              className="block text-xs font-semibold text-[var(--ink-body)] mb-1"
            >
              Window
            </label>
            <select
              id="digest-preview-days"
              value={previewDays}
              onChange={(e) => setPreviewDays(Number(e.target.value))}
              className="w-full rounded-lg border border-[var(--border-default)] bg-[var(--surface-page)] px-3 py-2 text-sm text-[var(--ink-primary)]"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={sending}
            className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {sending ? "Sending..." : "Send Preview Email"}
          </button>
        </form>

        {previewStatus ? (
          <div role="status" className="mt-3 text-xs font-medium text-[var(--signal-done)]">
            {previewStatus}
          </div>
        ) : null}
        {previewError ? (
          <div
            role="alert"
            className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400"
          >
            {previewError}
          </div>
        ) : null}
      </section>

      {/* Queued Posts */}
      <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6">
        <h2 className="text-base font-bold text-[var(--ink-strong)] mb-3">
          Queued for Next Monday Digest
        </h2>
        {!data || data.upcomingPosts.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">
            No published Field Notes in the last 7 UTC days.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--border-default)]">
            {data.upcomingPosts.map((post) => (
              <li
                key={post.slug}
                className="py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <Link
                  href={`/field-notes/${post.slug}`}
                  className="text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] no-underline"
                >
                  {post.title}
                </Link>
                <span className="font-mono text-xs text-[var(--ink-muted)]">
                  {post.category} &middot; {post.date}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Subscribers & Recent Deliveries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 overflow-x-auto">
          <h2 className="text-base font-bold text-[var(--ink-strong)] mb-3">
            Opted-In Subscribers
          </h2>
          {!data || data.subscribers.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">No active subscribers yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-default)] text-[var(--ink-muted)]">
                  <th className="py-2 pr-3 font-semibold">Email</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {data.subscribers.map((sub) => (
                  <tr key={sub.user_id}>
                    <td className="py-2 pr-3 text-[var(--ink-primary)]">
                      {sub.email ?? sub.user_id}
                    </td>
                    <td className="py-2 pr-3">
                      {sub.email_verified ? (
                        <span className="inline-block rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-[var(--signal-live)]">
                          Verified
                        </span>
                      ) : (
                        <span className="inline-block rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                          Unverified
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-[var(--ink-muted)]">
                      {formatDate(sub.updated_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 overflow-x-auto">
          <h2 className="text-base font-bold text-[var(--ink-strong)] mb-3">
            Recent Deliveries
          </h2>
          {!data || data.recentDeliveries.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">No deliveries recorded yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-default)] text-[var(--ink-muted)]">
                  <th className="py-2 pr-3 font-semibold">Post slug</th>
                  <th className="py-2 pr-3 font-semibold">Sent</th>
                  <th className="py-2 font-semibold">Last sent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-default)]">
                {data.recentDeliveries.map((row) => (
                  <tr key={row.post_slug}>
                    <td className="py-2 pr-3 font-mono text-[var(--ink-primary)]">
                      {row.post_slug}
                    </td>
                    <td className="py-2 pr-3 text-[var(--ink-primary)]">
                      {row.recipient_count}
                    </td>
                    <td className="py-2 text-[var(--ink-muted)]">
                      {formatDate(row.last_sent_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
