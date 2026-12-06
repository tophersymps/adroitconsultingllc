"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { EMPTY_SEARCH_RESULTS, searchDocs } from "@/lib/search";
import { trackSearch } from "@/lib/analytics";
import type {
  SearchDoc,
  SearchIndexResponse,
  SearchResults,
} from "@/shared/contracts-search";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Shortest trimmed query that counts as a real search (not a stray letter). */
const SEARCH_TRACK_MIN_LENGTH = 2;

/** Typing settle before a query is reported, so keystrokes are not events. */
const SEARCH_TRACK_SETTLE_MS = 800;

/* ------------------------------------------------------------------ */
/*  Search-index transport (ADR-220)                                   */
/* ------------------------------------------------------------------ */

/**
 * Module-scoped cache: the index is fetched ONCE per page load, on the first
 * open, and reused by every later open until the TTL expires. Never fetched
 * per keystroke (that was option E in the ADR) and never shipped as a prop.
 */
let docsCache: { docs: SearchDoc[]; at: number } | null = null;
const DOCS_TTL_MS = 5 * 60 * 1000; // matches the route's `revalidate = 300`

/** Test hook only — the cache is module-scoped so a second open is free. */
export function resetSearchDocsCacheForTests(): void {
  docsCache = null;
}

async function fetchSearchDocs(signal: AbortSignal): Promise<SearchDoc[]> {
  const res = await fetch("/api/search", { signal });
  if (!res.ok) throw new Error(`search index unavailable (${res.status})`);
  const body = (await res.json()) as Partial<SearchIndexResponse>;
  return Array.isArray(body?.docs) ? body.docs : [];
}

/** The cache entry while it is still fresh, else null (refetch). */
function freshCachedDocs(): SearchDoc[] | null {
  if (!docsCache) return null;
  return Date.now() - docsCache.at < DOCS_TTL_MS ? docsCache.docs : null;
}

type LoadState = "idle" | "loading" | "ready" | "error";

/**
 * B-21 — Client-side site search overlay. Self-contained: renders its own
 * trigger button (a search icon) and, when opened, a full-screen overlay with
 * a live input whose results are grouped by post / series / lesson.
 *
 * ADR-220: the client holds NO learn data. It lazily fetches the already
 * guest-filtered, body-free document index from `GET /api/search` on first open
 * and matches locally with `searchDocs` (no network per keystroke).
 *
 * A11y (t_754b2240 / B-21 fixes):
 *  - Focus trap: Tab/Shift+Tab wrap between first & last focusable element
 *    inside the dialog; a `focusin` guard pulls focus back in if it ever
 *    leaks behind the modal (WCAG 2.4.3).
 *  - Focus restoration: on every close path (Escape, backdrop, result click)
 *    focus returns to the trigger button (WCAG 2.4.3).
 *  - Results region is `role="status"` + `aria-live="polite"` with an
 *    sr-only status line, so result count / no-results / LOADING / FAILURE are
 *    announced (WCAG 4.1.3). On failure the overlay stays usable — the input
 *    and the message remain — never a blank panel.
 */
export interface SearchOverlayProps {
  enableGlobalShortcut?: boolean;
}

export default function SearchOverlay({
  enableGlobalShortcut = true,
}: SearchOverlayProps = {}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // Seeded from the module cache so a remount within the TTL never refetches.
  const [docs, setDocs] = useState<SearchDoc[] | null>(freshCachedDocs);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const hasOpenedRef = useRef(false);
  /** Terms already reported this mount, so refining/reopening never double counts. */
  const searchedTermsRef = useRef<Set<string>>(new Set());
  const router = useRouter();

  // Lazy load on first open. Only async callbacks set state (never the effect
  // body — `react-hooks/set-state-in-effect`), and an AbortController cancels
  // an in-flight fetch when the overlay closes or unmounts. A second open finds
  // `docs` already set (or the module cache fresh) and makes no request.
  useEffect(() => {
    if (!open || docs) return;
    const controller = new AbortController();
    fetchSearchDocs(controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return;
        docsCache = { docs: next, at: Date.now() };
        setDocs(next);
        setFailed(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFailed(true);
      });
    return () => controller.abort();
  }, [open, docs]);

  // Derived, never stored: loading = open with no index yet, error = last
  // attempt failed (a reopen retries).
  const loadState: LoadState = docs
    ? "ready"
    : failed
      ? "error"
      : open
        ? "loading"
        : "idle";

  const results: SearchResults = useMemo(
    () =>
      query.trim() && docs ? searchDocs(docs, query) : EMPTY_SEARCH_RESULTS,
    [query, docs],
  );

  // One `search` event per distinct settled query. GA4's built-in site search
  // reads the query from the URL and this overlay never writes one, so the
  // event is emitted here. The 800 ms settle keeps typing from emitting per
  // keystroke, and the ref dedupes so refining and returning to a term, or
  // reopening the overlay, does not double count.
  useEffect(() => {
    const term = query.trim();
    if (term.length < SEARCH_TRACK_MIN_LENGTH || loadState !== "ready") return;
    if (searchedTermsRef.current.has(term)) return;

    const timer = setTimeout(() => {
      if (searchedTermsRef.current.has(term)) return;
      searchedTermsRef.current.add(term);
      trackSearch({ searchTerm: term, resultCount: results.total });
    }, SEARCH_TRACK_SETTLE_MS);

    return () => clearTimeout(timer);
  }, [query, loadState, results.total]);

  // Auto-focus the input when the overlay opens; keep body scroll locked.
  useEffect(() => {
    if (open) {
      hasOpenedRef.current = true;
      inputRef.current?.focus();
      // keep body scroll locked while the overlay is up
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [open]);

  // Global shortcut: press `/` (outside text inputs) or `Cmd/Ctrl+K` to open search.
  useEffect(() => {
    if (!enableGlobalShortcut || open) return;
    function onGlobalKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;

      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
        return;
      }

      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target;
      if (target instanceof HTMLElement) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable ||
          target.closest('[contenteditable="true"], [role="textbox"]')
        ) {
          return;
        }
      }
      e.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => window.removeEventListener("keydown", onGlobalKeyDown);
  }, [enableGlobalShortcut, open]);

  // Close on Escape; restore focus to the trigger once the dialog unmounts.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Focus restoration: after the dialog closes (open → false), return focus
  // to the search trigger. Guarded by hasOpenedRef so the initial mount
  // (open=false) does not steal page focus to the search button.
  useEffect(() => {
    if (!open && hasOpenedRef.current) {
      triggerRef.current?.focus();
    }
  }, [open]);

  // Belt-and-braces focus guard: if focus somehow lands outside the dialog
  // while it is open (e.g. programmatic moves), yank it back into the input.
  useEffect(() => {
    if (!open) return;
    function onFocusIn(e: FocusEvent) {
      if (!dialogRef.current?.contains(e.target as Node)) {
        inputRef.current?.focus();
      }
    }
    document.addEventListener("focusin", onFocusIn);
    return () => document.removeEventListener("focusin", onFocusIn);
  }, [open]);

  // Focus trap: wrap Tab/Shift+Tab between the first and last focusable
  // element inside the dialog so keyboard focus never escapes behind it.
  function onDialogKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const focusables = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    const isInside = dialogRef.current.contains(active);
    if (e.shiftKey) {
      if (active === first || !isInside) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !isInside) {
      e.preventDefault();
      first.focus();
    }
  }

  function go(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  const empty = results.total === 0 && query.trim().length > 0;

  // Announce load state + result status to screen readers.
  const liveStatus =
    loadState === "loading"
      ? "Loading search…"
      : loadState === "error"
        ? "Search is unavailable — try again"
        : query.trim().length === 0
          ? ""
          : results.total > 0
            ? `${results.total} result${results.total === 1 ? "" : "s"} for ${query}`
            : `No results for ${query}`;

  const dialogContent = open ? (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Site search"
      onKeyDown={onDialogKeyDown}
      className="fixed inset-0 z-[80] bg-navy/50 dark:bg-black/60 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-[560px] bg-[var(--surface-card)] rounded-xl shadow-2xl ring-1 ring-[var(--border-default)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Input row */}
        <div className="flex items-center gap-3 px-4 border-b border-[var(--border-default)]">
          <svg
            aria-hidden
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-[var(--ink-faint)] shrink-0"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search posts, series & lessons…"
            aria-label="Search query"
            className="flex-1 h-[52px] bg-transparent border-none text-[15px] text-[var(--ink-primary)] placeholder:text-[var(--ink-faint)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)] rounded-md"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="bg-none border-none cursor-pointer text-[var(--ink-faint)] hover:text-[var(--ink-primary)] text-sm shrink-0"
              aria-label="Clear search"
            >
              &times;
            </button>
          )}
        </div>

        {/* Results — live region announces load state, count and no-results */}
        <div
          role="status"
          aria-live="polite"
          className="max-h-[52vh] overflow-y-auto p-2"
        >
          <span className="sr-only">{liveStatus}</span>

          {loadState === "loading" && (
            <p className="px-3 py-6 text-center text-sm text-[var(--ink-muted)]">
              Loading search…
            </p>
          )}

          {loadState === "error" && (
            <p className="px-3 py-6 text-center text-sm text-[var(--ink-muted)]">
              Search is unavailable — try again.
            </p>
          )}

          {loadState === "ready" && !query.trim() && (
            <p className="px-3 py-6 text-center text-sm text-[var(--ink-muted)]">
              Type to search across posts, series and lessons.
            </p>
          )}

          {loadState === "ready" && empty && (
            <p className="px-3 py-6 text-center text-sm text-[var(--ink-muted)]">
              No results for “{query}”.
            </p>
          )}

          {results.total > 0 && (
            <div className="flex flex-col gap-1">
              {(["posts", "series", "lessons"] as const).map((key) =>
                results[key].length > 0 ? (
                  <div key={key}>
                    <div className="px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--ink-faint)]">
                      {results[key][0].group}
                    </div>
                    {results[key].map((hit) => (
                      <button
                        key={`${key}-${hit.href}`}
                        type="button"
                        onClick={() => go(hit.href)}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--surface-sunken)] transition-colors duration-100 cursor-pointer bg-none border-none"
                      >
                        <span className="block text-[14px] font-semibold text-[var(--ink-primary)] truncate">
                          {hit.title}
                        </span>
                        <span className="block text-[12px] text-[var(--ink-muted)] truncate mt-0.5">
                          {hit.snippet}
                        </span>
                        {hit.meta && (
                          <span className="block font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--ink-faint)] mt-1">
                            {hit.meta}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                ) : null,
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search site"
        title="Search site (/ or Ctrl+K)"
        aria-haspopup="dialog"
        className="bg-none border-none cursor-pointer p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition-colors duration-150"
      >
        <svg
          aria-hidden
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="11" cy="11" r="7" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
      </button>

      {dialogContent && typeof document !== "undefined"
        ? createPortal(dialogContent, document.body)
        : null}
    </>
  );
}
