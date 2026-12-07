import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt =
  "Adroit Consulting — Flow vs. Apex vs. Agentforce? Architecture Selector";

export default function AutomationSelectorOgImage() {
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
            INTERACTIVE DECISION TREE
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
            SALESFORCE &amp; AI ARCHITECTURE
          </div>
          <div
            style={{
              fontSize: 54,
              fontWeight: 700,
              lineHeight: 1.12,
              color: "#FFFFFF",
            }}
          >
            Flow vs. Apex vs. Agentforce?
          </div>
          <div
            style={{
              fontSize: 24,
              lineHeight: 1.4,
              color: "#CBD5E1",
              maxWidth: 980,
            }}
          >
            5 architectural checks to choose cleanly between Record-Triggered Flow, Apex Queueables, Split-Lane AI Guardrails, and Bounded Agentforce.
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
          <span>adroit.io/tools/automation-selector</span>
          <span>Ungated &middot; Shareable Result</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
