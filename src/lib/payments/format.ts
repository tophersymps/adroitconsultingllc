/**
 * src/lib/payments/format.ts — pure client-safe display formatters for USD
 * prices, billing intervals, and short dates.
 */
import type { SubscriptionInterval } from "@/shared/contracts-payments";

export function formatUsdCents(
  cents: number,
  opts: { trimWholeDollars?: boolean } = {},
): string {
  const safeCents = Number.isFinite(cents) ? cents : 0;
  const negative = safeCents < 0;
  const abs = Math.abs(safeCents);
  const isWhole = abs % 100 === 0;
  const formatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: opts.trimWholeDollars && isWhole ? 0 : 2,
    maximumFractionDigits: opts.trimWholeDollars && isWhole ? 0 : 2,
  }).format(abs / 100);
  return negative ? `-${formatted}` : formatted;
}

export function formatShortDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function formatIntervalLabel(interval: SubscriptionInterval | null): string {
  if (interval === "year") return "year";
  if (interval === "month") return "month";
  return "billing period";
}
