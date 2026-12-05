"use client";

import { useEffect, useState, type MouseEvent } from "react";
import Link from "next/link";
import type { LessonOutlineItem } from "@/lib/lesson-outline";

export interface LessonOutlineProps {
  items: LessonOutlineItem[];
  variant: "rail" | "mobile";
  courseHref?: string;
  courseName?: string;
  hasAudio?: boolean;
}

export default function LessonOutline({
  items,
  variant,
  courseHref,
  courseName,
  hasAudio = false,
}: LessonOutlineProps) {
  const [activeId, setActiveId] = useState<string | null>(items[0]?.id ?? null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (
      items.length === 0 ||
      typeof IntersectionObserver === "undefined"
    ) {
      return;
    }

    const headings = items
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => el !== null);
    if (headings.length === 0) return;

    const rootMargin = hasAudio ? "-240px 0px -65% 0px" : "-100px 0px -65% 0px";
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) =>
              a.boundingClientRect.top - b.boundingClientRect.top,
          );
        const topmost = visible[0]?.target.id;
        if (topmost) {
          setActiveId(topmost);
        }
      },
      { rootMargin, threshold: 0 },
    );

    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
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
              <span>On this lesson</span>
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
              aria-label="Lesson outline"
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
                            ? "text-[var(--accent)] font-semibold"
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

  return (
    <aside aria-label="Lesson outline" className="hidden xl:block print:hidden">
      <div
        className={`sticky overflow-y-auto pr-2 ${
          hasAudio
            ? "top-[224px] max-h-[calc(100vh-15.5rem)]"
            : "top-24 max-h-[calc(100vh-7.5rem)]"
        }`}
      >
        <div className="font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--ink-muted)] mb-3">
          On this lesson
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
                  className={`block py-1 leading-snug no-underline transition-colors ${
                    item.level === 3 ? "pl-6 text-[12px]" : "pl-3 text-[13px]"
                  } ${
                    isActive
                      ? "border-l-2 border-[var(--accent)] -ml-px text-[var(--accent)] font-semibold"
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
        </div>
      </div>
    </aside>
  );
}
