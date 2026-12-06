import { ImageResponse } from "next/og";
import { BLUEPRINTS, getBlueprintBySlug } from "@/lib/blueprints";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export async function generateStaticParams() {
  return BLUEPRINTS.map((item) => ({ slug: item.slug }));
}

export default async function BlueprintOgImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const blueprint = getBlueprintBySlug(slug);
  const title = blueprint?.title ?? "Adroit Architecture Blueprint";
  const summary =
    blueprint?.summary ??
    "Practical architecture rubrics and diagnostic checklists from Adroit Consulting.";
  const serviceName = blueprint?.serviceName ?? "Adroit Consulting";
  const eyebrow = blueprint?.eyebrow ?? "Executive Architecture Brief";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0B1D3A",
          color: "#FFFFFF",
          padding: "56px 68px",
          borderTop: "10px solid #C8102E",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#E2E8F0",
            }}
          >
            ADROIT CONSULTING &middot; {serviceName.toUpperCase()}
          </span>
          <span
            style={{
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "#FFE4E8",
              backgroundColor: "rgba(200, 16, 46, 0.35)",
              border: "1px solid rgba(200, 16, 46, 0.75)",
              padding: "8px 16px",
              borderRadius: 6,
            }}
          >
            INTERACTIVE + PDF RUBRIC
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#F48B9B",
            }}
          >
            {eyebrow}
          </div>
          <div
            style={{
              fontSize: 52,
              fontWeight: 700,
              lineHeight: 1.14,
              color: "#FFFFFF",
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 24,
              lineHeight: 1.4,
              color: "#CBD5E1",
              maxWidth: 1000,
            }}
          >
            {summary}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.16)",
            paddingTop: 22,
            fontSize: 20,
            color: "#9FB3CC",
          }}
        >
          <span>adroit.io/blueprints/{slug}</span>
          <span>Free Self-Score Diagnostic + Download</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
