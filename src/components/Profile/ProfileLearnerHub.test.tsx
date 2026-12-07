import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import ProfileLearnerHub from "./ProfileLearnerHub";

describe("ProfileLearnerHub", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders reading/lesson/quiz stats and Continue Where You Left Off resume links", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/continue-learning") {
          return new Response(
            JSON.stringify({
              items: [
                {
                  seriesSlug: "salesforce-architect",
                  seriesName: "Salesforce System Architect Primer",
                  gradient: "from-navy to-navy-light",
                  nextLessonSlug: "day-04-sharing",
                  nextLessonTitle: "Day 4: Sharing & Visibility",
                  totalLessons: 90,
                  completedCount: 3,
                  percent: 3,
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            readContent: { blog: ["blog/p1", "blog/p2"], lesson: [] },
            completedLessons: ["day-01", "day-02", "day-03"],
            quizStats: {
              "salesforce-architect": { bestScore: 88, attempts: 2 },
              "agentic-ai": { bestScore: 92, attempts: 1 },
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );

    render(<ProfileLearnerHub />);

    await waitFor(() => {
      expect(
        screen.getByText("Salesforce System Architect Primer"),
      ).toBeInTheDocument();
    });

    expect(screen.getByText("2")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("90%")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Resume/i })).toHaveAttribute(
      "href",
      "/atlas/salesforce-architect/day-04-sharing",
    );
  });

  it("renders helpful empty state when user has no active courses yet", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () =>
        new Response(JSON.stringify({ items: [] }), { status: 200 }),
      ),
    );

    render(<ProfileLearnerHub />);

    await waitFor(() => {
      expect(
        screen.getByText(/No active Atlas courses in progress yet/i),
      ).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: /Explore The Atlas/i })).toHaveAttribute(
      "href",
      "/atlas",
    );
  });

  it("falls back to the series route when nextLessonSlug and nextLessonTitle are null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/continue-learning") {
          return new Response(
            JSON.stringify({
              items: [
                {
                  seriesSlug: "agentic-ai",
                  seriesName: "Agentic AI Foundations",
                  gradient: "from-navy to-navy-light",
                  nextLessonSlug: null,
                  nextLessonTitle: null,
                  totalLessons: 90,
                  completedCount: 10,
                  percent: 11,
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({ readContent: { blog: [], lesson: [] }, completedLessons: [], quizStats: {} }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );

    render(<ProfileLearnerHub />);

    await waitFor(() => {
      expect(screen.getByText("Agentic AI Foundations")).toBeInTheDocument();
    });

    expect(screen.queryByText(/Next:/i)).toBeNull();
    expect(screen.getByRole("link", { name: /View course/i })).toHaveAttribute(
      "href",
      "/atlas/agentic-ai",
    );
  });
});
