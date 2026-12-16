/**
 * POST /api/webhooks/stripe — idempotent Stripe webhook receiver (SEC-03,
 * SEC-11, SEC-12).
 *
 * Security gates:
 * - Enforces 256 KB max body size before/after reading raw UTF-8 text.
 * - Verifies `stripe-signature` + `livemode` BEFORE any DB mutation.
 * - Acquires a 90s atomic processing lease (`claimWebhookEvent`); concurrent
 *   active deliveries return `503` so Stripe retries cleanly without losing
 *   events, while completed events return `200 { ok: true, deduped: true }`.
 */
import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { claimWebhookEvent, markWebhookEventStatus } from "@/lib/db/payments";
import { processNormalizedPaymentEvent } from "@/lib/payments/fulfillment-service";
import { getPaymentProvider } from "@/lib/payments/index";
import {
  StripeConfigurationError,
  WebhookVerificationError,
} from "@/lib/payments/stripe-provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_WEBHOOK_BYTES = 262_144; // 256 KB

export async function POST(req: NextRequest) {
  const declaredLen = Number(req.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLen) && declaredLen > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Payload too large" },
      { status: 413 },
    );
  }

  let rawBody: string;
  try {
    rawBody = await req.text();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to read payload" },
      { status: 400 },
    );
  }

  if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Payload too large" },
      { status: 413 },
    );
  }

  const provider = getPaymentProvider();
  let event;
  try {
    event = await provider.verifyAndNormalizeWebhook(rawBody, req.headers);
  } catch (err) {
    if (err instanceof StripeConfigurationError) {
      console.error("[stripe-webhook] misconfigured:", err.message);
      return NextResponse.json(
        { ok: false, error: "Webhook handler misconfigured" },
        { status: 500 },
      );
    }
    const reason =
      err instanceof WebhookVerificationError
        ? err.message
        : "Invalid webhook signature";
    return NextResponse.json({ ok: false, error: reason }, { status: 400 });
  }

  const payloadSha256 = createHash("sha256").update(rawBody).digest("hex");
  const claim = await claimWebhookEvent({
    provider: event.provider,
    eventId: event.eventId,
    eventType: event.type === "ignored" ? event.rawType : event.type,
    payloadSha256,
  });

  if (claim === "already_processed") {
    return NextResponse.json({ ok: true, deduped: true });
  }
  if (claim === "in_flight") {
    return NextResponse.json(
      { ok: false, error: "Event currently processing" },
      { status: 503 },
    );
  }

  try {
    const summary = await processNormalizedPaymentEvent(event, provider);
    await markWebhookEventStatus({
      provider: event.provider,
      eventId: event.eventId,
      status: event.type === "ignored" ? "ignored" : "processed",
      summary: { ...summary },
    });
    return NextResponse.json({ ok: true, action: summary.action });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[stripe-webhook] processing failed", {
      eventId: event.eventId,
      eventType: event.type,
      message,
    });
    await markWebhookEventStatus({
      provider: event.provider,
      eventId: event.eventId,
      status: "failed",
      errorMessage: message.slice(0, 500),
    }).catch(() => {});
    return NextResponse.json(
      { ok: false, error: "Webhook processing failed" },
      { status: 500 },
    );
  }
}
