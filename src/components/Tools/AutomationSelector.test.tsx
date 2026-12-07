import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import * as analytics from "@/lib/analytics";
import { SCOPE_NOTICE_LINE, SELECTOR_PRESETS, encodeSelectorParams } from "@/lib/automation-selector";
import AutomationSelector from "./AutomationSelector";

const QUESTION_LABELS = [
  /What kind of input triggers this workflow/i,
  /If one record in this batch fails/i,
  /How many records execute in a single run or batch/i,
  /How does this process interact outside Salesforce/i,
  /Does the workflow pause for formal human sign-off/i,
  /Does your Salesforce org already carry an Agentforce/i,
  /Who owns maintenance after launch/i,
  /What automation already exists on the primary target object/i,
];

function recommendationCard(): HTMLElement {
  return screen.getByRole("complementary", { name: "Recommendation" });
}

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

  it("starts empty, gates the recommendation behind all eight answers, and announces progress in a small live region", () => {
    render(<AutomationSelector />);

    // No answer is pre-selected.
    const checkedRadios = screen
      .getAllByRole("radio")
      .filter((input) => (input as HTMLInputElement).checked);
    expect(checkedRadios).toHaveLength(0);

    // The live region carries only progress, never the card.
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("0 of 8 answered, 8 remaining.");
    expect(status).not.toHaveTextContent(SCOPE_NOTICE_LINE);

    // 0/8 gate: no recommendation before all eight answers exist.
    expect(
      screen.getByRole("heading", {
        name: /Answer all eight constraints/i,
      }),
    ).toBeInTheDocument();
    expect(
      within(recommendationCard()).queryByText(/^First-Pass Pattern$/),
    ).toBeNull();
    expect(recommendationCard()).toHaveTextContent(SCOPE_NOTICE_LINE);
    expect(recommendationCard()).toHaveTextContent("0 / 8 answered");

    // Contact CTA reports unanswered fields instead of inventing defaults.
    const incompleteCta = screen.getByRole("link", {
      name: /Ask About Your Stack Directly/i,
    });
    expect(decodeURIComponent(incompleteCta.getAttribute("href") ?? "")).toContain(
      "modality=unanswered",
    );

    // Answering one question updates the progress announcement.
    fireEvent.click(screen.getByRole("radio", { name: "Structured CRM / API Fields" }));
    expect(screen.getByRole("status")).toHaveTextContent("1 of 8 answered, 7 remaining.");
  });

  it("exposes eight labelled radiogroups with native radios and no aria-pressed leftovers", () => {
    const { container } = render(<AutomationSelector />);

    const groups = screen.getAllByRole("radiogroup");
    expect(groups).toHaveLength(8);
    for (const label of QUESTION_LABELS) {
      expect(screen.getByRole("radiogroup", { name: label })).toBeInTheDocument();
    }

    // Labelled by the question text, not the "01 · Input Modality" eyebrow.
    for (const group of groups) {
      const labelledBy = group.getAttribute("aria-labelledby");
      expect(group.hasAttribute("aria-labelledby")).toBe(true);
      const labelEl = container.querySelector(`#${labelledBy}`);
      expect(labelEl?.textContent ?? "").toMatch(/\?$/);
    }

    // Options are radios with aria-checked, and the toggle buttons are gone.
    expect(screen.getAllByRole("radio").length).toBe(24);
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    expect(container.querySelectorAll("[aria-pressed]")).toHaveLength(0);

    // Q2 wording is the plain-language commit question.
    const commitGroup = screen.getByRole("radiogroup", {
      name: /If one record in this batch fails/i,
    });
    expect(
      within(commitGroup).getByRole("radio", { name: "Whole batch rolls back (default)" }),
    ).toBeInTheDocument();
    expect(
      within(commitGroup).getByRole("radio", {
        name: "Good rows commit, failures retried",
      }),
    ).toBeInTheDocument();

    // The maintainer question declares itself a modifier input.
    expect(
      screen.getByRole("radiogroup", { name: /Who owns maintenance after launch/i }),
    ).toHaveAccessibleDescription(
      /shapes the guidance and the team handoff, not the routed pattern/i,
    );
    expect(screen.getByText(/07 · Maintainer Team \(modifier\)/)).toBeInTheDocument();
  });

  it("switches presets, exposes the approval layer and licensing caveats, and fires share/CTA analytics", async () => {
    const trackSpy = vi.spyOn(analytics, "trackEvent").mockImplementation(() => {});

    render(<AutomationSelector />);

    // Preset 1: Simple CRM Record Update -> Record-Triggered Flow.
    fireEvent.click(screen.getByRole("button", { name: "Simple CRM Record Update" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Recommendation ready: Record-Triggered Flow.",
    );
    const card = recommendationCard();
    expect(card).toHaveTextContent("Record-Triggered Flow");
    expect(card).toHaveTextContent(/included in Enterprise Edition and above/i);
    expect(card).toHaveTextContent(/New entry point/i);

    // Preset 2: Multi-Stage Deal Approval -> Flow Approval Processes with step work.
    fireEvent.click(screen.getByRole("button", { name: "Multi-Stage Deal Approval" }));
    const approvalCard = recommendationCard();
    expect(approvalCard).toHaveTextContent("Flow Approval Processes");
    expect(approvalCard).toHaveTextContent(/Work Inside Approval Steps/i);
    expect(approvalCard).toHaveTextContent(/Flow Approval Processes \(orchestration\)/i);
    expect(approvalCard).toHaveTextContent(/Approval layer: multi-stage/i);
    expect(screen.getByRole("status")).toHaveTextContent(
      /Recommendation ready: Flow Approval Processes/,
    );

    fireEvent.click(screen.getByRole("button", { name: "Copy Shareable Link" }));
    await vi.waitFor(() => {
      expect(trackSpy).toHaveBeenCalledWith("automation_selector_share", {
        pattern: "flow-approval",
      });
    });

    const cta = screen.getByRole("link", { name: /Walk Through This Architecture/i });
    const decodedHref = decodeURIComponent(cta.getAttribute("href") ?? "");
    expect(decodedHref).toContain("/contact?service=Salesforce Platform Strategy");
    expect(decodedHref).toContain("Flow Approval Processes");
    expect(decodedHref).toContain("Entry point:");

    fireEvent.click(cta);
    expect(trackSpy).toHaveBeenCalledWith("automation_selector_contact_click", {
      pattern: "flow-approval",
    });

    // Batch volume plus an admin-only team surfaces the maintainer alert.
    fireEvent.click(screen.getByRole("button", { name: "Nightly Bulk Data Run (10k+)" }));
    expect(recommendationCard()).toHaveTextContent("Apex Batch");
    expect(recommendationCard()).not.toHaveTextContent(/Maintainer alert:/i);
    fireEvent.click(screen.getByRole("radio", { name: "Salesforce Admins Only" }));
    expect(recommendationCard()).toHaveTextContent(/Maintainer alert:/i);
    expect(recommendationCard()).toHaveTextContent(/not one transaction/i);
  });

  it("loads answers from a versioned ?v=2 URL on first render and ignores legacy unversioned links", () => {
    const validQs = encodeSelectorParams(SELECTOR_PRESETS[2].answers);
    window.history.replaceState(
      null,
      "",
      `/tools/automation-selector?${validQs}`,
    );

    const { unmount } = render(<AutomationSelector />);
    expect(recommendationCard()).toHaveTextContent("AI-Assisted");
    expect(recommendationCard()).toHaveTextContent(/Agentforce/i);
    unmount();

    window.history.replaceState(
      null,
      "",
      "/tools/automation-selector?u=1&d=1&v=high&i=multi&h=hitl",
    );
    render(<AutomationSelector />);
    expect(screen.getByRole("status")).toHaveTextContent("0 of 8 answered, 8 remaining.");
  });

  it("renders the flow-scheduled card as one coherent card: Schedule-Triggered Flow, no Scheduled Path", () => {
    // Round 3.7: the evaluator copy has to reach the DOM, and the card has to say
    // one thing. Assert on the rendered card, not only on the evaluator, so a
    // component change that drops a field cannot hide a contradiction.
    const scheduledAnswers = {
      modality: "structured" as const,
      commitSemantics: "all-or-nothing" as const,
      runSize: "thousands" as const,
      external: "none" as const,
      humanDecision: "none" as const,
      aiEntitlement: "no" as const,
      maintainer: "developers" as const,
      density: "flows-only" as const,
    };
    window.history.replaceState(
      null,
      "",
      `/tools/automation-selector?${encodeSelectorParams(scheduledAnswers)}`,
    );

    render(<AutomationSelector />);
    const card = recommendationCard();
    const cardText = card.textContent ?? "";

    expect(card).toHaveTextContent("Schedule-Triggered Flow");
    expect(card).toHaveTextContent("No record-triggered entry point added");
    expect(card).toHaveTextContent(/Leave them alone: a cadence sweep belongs in a Schedule-Triggered Flow/i);
    expect(card).toHaveTextContent(
      /Existing record-triggered flows are left untouched; the sweep runs on its own schedule\./,
    );
    expect(card).toHaveTextContent("Schedule-Triggered Flow DML (no Apex in the commit path)");

    // The only place the retired mechanism may appear is the detail that denies it.
    const detail = cardText.match(/A Scheduled Path is only for work offset from a specific record event[^.]*\./)?.[0] ?? "";
    expect(detail).not.toBe("");
    const withoutDenial = cardText.replace(detail, "");
    expect(withoutDenial).not.toMatch(/Scheduled Path/i);
    expect(withoutDenial).not.toMatch(/Extend the existing flow/i);
    expect(withoutDenial).not.toMatch(/extended rather than duplicated/i);
    expect(withoutDenial).not.toMatch(/Record-triggered Flow DML/i);
  });

  it("restores the recommended pattern when Back or Forward changes the URL", () => {
    render(<AutomationSelector />);

    // A completed selection in the address bar.
    const firstQs = encodeSelectorParams(SELECTOR_PRESETS[0].answers);
    window.history.replaceState(null, "", `/tools/automation-selector?${firstQs}`);
    fireEvent.click(screen.getByRole("button", { name: "Simple CRM Record Update" }));
    expect(recommendationCard()).toHaveTextContent("Record-Triggered Flow");

    // Forward/Back lands on a different share URL: the URL has to win again.
    const secondQs = encodeSelectorParams(SELECTOR_PRESETS[1].answers);
    window.history.replaceState(null, "", `/tools/automation-selector?${secondQs}`);
    fireEvent.popState(window);

    expect(recommendationCard()).toHaveTextContent("Flow Approval Processes");
    expect(screen.getByRole("status")).toHaveTextContent(
      /Recommendation ready: Flow Approval Processes/,
    );

    // Navigating back to the first URL restores the first pattern.
    window.history.replaceState(null, "", `/tools/automation-selector?${firstQs}`);
    fireEvent.popState(window);
    expect(recommendationCard()).toHaveTextContent("Record-Triggered Flow");
  });
});
