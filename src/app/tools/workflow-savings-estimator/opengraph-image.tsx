import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt =
  "Adroit Consulting: Workflow Savings & Capacity Estimator";

export default function WorkflowSavingsEstimatorOgImage() {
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
            ADROIT CONSULTING
          </span>
          <span
            style={{
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "#FFE4E8",
              backgroundColor: "rgba(200, 16, 46, 0.35)",
              border: "1px solid rgba(200, 16, 46, 0.75)",
              padding: "8px 16px",
              borderRadius: 6,
            }}
          >
            OPERATIONAL IMPACT MODEL
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "#F48B9B",
            }}
          >
            OPERATIONAL INTELLIGENCE
          </div>
          <div
            style={{
              fontSize: 54,
              fontWeight: 700,
              lineHeight: 1.12,
              color: "#FFFFFF",
            }}
          >
            Workflow Savings &amp; Capacity Estimator
          </div>
          <div
            style={{
              fontSize: 24,
              lineHeight: 1.4,
              color: "#CBD5E1",
              maxWidth: 980,
            }}
          >
            Conservative annual capacity and savings model accounting for exception rates and human-in-the-loop review overhead.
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
            color: "#94A3B8",
          }}
        >
          <span>adroit.io/tools/workflow-savings-estimator</span>
          <span>Ungated &middot; Shareable Scenario</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
