import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ContactScopePreview from "./ContactScopePreview";

describe("ContactScopePreview", () => {
  it("renders default kickoff overview when no service is selected and contains zero dollar figures", () => {
    const { container } = render(<ContactScopePreview service="" />);

    expect(
      screen.getByText("What Happens After You Reach Out"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Preview All 3 Architecture Blueprints/i }),
    ).toHaveAttribute("href", "/blueprints");
    expect(container.textContent).not.toContain("$");
  });

  it("updates deliverables and blueprint link cleanly when a specific service is chosen", () => {
    const { rerender, container } = render(
      <ContactScopePreview service="Operational Intelligence" />,
    );
    expect(
      screen.getByText("Typical 2-Week Automation & Guardrails Blueprint"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /AI Guardrail Blueprint/i }),
    ).toHaveAttribute("href", "/blueprints/workflow-automation-ai-guardrails");
    expect(container.textContent).not.toContain("$");

    rerender(<ContactScopePreview service="Digital Experience" />);
    expect(
      screen.getByText("Typical 2-Week Lead-Flow & Core Web Vitals Audit"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Lead-Flow Audit Blueprint/i }),
    ).toHaveAttribute(
      "href",
      "/blueprints/digital-experience-lead-flow-audit",
    );
  });
});
