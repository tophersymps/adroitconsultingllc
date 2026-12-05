"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const SCROLL_THRESHOLD_PX = 320;
const COURSE_SUBPAGE_RE = /^\/atlas\/([^/]+)\/.+$/;
const RESERVED_COURSE_SUBPAGES = new Set([
  "check",
  "exam",
  "cram",
  "certificate",
  "preview",
]);

/**
 * Derive `/atlas/<series>` whenever the reader is on a course sub-page
 * (lesson, check, exam, cram, certificate, or preview), otherwise `null`.
 */
export function getCourseOverviewHref(pathname: string | null): string | null {
  if (!pathname) return null;
  const match = COURSE_SUBPAGE_RE.exec(pathname);
  return match ? `/atlas/${match[1]}` : null;
}

/**
 * True on `/atlas/<series>/<lesson>` pages where the desktop (`xl+`)
 * sticky right-pane outline already surfaces Back to course & Back to top.
 */
export function isLessonPagePath(pathname: string | null): boolean {
  if (!pathname) return false;
  const match = /^\/atlas\/([^/]+)\/([^/]+)$/.exec(pathname);
  return Boolean(match && !RESERVED_COURSE_SUBPAGES.has(match[2]!));
}

/**
 * True on `/field-notes/<slug>` article pages where the desktop (`xl+`)
 * sticky right-pane outline already surfaces Back to Field Notes & Back to top.
 */
export function isArticlePagePath(pathname: string | null): boolean {
  if (!pathname) return false;
  const match = /^\/field-notes\/([^/]+)$/.exec(pathname);
  return Boolean(match && match[1] !== "categories");
}

function shouldHideNav(pathname: string | null): boolean {
  if (!pathname) return true;
  return pathname.startsWith("/admin") || pathname.startsWith("/lab");
}

function subscribeScroll(callback: () => void) {
  window.addEventListener("scroll", callback, { passive: true });
  return () => window.removeEventListener("scroll", callback);
}

function getScrollVisibleSnapshot(): boolean {
  return window.scrollY > SCROLL_THRESHOLD_PX;
}

export default function FloatingNav() {
  const pathname = usePathname();
  const scrolled = useSyncExternalStore(
    subscribeScroll,
    getScrollVisibleSnapshot,
    () => false,
  );

  if (shouldHideNav(pathname)) {
    return null;
  }

  const visible = scrolled;
  const courseHref = getCourseOverviewHref(pathname);
  const hideOnDesktop =
    isLessonPagePath(pathname) || isArticlePagePath(pathname);

  function handleBackToTop() {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }

  return (
    <nav
      aria-label="Quick page navigation"
      aria-hidden={!visible}
      className={`fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 print:hidden ${
        hideOnDesktop ? "xl:hidden " : ""
      }transition-all duration-200 ${
        visible
          ? "opacity-100 translate-y-0"
          : "opacity-0 translate-y-2 pointer-events-none"
      }`}
    >
      <div className="inline-flex items-center rounded-full bg-[var(--surface-card)]/90 backdrop-blur-md border border-[var(--border-default)] shadow-lg overflow-hidden">
        {courseHref ? (
          <>
            <Link
              href={courseHref}
              aria-label="Back to course overview"
              title="Back to course overview"
              tabIndex={visible ? 0 : -1}
              className="inline-flex items-center gap-1.5 min-h-[40px] pl-3.5 pr-3 text-xs font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] hover:bg-[var(--surface-card-soft)] transition-colors no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              >
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              <span className="sm:hidden">Course</span>
              <span className="hidden sm:inline">Course overview</span>
            </Link>
            <span
              aria-hidden="true"
              className="h-5 w-px bg-[var(--border-default)]"
            />
          </>
        ) : null}

        <button
          type="button"
          onClick={handleBackToTop}
          aria-label="Back to top"
          title="Back to top"
          tabIndex={visible ? 0 : -1}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 text-xs font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] hover:bg-[var(--surface-card-soft)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-3.5 w-3.5 shrink-0"
            aria-hidden="true"
          >
            <path d="M12 19V5M5 12l7-7 7 7" />
          </svg>
          <span>Top</span>
        </button>
      </div>
    </nav>
  );
}
