import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    verifyAndNormalizeWebhook: vi.fn(),
    claimWebhookEvent: vi.fn(),
    markWebhookEventStatus: vi.fn(),
    processNormalizedPaymentEvent: vi.fn(),
  },
}));

vi.mock("@/lib/payments/index", () => ({
  getPaymentProvider: () => ({
    id: "stripe",
    verifyAndNormalizeWebhook: mocks.verifyAndNormalizeWebhook,
  }),
}));

vi.mock("@/lib/db/payments", () => ({
  claimWebhookEvent: mocks.claimWebhookEvent,
  markWebhookEventStatus: mocks.markWebhookEventStatus,
}));

vi.mock("@/lib/payments/fulfillment-service", () => ({
  processNormalizedPaymentEvent: mocks.processNormalizedPaymentEvent,
}));

import { POST } from "./route";
import { WebhookVerificationError } from "@/lib/payments/stripe-provider";

function req(body: string, headers: Record<string, string> = {}): NextRequest {
  return new NextRequest("http://localhost:3000/api/webhooks/stripe", {
    method: "POST",
    headers: { "stripe-signature": "t=1,v1=sig", ...headers },
    body,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.markWebhookEventStatus.mockResolvedValue(undefined);
});

describe("POST /api/webhooks/stripe (SEC-03, SEC-12)", () => {
  it("413s payloads exceeding 256 KB before touching Stripe verification or Neon", async () => {
    const oversized = "x".repeat(262_145);
    const res = await POST(req(oversized));
    expect(res.status).toBe(413);
    expect(mocks.verifyAndNormalizeWebhook).not.toHaveBeenCalled();
    expect(mocks.claimWebhookEvent).not.toHaveBeenCalled();
  });

  it("400s invalid signature or livemode mismatch without claiming lease", async () => {
    mocks.verifyAndNormalizeWebhook.mockRejectedValue(
      new WebhookVerificationError("Invalid Stripe signature"),
    );
    const res = await POST(req('{"id":"evt_bad"}'));
    expect(res.status).toBe(400);
    expect(mocks.claimWebhookEvent).not.toHaveBeenCalled();
  });

  it("503s when another worker holds a fresh processing lease (SEC-03)", async () => {
    mocks.verifyAndNormalizeWebhook.mockResolvedValue({
      provider: "stripe",
      eventId: "evt_1",
      eventEpoch: 1765800000,
      occurredAt: "2026-12-15T12:00:00.000Z",
      type: "checkout.completed",
    });
    mocks.claimWebhookEvent.mockResolvedValue("in_flight");

    const res = await POST(req('{"id":"evt_1"}'));
    expect(res.status).toBe(503);
    expect(mocks.processNormalizedPaymentEvent).not.toHaveBeenCalled();
  });

  it("200s deduped events without reprocessing", async () => {
    mocks.verifyAndNormalizeWebhook.mockResolvedValue({
      provider: "stripe",
      eventId: "evt_done",
      eventEpoch: 1765800000,
      occurredAt: "2026-12-15T12:00:00.000Z",
      type: "checkout.completed",
    });
    mocks.claimWebhookEvent.mockResolvedValue("already_processed");

    const res = await POST(req('{"id":"evt_done"}'));
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ ok: true, deduped: true });
    expect(mocks.processNormalizedPaymentEvent).not.toHaveBeenCalled();
  });

  it("processes claimed event and marks processed on success, or marks failed + 500s on error", async () => {
    mocks.verifyAndNormalizeWebhook.mockResolvedValue({
      provider: "stripe",
      eventId: "evt_ok",
      eventEpoch: 1765800000,
      occurredAt: "2026-12-15T12:00:00.000Z",
      type: "checkout.completed",
    });
    mocks.claimWebhookEvent.mockResolvedValue("claimed");
    mocks.processNormalizedPaymentEvent.mockResolvedValue({
      action: "checkout_fulfilled",
      orderId: "ord-1",
    });

    const okRes = await POST(req('{"id":"evt_ok"}'));
    expect(okRes.status).toBe(200);
    expect(mocks.markWebhookEventStatus).toHaveBeenCalledWith(
      expect.objectContaining({ status: "processed" }),
    );

    vi.clearAllMocks();
    mocks.verifyAndNormalizeWebhook.mockResolvedValue({
      provider: "stripe",
      eventId: "evt_retry",
      eventEpoch: 1765800000,
      occurredAt: "2026-12-15T12:00:00.000Z",
      type: "charge.refunded",
    });
    mocks.claimWebhookEvent.mockResolvedValue("claimed");
    mocks.processNormalizedPaymentEvent.mockRejectedValue(
      new Error("DEFER_PENDING_ORDER_REFUND"),
    );

    const errRes = await POST(req('{"id":"evt_retry"}'));
    expect(errRes.status).toBe(500);
    expect(mocks.markWebhookEventStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId: "evt_retry",
        status: "failed",
        errorMessage: expect.stringContaining("DEFER_PENDING_ORDER_REFUND"),
      }),
    );
  });
});
