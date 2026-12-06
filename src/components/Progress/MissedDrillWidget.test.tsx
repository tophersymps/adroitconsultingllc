import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import MissedDrillWidget from "./MissedDrillWidget";

describe("MissedDrillWidget", () => {
  it("steps through missed questions and summarizes completion", () => {
    render(
      <MissedDrillWidget
        series="agentic-ai"
        seriesName="Agentic AI"
        items={[
          {
            id: "agentic-ai:check:1::0",
            quizName: "agentic-ai:check:1",
            sourceLabel: "Check 1",
            questionIndex: 0,
            question: {
              question: "Which rule keeps prices deterministic?",
              options: ["LLM prompt", "Typed rule engine"],
              correct_answer_index: 1,
              explanation: "Code must calculate prices, not prompts.",
            },
          },
        ]}
      />,
    );

    expect(
      screen.getByText("Which rule keeps prices deterministic?"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Typed rule engine/i }));
    expect(screen.getByRole("status")).toHaveTextContent("Correct");
    expect(
      screen.getByText("Code must calculate prices, not prompts."),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Finish Drill/i }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "1 of 1 Answered Correctly",
    );
  });

  it("renders a clean empty state when no missed questions exist", () => {
    render(
      <MissedDrillWidget
        series="agentic-ai"
        seriesName="Agentic AI"
        items={[]}
      />,
    );
    expect(
      screen.getByText("No missed questions in Agentic AI"),
    ).toBeInTheDocument();
  });
});
