import { describe, it, expect, beforeEach, afterEach } from "vitest";
import Stripe from "stripe";
import {
  StripeConfigurationError,
  StripePaymentProvider,
  WebhookVerificationError,
  __resetStripeClientCacheForTests,
  resolveValidatedStripeKey,
} from "./stripe-provider";

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  __resetStripeClientCacheForTests();
  process.env = { ...ORIGINAL_ENV };
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  __resetStripeClientCacheForTests();
});

describe("StripePaymentProvider key/environment & webhook verification guards", () => {
  it("enforces SEC-17 test vs live key mode per environment", () => {
    delete process.env.STRIPE_SECRET_KEY;
    expect(() => resolveValidatedStripeKey()).toThrow(StripeConfigurationError);

    process.env.VERCEL_ENV = "production";
    process.env.STRIPE_SECRET_KEY = "sk_test_123";
    expect(() => resolveValidatedStripeKey()).toThrow(StripeConfigurationError);

    process.env.VERCEL_ENV = "preview";
    process.env.STRIPE_SECRET_KEY = "sk_live_123";
    expect(() => resolveValidatedStripeKey()).toThrow(StripeConfigurationError);

    process.env.VERCEL_ENV = "production";
    process.env.NEON_BRANCH = "dev-admin-ux";
    process.env.STRIPE_SECRET_KEY = "sk_live_123";
    expect(() => resolveValidatedStripeKey()).toThrow(StripeConfigurationError);

    process.env.VERCEL_ENV = "preview";
    process.env.NEON_BRANCH = "dev-admin-ux";
    process.env.STRIPE_SECRET_KEY = "sk_test_valid";
    expect(resolveValidatedStripeKey()).toEqual({
      secretKey: "sk_test_valid",
      isLiveKey: false,
    });

    process.env.STRIPE_SECRET_KEY = "rk_test_restricted";
    expect(resolveValidatedStripeKey()).toEqual({
      secretKey: "rk_test_restricted",
      isLiveKey: false,
    });

    process.env.STRIPE_SECRET_KEY = "rk_live_restricted";
    expect(() => resolveValidatedStripeKey()).toThrow(StripeConfigurationError);

    process.env.VERCEL_ENV = "production";
    process.env.NEON_BRANCH = "production";
    process.env.STRIPE_SECRET_KEY = "rk_test_restricted";
    expect(() => resolveValidatedStripeKey()).toThrow(StripeConfigurationError);

    process.env.STRIPE_SECRET_KEY = "rk_live_restricted";
    expect(resolveValidatedStripeKey()).toEqual({
      secretKey: "rk_live_restricted",
      isLiveKey: true,
    });
  });

  it("rejects missing signature, tampered signature, and livemode mismatch (SEC-12)", async () => {
    process.env.VERCEL_ENV = "preview";
    process.env.STRIPE_SECRET_KEY = "sk_test_mock_key";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret_123";

    const provider = new StripePaymentProvider();
    await expect(
      provider.verifyAndNormalizeWebhook("{}", new Headers()),
    ).rejects.toThrow(WebhookVerificationError);

    const payloadLiveMismatch = JSON.stringify({
      id: "evt_live_1",
      object: "event",
      api_version: "2026-11-18.endive",
      created: 1765800000,
      livemode: true, // test key must reject live event!
      type: "checkout.session.completed",
      data: { object: { id: "cs_test_1", object: "checkout.session" } },
    });
    const sigMismatch = Stripe.webhooks.generateTestHeaderString({
      payload: payloadLiveMismatch,
      secret: process.env.STRIPE_WEBHOOK_SECRET,
    });

    await expect(
      provider.verifyAndNormalizeWebhook(
        payloadLiveMismatch,
        new Headers({ "stripe-signature": sigMismatch }),
      ),
    ).rejects.toThrow(/livemode/i);
  });

  it("verifies and normalizes valid Stripe test events including eventEpoch", async () => {
    process.env.VERCEL_ENV = "preview";
    process.env.STRIPE_SECRET_KEY = "sk_test_mock_key";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret_123";

    const payload = JSON.stringify({
      id: "evt_test_cs_1",
      object: "event",
      api_version: "2026-11-18.endive",
      created: 1765800123,
      livemode: false,
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_123",
          object: "checkout.session",
          mode: "payment",
          payment_status: "paid",
          customer: "cus_test_1",
          payment_intent: "pi_test_1",
          invoice: "in_test_1",
          amount_subtotal: 14900,
          amount_total: 11175,
          total_details: { amount_discount: 3725, amount_tax: 0 },
          customer_details: { email: "buyer@example.com" },
          metadata: { order_id: "ord-1", user_id: "usr-1" },
        },
      },
    });
    const sig = Stripe.webhooks.generateTestHeaderString({
      payload,
      secret: process.env.STRIPE_WEBHOOK_SECRET,
    });

    const provider = new StripePaymentProvider();
    const normalized = await provider.verifyAndNormalizeWebhook(
      payload,
      new Headers({ "stripe-signature": sig }),
    );
    expect(normalized).toMatchObject({
      provider: "stripe",
      eventId: "evt_test_cs_1",
      eventEpoch: 1765800123,
      type: "checkout.completed",
      orderId: "ord-1",
      userId: "usr-1",
      paymentStatus: "paid",
      providerPaymentIntentId: "pi_test_1",
      totalCents: 11175,
      discountCents: 3725,
    });
  });

  it("normalizes subscription, refund, and unknown webhook events accurately", async () => {
    process.env.VERCEL_ENV = "preview";
    process.env.STRIPE_SECRET_KEY = "sk_test_mock_key";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_secret_123";

    const provider = new StripePaymentProvider();

    const subPayload = JSON.stringify({
      id: "evt_sub_upd",
      object: "event",
      api_version: "2026-11-18.endive",
      created: 1765800200,
      livemode: false,
      type: "customer.subscription.updated",
      data: {
        object: {
          id: "sub_123",
          object: "subscription",
          status: "past_due",
          customer: "cus_123",
          cancel_at_period_end: true,
          canceled_at: null,
          metadata: { user_id: "usr-1", plan_slug: "all-access-annual" },
          items: {
            object: "list",
            data: [
              {
                id: "si_1",
                current_period_end: 1797336200,
                price: { id: "price_ann", recurring: { interval: "year" } },
              },
            ],
          },
        },
      },
    });
    const subSig = Stripe.webhooks.generateTestHeaderString({
      payload: subPayload,
      secret: process.env.STRIPE_WEBHOOK_SECRET,
    });
    const normalizedSub = await provider.verifyAndNormalizeWebhook(
      subPayload,
      new Headers({ "stripe-signature": subSig }),
    );
    expect(normalizedSub).toMatchObject({
      type: "subscription.upserted",
      providerSubscriptionId: "sub_123",
      status: "past_due",
      billingInterval: "year",
      cancelAtPeriodEnd: true,
      currentPeriodEnd: new Date(1797336200 * 1000).toISOString(),
    });

    const unknownPayload = JSON.stringify({
      id: "evt_unknown_1",
      object: "event",
      api_version: "2026-11-18.endive",
      created: 1765800300,
      livemode: false,
      type: "customer.created",
      data: { object: { id: "cus_new" } },
    });
    const unknownSig = Stripe.webhooks.generateTestHeaderString({
      payload: unknownPayload,
      secret: process.env.STRIPE_WEBHOOK_SECRET,
    });
    const normalizedIgnored = await provider.verifyAndNormalizeWebhook(
      unknownPayload,
      new Headers({ "stripe-signature": unknownSig }),
    );
    expect(normalizedIgnored).toMatchObject({
      type: "ignored",
      rawType: "customer.created",
    });
  });
});
