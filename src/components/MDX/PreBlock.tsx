"use client";

import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
} from "react";

export default function PreBlock({
  className,
  children,
  ...rest
}: ComponentPropsWithoutRef<"pre">) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    const raw = preRef.current?.textContent ?? "";
    const text = raw.replace(/\n$/, "");

    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }

    setCopied(true);
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setCopied(false);
    }, 1800);
  }

  return (
    <div className="group/code relative my-6">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Code copied" : "Copy code block"}
        title={copied ? "Copied!" : "Copy code"}
        className={`absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-mono font-medium transition-opacity duration-150 cursor-pointer print:hidden focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
          copied
            ? "opacity-100 border-emerald-400/50 bg-emerald-950/85 text-emerald-200"
            : "opacity-75 sm:opacity-0 sm:group-hover/code:opacity-100 border-white/15 bg-navy/85 text-gray-200 hover:text-white hover:border-white/30"
        }`}
      >
        {copied ? (
          <>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3 w-3 shrink-0"
              aria-hidden="true"
            >
              <path d="M20 6L9 17l-5-5" />
            </svg>
            <span>Copied</span>
          </>
        ) : (
          <>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-3 w-3 shrink-0"
              aria-hidden="true"
            >
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            <span>Copy</span>
          </>
        )}
      </button>
      <pre
        ref={preRef}
        className={className ? `${className} !my-0` : "!my-0"}
        {...rest}
      >
        {children}
      </pre>
    </div>
  );
}
