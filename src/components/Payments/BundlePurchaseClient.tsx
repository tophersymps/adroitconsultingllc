"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatUsdCents } from "@/lib/payments/format";
import type {
  CheckoutResponse,
  CouponValidationResponse,
  PublicBundleDto,
} from "@/shared/contracts-payments";

const BUNDLE_INTENT_KEY = "adroit_bundle_intent";

export default function BundlePurchaseClient({
  bundle,
  isSignedIn,
  alreadyOwnsAll,
}: {
  bundle: PublicBundleDto;
  isSignedIn: boolean;
  alreadyOwnsAll: boolean;
}) {
  const router = useRouter();
  const inFlightRef = useRef(false);

  const [couponOpen, setCouponOpen] = useState(false);
  const [draftCode, setDraftCode] = useState("");
  const [appliedValidation, setAppliedValidation] =
    useState<CouponValidationResponse | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [canceledNotice, setCanceledNotice] = useState(false);
  const [unlockedMessage, setUnlockedMessage] = useState<string | null>(null);

  const returnPath = `/atlas/bundles/${bundle.slug}`;

  async function validateCode(rawCode: string) {
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) return;
    setValidating(true);
    setCouponError(null);
    try {
      const res = await fetch("/api/payments/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: normalized,
          targetType: "bundle",
          targetId: bundle.id,
        }),
      });
      const data = (await res.json()) as
        | CouponValidationResponse
        | { error?: string };
      if (!res.ok || !("ok" in data)) {
        setCouponError(
          ("error" in data && data.error) ||
            "Unable to validate code right now. Please try again.",
        );
        return;
      }
      if (!data.valid) {
        setAppliedValidation(null);
        setCouponError(data.message);
        return;
      }
      setDraftCode(data.code);
      setAppliedValidation(data);
    } catch {
      setCouponError("Network error while checking code.");
    } finally {
      setValidating(false);
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    const url = new URL(window.location.href);
    const wasCanceled = url.searchParams.get("checkout") === "canceled";
    const urlCode = url.searchParams.get("code")?.trim().toUpperCase() ?? "";
    if (url.searchParams.has("code")) {
      url.searchParams.delete("code");
      const nextSearch = url.searchParams.toString();
      window.history.replaceState(
        {},
        "",
        nextSearch ? `${url.pathname}?${nextSearch}` : url.pathname,
      );
    }

    let restoredCode = urlCode;
    try {
      const raw = window.sessionStorage.getItem(BUNDLE_INTENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { bundleSlug?: string; code?: string };
        if (parsed.bundleSlug === bundle.slug) {
          window.sessionStorage.removeItem(BUNDLE_INTENT_KEY);
          if (!restoredCode && parsed.code) {
            restoredCode = parsed.code.trim().toUpperCase();
          }
        }
      }
    } catch {
      // Ignore
    }

    if (!wasCanceled && !restoredCode) return;

    void Promise.resolve().then(() => {
      if (cancelled) return;
      if (wasCanceled) setCanceledNotice(true);
      if (restoredCode) {
        setCouponOpen(true);
        setDraftCode(restoredCode);
        if (isSignedIn) {
          void validateCode(restoredCode);
        }
      }
    });

    return () => {
      cancelled = true;
    };
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleGuestSignIn() {
    try {
      window.sessionStorage.setItem(
        BUNDLE_INTENT_KEY,
        JSON.stringify({
          bundleSlug: bundle.slug,
          code: draftCode.trim().toUpperCase(),
        }),
      );
    } catch {
      // Ignore
    }
    router.push(`/login?next=${encodeURIComponent(returnPath)}`);
  }

  async function handleCheckout() {
    if (!isSignedIn) {
      handleGuestSignIn();
      return;
    }
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setSubmitting(true);
    setCheckoutError(null);

    const expectedNet = appliedValidation?.valid
      ? appliedValidation.netTotalCents
      : bundle.priceCents;

    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "bundle",
          targetId: bundle.id,
          couponCode: appliedValidation?.valid ? appliedValidation.code : null,
          returnPath,
          expectedNetTotalCents: expectedNet,
        }),
      });
      const data = (await res.json()) as
        | CheckoutResponse
        | { error?: string };

      if (res.status === 401) {
        handleGuestSignIn();
        return;
      }
      if (!res.ok || !("ok" in data)) {
        setCheckoutError(
          ("error" in data && data.error) ||
            "Unable to start bundle checkout right now.",
        );
        return;
      }

      if (data.mode === "zero_card_unlocked") {
        setUnlockedMessage("Bundle unlocked! All included courses are ready.");
        router.refresh();
        return;
      }
      window.location.assign(data.checkoutUrl);
    } catch {
      setCheckoutError("Network error while starting checkout.");
    } finally {
      inFlightRef.current = false;
      setSubmitting(false);
    }
  }

  const netCents = appliedValidation?.valid
    ? appliedValidation.netTotalCents
    : bundle.priceCents;
  const isZeroCard =
    isSignedIn &&
    appliedValidation?.valid &&
    appliedValidation.netTotalCents === 0 &&
    !appliedValidation.requiresCard;

  return (
    <div className="max-w-[780px] mx-auto px-6 py-14 space-y-6">
      <Link
        href="/atlas"
        className="inline-flex items-center gap-1.5 text-gray-500 text-xs font-medium no-underline hover:text-navy"
      >
        &larr; Back to Atlas courses
      </Link>

      <div className="paywall-panel">
        <div className="relative p-8 sm:p-10 space-y-6">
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
                className="font-mono text-[11px] uppercase underline"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-white/75">
                Track Bundle ({bundle.courses.length} courses)
              </span>
              {bundle.savingsCents > 0 ? (
                <span className="rounded-full bg-emerald-400/15 border border-emerald-300/40 px-2.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.05em] text-emerald-200">
                  Save {formatUsdCents(bundle.savingsCents, { trimWholeDollars: true })}
                </span>
              ) : null}
            </div>
            <h1 className="text-[clamp(1.6rem,3vw,2.1rem)] font-extrabold text-white tracking-[-0.02em]">
              {bundle.title}
            </h1>
            {bundle.description ? (
              <p className="text-[14.5px] text-white/75 leading-relaxed">
                {bundle.description}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.07em] text-white/70">
              Included courses
            </div>
            <ul className="space-y-2">
              {bundle.courses.map((course) => (
                <li
                  key={course.courseId}
                  className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3"
                >
                  <Link
                    href={`/atlas/${course.seriesSlug}`}
                    className="text-[14px] font-semibold text-white no-underline hover:underline"
                  >
                    {course.title}
                  </Link>
                  <span className="font-mono text-[12px] text-white/65 shrink-0">
                    {formatUsdCents(course.priceCents, { trimWholeDollars: true })}{" "}
                    value
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {alreadyOwnsAll || unlockedMessage ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-emerald-300/40 bg-emerald-400/10 p-5 space-y-3"
            >
              <p className="font-semibold text-emerald-200">
                {unlockedMessage ??
                  "You already own every course included in this bundle."}
              </p>
              <Link
                href={
                  bundle.courses[0]
                    ? `/atlas/${bundle.courses[0].seriesSlug}`
                    : "/atlas"
                }
                className="inline-flex items-center justify-center rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-[14px] font-bold text-white no-underline hover:bg-[var(--color-red-dark)]"
              >
                Open first course
              </Link>
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3">
                <button
                  type="button"
                  onClick={() => setCouponOpen((prev) => !prev)}
                  aria-expanded={couponOpen}
                  className="flex w-full items-center justify-between text-left text-[13px] font-semibold text-white/85 hover:text-white min-h-[36px]"
                >
                  <span>Have a coupon or voucher code?</span>
                  <span className="font-mono text-[11px] uppercase text-white/65">
                    {couponOpen ? "Hide" : "Enter code"}
                  </span>
                </button>
                {couponOpen ? (
                  <div className="mt-3 space-y-2.5">
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={draftCode}
                        onChange={(e) => {
                          setDraftCode(e.target.value.toUpperCase());
                          setCouponError(null);
                        }}
                        placeholder="BUNDLE20"
                        className="flex-1 rounded-lg border border-white/25 bg-white/10 px-3.5 min-h-[44px] font-mono text-[13.5px] uppercase text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-white/60"
                      />
                      {isSignedIn ? (
                        <button
                          type="button"
                          disabled={validating || !draftCode.trim()}
                          onClick={() => void validateCode(draftCode)}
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
                      {appliedValidation ? (
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedValidation(null);
                            setDraftCode("");
                            setCouponError(null);
                          }}
                          className="rounded-lg border border-white/20 px-3 min-h-[44px] text-[12.5px] text-white/80 hover:text-white"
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
                    {appliedValidation?.valid ? (
                      <p
                        aria-live="polite"
                        className="text-[13px] text-emerald-200"
                      >
                        <span className="font-mono font-bold">
                          {appliedValidation.code}
                        </span>{" "}
                        applied: {appliedValidation.message} (Total:{" "}
                        {formatUsdCents(appliedValidation.netTotalCents)})
                      </p>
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
                  disabled={submitting || validating}
                  onClick={() => void handleCheckout()}
                  className="w-full rounded-xl bg-[var(--color-red)] px-5 min-h-[48px] text-[15px] font-bold text-white hover:bg-[var(--color-red-dark)] disabled:opacity-55"
                >
                  {submitting
                    ? "Preparing checkout..."
                    : !isSignedIn
                      ? `Sign in to purchase bundle (${formatUsdCents(bundle.priceCents, { trimWholeDollars: true })})`
                      : isZeroCard
                        ? "Unlock bundle for free (no card required)"
                        : `Continue to checkout (${formatUsdCents(netCents, { trimWholeDollars: true })})`}
                </button>
                <p className="text-center text-[12px] text-white/65">
                  Individual value:{" "}
                  {formatUsdCents(bundle.individualSumCents, {
                    trimWholeDollars: true,
                  })}
                  . Need an expense receipt? Add company name and Tax or VAT ID at
                  checkout.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
