import { describe, it, expect } from "vitest";
import {
  computeDiscountedPricing,
  escapeCsvCell,
  maskVoucherCode,
  normalizeCouponCode,
} from "./pricing";
import {
  generateVoucherCode,
  hashClientIp,
  hashCouponCode,
} from "./voucher-codes";

describe("payments pricing & CSV security", () => {
  it("normalizes and masks voucher codes without revealing secret middle segments", () => {
    expect(normalizeCouponCode("  acme-7k9p-m2xq-4z8r ")).toBe(
      "ACME-7K9P-M2XQ-4Z8R",
    );
    expect(maskVoucherCode("ACME-7K9P-M2XQ-4Z8R")).toBe(
      "ACME-****-****-4Z8R",
    );
  });

  it("generates unbiased 60-bit formatted voucher codes and deterministic HMAC hashes", () => {
    const code1 = generateVoucherCode("acme26");
    const code2 = generateVoucherCode("acme26");
    expect(code1).toMatch(
      /^ACME26-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/,
    );
    expect(code1).not.toBe(code2);
    expect(hashCouponCode(code1, "pepper-1")).toBe(
      hashCouponCode(`  ${code1.toLowerCase()} `, "pepper-1"),
    );
    expect(hashCouponCode(code1, "pepper-1")).not.toBe(
      hashCouponCode(code1, "pepper-2"),
    );
    expect(hashClientIp("203.0.113.5", "pepper-1")).toHaveLength(64);
  });

  it("neutralizes spreadsheet formula injection in CSV export cells (SEC-10)", () => {
    expect(escapeCsvCell("=cmd|'/C calc'!A0")).toBe("\"'=cmd|'/C calc'!A0\"");
    expect(escapeCsvCell("+SUM(1,2)")).toBe("\"'+SUM(1,2)\"");
    expect(escapeCsvCell("-1+1")).toBe("\"'-1+1\"");
    expect(escapeCsvCell("@HYPERLINK(\"http://evil\")")).toBe(
      "\"'@HYPERLINK(\"\"http://evil\"\")\"",
    );
    expect(escapeCsvCell("\tfoo")).toBe("\"'\tfoo\"");
    expect(escapeCsvCell("Acme Corp")).toBe('"Acme Corp"');
  });

  it("enforces $0.50 floor, $0 bypass, and subscription site_wide exclusion (SEC-01, SEC-13)", () => {
    // Rejects sub-$0.50 list prices
    expect(
      computeDiscountedPricing(0, "course", null, true),
    ).toMatchObject({ ok: false, errorCode: "INVALID_LIST_PRICE" });

    // Partial % coupon on course
    expect(
      computeDiscountedPricing(
        14900,
        "course",
        {
          kind: "percent",
          percentOff: 25,
          amountOffCents: null,
          scopeType: "site_wide",
        },
        true,
      ),
    ).toEqual({
      ok: true,
      listPriceCents: 14900,
      discountCents: 3725,
      netTotalCents: 11175,
      requiresCard: true,
    });

    // Rejects $0.01..$0.49 balance after coupon
    expect(
      computeDiscountedPricing(
        100,
        "course",
        {
          kind: "fixed_cents",
          percentOff: null,
          amountOffCents: 70,
          scopeType: "site_wide",
        },
        true,
      ),
    ).toMatchObject({ ok: false, errorCode: "DISCOUNT_BELOW_MINIMUM", netTotalCents: 30 });

    // Full coverage fixed coupon hits $0 with requiresCard: false on course/bundle
    expect(
      computeDiscountedPricing(
        4900,
        "course",
        {
          kind: "fixed_cents",
          percentOff: null,
          amountOffCents: 5000,
          scopeType: "site_wide",
        },
        true,
      ),
    ).toEqual({
      ok: true,
      listPriceCents: 4900,
      discountCents: 4900,
      netTotalCents: 0,
      requiresCard: false,
    });

    // site_wide coupon NEVER applies to subscription_plan (SEC-13)
    expect(
      computeDiscountedPricing(
        3900,
        "subscription_plan",
        {
          kind: "percent",
          percentOff: 20,
          amountOffCents: null,
          scopeType: "site_wide",
        },
        true,
      ),
    ).toMatchObject({ ok: false, errorCode: "COUPON_SCOPE_MISMATCH" });

    // Subscription net total < $0.50 is rejected
    expect(
      computeDiscountedPricing(
        3900,
        "subscription_plan",
        {
          kind: "fixed_cents",
          percentOff: null,
          amountOffCents: 3870,
          scopeType: "subscription",
        },
        true,
      ),
    ).toMatchObject({ ok: false, errorCode: "DISCOUNT_BELOW_MINIMUM" });
  });
});
