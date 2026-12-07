import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import * as analytics from "@/lib/analytics";
import AutomationSelector from "./AutomationSelector";

describe("AutomationSelector", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/tools/automation-selector");
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("updates architecture recommendation interactively and switches cleanly across presets", () => {
    render(<AutomationSelector />);

    // Default state: unstructured + strict commit -> Split-Lane AI Extraction
    expect(screen.getByRole("status")).toHaveTextContent(
      "Split-Lane AI Extraction + Deterministic Commit",
    );

    // Click preset for structured single-org flow -> Record-Triggered or Scheduled Flow
    fireEvent.click(
      screen.getByRole("button", { name: "CRM Field & Ownership Stamp" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Record-Triggered or Scheduled Flow",
    );

    // Switch scale to High -> Apex Service + Queueable / Batch Pipeline
    fireEvent.click(
      screen.getByRole("button", { name: /High \/ Bulk/i }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Apex Service + Queueable / Batch Pipeline",
    );
  });

  it("fires analytics on share link copy and carries pattern context into /contact link", async () => {
    const trackSpy = vi.spyOn(analytics, "trackEvent").mockImplementation(() => {});

    render(<AutomationSelector />);

    fireEvent.click(
      screen.getByRole("button", { name: "Copy Shareable Link" }),
    );
    await waitFor(() => {
      expect(trackSpy).toHaveBeenCalledWith("automation_selector_share", {
        pattern: "split-lane-guardrails",
      });
    });

    const cta = screen.getByRole("link", {
      name: /Walk Through This Architecture/i,
    });
    const href = cta.getAttribute("href") ?? "";
    expect(decodeURIComponent(href)).toContain(
      "/contact?service=Operational Intelligence",
    );
    expect(decodeURIComponent(href)).toContain("Split-Lane AI Extraction");

    fireEvent.click(cta);
    expect(trackSpy).toHaveBeenCalledWith(
      "automation_selector_contact_click",
      { pattern: "split-lane-guardrails" },
    );
  });
});
