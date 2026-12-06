"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Figure — renders inline article images (diagrams, screenshots) with a
 * caption, rounded corners, lazy loading, and a click-to-zoom lightbox modal.
 * MDX markdown images (`![caption](</diagrams/...>)`) map to this component via
 * the `img` override in the MDX renderer; markdown alt text becomes both the
 * accessible label and the visible caption.
 */
export default function Figure({
  src,
  alt = "",
  title,
  ...rest
}: React.ImgHTMLAttributes<HTMLImageElement>) {
  const caption = title ?? alt;
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        triggerRef.current?.focus();
      }
      return;
    }

    wasOpenRef.current = true;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const modal = open ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={caption ? `Expanded diagram: ${caption}` : "Expanded diagram"}
      onClick={() => setOpen(false)}
      className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-navy/85 dark:bg-black/85 backdrop-blur-sm p-4 sm:p-8 print:hidden"
    >
      <div
        className="relative w-full max-w-6xl max-h-[90vh] flex flex-col items-center rounded-2xl bg-[var(--surface-card)] p-3 sm:p-5 shadow-2xl ring-1 ring-[var(--border-default)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex w-full items-center justify-between gap-4 pb-3 border-b border-[var(--border-subtle)]">
          <p className="text-xs sm:text-sm font-medium text-[var(--ink-primary)] truncate">
            {caption || "Diagram Preview"}
          </p>
          <button
            ref={closeRef}
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close expanded diagram"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card-soft)] px-3 py-1.5 font-mono text-xs font-semibold text-[var(--ink-strong)] hover:bg-[var(--surface-sunken)] cursor-pointer transition-colors"
          >
            Close
            <span aria-hidden="true" className="text-[10px] opacity-70">
              ESC
            </span>
          </button>
        </div>

        <div className="mt-3 w-full overflow-auto flex items-center justify-center rounded-xl bg-white p-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- zoomed view intentionally shares native /public img asset */}
          <img
            src={src}
            alt={alt}
            className="max-h-[74vh] w-auto max-w-full object-contain block"
          />
        </div>
      </div>
    </div>
  ) : null;

  return (
    <figure className="my-8">
      <div className="group relative overflow-hidden rounded-2xl ring-1 ring-gray-200 dark:ring-[var(--border-default)] shadow-sm shadow-gray-200/50 dark:shadow-none bg-white">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label={caption ? `Expand diagram: ${caption}` : "Expand diagram"}
          className="relative block w-full text-left bg-transparent border-none p-0 cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)]"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- plain img needed for MDX-sourced /public assets */}
          <img
            src={src}
            alt={alt}
            loading="lazy"
            className="w-full h-auto block"
            {...rest}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-md bg-navy/80 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-white opacity-0 shadow-sm transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 print:hidden"
          >
            Expand
          </span>
        </button>
      </div>
      {caption && (
        <figcaption className="mt-2.5 text-center text-[13px] leading-relaxed text-gray-500 dark:text-[var(--ink-muted)]">
          {caption}
        </figcaption>
      )}
      {modal && typeof document !== "undefined"
        ? createPortal(modal, document.body)
        : null}
    </figure>
  );
}
