import { describe, it, expect } from "vitest";
import {
  DEFAULT_SELECTOR_ANSWERS,
  SELECTOR_PRESETS,
  decodeSelectorParams,
  encodeSelectorParams,
  evaluateAutomationArchitecture,
} from "./automation-selector";

describe("automation-selector decision logic", () => {
  it("recommends Record-Triggered Flow for structured, low-volume, single-org autonomous updates", () => {
    const rec = evaluateAutomationArchitecture({
      unstructuredInput: false,
      deterministicCommit: true,
      volumeProfile: "low",
      integrationComplexity: "single-org",
      humanApproval: "autonomous",
    });
    expect(rec.id).toBe("record-triggered-flow");
  });

  it("recommends Apex + Queueable for high-volume or multi-system structured workloads", () => {
    const rec = evaluateAutomationArchitecture({
      unstructuredInput: false,
      deterministicCommit: true,
      volumeProfile: "high",
      integrationComplexity: "multi-system",
      humanApproval: "autonomous",
    });
    expect(rec.id).toBe("apex-queueable");
  });

  it("recommends Split-Lane AI Extraction + Deterministic Commit for unstructured + strict commit or multi-system needs", () => {
    const rec = evaluateAutomationArchitecture({
      unstructuredInput: true,
      deterministicCommit: true,
      volumeProfile: "low",
      integrationComplexity: "single-org",
      humanApproval: "hitl",
    });
    expect(rec.id).toBe("split-lane-guardrails");
    expect(rec.blueprintSlug).toBe("workflow-automation-ai-guardrails");
  });

  it("recommends Bounded Agentforce for unstructured single-org workflows without strict bulk/multi-system commit rules", () => {
    const rec = evaluateAutomationArchitecture({
      unstructuredInput: true,
      deterministicCommit: false,
      volumeProfile: "low",
      integrationComplexity: "single-org",
      humanApproval: "hitl",
    });
    expect(rec.id).toBe("bounded-agentforce");
    expect(rec.blueprintSlug).toBe("salesforce-agentforce-readiness");
  });

  it("encodes and decodes URL parameters round-trip and falls back safely on invalid values", () => {
    const sample = SELECTOR_PRESETS[0].answers;
    const qs = encodeSelectorParams(sample);
    expect(decodeSelectorParams(`?${qs}`)).toEqual(sample);

    expect(decodeSelectorParams("?u=bad&v=huge&i=mars&h=yolo")).toEqual(
      DEFAULT_SELECTOR_ANSWERS,
    );
  });
});
