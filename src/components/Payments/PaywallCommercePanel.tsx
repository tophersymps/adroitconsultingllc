"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  formatIntervalLabel,
  formatUsdCents,
} from "@/lib/payments/format";
import type {
  CheckoutResponse,
  CouponValidationResponse,
  PaywallCommerceContext,
  PurchaseTargetType,
  SubscriptionInterval,
} from "@/shared/contracts-payments";

interface SelectableOffer {
  key: string;
  targetType: PurchaseTargetType;
  targetId: string;
  title: string;
  subtitle: string;
  unitCents: number;
  intervalLabel: string | null;
  savingsBadge: string | null;
  detailHref?: string;
}

interface StoredPaywallIntent {
  returnPath: string;
  offerKey: string;
  subInterval: SubscriptionInterval;
  code: string;
}

const INTENT_STORAGE_KEY = "adroit_payment_intent";

export default function PaywallCommercePanel({
  commerce,
  peekLessonSlug,
}: {
  commerce: PaywallCommerceContext;
  peekLessonSlug: string | null;
}) {
  const router = useRouter();
  const inFlightRef = useRef(false);

  const annualPlan = useMemo(
    () => commerce.plans.find((p) => p.billingInterval === "year") ?? null,
    [commerce.plans],
  );
  const monthlyPlan = useMemo(
    () => commerce.plans.find((p) => p.billingInterval === "month") ?? null,
    [commerce.plans],
  );

  const [subInterval, setSubInterval] = useState<SubscriptionInterval>(() =>
    annualPlan ? "year" : "month",
  );

  const activeSubPlan = useMemo(() => {
    if (subInterval === "year" && annualPlan) return annualPlan;
    if (subInterval === "month" && monthlyPlan) return monthlyPlan;
    return annualPlan ?? monthlyPlan ?? commerce.plans[0] ?? null;
  }, [annualPlan, monthlyPlan, commerce.plans, subInterval]);

  const offers = useMemo<SelectableOffer[]>(() => {
    const items: SelectableOffer[] = [];
    if (commerce.coursePriceCents !== null && commerce.coursePriceCents >= 50) {
      const lessonCountCopy = commerce.totalLessons
        ? `Lifetime access to all ${commerce.totalLessons} lessons, checks, and certificate.`
        : "Lifetime access to all lessons, checks, and certificate.";
      items.push({
        key: `course:${commerce.courseId}`,
        targetType: "course",
        targetId: commerce.courseId,
        title: "This course: One-time purchase",
        subtitle: lessonCountCopy,
        unitCents: commerce.coursePriceCents,
        intervalLabel: "one-time",
        savingsBadge: null,
      });
    }

    for (const bundle of commerce.bundles) {
      items.push({
        key: `bundle:${bundle.id}`,
        targetType: "bundle",
        targetId: bundle.id,
        title: `${bundle.title} (${bundle.courses.length} courses)`,
        subtitle: `Includes ${bundle.courses.map((c) => c.title).join(", ")}.`,
        unitCents: bundle.priceCents,
        intervalLabel: "one-time",
        savingsBadge:
          bundle.savingsCents > 0
            ? `Save ${formatUsdCents(bundle.savingsCents, { trimWholeDollars: true })}`
            : null,
        detailHref: `/atlas/bundles/${bundle.slug}`,
      });
    }

    if (activeSubPlan) {
      const isYearly = activeSubPlan.billingInterval === "year";
      const displayIntervalSuffix = isYearly ? "/yr" : "/mo";
      items.push({
        key: "subscription",
        targetType: "subscription_plan",
        targetId: activeSubPlan.id,
        title: activeSubPlan.name || "All-Access Membership",
        subtitle:
          activeSubPlan.description ||
          "Full Adroit Academy catalog. Cancel anytime.",
        unitCents: activeSubPlan.priceCents,
        intervalLabel: `billed per ${formatIntervalLabel(activeSubPlan.billingInterval)}${displayIntervalSuffix === "/yr" ? " (annual)" : ""}`,
        savingsBadge:
          isYearly && monthlyPlan
            ? `Save ${Math.max(
                0,
                Math.round(
                  (1 -
                    activeSubPlan.priceCents / (monthlyPlan.priceCents * 12)) *
                    100,
                ),
              )}%`
            : null,
      });
    }

    return items;
  }, [commerce, activeSubPlan, monthlyPlan]);

  const [selectedKey, setSelectedKey] = useState<string>(
    () => offers[0]?.key ?? "",
  );

  const selectedOffer = useMemo(
    () => offers.find((o) => o.key === selectedKey) ?? offers[0] ?? null,
    [offers, selectedKey],
  );

  const [couponOpen, setCouponOpen] = useState(false);
  const [draftCode, setDraftCode] = useState("");
  const [appliedValidation, setAppliedValidation] =
    useState<CouponValidationResponse | null>(null);
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [incompatError, setIncompatError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [canceledNotice, setCanceledNotice] = useState(false);
  const [unlockedMessage, setUnlockedMessage] = useState<string | null>(null);

  const validateCodeForOffer = useCallback(
    async (
      rawCode: string,
      offer: SelectableOffer,
      isSwitchRevalidation: boolean,
    ) => {
      const normalized = rawCode.trim().toUpperCase();
      if (!normalized) return;

      setValidating(true);
      setCouponError(null);
      setIncompatError(null);
      setCheckoutError(null);

      try {
        const res = await fetch("/api/payments/coupons/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: normalized,
            targetType: offer.targetType,
            targetId: offer.targetId,
          }),
        });
        const data = (await res.json()) as
          | CouponValidationResponse
          | { error?: string };

        if (!res.ok || !("ok" in data)) {
          const errMsg =
            ("error" in data && data.error) ||
            "Unable to validate code right now. Please try again.";
          if (isSwitchRevalidation) {
            setAppliedValidation(null);
            setIncompatError(
              `Code ${normalized} cannot be validated for ${offer.title}. Switch back or remove the code.`,
            );
          } else {
            setCouponError(errMsg);
          }
          return;
        }

        if (!data.valid) {
          if (isSwitchRevalidation) {
            setAppliedValidation(null);
            setIncompatError(
              `This code does not apply to ${offer.title}. Switch back or remove the code.`,
            );
          } else {
            setAppliedValidation(null);
            setAppliedCode(null);
            setCouponError(data.message);
          }
          return;
        }

        setAppliedCode(data.code);
        setDraftCode(data.code);
        setAppliedValidation(data);
        setIncompatError(null);
        setCouponError(null);
      } catch {
        if (isSwitchRevalidation) {
          setAppliedValidation(null);
          setIncompatError(
            "Unable to confirm code compatibility after changing offers. Remove the code or try again.",
          );
        } else {
          setCouponError("Network error while checking code. Please try again.");
        }
      } finally {
        setValidating(false);
      }
    },
    [],
  );

  // Restore guest round-trip intent / strip URL ?code= (SEC-19) / read ?checkout=canceled
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    const url = new URL(window.location.href);
    const wasCanceled = url.searchParams.get("checkout") === "canceled";

    const urlCode = url.searchParams.get("code")?.trim().toUpperCase() ?? "";
    if (url.searchParams.has("code")) {
      url.searchParams.delete("code");
      const cleanSearch = url.searchParams.toString();
      const nextUrl = cleanSearch ? `${url.pathname}?${cleanSearch}` : url.pathname;
      window.history.replaceState({}, "", nextUrl);
    }

    let restoredCode = urlCode;
    let restoredInterval: SubscriptionInterval | null = null;
    let restoredOfferKey: string | null = null;
    let targetOffer = selectedOffer;

    try {
      const rawIntent = window.sessionStorage.getItem(INTENT_STORAGE_KEY);
      if (rawIntent) {
        const parsed = JSON.parse(rawIntent) as Partial<StoredPaywallIntent>;
        if (parsed.returnPath === commerce.returnPath) {
          window.sessionStorage.removeItem(INTENT_STORAGE_KEY);
          if (parsed.subInterval === "month" || parsed.subInterval === "year") {
            restoredInterval = parsed.subInterval;
          }
          if (parsed.offerKey && offers.some((o) => o.key === parsed.offerKey)) {
            restoredOfferKey = parsed.offerKey;
            targetOffer = offers.find((o) => o.key === parsed.offerKey) ?? targetOffer;
          }
          if (!restoredCode && parsed.code) {
            restoredCode = parsed.code.trim().toUpperCase();
          }
        }
      }
    } catch {
      // sessionStorage unavailable
    }

    if (!wasCanceled && !restoredInterval && !restoredOfferKey && !restoredCode) {
      return;
    }

    void Promise.resolve().then(() => {
      if (cancelled) return;
      if (wasCanceled) setCanceledNotice(true);
      if (restoredInterval) setSubInterval(restoredInterval);
      if (restoredOfferKey) setSelectedKey(restoredOfferKey);
      if (restoredCode) {
        setCouponOpen(true);
        setDraftCode(restoredCode);
        setAppliedCode(restoredCode);
        if (commerce.isSignedIn && targetOffer) {
          void validateCodeForOffer(restoredCode, targetOffer, false);
        }
      }
    });

    return () => {
      cancelled = true;
    };
    // Run once on mount for the rendered Paywall route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSelectOffer(nextKey: string, nextInterval?: SubscriptionInterval) {
    const resolvedInterval = nextInterval ?? subInterval;
    if (nextInterval) setSubInterval(nextInterval);
    setSelectedKey(nextKey);
    setCheckoutError(null);

    if (!appliedCode) return;

    const nextOffer =
      nextKey === "subscription"
        ? (() => {
            const plan =
              resolvedInterval === "year"
                ? annualPlan ?? monthlyPlan
                : monthlyPlan ?? annualPlan;
            if (!plan) return null;
            return {
              key: "subscription",
              targetType: "subscription_plan" as const,
              targetId: plan.id,
              title: plan.name || "All-Access Membership",
              subtitle: plan.description,
              unitCents: plan.priceCents,
              intervalLabel: plan.billingInterval,
              savingsBadge: null,
            };
          })()
        : offers.find((o) => o.key === nextKey) ?? null;

    if (nextOffer && commerce.isSignedIn) {
      void validateCodeForOffer(appliedCode, nextOffer, true);
    }
  }

  function handleRemoveCoupon() {
    setAppliedCode(null);
    setAppliedValidation(null);
    setDraftCode("");
    setCouponError(null);
    setIncompatError(null);
  }

  function handleGuestSignIn() {
    try {
      const payload: StoredPaywallIntent = {
        returnPath: commerce.returnPath,
        offerKey: selectedKey,
        subInterval,
        code: (appliedCode || draftCode).trim().toUpperCase(),
      };
      window.sessionStorage.setItem(INTENT_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage failures in restricted browsers
    }
    router.push(`/login?next=${encodeURIComponent(commerce.returnPath)}`);
  }

  async function handleCheckoutSubmit() {
    if (!selectedOffer) return;
    if (!commerce.isSignedIn) {
      handleGuestSignIn();
      return;
    }
    if (inFlightRef.current || incompatError) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setCheckoutError(null);

    const expectedNet = appliedValidation?.valid
      ? appliedValidation.netTotalCents
      : selectedOffer.unitCents;

    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: selectedOffer.targetType,
          targetId: selectedOffer.targetId,
          couponCode: appliedValidation?.valid ? appliedValidation.code : null,
          returnPath: commerce.returnPath,
          expectedNetTotalCents: expectedNet,
        }),
      });
      const data = (await res.json()) as
        | CheckoutResponse
        | { error?: string; code?: string };

      if (res.status === 401) {
        handleGuestSignIn();
        return;
      }

      if (!res.ok || !("ok" in data)) {
        if (res.status === 409) {
          setCheckoutError(
            ("error" in data && data.error) ||
              "Pricing or offer eligibility changed. Please review your selection and try again.",
          );
          if (appliedCode && selectedOffer) {
            void validateCodeForOffer(appliedCode, selectedOffer, false);
          }
          return;
        }
        setCheckoutError(
          ("error" in data && data.error) ||
            "Unable to start checkout right now. Please try again.",
        );
        return;
      }

      if (data.mode === "zero_card_unlocked") {
        setUnlockedMessage("Course unlocked! Loading your content now.");
        router.refresh();
        return;
      }

      window.location.assign(data.checkoutUrl);
    } catch {
      setCheckoutError("Network error starting checkout. Please try again.");
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  if (!selectedOffer) return null;

  const displayCents = appliedValidation?.valid
    ? appliedValidation.netTotalCents
    : selectedOffer.unitCents;
  const isZeroCardUnlock =
    commerce.isSignedIn &&
    appliedValidation?.valid &&
    appliedValidation.netTotalCents === 0 &&
    !appliedValidation.requiresCard;

  const formattedDisplayPrice =
    selectedOffer.targetType === "subscription_plan"
      ? `${formatUsdCents(displayCents, { trimWholeDollars: true })}/${activeSubPlan?.billingInterval === "year" ? "yr" : "mo"}`
      : formatUsdCents(displayCents, { trimWholeDollars: true });

  const ctaLabel = submitting
    ? "Preparing checkout..."
    : !commerce.isSignedIn
      ? `Sign in to continue (${formattedDisplayPrice})`
      : isZeroCardUnlock
        ? "Unlock course for free (no card required)"
        : `Continue to checkout (${formattedDisplayPrice})`;

  return (
    <div className="space-y-5">
      {canceledNotice ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-3 text-[13.5px] text-amber-200"
        >
          <span>Checkout canceled. No charge was made.</span>
          <button
            type="button"
            onClick={() => setCanceledNotice(false)}
            className="text-xs font-mono uppercase tracking-[0.06em] underline hover:text-white min-h-[36px] px-2"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {unlockedMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-300/40 bg-emerald-400/10 px-4 py-4 text-[14px] text-emerald-200 space-y-2"
        >
          <p className="font-semibold">{unlockedMessage}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center rounded-lg bg-[var(--color-red)] px-4 min-h-[44px] text-[13px] font-bold text-white hover:bg-[var(--color-red-dark)]"
          >
            Open course now
          </button>
        </div>
      ) : null}

      <fieldset className="space-y-2.5">
        <legend className="sr-only">Access options</legend>
        {offers.map((offer) => {
          const isSelected = offer.key === selectedOffer.key;
          const isSubscription = offer.key === "subscription";
          const priceSuffix =
            isSubscription && activeSubPlan
              ? activeSubPlan.billingInterval === "year"
                ? "/yr"
                : "/mo"
              : "";

          return (
            <div
              key={offer.key}
              className={`rounded-xl border transition-colors ${
                isSelected
                  ? "border-white/50 bg-white/[0.11]"
                  : "border-white/15 bg-white/[0.05] hover:border-white/30"
              }`}
            >
              <label className="flex items-start justify-between gap-3 px-4 py-3.5 cursor-pointer min-h-[56px]">
                <span className="flex items-start gap-3 min-w-0">
                  <input
                    type="radio"
                    name="paywall-access-option"
                    value={offer.key}
                    checked={isSelected}
                    onChange={() => handleSelectOffer(offer.key)}
                    className="mt-1 h-4 w-4 accent-[var(--color-red)] cursor-pointer shrink-0"
                  />
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2 text-[14.5px] font-bold text-white">
                      <span>{offer.title}</span>
                      {offer.savingsBadge ? (
                        <span className="rounded-full bg-emerald-400/15 border border-emerald-300/40 px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-emerald-200">
                          {offer.savingsBadge}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block text-[12.5px] text-white/75 leading-relaxed">
                      {offer.subtitle}
                    </span>
                    {offer.detailHref ? (
                      <Link
                        href={offer.detailHref}
                        className="mt-1 inline-block text-[12px] font-semibold text-white/80 underline hover:text-white"
                      >
                        Inspect bundle courses
                      </Link>
                    ) : null}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[15px] font-extrabold text-white">
                    {formatUsdCents(offer.unitCents, { trimWholeDollars: true })}
                    {priceSuffix}
                  </span>
                  {offer.intervalLabel ? (
                    <span className="block font-mono text-[10.5px] text-white/65">
                      {offer.intervalLabel}
                    </span>
                  ) : null}
                </span>
              </label>

              {isSubscription && isSelected && annualPlan && monthlyPlan ? (
                <div className="px-4 pb-3.5 pl-11 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectOffer("subscription", "year")}
                    aria-pressed={subInterval === "year"}
                    className={`rounded-lg px-3 min-h-[36px] font-mono text-[11px] font-bold transition-colors ${
                      subInterval === "year"
                        ? "bg-white text-[#132D54]"
                        : "bg-white/10 text-white/80 hover:bg-white/20"
                    }`}
                  >
                    Annual ({formatUsdCents(annualPlan.priceCents, { trimWholeDollars: true })}/yr)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectOffer("subscription", "month")}
                    aria-pressed={subInterval === "month"}
                    className={`rounded-lg px-3 min-h-[36px] font-mono text-[11px] font-bold transition-colors ${
                      subInterval === "month"
                        ? "bg-white text-[#132D54]"
                        : "bg-white/10 text-white/80 hover:bg-white/20"
                    }`}
                  >
                    Monthly ({formatUsdCents(monthlyPlan.priceCents, { trimWholeDollars: true })}/mo)
                  </button>
                </div>
              ) : null}
            </div>
          );
        })}
      </fieldset>

      {/* Collapsible Coupon / Voucher Bar */}
      <div className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3">
        <button
          type="button"
          onClick={() => setCouponOpen((prev) => !prev)}
          aria-expanded={couponOpen}
          className="flex w-full items-center justify-between text-left text-[13px] font-semibold text-white/85 hover:text-white min-h-[36px]"
        >
          <span>Have a coupon or voucher code?</span>
          <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-white/65">
            {couponOpen ? "Hide" : "Enter code"}
          </span>
        </button>

        {couponOpen ? (
          <div className="mt-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="paywall-coupon-input" className="sr-only">
                Coupon or voucher code
              </label>
              <input
                id="paywall-coupon-input"
                type="text"
                value={draftCode}
                onChange={(e) => {
                  setDraftCode(e.target.value.toUpperCase());
                  setCouponError(null);
                }}
                placeholder="SPRING25"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 rounded-lg border border-white/25 bg-white/10 px-3.5 min-h-[44px] font-mono text-[13.5px] uppercase tracking-[0.06em] text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-white/60"
              />
              {commerce.isSignedIn ? (
                <button
                  type="button"
                  disabled={validating || !draftCode.trim()}
                  onClick={() =>
                    void validateCodeForOffer(draftCode, selectedOffer, false)
                  }
                  className="rounded-lg border border-white/30 bg-white/15 px-4 min-h-[44px] text-[13px] font-bold text-white hover:bg-white/25 disabled:opacity-50"
                >
                  {validating ? "Checking..." : "Apply"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGuestSignIn}
                  className="rounded-lg border border-white/30 bg-white/15 px-4 min-h-[44px] text-[13px] font-bold text-white hover:bg-white/25"
                >
                  Sign in to apply
                </button>
              )}
              {(appliedCode || appliedValidation) ? (
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="rounded-lg border border-white/20 px-3 min-h-[44px] text-[12.5px] font-semibold text-white/80 hover:text-white hover:bg-white/10"
                >
                  Remove
                </button>
              ) : null}
            </div>

            {couponError ? (
              <p role="alert" className="text-[13px] text-red-200">
                {couponError}
              </p>
            ) : null}

            {incompatError ? (
              <div
                role="alert"
                className="rounded-lg border border-amber-300/40 bg-amber-400/10 px-3 py-2.5 text-[13px] text-amber-200"
              >
                {incompatError}
              </div>
            ) : null}

            {appliedValidation?.valid ? (
              <div
                aria-live="polite"
                className="rounded-lg border border-emerald-300/35 bg-emerald-400/10 px-3 py-2.5 text-[13px] text-emerald-200 space-y-1"
              >
                <p className="font-semibold">
                  <span className="font-mono">{appliedValidation.code}</span>{" "}
                  applied: {appliedValidation.message}
                </p>
                {appliedValidation.discountCents > 0 ? (
                  <p className="text-[12.5px]">
                    Updated total:{" "}
                    <span className="line-through text-white/60 mr-1.5">
                      {formatUsdCents(appliedValidation.listPriceCents, {
                        trimWholeDollars: true,
                      })}
                    </span>
                    <strong className="text-white">
                      {formatUsdCents(appliedValidation.netTotalCents)}
                    </strong>{" "}
                    (You save{" "}
                    {formatUsdCents(appliedValidation.discountCents)})
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {checkoutError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-300/40 bg-red-500/15 px-4 py-3 text-[13.5px] text-red-200"
        >
          {checkoutError}
        </div>
      ) : null}

      <div className="space-y-2.5">
        <button
          type="button"
          disabled={submitting || validating || Boolean(incompatError) || Boolean(unlockedMessage)}
          onClick={() => void handleCheckoutSubmit()}
          className="w-full rounded-xl bg-[var(--color-red)] px-5 min-h-[48px] text-[15px] font-bold text-white shadow-[0_14px_30px_-12px_rgba(200,16,46,0.75)] transition-colors hover:bg-[var(--color-red-dark)] disabled:opacity-55 disabled:cursor-not-allowed"
        >
          {ctaLabel}
        </button>
        <p className="text-center text-[12px] text-white/65">
          Need an expense receipt? Add company name and Tax or VAT ID at checkout.
        </p>
      </div>

      <div className="pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
        {peekLessonSlug ? (
          <Link
            href={`/atlas/${commerce.seriesSlug}/preview`}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/85 no-underline hover:text-white transition-colors min-h-[44px] px-1"
          >
            Preview first lesson
            <span aria-hidden>&rarr;</span>
          </Link>
        ) : (
          <span />
        )}
        <Link
          href="/atlas/redeem"
          className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/85 no-underline hover:text-white transition-colors min-h-[44px] px-1"
        >
          Redeem a team voucher
          <span aria-hidden>&rarr;</span>
        </Link>
      </div>
    </div>
  );
}
