import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import * as analytics from "@/lib/analytics";
import BlueprintCallout, {
  matchAtlasTrackForPost,
  matchBlueprintForPost,
} from "./BlueprintCallout";

describe("BlueprintCallout", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps Salesforce, automation, and digital posts to matching blueprints and returns null for unrelated posts", () => {
    expect(
      matchBlueprintForPost({
        category: "Salesforce",
        title: "Agentforce governance patterns",
        tags: ["Apex", "Flow"],
      })?.slug,
    ).toBe("salesforce-agentforce-readiness");

    expect(
      matchBlueprintForPost({
        category: "AI Systems",
        title: "Deterministic guardrails for autonomous workflows",
        tags: ["Orchestration"],
      })?.slug,
    ).toBe("workflow-automation-ai-guardrails");

    expect(
      matchBlueprintForPost({
        category: "Web Engineering",
        title: "Accessibility testing layers in CI",
        tags: ["WCAG", "Next.js"],
      })?.slug,
    ).toBe("digital-experience-lead-flow-audit");

    expect(
      matchBlueprintForPost({
        category: "Culture",
        title: "Quarterly engineering retrospective notes",
        tags: ["Team"],
      }),
    ).toBeNull();
  });

  it("falls back cleanly on categoryColor and pairs public Atlas tracks without exposing stealth courses", () => {
    expect(
      matchBlueprintForPost({ categoryColor: "ux", title: "Form usability patterns" })?.slug,
    ).toBe("digital-experience-lead-flow-audit");

    const sfTrack = matchAtlasTrackForPost({ categoryColor: "sf", title: "Org Strategy" });
    expect(sfTrack?.slug).toBe("salesforce-architect");

    const aiTrack = matchAtlasTrackForPost({ categoryColor: "ai", title: "Model routing" });
    expect(aiTrack?.slug).toBe("agentic-ai");

    expect(
      matchAtlasTrackForPost({ category: "Culture", title: "Quarterly notes" }),
    ).toBeNull();
  });

  it("renders diagnostic, direct PDF, Atlas companion link, and tracks clicks", () => {
    const trackSpy = vi.spyOn(analytics, "trackEvent").mockImplementation(() => {});

    render(
      <BlueprintCallout
        post={{
          slug: "workflow-guardrails-prod",
          category: "Architecture",
          categoryColor: "ai",
          title: "Workflow Guardrails in Production",
          tags: ["Automation"],
        }}
      />,
    );

    expect(
      screen.getByText("Workflow Automation & AI Guardrail Blueprint"),
    ).toBeInTheDocument();

    const diagLink = screen.getByRole("link", { name: /Score or Download PDF/i });
    expect(diagLink).toHaveAttribute(
      "href",
      "/blueprints/workflow-automation-ai-guardrails",
    );

    const directPdf = screen.getByRole("link", { name: /Download PDF Directly/i });
    expect(directPdf).toHaveAttribute(
      "href",
      "/resources/adroit-workflow-automation-ai-guardrail-blueprint.pdf",
    );

    const atlasLink = screen.getByRole("link", {
      name: /Course: Agentic AI Implementation Path/i,
    });
    expect(atlasLink).toHaveAttribute("href", "/atlas/agentic-ai");

    fireEvent.click(diagLink);
    expect(trackSpy).toHaveBeenCalledWith("blueprint_bridge_click", {
      post_slug: "workflow-guardrails-prod",
      blueprint_slug: "workflow-automation-ai-guardrails",
      action: "diagnostic",
      target: "/blueprints/workflow-automation-ai-guardrails",
    });

    fireEvent.click(atlasLink);
    expect(trackSpy).toHaveBeenCalledWith("blueprint_bridge_click", {
      post_slug: "workflow-guardrails-prod",
      blueprint_slug: "workflow-automation-ai-guardrails",
      action: "atlas",
      target: "/atlas/agentic-ai",
    });
  });
});
