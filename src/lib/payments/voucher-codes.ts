/**
 * src/lib/payments/voucher-codes.ts — CSPRNG 60-bit voucher generation,
 * HMAC-SHA256 code hashing, and IP hashing for persistent rate/abuse limits
 * (SEC-05, SEC-10).
 *
 * Uses Node `crypto.randomBytes(12)` masked with `byte & 31` across a 32-char
 * unambiguous alphabet (`256 % 32 === 0` — zero modulo bias, 60 bits entropy).
 */
import "server-only";
import { createHmac, randomBytes } from "node:crypto";
import { normalizeCouponCode } from "@/lib/payments/pricing";

const VOUCHER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 chars (no I/O/0/1)
const DEFAULT_DEV_PEPPER = "adroit-dev-voucher-pepper-not-for-prod";

function resolvePepper(pepperOverride?: string): string {
  if (typeof pepperOverride === "string" && pepperOverride.length > 0) {
    return pepperOverride;
  }
  const configured = process.env.VOUCHER_PEPPER?.trim();
  if (configured && configured.length > 0) {
    return configured;
  }
  if (process.env.VERCEL_ENV === "production") {
    throw new Error("VOUCHER_PEPPER is required in production");
  }
  return DEFAULT_DEV_PEPPER;
}

/**
 * Generate one 60-bit crypto-random voucher code formatted `${PREFIX}-XXXX-XXXX-XXXX`.
 */
export function generateVoucherCode(prefix: string): string {
  const cleanPrefix = prefix
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);
  if (cleanPrefix.length < 2) {
    throw new Error("Voucher prefix must have at least 2 alphanumeric chars");
  }

  const bytes = randomBytes(12);
  let chars = "";
  for (let i = 0; i < 12; i++) {
    chars += VOUCHER_ALPHABET[bytes[i]! & 31];
  }
  return `${cleanPrefix}-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

/**
 * Hash a normalized coupon/voucher code with HMAC-SHA256 (`VOUCHER_PEPPER`)
 * so database forks like `dev-admin-ux` never leak unredeemed production codes.
 */
export function hashCouponCode(
  rawCode: string,
  pepperOverride?: string,
): string {
  const normalized = normalizeCouponCode(rawCode);
  return createHmac("sha256", resolvePepper(pepperOverride))
    .update(`coupon:${normalized}`)
    .digest("hex");
}

/**
 * Hash a client IP for persistent coupon reservation abuse tracking (`ip_hash`).
 */
export function hashClientIp(ip: string, pepperOverride?: string): string {
  return createHmac("sha256", resolvePepper(pepperOverride))
    .update(`ip:${ip.trim()}`)
    .digest("hex");
}
