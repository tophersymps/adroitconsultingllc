"use client";

/**
 * HubSearch — the in-page search box for the Field Notes hub.
 *
 * It is a controlled input only: the hub island owns the debounce, the filter
 * and the `?q=` URL sync. Two keyboard rules are enforced here so the box can
 * never navigate or reload the page:
 *   - Enter is prevented (there is no surrounding form, but a browser or
 *     password manager injecting one must not submit).
 *   - Escape clears the query and keeps focus in the input.
 *
 * This is NOT the global header SearchOverlay (which searches posts, tools,
 * blueprints and lessons) — the hub search filters the post list only.
 */
import { useId } from "react";

interface HubSearchProps {
  /** Current raw input text. */
  value: string;
  /** Called with the raw input text on every keystroke. */
  onChange: (value: string) => void;
  /** Clear the query (clear button and Escape). */
  onClear: () => void;
}

export default function HubSearch({ value, onChange, onClear }: HubSearchProps) {
  const inputId = useId();

  return (
    <div className="relative w-full sm:w-[320px]">
      <label htmlFor={inputId} className="sr-only">
        Search field notes
      </label>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-[var(--ink-faint)]"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-4 w-4"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.3-4.3" />
        </svg>
      </span>
      <input
        id={inputId}
        type="text"
        role="searchbox"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
          } else if (e.key === "Escape") {
            e.preventDefault();
            onClear();
          }
        }}
        placeholder="Search posts by title or topic"
        aria-label="Search field notes"
        autoComplete="off"
        spellCheck={false}
        className="h-11 w-full rounded-full border border-gray-200 bg-white pl-10 pr-10 text-[13px] text-gray-900 placeholder:text-gray-400 transition-colors duration-150 focus:border-navy focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)] dark:border-[var(--border-default)] dark:bg-[var(--surface-card)] dark:text-[var(--ink-primary)] dark:placeholder:text-[var(--ink-faint)] dark:focus:border-[var(--border-strong)]"
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-gray-500 transition-colors duration-150 hover:bg-gray-100 hover:text-navy focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] dark:text-[var(--ink-muted)] dark:hover:bg-[var(--surface-card-soft)] dark:hover:text-[var(--ink-primary)]"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            className="h-3.5 w-3.5"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}
