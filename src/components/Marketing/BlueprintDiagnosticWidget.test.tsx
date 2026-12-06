import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { getBlueprintBySlug } from "@/lib/blueprints";
import BlueprintDiagnosticWidget from "./BlueprintDiagnosticWidget";

describe("BlueprintDiagnosticWidget", () => {
  it("updates workflow quadrant score and carries encoded context into /contact link", () => {
    const bp = getBlueprintBySlug("workflow-automation-ai-guardrails")!;
    render(<BlueprintDiagnosticWidget blueprint={bp} />);

    expect(screen.getByRole("status")).toHaveTextContent("Live Score: 15 / 20");
    fireEvent.change(screen.getByLabelText("Data & Key Readiness"), {
      target: { value: "5" },
    });
    expect(screen.getByRole("status")).toHaveTextContent("Live Score: 17 / 20");
    expect(screen.getByRole("status")).toHaveTextContent("Automate First");

    const cta = screen.getByRole("link", {
      name: /Bring results to a discovery call/i,
    });
    const href = cta.getAttribute("href") ?? "";
    expect(href).toContain("/contact?service=Operational+Intelligence");
    expect(decodeURIComponent(href)).toContain("17/20");
  });

  it("toggles readiness checks on Salesforce checklist and updates stage band", () => {
    const bp = getBlueprintBySlug("salesforce-agentforce-readiness")!;
    render(<BlueprintDiagnosticWidget blueprint={bp} />);

    expect(screen.getByRole("status")).toHaveTextContent("Live Score: 0 / 8");
    const checkboxes = screen.getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(8);

    for (const box of checkboxes.slice(0, 7)) {
      fireEvent.click(box);
    }

    expect(screen.getByRole("status")).toHaveTextContent("Live Score: 7 / 8");
    expect(screen.getByRole("status")).toHaveTextContent("Pilot Ready");
  });
});
