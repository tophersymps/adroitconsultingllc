import { describe, it, expect, vi, beforeEach } from "vitest";
import type { QuizData } from "@/lib/quiz";

const { mockResolve } = vi.hoisted(() => ({
  mockResolve: vi.fn(),
}));

vi.mock("@/lib/quiz", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/quiz")>();
  return {
    ...actual,
    resolveQuizByName: mockResolve,
  };
});

import { buildMissedQuestionDrill } from "./missed-questions";

describe("buildMissedQuestionDrill", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("extracts only currently incorrect questions belonging to the target series", () => {
    const sampleQuiz: QuizData = {
      quizName: "agentic-ai:check:1",
      title: "Check 1",
      questions: [
        {
          question: "Question Zero",
          options: ["A", "B"],
          correct_answer_index: 0,
          explanation: "Because A.",
        },
        {
          question: "Question One",
          options: ["C", "D"],
          correct_answer_index: 1,
          explanation: "Because D.",
        },
      ],
    };

    mockResolve.mockImplementation((name: string) =>
      name === "agentic-ai:check:1" ? sampleQuiz : null,
    );

    const items = buildMissedQuestionDrill("agentic-ai", [
      { quiz_name: "agentic-ai:check:1", question_index: 0, is_correct: false },
      { quiz_name: "agentic-ai:check:1", question_index: 1, is_correct: true },
      // Other series should be ignored
      { quiz_name: "ai-at-work:check:1", question_index: 0, is_correct: false },
    ]);

    expect(items).toHaveLength(1);
    expect(items[0]?.question.question).toBe("Question Zero");
    expect(items[0]?.sourceLabel).toBe("Check 1");
  });
});
