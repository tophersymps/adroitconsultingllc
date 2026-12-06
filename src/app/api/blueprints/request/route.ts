import { NextRequest, NextResponse } from "next/server";
import { checkOrigin, checkRateLimit, getClientIp } from "@/lib/api-security";
import { getBlueprintBySlug, type BlueprintDefinition } from "@/lib/blueprints";
import { resolveSiteUrl } from "@/lib/post-notifications";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function buildBlueprintDeliveryHtml(
  blueprint: BlueprintDefinition,
  downloadUrl: string,
  base: string,
): string {
  const logoUrl = `${base}/adroit-logo-fullcolor-128.png`;
  const contactUrl = `${base}${blueprint.contactHref}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(blueprint.title)}</title>
</head>
<body style="margin: 0; padding: 24px 16px; background-color: #F4F5F7; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
    <tr>
      <td align="center">
        <table role="presentation" width="580" cellpadding="0" cellspacing="0" border="0" style="width: 100%; max-width: 580px; background-color: #FFFFFF; border: 1px solid #E2E6EC; border-radius: 6px; overflow: hidden;">
          <tr>
            <td style="height: 3px; background-color: #C8102E; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="background-color: #0B1D3A; padding: 18px 28px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse;">
                <tr>
                  <td valign="middle" style="padding-right: 12px;">
                    <img src="${escapeHtml(logoUrl)}" alt="Adroit Consulting" width="28" height="28" style="display: block; width: 28px; height: 28px; border: 0;" />
                  </td>
                  <td valign="middle">
                    <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #FFFFFF;">
                      Adroit Consulting
                    </div>
                    <div style="font-family: SFMono-Regular, Consolas, monospace; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #9FB0C8;">
                      ${escapeHtml(blueprint.serviceName)}
                    </div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 28px;">
              <div style="font-family: SFMono-Regular, Consolas, monospace; font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #C8102E; margin-bottom: 8px;">
                ${escapeHtml(blueprint.eyebrow)}
              </div>
              <h1 style="margin: 0 0 12px 0; font-family: Georgia, 'Times New Roman', serif; font-size: 22px; line-height: 1.28; color: #0B1D3A;">
                ${escapeHtml(blueprint.title)}
              </h1>
              <p style="margin: 0 0 18px 0; font-size: 14px; line-height: 1.6; color: #374151;">
                ${escapeHtml(blueprint.summary)}
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse; margin-bottom: 20px;">
                <tr>
                  <td bgcolor="#0B1D3A" style="background-color: #0B1D3A; border-radius: 4px;">
                    <a href="${escapeHtml(downloadUrl)}" style="display: inline-block; padding: 12px 22px; font-size: 13px; font-weight: 600; color: #FFFFFF; text-decoration: none;">
                      Download PDF (${blueprint.pages} pages) &rarr;
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin: 0; font-size: 13px; line-height: 1.55; color: #6B7280;">
                Questions while reviewing it with your team? Hit reply, or request a discovery call at
                <a href="${escapeHtml(contactUrl)}" style="color: #C8102E; text-decoration: underline;">adroit.io/contact</a>.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color: #F7F8FA; border-top: 1px solid #E5E7EB; padding: 14px 28px; font-size: 11px; color: #6B7280;">
              Sent once on request from <strong>Adroit Consulting LLC</strong> &middot; No automated drip sequence attached.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function POST(req: NextRequest) {
  const originErr = checkOrigin(req);
  if (originErr) {
    return NextResponse.json({ ok: false, error: originErr }, { status: 403 });
  }

  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json(
      { ok: false, error: "Too many requests. Please try again shortly." },
      { status: 429 },
    );
  }

  const body = (await req.json().catch(() => null)) as {
    slug?: unknown;
    email?: unknown;
    website?: unknown;
  } | null;

  const slug = typeof body?.slug === "string" ? body.slug.trim() : "";
  const blueprint = getBlueprintBySlug(slug);
  if (!blueprint) {
    return NextResponse.json(
      { ok: false, error: "Blueprint not found." },
      { status: 400 },
    );
  }

  // Honeypot field for automated bots: silently succeed without hitting Resend.
  if (typeof body?.website === "string" && body.website.trim().length > 0) {
    return NextResponse.json({
      ok: true,
      emailed: false,
      downloadUrl: blueprint.pdfPath,
    });
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!email || email.length > 320 || !EMAIL_RE.test(email)) {
    return NextResponse.json(
      { ok: false, error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(
      "[blueprint-request] RESEND_API_KEY is not configured - returning direct download link",
    );
    return NextResponse.json({
      ok: true,
      emailed: false,
      downloadUrl: blueprint.pdfPath,
    });
  }

  const base = resolveSiteUrl();
  const downloadUrl = `${base}${blueprint.pdfPath}`;
  const from =
    process.env.POST_NOTIFICATION_FROM ||
    process.env.CONTACT_NOTIFICATION_FROM ||
    "Adroit Consulting <contact@adroit.io>";
  const replyTo =
    process.env.POST_NOTIFICATION_REPLY_TO ||
    process.env.CONTACT_NOTIFICATION_REPLY_TO ||
    "contact@adroit.io";
  const internalNotifyTo = process.env.CONTACT_NOTIFICATION_TO || "contact@adroit.io";

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        reply_to: replyTo,
        to: [email],
        subject: `Your copy: ${blueprint.title}`,
        text: [
          `Here is your copy of ${blueprint.title} from Adroit Consulting:`,
          "",
          `Download PDF (${blueprint.pages} pages): ${downloadUrl}`,
          "",
          blueprint.summary,
          "",
          `Questions while reviewing it with your team? Hit reply or visit ${base}${blueprint.contactHref}`,
        ].join("\n"),
        html: buildBlueprintDeliveryHtml(blueprint, downloadUrl, base),
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "(unable to read body)");
      console.error(
        `[blueprint-request] Resend failed (${response.status}): ${errText.slice(0, 300)}`,
      );
      return NextResponse.json(
        {
          ok: false,
          error: "Could not send email right now. Use the direct download link below.",
        },
        { status: 502 },
      );
    }

    // Best-effort internal lead alert so you see who voluntarily requested the PDF.
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        reply_to: email,
        to: [internalNotifyTo],
        subject: `[Blueprint] ${blueprint.title} requested by ${email}`,
        text: `Requester email: ${email}\nBlueprint: ${blueprint.title} (${blueprint.slug})\nService page: ${base}${blueprint.serviceHref}\nPDF: ${downloadUrl}`,
      }),
    }).catch(() => {});

    return NextResponse.json({
      ok: true,
      emailed: true,
      downloadUrl: blueprint.pdfPath,
    });
  } catch (err) {
    console.error("[blueprint-request] Error sending email:", err);
    return NextResponse.json(
      {
        ok: false,
        error: "Could not send email right now. Use the direct download link below.",
      },
      { status: 500 },
    );
  }
}
