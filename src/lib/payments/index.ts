/**
 * src/lib/payments/index.ts — lazy PaymentProvider factory (`ADR-300`).
 */
import "server-only";
import type { PaymentProvider } from "@/lib/payments/types";
import { StripePaymentProvider } from "@/lib/payments/stripe-provider";

let cachedProvider: PaymentProvider | null = null;

export function getPaymentProvider(): PaymentProvider {
  const selected = (process.env.PAYMENT_PROVIDER ?? "stripe")
    .trim()
    .toLowerCase();
  if (selected !== "stripe") {
    throw new Error(`Unsupported PAYMENT_PROVIDER: ${selected}`);
  }
  if (!cachedProvider || cachedProvider.id !== selected) {
    cachedProvider = new StripePaymentProvider();
  }
  return cachedProvider;
}
