"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import type { LessonOutlineItem } from "@/lib/lesson-outline";

export interface LessonOutlineProps {
  items: LessonOutlineItem[];
  variant: "rail" | "mobile";
  title?: string;
  ariaLabel?: string;
  courseHref?: string;
  courseName?: string;
  hasAudio?: boolean;
  progress?: {
    lessonNumber: number;
    totalLessons: number;
    completedCount?: number | null;
  };
  keyboardHint?: boolean;
}

/**
 * Determine which outline heading is currently active based on each heading's
 * viewport `top` coordinate relative to the sticky header/audio activation line.
 */
export function computeActiveHeadingId(
  headings: ReadonlyArray<{ id: string; top: number }>,
  activationOffset: number,
  atPageBottom: boolean,
): string | null {
  if (headings.length === 0) return null;
  if (atPageBottom) {
    return headings[headings.length - 1]!.id;
  }

  let active = headings[0]!.id;
  for (const heading of headings) {
    if (heading.top <= activationOffset) {
      active = heading.id;
    } else {
      break;
    }
  }
  return active;
}

export default function LessonOutline({
  items,
  variant,
  title = "On this lesson",
  ariaLabel = "Lesson outline",
  courseHref,
  courseName,
  hasAudio = false,
  progress,
  keyboardHint = false,
}: LessonOutlineProps) {
  const [activeId, setActiveId] = useState<string | null>(items[0]?.id ?? null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (items.length === 0) return;

    const activationOffset = hasAudio ? 256 : 120;
    let frameId: number | null = null;
    let scheduled = false;

    const updateActive = () => {
      scheduled = false;
      frameId = null;
      const measured: Array<{ id: string; top: number }> = [];
      for (const item of items) {
        const el = document.getElementById(item.id);
        if (!el) continue;
        measured.push({
          id: item.id,
          top: el.getBoundingClientRect().top,
        });
      }
      if (measured.length === 0) return;

      const docEl = document.documentElement;
      const canScroll = docEl.scrollHeight > window.innerHeight + 40;
      const atPageBottom =
        canScroll &&
        window.innerHeight + window.scrollY >= docEl.scrollHeight - 24;

      const nextActive = computeActiveHeadingId(
        measured,
        activationOffset,
        atPageBottom,
      );
      if (nextActive) {
        setActiveId((prev) => (prev === nextActive ? prev : nextActive));
      }
    };

    const scheduleUpdate = () => {
      if (scheduled) return;
      scheduled = true;
      frameId = window.requestAnimationFrame(updateActive);
    };

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    return () => {
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [items, hasAudio]);

  if (items.length === 0) {
    return null;
  }

  function handleSelect(e: MouseEvent<HTMLAnchorElement>, id: string) {
    setActiveId(id);
    if (variant === "mobile") {
      setOpen(false);
    }

    const target = document.getElementById(id);
    if (!target) return;

    e.preventDefault();
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (typeof target.scrollIntoView === "function") {
      target.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
    window.history.replaceState(null, "", `#${id}`);
  }

  function handleBackToTop() {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  if (variant === "mobile") {
    return (
      <div className="max-w-[720px] mx-auto px-6 mb-6 xl:hidden print:hidden">
        <div className="rounded-xl border border-[var(--border-default)] bg-[var(--surface-card)] shadow-sm overflow-hidden">
          <button
            type="button"
            aria-expanded={open}
            aria-controls="mobile-lesson-outline"
            onClick={() => setOpen((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-card-soft)] transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 text-[var(--accent)]"
                aria-hidden="true"
              >
                <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
              </svg>
              <span>{title}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="font-mono text-[11px] font-medium text-[var(--ink-muted)]">
                {items.length} {items.length === 1 ? "section" : "sections"}
              </span>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-200 ${
                  open ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </span>
          </button>

          {open ? (
            <nav
              id="mobile-lesson-outline"
              aria-label={ariaLabel}
              className="border-t border-[var(--border-default)] px-4 py-3"
            >
              <ul className="space-y-1">
                {items.map((item) => {
                  const isActive = activeId === item.id;
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={(e) => handleSelect(e, item.id)}
                        aria-current={isActive ? "location" : undefined}
                        className={`block py-1 text-[13px] leading-snug no-underline transition-colors ${
                          item.level === 3 ? "pl-4 text-[12px]" : ""
                        } ${
                          isActive
                            ? "bg-[var(--accent)]/10 text-[var(--accent)] font-semibold rounded-md px-2"
                            : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                        }`}
                      >
                        {item.text}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>
          ) : null}
        </div>
      </div>
    );
  }

  const hasValidProgress =
    Boolean(progress) && (progress?.totalLessons ?? 0) > 0;
  const isCompletedProgress =
    hasValidProgress && typeof progress?.completedCount === "number";
  const progressNumerator = hasValidProgress
    ? Math.min(
        Math.max(
          isCompletedProgress
            ? (progress!.completedCount as number)
            : progress!.lessonNumber,
          0,
        ),
        progress!.totalLessons,
      )
    : 0;
  const progressPercent = hasValidProgress
    ? Math.round((progressNumerator / progress!.totalLessons) * 100)
    : 0;

  return (
    <aside
      aria-label={ariaLabel}
      className={`hidden xl:block print:hidden self-start sticky overflow-y-auto pr-2 ${
        hasAudio
          ? "top-[224px] max-h-[calc(100vh-15.5rem)]"
          : "top-24 max-h-[calc(100vh-7.5rem)]"
      }`}
    >
      {hasValidProgress && progress ? (
        <div className="mb-4 pb-4 border-b border-[var(--border-default)]">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="font-mono text-[11px] font-semibold text-[var(--ink-primary)]">
              Lesson {progress.lessonNumber} of {progress.totalLessons}
            </span>
            <span className="font-mono text-[11px] font-bold text-[var(--accent)]">
              {progressPercent}%
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={
              isCompletedProgress
                ? "Course completion progress"
                : "Course lesson progress"
            }
            className="h-1.5 w-full rounded-full bg-[var(--border-default)] overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          {isCompletedProgress ? (
            <p className="text-[11px] text-[var(--ink-muted)] mt-1.5 mb-0">
              {progress.completedCount} of {progress.totalLessons} completed
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-3">
        {title}
      </div>
      <ul className="border-l border-[var(--border-default)] space-y-0.5">
        {items.map((item) => {
          const isActive = activeId === item.id;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                onClick={(e) => handleSelect(e, item.id)}
                aria-current={isActive ? "location" : undefined}
                className={`block py-1.5 leading-snug no-underline transition-colors ${
                  item.level === 3 ? "pl-6 pr-2 text-[12px]" : "pl-3 pr-2 text-[13px]"
                } ${
                  isActive
                    ? "border-l-2 border-[var(--accent)] -ml-px bg-[var(--accent)]/10 text-[var(--accent)] font-semibold rounded-r-md"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {item.text}
              </a>
            </li>
          );
        })}
      </ul>

      <div className="mt-4 pt-4 border-t border-[var(--border-default)] flex flex-col gap-2">
        {courseHref && courseName ? (
          <Link
            href={courseHref}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--accent)] transition-colors no-underline"
          >
            <span aria-hidden="true">&larr;</span>
            <span>Back to {courseName}</span>
          </Link>
        ) : null}
        <button
          type="button"
          onClick={handleBackToTop}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--accent)] transition-colors cursor-pointer text-left"
        >
          <span aria-hidden="true">&uarr;</span>
          <span>Back to top</span>
        </button>
        {keyboardHint ? (
          <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[var(--ink-faint)]">
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[var(--border-default)] bg-[var(--surface-card-soft)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                [
              </kbd>
              <kbd className="rounded border border-[var(--border-default)] bg-[var(--surface-card-soft)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                ]
              </kbd>
              <span>prev / next</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="rounded border border-[var(--border-default)] bg-[var(--surface-card-soft)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                /
              </kbd>
              <span>search</span>
            </span>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
