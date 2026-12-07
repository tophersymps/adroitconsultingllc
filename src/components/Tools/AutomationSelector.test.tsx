import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import * as analytics from "@/lib/analytics";
import {
  SCOPE_NOTICE_LINE,
  SELECTOR_PRESETS,
  encodeSelectorParams,
} from "@/lib/automation-selector";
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

  it("loads with zero pre-selected answers and gates recommendation until all 8 are answered (B4/B6)", () => {
    render(<AutomationSelector />);

    const pressed = screen
      .queryAllByRole("button")
      .filter((btn) => btn.getAttribute("aria-pressed") === "true");
    expect(pressed).toHaveLength(0);

    expect(screen.getByRole("status")).toHaveTextContent("0 / 8 answered");
    expect(screen.getByRole("status")).toHaveTextContent(SCOPE_NOTICE_LINE);

    // Contact CTA emits unanswered fields cleanly without fabricating defaults
    const incompleteCta = screen.getByRole("link", {
      name: /Ask About Your Stack Directly/i,
    });
    expect(decodeURIComponent(incompleteCta.getAttribute("href") ?? "")).toContain(
      "modality=unanswered",
    );
  });

  it("switches scenarios across presets, exposes licensing caveats & maintainer warnings, and fires share/CTA analytics", async () => {
    const trackSpy = vi.spyOn(analytics, "trackEvent").mockImplementation(() => {});

    render(<AutomationSelector />);

    // Preset 1: Simple CRM Record Update -> Record-Triggered Flow ("do not need custom code or AI")
    fireEvent.click(
      screen.getByRole("button", { name: "Simple CRM Record Update" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Record-Triggered Flow");
    expect(screen.getByRole("status")).toHaveTextContent(
      /included in standard Salesforce platform licences/i,
    );

    // Preset 2: Multi-Stage Deal Approval -> Flow Approval Processes
    fireEvent.click(
      screen.getByRole("button", { name: "Multi-Stage Deal Approval" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("Flow Approval Processes");
    expect(screen.getByRole("status")).toHaveTextContent(
      /Work Inside Approval Steps/i,
    );

    // Switch maintainer to Admins Only on an atomic/Apex path -> maintainer alert fires
    fireEvent.click(
      screen.getByRole("button", { name: "Salesforce Admins Only" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Maintainer alert:/i);

    fireEvent.click(
      screen.getByRole("button", { name: "Copy Shareable Link" }),
    );
    await waitFor(() => {
      expect(trackSpy).toHaveBeenCalledWith("automation_selector_share", {
        pattern: "flow-approval",
      });
    });

    const cta = screen.getByRole("link", {
      name: /Walk Through This Architecture/i,
    });
    const decodedHref = decodeURIComponent(cta.getAttribute("href") ?? "");
    expect(decodedHref).toContain("/contact?service=Salesforce Platform Strategy");
    expect(decodedHref).toContain("Flow Approval Processes");

    fireEvent.click(cta);
    expect(trackSpy).toHaveBeenCalledWith(
      "automation_selector_contact_click",
      { pattern: "flow-approval" },
    );
  });

  it("hydrates versioned ?v=2 share links via useSyncExternalStore and ignores legacy unversioned links", () => {
    const validQs = encodeSelectorParams(SELECTOR_PRESETS[2].answers);
    window.history.replaceState(
      null,
      "",
      `/tools/automation-selector?${validQs}`,
    );

    const { unmount } = render(<AutomationSelector />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "AI-Assisted (AI Proposes, Deterministic Code Commits)",
    );
    expect(screen.getByRole("status")).toHaveTextContent(/Agentforce/i);
    unmount();

    // Legacy ?u=1&v=high link must degrade to empty 0/8 state
    window.history.replaceState(
      null,
      "",
      "/tools/automation-selector?u=1&d=1&v=high&i=multi&h=hitl",
    );
    render(<AutomationSelector />);
    expect(screen.getByRole("status")).toHaveTextContent("0 / 8 answered");
  });
});
