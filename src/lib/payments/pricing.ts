/**
 * src/lib/payments/pricing.ts — pure, client-safe discount calculation,
 * minimum-charge floor enforcement, voucher code normalization/masking, and
 * spreadsheet-safe CSV cell escaping (SEC-01, SEC-10, SEC-13).
 */
import type {
  CouponKind,
  CouponScopeType,
  PurchaseTargetType,
} from "@/shared/contracts-payments";

export const MIN_CHARGE_CENTS = 50; // Stripe USD minimum charge ($0.50)

export interface CouponDiscountSpec {
  kind: CouponKind;
  percentOff: number | null;
  amountOffCents: number | null;
  scopeType: CouponScopeType;
}

export type PricingOutcome =
  | {
      ok: true;
      listPriceCents: number;
      discountCents: number;
      netTotalCents: number;
      requiresCard: boolean;
    }
  | {
      ok: false;
      errorCode:
        | "INVALID_LIST_PRICE"
        | "COUPON_SCOPE_MISMATCH"
        | "DISCOUNT_BELOW_MINIMUM";
      listPriceCents: number;
      discountCents: number;
      netTotalCents: number;
    };

/**
 * Normalize a coupon or voucher input string for deterministic matching and
 * HMAC hashing: trim leading/trailing whitespace and uppercase ASCII letters.
 */
export function normalizeCouponCode(raw: string): string {
  return raw.trim().toUpperCase();
}

/**
 * Mask a voucher code for `coupons.code_hint` so dev-admin-ux database forks
 * and admin tables can identify batches/last-4 without exposing secrets (SEC-10).
 */
export function maskVoucherCode(normalizedCode: string): string {
  const clean = normalizeCouponCode(normalizedCode);
  const tail = clean.slice(-4);
  const dashIdx = clean.indexOf("-");
  if (dashIdx > 0 && clean.length >= dashIdx + 6) {
    const prefix = clean.slice(0, dashIdx);
    return `${prefix}-****-****-${tail}`;
  }
  return `****-${tail}`;
}

/**
 * Escape a CSV cell value and neutralize formula injection (`CWE-1236`, SEC-10)
 * by prefixing values starting with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'`.
 */
export function escapeCsvCell(raw: string | number | null | undefined): string {
  let str = raw == null ? "" : String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Compute discount and final total cents for a target item and optional coupon.
 * Enforces:
 * - listPriceCents >= 50 cents (SEC-01)
 * - site_wide coupons never apply to subscriptions (SEC-13)
 * - voucher_100 never applies to subscriptions
 * - subscription net recurring total must stay >= 50 cents (SEC-13)
 * - course/bundle net total cannot fall in 1..49 cents (below Stripe $0.50 floor)
 * - $0 net total sets `requiresCard: false` (zero-card bypass)
 */
export function computeDiscountedPricing(
  listPriceCents: number,
  targetType: PurchaseTargetType,
  coupon: CouponDiscountSpec | null,
  targetMatchesCouponTargets: boolean,
): PricingOutcome {
  if (!Number.isInteger(listPriceCents) || listPriceCents < MIN_CHARGE_CENTS) {
    return {
      ok: false,
      errorCode: "INVALID_LIST_PRICE",
      listPriceCents: 0,
      discountCents: 0,
      netTotalCents: 0,
    };
  }

  if (!coupon) {
    return {
      ok: true,
      listPriceCents,
      discountCents: 0,
      netTotalCents: listPriceCents,
      requiresCard: true,
    };
  }

  // Scope enforcement
  if (targetType === "subscription_plan") {
    if (
      coupon.kind === "voucher_100" ||
      coupon.scopeType !== "subscription" ||
      !targetMatchesCouponTargets
    ) {
      return {
        ok: false,
        errorCode: "COUPON_SCOPE_MISMATCH",
        listPriceCents,
        discountCents: 0,
        netTotalCents: listPriceCents,
      };
    }
  } else if (coupon.scopeType !== "site_wide") {
    if (coupon.scopeType !== targetType || !targetMatchesCouponTargets) {
      return {
        ok: false,
        errorCode: "COUPON_SCOPE_MISMATCH",
        listPriceCents,
        discountCents: 0,
        netTotalCents: listPriceCents,
      };
    }
  }

  let discountCents = 0;
  if (coupon.kind === "voucher_100") {
    discountCents = listPriceCents;
  } else if (coupon.kind === "percent") {
    const pct = coupon.percentOff ?? 0;
    discountCents = Math.min(
      listPriceCents,
      Math.round(listPriceCents * (pct / 100)),
    );
  } else if (coupon.kind === "fixed_cents") {
    const off = coupon.amountOffCents ?? 0;
    discountCents = Math.min(listPriceCents, Math.max(0, Math.round(off)));
  }

  const netTotalCents = Math.max(0, listPriceCents - discountCents);

  if (targetType === "subscription_plan") {
    if (netTotalCents < MIN_CHARGE_CENTS) {
      return {
        ok: false,
        errorCode: "DISCOUNT_BELOW_MINIMUM",
        listPriceCents,
        discountCents,
        netTotalCents,
      };
    }
  } else if (netTotalCents >= 1 && netTotalCents < MIN_CHARGE_CENTS) {
    return {
      ok: false,
      errorCode: "DISCOUNT_BELOW_MINIMUM",
      listPriceCents,
      discountCents,
      netTotalCents,
    };
  }

  return {
    ok: true,
    listPriceCents,
    discountCents,
    netTotalCents,
    requiresCard: netTotalCents > 0,
  };
}

/** Format USD cents concisely for learner emails and UI notices. */
export function formatUsdCents(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars)
    ? `$${dollars}`
    : `$${dollars.toFixed(2)}`;
}
