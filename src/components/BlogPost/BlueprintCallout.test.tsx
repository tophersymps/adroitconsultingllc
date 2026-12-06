import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import BlueprintCallout, { matchBlueprintForPost } from "./BlueprintCallout";

describe("BlueprintCallout", () => {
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

  it("renders a link to the matched blueprint page", () => {
    render(
      <BlueprintCallout
        post={{
          category: "Architecture",
          title: "Workflow Guardrails in Production",
          tags: ["Automation"],
        }}
      />,
    );

    expect(
      screen.getByText("Workflow Automation & AI Guardrail Blueprint"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Score or Download PDF/i }),
    ).toHaveAttribute("href", "/blueprints/workflow-automation-ai-guardrails");
  });
});
