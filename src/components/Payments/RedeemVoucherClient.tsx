"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type {
  CouponValidationResponse,
  VoucherRedeemResponse,
} from "@/shared/contracts-payments";

const REDEEM_STORAGE_KEY = "adroit_redeem_code";

export default function RedeemVoucherClient({
  isSignedIn,
  paymentsEnabled,
}: {
  isSignedIn: boolean;
  paymentsEnabled: boolean;
}) {
  const router = useRouter();
  const inFlightRef = useRef(false);

  const [codeInput, setCodeInput] = useState("");
  const [validating, setValidating] = useState(false);
  const [redeeming, setRedeeming] = useState(false);
  const [validation, setValidation] = useState<CouponValidationResponse | null>(
    null,
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [redeemed, setRedeemed] = useState<VoucherRedeemResponse | null>(null);

  const checkCode = useCallback(async (rawCode: string) => {
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) {
      setErrorMsg("Enter your voucher code to continue.");
      return;
    }

    setValidating(true);
    setErrorMsg(null);
    setValidation(null);

    try {
      const res = await fetch("/api/payments/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: normalized }),
      });
      const data = (await res.json()) as
        | CouponValidationResponse
        | { error?: string };

      if (!res.ok || !("ok" in data)) {
        setErrorMsg(
          ("error" in data && data.error) ||
            "Unable to validate voucher right now. Please try again.",
        );
        return;
      }

      if (!data.valid) {
        setErrorMsg(data.message);
        return;
      }

      setCodeInput(data.code);
      setValidation(data);
    } catch {
      setErrorMsg("Network error while checking voucher code. Please try again.");
    } finally {
      setValidating(false);
    }
  }, []);

  // Read ?code= from URL and strip it from browser history immediately (SEC-19)
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelled = false;
    const url = new URL(window.location.href);
    const paramCode = url.searchParams.get("code")?.trim().toUpperCase() ?? "";

    if (url.searchParams.has("code")) {
      url.searchParams.delete("code");
      const nextSearch = url.searchParams.toString();
      window.history.replaceState(
        {},
        "",
        nextSearch ? `${url.pathname}?${nextSearch}` : url.pathname,
      );
    }

    let restoredCode = paramCode;
    try {
      const stored = window.sessionStorage.getItem(REDEEM_STORAGE_KEY);
      if (!restoredCode && stored) {
        restoredCode = stored.trim().toUpperCase();
      }
      if (isSignedIn && stored) {
        window.sessionStorage.removeItem(REDEEM_STORAGE_KEY);
      }
    } catch {
      // sessionStorage unavailable
    }

    if (!restoredCode) return;

    void Promise.resolve().then(() => {
      if (cancelled) return;
      setCodeInput(restoredCode);
      if (isSignedIn && paymentsEnabled) {
        void checkCode(restoredCode);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isSignedIn, paymentsEnabled, checkCode]);

  function handleGuestSignIn() {
    const cleaned = codeInput.trim().toUpperCase();
    try {
      if (cleaned) {
        window.sessionStorage.setItem(REDEEM_STORAGE_KEY, cleaned);
      }
    } catch {
      // Ignore
    }
    router.push("/login?next=%2Fatlas%2Fredeem");
  }

  async function handleRedeemConfirm() {
    if (!validation?.valid || validation.requiresCard) return;
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setRedeeming(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/payments/vouchers/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: validation.code,
          targetType: validation.resolvedTarget?.targetType,
          targetId: validation.resolvedTarget?.targetId,
        }),
      });
      const data = (await res.json()) as
        | VoucherRedeemResponse
        | { error?: string };

      if (!res.ok || !("ok" in data)) {
        setErrorMsg(
          ("error" in data && data.error) ||
            "Unable to redeem this voucher. Check the code and try again.",
        );
        return;
      }

      try {
        window.sessionStorage.removeItem(REDEEM_STORAGE_KEY);
      } catch {
        // Ignore
      }
      setRedeemed(data);
    } catch {
      setErrorMsg("Network error while redeeming voucher. Please try again.");
    } finally {
      inFlightRef.current = false;
      setRedeeming(false);
    }
  }

  if (!paymentsEnabled) {
    return (
      <div className="max-w-[600px] mx-auto px-6 py-16">
        <div className="rounded-[20px] border border-[var(--border-default)] bg-[var(--surface-card)] p-8 shadow-card space-y-4">
          <h1 className="text-2xl font-extrabold text-[var(--ink-primary)]">
            Voucher redemption is temporarily unavailable
          </h1>
          <p className="text-[14px] text-[var(--ink-muted)] leading-relaxed">
            Course purchases and voucher redemptions are currently paused. Existing
            enrollments continue to work normally.
          </p>
          <Link
            href="/atlas"
            className="inline-flex items-center rounded-xl bg-navy px-5 min-h-[44px] text-[13.5px] font-bold text-white no-underline hover:opacity-90"
          >
            Back to Atlas courses
          </Link>
        </div>
      </div>
    );
  }

  if (redeemed) {
    const firstSeries = redeemed.unlockedSeriesSlugs[0];
    return (
      <div className="max-w-[620px] mx-auto px-6 py-16">
        <div
          role="status"
          aria-live="polite"
          className="rounded-[20px] border border-emerald-500/35 bg-[var(--surface-card)] p-8 shadow-card space-y-5"
        >
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-300">
            Voucher redeemed
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--ink-primary)] tracking-[-0.02em]">
            {validation?.resolvedTarget?.title ?? "Your course access is unlocked"}
          </h1>
          <p className="text-[14px] text-[var(--ink-muted)] leading-relaxed">
            Your enrollment is active with zero card required. A confirmation has been
            recorded for order <span className="font-mono">{redeemed.orderId}</span>.
          </p>
          {redeemed.unlockedSeriesSlugs.length > 1 ? (
            <ul className="space-y-2">
              {redeemed.unlockedSeriesSlugs.map((slug) => (
                <li key={slug}>
                  <Link
                    href={`/atlas/${slug}`}
                    className="text-[14px] font-semibold text-[var(--accent)] underline"
                  >
                    Open /atlas/{slug}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={firstSeries ? `/atlas/${firstSeries}` : "/atlas"}
              className="inline-flex items-center justify-center rounded-xl bg-[var(--color-red)] px-6 min-h-[48px] text-[14.5px] font-bold text-white no-underline hover:bg-[var(--color-red-dark)]"
            >
              Start Lesson 1
            </Link>
            <Link
              href="/settings#billing"
              className="inline-flex items-center justify-center rounded-xl border border-[var(--border-default)] px-4 min-h-[44px] text-[13px] font-semibold text-[var(--ink-primary)] no-underline hover:border-[var(--accent)]"
            >
              View billing &amp; receipts
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[600px] mx-auto px-6 py-16">
      <div className="paywall-panel">
        <div className="relative p-8 sm:p-10 space-y-6">
          <div className="space-y-2">
            <div className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-white/70">
              Team &amp; Cohort Vouchers
            </div>
            <h1 className="text-[clamp(1.5rem,3vw,1.9rem)] font-extrabold text-white tracking-[-0.02em]">
              Redeem a course voucher
            </h1>
            <p className="text-[14px] text-white/75 leading-relaxed">
              Enter your single-use 100%-off voucher code to unlock course access
              without entering payment card details.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!isSignedIn) {
                handleGuestSignIn();
                return;
              }
              void checkCode(codeInput);
            }}
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="redeem-voucher-code"
                className="block font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-white/80 mb-2"
              >
                Voucher code
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="redeem-voucher-code"
                  type="text"
                  value={codeInput}
                  onChange={(e) => {
                    setCodeInput(e.target.value.toUpperCase());
                    setErrorMsg(null);
                  }}
                  placeholder="COHORT-XXXX-XXXX-XXXX"
                  autoComplete="off"
                  spellCheck={false}
                  className="flex-1 rounded-xl border border-white/25 bg-white/10 px-4 min-h-[48px] font-mono text-[14.5px] uppercase tracking-[0.06em] text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-white/60"
                />
                {isSignedIn ? (
                  <button
                    type="submit"
                    disabled={validating || !codeInput.trim()}
                    className="rounded-xl border border-white/30 bg-white/15 px-5 min-h-[48px] text-[13.5px] font-bold text-white hover:bg-white/25 disabled:opacity-50"
                  >
                    {validating ? "Checking..." : "Check code"}
                  </button>
                ) : null}
              </div>
            </div>

            {!isSignedIn ? (
              <button
                type="submit"
                className="w-full rounded-xl bg-[var(--color-red)] px-5 min-h-[48px] text-[15px] font-bold text-white hover:bg-[var(--color-red-dark)]"
              >
                Sign in to redeem
              </button>
            ) : null}
          </form>

          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl border border-red-300/40 bg-red-500/15 px-4 py-3 text-[13.5px] text-red-200"
            >
              {errorMsg}
            </div>
          ) : null}

          {validation?.valid && validation.requiresCard ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-amber-300/40 bg-amber-400/10 px-4 py-4 text-[13.5px] text-amber-200 space-y-2.5"
            >
              <p className="font-semibold">
                <span className="font-mono">{validation.code}</span> is a discount
                coupon ({validation.message}), not a 100%-off voucher.
              </p>
              <p className="text-white/80 text-[13px]">
                Select your course or bundle first and enter this code on the paywall
                before continuing to checkout.
              </p>
              <Link
                href="/atlas"
                className="inline-flex items-center rounded-xl bg-[var(--color-red)] px-5 min-h-[44px] text-[13.5px] font-bold text-white no-underline hover:bg-[var(--color-red-dark)]"
              >
                Browse Atlas courses
              </Link>
            </div>
          ) : null}

          {validation?.valid && !validation.requiresCard ? (
            <div
              aria-live="polite"
              className="rounded-xl border border-emerald-300/40 bg-emerald-400/10 p-5 space-y-4"
            >
              <div className="space-y-1">
                <div className="font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-emerald-200">
                  Valid 100% Voucher
                </div>
                <div className="text-[17px] font-extrabold text-white">
                  {validation.resolvedTarget?.title ?? "Course access"}
                </div>
                <div className="text-[13.5px] text-emerald-200">
                  Total due today: <strong className="text-white">$0.00</strong> (no
                  card required)
                </div>
              </div>
              <button
                type="button"
                disabled={redeeming}
                onClick={() => void handleRedeemConfirm()}
                className="w-full rounded-xl bg-[var(--color-red)] px-5 min-h-[48px] text-[15px] font-bold text-white hover:bg-[var(--color-red-dark)] disabled:opacity-55"
              >
                {redeeming
                  ? "Unlocking access..."
                  : "Unlock course for free (no card required)"}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
