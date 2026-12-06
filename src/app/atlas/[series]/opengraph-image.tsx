import { ImageResponse } from "next/og";
import { getSeriesBySlug } from "@/lib/learn";
import { mayDiscloseSeriesLive } from "@/lib/atlas-disclosure";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function AtlasSeriesOgImage({
  params,
}: {
  params: Promise<{ series: string }>;
}) {
  const { series } = await params;
  const disclosed = await mayDiscloseSeriesLive(series);
  const s = disclosed ? getSeriesBySlug(series) : null;

  const title = s ? s.name : "Atlas | Adroit Learn";
  const description = s
    ? s.description
    : "Structured Salesforce and AI architecture courses for working practitioners.";
  const badge = s
    ? `${s.totalLessons} LESSONS`
    : "ADROIT ATLAS";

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
            ADROIT ATLAS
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
            {badge}
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 21,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#F48B9B",
            }}
          >
            PRACTITIONER LEARNING PATH
          </div>
          <div
            style={{
              fontSize: 54,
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
            {description}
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
          <span>{s ? `adroit.io/atlas/${series}` : "adroit.io/atlas"}</span>
          <span>Lessons &middot; Knowledge Checks &middot; Cram Sheet &middot; Exam Prep</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
