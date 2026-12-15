/**
 * src/lib/payments/emails.ts — idempotent transactional payment emails via
 * Resend with dev-admin-ux safety isolation (SEC-17).
 *
 * Uses `public.payment_email_deliveries` (order_id, email_type) PK so retries
 * never duplicate customer receipts or refund notices. Off-production defaults
 * strictly to `log` mode unless `PAYMENT_EMAILS_MODE=live` AND the recipient
 * matches `PAYMENT_EMAIL_ALLOWLIST`.
 */
import "server-only";
import {
  claimPaymentEmailDelivery,
  releasePaymentEmailDelivery,
  updatePaymentEmailResendId,
  type PaymentEmailType,
} from "@/lib/db/payments";
import { formatUsdCents } from "@/lib/payments/pricing";

export interface SendPaymentEmailInput {
  orderId: string;
  emailType: PaymentEmailType;
  toEmail: string;
  itemTitle: string;
  amountCents: number;
  discountCents?: number;
  invoiceUrl?: string | null;
  receiptUrl?: string | null;
  siteUrl?: string;
  refundReason?: string | null;
}

export interface SendPaymentEmailResult {
  sent: boolean;
  mode: "live" | "log" | "deduped";
  resendId: string | null;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function isAllowlistedForDevEmail(email: string): boolean {
  const raw = process.env.PAYMENT_EMAIL_ALLOWLIST ?? "";
  const entries = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (entries.length === 0) return false;
  const target = email.trim().toLowerCase();

  return entries.some((pattern) => {
    if (!pattern.includes("*")) return pattern === target;
    const escaped = pattern
      .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
      .replace(/\*/g, ".*");
    return new RegExp(`^${escaped}$`, "i").test(target);
  });
}

function shouldSendLiveEmail(toEmail: string): boolean {
  const isProd =
    process.env.VERCEL_ENV === "production" &&
    process.env.NEON_BRANCH !== "dev-admin-ux";
  const configuredMode = (process.env.PAYMENT_EMAILS_MODE ?? "")
    .trim()
    .toLowerCase();

  if (isProd) {
    return configuredMode !== "log" && Boolean(process.env.RESEND_API_KEY);
  }
  return (
    configuredMode === "live" &&
    Boolean(process.env.RESEND_API_KEY) &&
    isAllowlistedForDevEmail(toEmail)
  );
}

export function buildPaymentEmailContent(input: SendPaymentEmailInput): {
  subject: string;
  text: string;
  html: string;
} {
  const siteBase = (
    input.siteUrl ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://adroit.io"
  ).replace(/\/$/, "");
  const safeTitle = escapeHtml(input.itemTitle || "Adroit Academy Course");
  const billingLink = `${siteBase}/settings#billing`;
  const catalogLink = `${siteBase}/atlas`;
  const amountLabel = formatUsdCents(input.amountCents);
  const receiptLink = input.invoiceUrl || input.receiptUrl || null;

  switch (input.emailType) {
    case "voucher_unlock":
      return {
        subject: `Course access unlocked: ${input.itemTitle}`,
        text: [
          `Your voucher unlocked access to ${input.itemTitle} ($0 due).`,
          ``,
          `Start learning: ${catalogLink}`,
          `View access history: ${billingLink}`,
          `Reference: ${input.orderId}`,
        ].join("\n"),
        html: `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;">
          <h2 style="margin:0 0 12px;color:#132D54;">Course access unlocked</h2>
          <p style="margin:0 0 16px;line-height:1.5;">Your voucher granted immediate access to <strong>${safeTitle}</strong> ($0 due).</p>
          <p style="margin:0 0 20px;"><a href="${escapeHtml(catalogLink)}" style="display:inline-block;background:#E51D2A;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600;">Start learning</a></p>
          <p style="font-size:12px;color:#64748b;">View your access history at <a href="${escapeHtml(billingLink)}">${escapeHtml(billingLink)}</a>. Reference: ${escapeHtml(input.orderId)}</p>
        </div>`,
      };

    case "subscription_started":
      return {
        subject: `All-Access Membership active: ${input.itemTitle}`,
        text: [
          `Welcome to Adroit Academy (${input.itemTitle}, ${amountLabel}).`,
          ``,
          `Browse all courses: ${catalogLink}`,
          ...(receiptLink ? [`Receipt / invoice: ${receiptLink}`] : []),
          `Manage membership: ${billingLink}`,
          `Reference: ${input.orderId}`,
        ].join("\n"),
        html: `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;">
          <h2 style="margin:0 0 12px;color:#132D54;">All-Access Membership active</h2>
          <p style="margin:0 0 16px;line-height:1.5;">Your subscription (<strong>${safeTitle}</strong>, ${escapeHtml(amountLabel)}) is now active across the catalog.</p>
          <p style="margin:0 0 20px;"><a href="${escapeHtml(catalogLink)}" style="display:inline-block;background:#E51D2A;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600;">Explore courses</a></p>
          ${receiptLink ? `<p style="margin:0 0 12px;font-size:13px;"><a href="${escapeHtml(receiptLink)}">View receipt or invoice</a></p>` : ""}
          <p style="font-size:12px;color:#64748b;">Manage billing at <a href="${escapeHtml(billingLink)}">${escapeHtml(billingLink)}</a>. Reference: ${escapeHtml(input.orderId)}</p>
        </div>`,
      };

    case "refund_confirmation":
      return {
        subject: `Refund processed: ${input.itemTitle}`,
        text: [
          `A refund of ${amountLabel} has been issued for ${input.itemTitle}.`,
          input.refundReason ? `Reason: ${input.refundReason}` : "",
          `Associated order access has been revoked. View your billing history at ${billingLink}.`,
          `Reference: ${input.orderId}`,
        ]
          .filter(Boolean)
          .join("\n"),
        html: `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;">
          <h2 style="margin:0 0 12px;color:#132D54;">Refund confirmation</h2>
          <p style="margin:0 0 16px;line-height:1.5;">A refund of <strong>${escapeHtml(amountLabel)}</strong> has been issued for <strong>${safeTitle}</strong>, and the course access tied to this order has been revoked.</p>
          ${input.refundReason ? `<p style="margin:0 0 12px;font-size:13px;color:#475569;">Reason: ${escapeHtml(input.refundReason)}</p>` : ""}
          <p style="font-size:12px;color:#64748b;">Billing history: <a href="${escapeHtml(billingLink)}">${escapeHtml(billingLink)}</a>. Reference: ${escapeHtml(input.orderId)}</p>
        </div>`,
      };

    case "purchase_confirmation":
    default:
      return {
        subject: `Receipt & course access unlocked: ${input.itemTitle}`,
        text: [
          `Thank you for enrolling in ${input.itemTitle}. Total paid: ${amountLabel}.`,
          ...(receiptLink ? [`Receipt / invoice: ${receiptLink}`] : []),
          `Start learning: ${catalogLink}`,
          `Billing history: ${billingLink}`,
          `Reference: ${input.orderId}`,
        ].join("\n"),
        html: `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;">
          <h2 style="margin:0 0 12px;color:#132D54;">You are enrolled</h2>
          <p style="margin:0 0 16px;line-height:1.5;">Your purchase of <strong>${safeTitle}</strong> (${escapeHtml(amountLabel)}) is complete and your access is unlocked.</p>
          <p style="margin:0 0 20px;"><a href="${escapeHtml(catalogLink)}" style="display:inline-block;background:#E51D2A;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:600;">Start learning</a></p>
          ${receiptLink ? `<p style="margin:0 0 12px;font-size:13px;"><a href="${escapeHtml(receiptLink)}">Download invoice or receipt</a></p>` : ""}
          <p style="font-size:12px;color:#64748b;">Billing history: <a href="${escapeHtml(billingLink)}">${escapeHtml(billingLink)}</a>. Reference: ${escapeHtml(input.orderId)}</p>
        </div>`,
      };
  }
}

/**
 * Send one idempotent transactional payment email. Never throws: transient
 * failures release the claim so retries can deliver, without breaking webhook
 * or checkout commits.
 */
export async function sendPaymentEmail(
  input: SendPaymentEmailInput,
): Promise<SendPaymentEmailResult> {
  const claimed = await claimPaymentEmailDelivery(
    input.orderId,
    input.emailType,
  ).catch((err) => {
    console.error("[payment-email] claim failed", err);
    return false;
  });

  if (!claimed) {
    return { sent: false, mode: "deduped", resendId: null };
  }

  const content = buildPaymentEmailContent(input);

  if (!shouldSendLiveEmail(input.toEmail)) {
    console.info("[payment-email] dev-log mode", {
      orderId: input.orderId,
      emailType: input.emailType,
      subject: content.subject,
    });
    await updatePaymentEmailResendId(
      input.orderId,
      input.emailType,
      "dev-log",
    ).catch(() => {});
    return { sent: false, mode: "log", resendId: "dev-log" };
  }

  const apiKey = process.env.RESEND_API_KEY!;
  const fromEmail =
    process.env.PAYMENT_EMAIL_FROM || "Adroit Academy <billing@adroit.io>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [input.toEmail],
        subject: content.subject,
        text: content.text,
        html: content.html,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error(
        `[payment-email] Resend ${res.status} for ${input.orderId}: ${errBody.slice(0, 200)}`,
      );
      await releasePaymentEmailDelivery(input.orderId, input.emailType).catch(
        () => {},
      );
      return { sent: false, mode: "live", resendId: null };
    }

    const json = (await res.json().catch(() => ({}))) as { id?: string };
    const resendId = json.id ?? null;
    await updatePaymentEmailResendId(
      input.orderId,
      input.emailType,
      resendId,
    ).catch(() => {});
    return { sent: true, mode: "live", resendId };
  } catch (err) {
    console.error("[payment-email] network error", err);
    await releasePaymentEmailDelivery(input.orderId, input.emailType).catch(
      () => {},
    );
    return { sent: false, mode: "live", resendId: null };
  }
}
