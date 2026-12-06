"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export interface LessonKeyboardNavProps {
  prevHref?: string | null;
  nextHref?: string | null;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }
  if (target.isContentEditable) return true;
  return Boolean(target.closest('[contenteditable="true"], [role="textbox"]'));
}

/**
 * Keyboard navigation for Atlas lesson pages:
 *  - `[` navigates to the previous lesson
 *  - `]` navigates to the next lesson (or knowledge check)
 */
export default function LessonKeyboardNav({
  prevHref,
  nextHref,
}: LessonKeyboardNavProps) {
  const router = useRouter();

  useEffect(() => {
    if (!prevHref && !nextHref) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableTarget(e.target)) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      if (e.key === "[" && prevHref) {
        e.preventDefault();
        router.push(prevHref);
      } else if (e.key === "]" && nextHref) {
        e.preventDefault();
        router.push(nextHref);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [prevHref, nextHref, router]);

  return null;
}
