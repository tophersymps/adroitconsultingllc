"use client";

import { useState } from "react";
import Link from "next/link";
import type { MissedQuestionItem } from "@/lib/missed-questions";

interface MissedDrillWidgetProps {
  series: string;
  seriesName: string;
  items: MissedQuestionItem[];
}

export default function MissedDrillWidget({
  series,
  seriesName,
  items,
}: MissedDrillWidgetProps) {
  const [index, setIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-8 text-center">
        <div className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-emerald-700 dark:text-emerald-400">
          Clean Slate
        </div>
        <h2 className="mt-2 text-xl font-bold text-[var(--ink-heading)]">
          No missed questions in {seriesName}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)] max-w-md mx-auto">
          You have not missed any graded questions in this course yet, or you have already corrected previous misses.
        </p>
        <Link
          href={`/atlas/${series}`}
          className="mt-5 inline-flex items-center justify-center rounded-lg bg-[var(--accent-band)] px-5 py-2.5 text-sm font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] no-underline transition-colors"
        >
          Back to {seriesName} &rarr;
        </Link>
      </div>
    );
  }

  if (finished) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-8 text-center"
      >
        <div className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent)]">
          Drill Complete
        </div>
        <h2 className="mt-2 text-2xl font-bold text-[var(--ink-heading)]">
          {correctCount} of {items.length} Answered Correctly
        </h2>
        <p className="mt-2 text-sm text-[var(--ink-muted)] max-w-md mx-auto">
          Retake the official Knowledge Checks or Lesson Quizzes inside the syllabus to lock in your score progression.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIndex(0);
              setSelectedOption(null);
              setCorrectCount(0);
              setFinished(false);
            }}
            className="rounded-lg border border-[var(--border-default)] bg-[var(--surface-card-soft)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-strong)] hover:border-[var(--accent)] cursor-pointer transition-colors"
          >
            Drill Again
          </button>
          <Link
            href={`/atlas/${series}`}
            className="rounded-lg bg-[var(--accent-band)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] no-underline transition-colors"
          >
            Return to Syllabus &rarr;
          </Link>
        </div>
      </div>
    );
  }

  const current = items[index]!;
  const answered = selectedOption !== null;
  const isRight = selectedOption === current.question.correct_answer_index;

  function choose(optionIndex: number) {
    if (answered) return;
    setSelectedOption(optionIndex);
    if (optionIndex === current.question.correct_answer_index) {
      setCorrectCount((c) => c + 1);
    }
  }

  function advance() {
    if (index + 1 >= items.length) {
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
      setSelectedOption(null);
    }
  }

  return (
    <div className="rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 sm:p-8 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
        <span className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent)]">
          Question {index + 1} of {items.length}
        </span>
        <span className="rounded bg-[var(--surface-sunken)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--ink-muted)]">
          From: {current.sourceLabel}
        </span>
      </div>

      <h2 className="mt-5 text-lg font-bold leading-snug text-[var(--ink-heading)] sm:text-xl">
        {current.question.question}
      </h2>

      <div className="mt-5 space-y-2.5">
        {current.question.options.map((opt, idx) => {
          const isChosen = selectedOption === idx;
          const isCorrectChoice = idx === current.question.correct_answer_index;
          let tone =
            "border-[var(--border-default)] bg-[var(--surface-card-soft)] text-[var(--ink-body)] hover:border-[var(--accent)]";
          if (answered) {
            if (isCorrectChoice) {
              tone =
                "border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200";
            } else if (isChosen) {
              tone =
                "border-red-600 bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-200";
            } else {
              tone =
                "border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-faint)] opacity-75";
            }
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => choose(idx)}
              disabled={answered}
              className={`w-full text-left rounded-xl border px-4 py-3 text-sm leading-relaxed transition-colors cursor-pointer disabled:cursor-default ${tone}`}
            >
              <span className="font-mono font-bold mr-2.5 text-xs">
                {String.fromCharCode(65 + idx)}.
              </span>
              {opt}
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-[var(--border-default)] bg-[var(--surface-card-soft)] p-4"
        >
          <div
            className={`font-mono text-xs font-bold uppercase tracking-[0.08em] ${
              isRight
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-[var(--accent)]"
            }`}
          >
            {isRight ? "Correct" : "Review Concept"}
          </div>
          {current.question.explanation && (
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-body)]">
              {current.question.explanation}
            </p>
          )}
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={advance}
              className="rounded-lg bg-[var(--accent-band)] px-4 py-2 text-sm font-semibold text-[var(--accent-band-on)] hover:bg-[var(--accent-band-hover)] cursor-pointer transition-colors"
            >
              {index + 1 >= items.length ? "Finish Drill" : "Next Question"} &rarr;
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
