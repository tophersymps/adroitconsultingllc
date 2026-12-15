import Link from "next/link";
import { formatUsdCents } from "@/lib/payments/format";
import type { PaywallCommerceContext } from "@/shared/contracts-payments";

export default function SyllabusUnlockBar({
  commerce,
  firstLessonSlug,
}: {
  commerce: PaywallCommerceContext;
  firstLessonSlug: string | null;
}) {
  if (!firstLessonSlug) return null;

  const monthlyPlan = commerce.plans.find((p) => p.billingInterval === "month");
  const annualPlan = commerce.plans.find((p) => p.billingInterval === "year");

  const priceSummaryParts: string[] = [];
  if (commerce.coursePriceCents !== null && commerce.coursePriceCents >= 50) {
    priceSummaryParts.push(
      `One-time ${formatUsdCents(commerce.coursePriceCents, { trimWholeDollars: true })}`,
    );
  }
  if (monthlyPlan) {
    priceSummaryParts.push(
      `or All-Access from ${formatUsdCents(monthlyPlan.priceCents, { trimWholeDollars: true })}/mo`,
    );
  } else if (annualPlan) {
    priceSummaryParts.push(
      `or All-Access ${formatUsdCents(annualPlan.priceCents, { trimWholeDollars: true })}/yr`,
    );
  }

  return (
    <div className="max-w-[1120px] mx-auto px-6 pt-6">
      <div className="rounded-2xl bg-[#132D54] border border-white/10 px-6 py-5 text-white shadow-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-white/70">
            Enroll to unlock
          </div>
          <p className="text-[15px] font-bold text-white">
            {priceSummaryParts.length > 0
              ? priceSummaryParts.join(" ")
              : "Choose an access plan to unlock all lessons and exams."}
          </p>
          {commerce.bundles.length > 0 ? (
            <p className="text-[12.5px] text-white/75">
              Included in{" "}
              <Link
                href={`/atlas/bundles/${commerce.bundles[0].slug}`}
                className="underline font-semibold text-white hover:text-white/90"
              >
                {commerce.bundles[0].title}
              </Link>{" "}
              (
              {formatUsdCents(commerce.bundles[0].priceCents, {
                trimWholeDollars: true,
              })}
              )
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Link
            href={`/atlas/${commerce.seriesSlug}/${firstLessonSlug}`}
            className="inline-flex items-center justify-center rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-[13.5px] font-bold text-white no-underline hover:bg-[var(--color-red-dark)] transition-colors whitespace-nowrap"
          >
            View access options
          </Link>
          <Link
            href="/atlas/redeem"
            className="inline-flex items-center justify-center rounded-xl border border-white/25 px-4 min-h-[44px] text-[13px] font-semibold text-white/85 no-underline hover:text-white hover:border-white/50 transition-colors whitespace-nowrap"
          >
            Redeem a voucher
          </Link>
        </div>
      </div>
    </div>
  );
}
