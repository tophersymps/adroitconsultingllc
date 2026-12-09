import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import WorkflowSavingsEstimator from "./WorkflowSavingsEstimator";

const { trackEventMock } = vi.hoisted(() => ({
  trackEventMock: vi.fn(),
}));

vi.mock("@/lib/analytics", () => ({
  trackEstimatorPresetSelect: (p: unknown) =>
    trackEventMock("estimator_preset_select", p),
  trackEstimatorShareCopy: (p: unknown) =>
    trackEventMock("estimator_share_copy", p),
  trackEstimatorContactClick: (p: unknown) =>
    trackEventMock("estimator_contact_click", p),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    onClick?: () => void;
  }) => (
    <a href={href} onClick={onClick} {...rest}>
      {children}
    </a>
  ),
}));

describe("WorkflowSavingsEstimator", () => {
  beforeEach(() => {
    trackEventMock.mockReset();
    window.history.replaceState({}, "", "/tools/workflow-savings-estimator");
  });

  it("switches presets, recalculates chart and metrics, and fires contact analytics", () => {
    const { container } = render(<WorkflowSavingsEstimator />);

    expect(screen.getByText("$325,000")).toBeInTheDocument();
    expect(screen.getByText("5,000 hrs")).toBeInTheDocument();

    const chart = screen.getByRole("img");
    expect(chart.getAttribute("aria-label")).toContain("$325,000");

    fireEvent.click(
      screen.getByRole("button", { name: "RevOps Lead & Quote Exceptions" }),
    );
    expect(trackEventMock).toHaveBeenCalledWith("estimator_preset_select", {
      preset: "revops-exceptions",
    });
    expect(window.location.search).toContain("vol=1200");

    const contactLink = screen.getByRole("link", {
      name: /Discuss This Workflow/i,
    });
    expect(contactLink.getAttribute("href")).toContain(
      "/contact?service=Operational+Intelligence",
    );
    fireEvent.click(contactLink);
    expect(trackEventMock).toHaveBeenCalledWith(
      "estimator_contact_click",
      expect.objectContaining({ signal: "high-leverage" }),
    );

    const renderedText = container.textContent ?? "";
    expect(renderedText).not.toMatch(
      /fixed-scope|2-week|4-week|payback|pricing|budget|service fee|project cost/i,
    );
  });

  it("reduces savings when exception rate increases", () => {
    render(<WorkflowSavingsEstimator />);
    const excInput = screen.getByLabelText("Exception / escalation rate numeric input");
    fireEvent.change(excInput, { target: { value: "45" } });
    // Baseline $357,500 - residual at 45% exc ($62,969) = $294,531/yr
    expect(screen.getByText(/\$294,531/)).toBeInTheDocument();
  });
});
