"use client";

import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
} from "react";

type HeadingAnchorProps = ComponentPropsWithoutRef<"h2"> & {
  as: "h2" | "h3";
};

export default function HeadingAnchor({
  as,
  id,
  className,
  children,
  ...rest
}: HeadingAnchorProps) {
  const Tag = as;
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!id || id === "footnote-label") {
    return (
      <Tag id={id} className={className} {...rest}>
        {children}
      </Tag>
    );
  }

  async function handleCopy() {
    const hash = `#${id}`;
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    window.history.replaceState(null, "", hash);

    try {
      await navigator.clipboard?.writeText(url);
    } catch {
      // Clipboard may be unavailable in restricted contexts; URL hash is still updated.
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
    <Tag
      id={id}
      className={className ? `${className} group/heading` : "group/heading"}
      {...rest}
    >
      {children}
      <button
        type="button"
        onClick={handleCopy}
        aria-label={copied ? "Section link copied" : "Copy link to section"}
        title={copied ? "Copied!" : "Copy link to section"}
        className={`ml-2 inline-flex items-center align-middle transition-opacity duration-150 cursor-pointer print:hidden focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] rounded ${
          copied
            ? "opacity-100 text-[var(--signal-done)]"
            : "opacity-40 sm:opacity-0 sm:group-hover/heading:opacity-100 text-[var(--ink-faint)] hover:text-[var(--accent)]"
        }`}
      >
        {copied ? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            <path d="M20 6L9 17l-5-5" />
          </svg>
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            <line x1="4" y1="9" x2="20" y2="9" />
            <line x1="4" y1="15" x2="20" y2="15" />
            <line x1="10" y1="3" x2="8" y2="21" />
            <line x1="16" y1="3" x2="14" y2="21" />
          </svg>
        )}
      </button>
    </Tag>
  );
}

export function HeadingH2(props: ComponentPropsWithoutRef<"h2">) {
  return <HeadingAnchor as="h2" {...props} />;
}

export function HeadingH3(props: ComponentPropsWithoutRef<"h3">) {
  return <HeadingAnchor as="h3" {...props} />;
}
