"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ContinueLearningItem } from "@/shared/contracts-account";

interface ProgressSummaryPayload {
  readContent?: {
    blog?: string[];
    lesson?: string[];
  };
  completedLessons?: string[];
  quizStats?: Record<string, { bestScore: number; attempts: number }>;
}

export default function ProfileLearnerHub() {
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<ContinueLearningItem[]>([]);
  const [summary, setSummary] = useState<ProgressSummaryPayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [contRes, sumRes] = await Promise.all([
          fetch("/api/continue-learning", { cache: "no-store" }),
          fetch("/api/progress/summary", { cache: "no-store" }),
        ]);
        if (cancelled) return;

        if (contRes.ok) {
          const contJson = (await contRes.json().catch(() => null)) as {
            items?: ContinueLearningItem[];
          } | null;
          if (!cancelled && Array.isArray(contJson?.items)) {
            setItems(contJson.items);
          }
        }

        if (sumRes.ok) {
          const sumJson = (await sumRes.json().catch(() => null)) as ProgressSummaryPayload | null;
          if (!cancelled && sumJson) {
            setSummary(sumJson);
          }
        }
      } catch {
        // fail softly with empty state
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const blogReadCount = summary?.readContent?.blog?.length ?? 0;
  const lessonsCompleted = summary?.completedLessons?.length ?? 0;
  const quizScores = Object.values(summary?.quizStats ?? {})
    .map((q) => q.bestScore)
    .filter((n) => typeof n === "number" && Number.isFinite(n));
  const avgQuizScore =
    quizScores.length > 0
      ? `${Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length)}%`
      : "—";

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-3.5 text-center">
          <div className="font-mono text-xl font-extrabold text-[var(--ink-primary)]">
            {loading ? "…" : blogReadCount}
          </div>
          <div className="mt-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-faint)]">
            Field Notes Read
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-3.5 text-center">
          <div className="font-mono text-xl font-extrabold text-[var(--ink-primary)]">
            {loading ? "…" : lessonsCompleted}
          </div>
          <div className="mt-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-faint)]">
            Lessons Completed
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-3.5 text-center">
          <div className="font-mono text-xl font-extrabold text-[var(--ink-primary)]">
            {loading ? "…" : avgQuizScore}
          </div>
          <div className="mt-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-faint)]">
            Avg Best Quiz
          </div>
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-[var(--ink-muted)]">
          Loading active courses&hellip;
        </p>
      ) : items.length > 0 ? (
        <div className="space-y-3">
          <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-faint)]">
            Continue Where You Left Off
          </div>
          {items.map((item) => {
            const resumeHref = item.nextLessonSlug
              ? `/atlas/${item.seriesSlug}/${item.nextLessonSlug}`
              : `/atlas/${item.seriesSlug}`;
            const resumeLabel = item.nextLessonSlug
              ? "Resume"
              : "View course";

            return (
              <div
                key={item.seriesSlug}
                className="flex flex-col gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold text-[var(--ink-primary)]">
                      {item.seriesName}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[var(--ink-muted)]">
                      {item.completedCount}/{item.totalLessons} ({item.percent}%)
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-sunken)]">
                    <div
                      className="h-full rounded-full bg-[var(--accent)]"
                      style={{ width: `${Math.min(100, Math.max(0, item.percent))}%` }}
                    />
                  </div>
                  {item.nextLessonTitle ? (
                    <div className="mt-1.5 truncate text-xs text-[var(--ink-muted)]">
                      Next: {item.nextLessonTitle}
                    </div>
                  ) : null}
                </div>
                <Link
                  href={resumeHref}
                  className="inline-flex flex-shrink-0 items-center justify-center rounded-full bg-[var(--accent)] px-4 py-2 text-xs font-bold text-white hover:bg-[var(--accent-hover)] transition-colors no-underline"
                >
                  {resumeLabel} &rarr;
                </Link>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-4 text-xs text-[var(--ink-muted)] flex flex-wrap items-center justify-between gap-3">
          <span>
            No active Atlas courses in progress yet. Start a structured learning path anytime.
          </span>
          <Link
            href="/atlas"
            className="font-semibold text-[var(--accent)] hover:underline no-underline"
          >
            Explore The Atlas &rarr;
          </Link>
        </div>
      )}
    </div>
  );
}
