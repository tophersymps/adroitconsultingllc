"use client";

import { useEffect, useSyncExternalStore } from "react";

type TextScale = "sm" | "md" | "lg";

interface ReaderPrefs {
  scale: TextScale;
  focus: boolean;
}

const STORAGE_KEY = "adroit:reader-prefs";
const CHANGE_EVENT = "adroit:reader-prefs-change";

const DEFAULT_PREFS: ReaderPrefs = { scale: "md", focus: false };

const SCALE_TO_CSS: Record<TextScale, string> = {
  sm: "0.94",
  md: "1",
  lg: "1.12",
};

let cachedRaw: string | null = null;
let cachedParsed: ReaderPrefs = DEFAULT_PREFS;

function parsePrefs(raw: string | null): ReaderPrefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const obj = JSON.parse(raw) as Partial<ReaderPrefs>;
    const scale: TextScale =
      obj.scale === "sm" || obj.scale === "lg" ? obj.scale : "md";
    const focus = Boolean(obj.focus);
    return { scale, focus };
  } catch {
    return DEFAULT_PREFS;
  }
}

function getClientSnapshot(): ReaderPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    cachedParsed = parsePrefs(raw);
    return cachedParsed;
  } catch {
    return DEFAULT_PREFS;
  }
}

function getServerSnapshot(): ReaderPrefs {
  return DEFAULT_PREFS;
}

function subscribe(callback: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function savePrefs(next: ReaderPrefs) {
  try {
    const serialized = JSON.stringify(next);
    cachedRaw = serialized;
    cachedParsed = next;
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    cachedParsed = next;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export default function ReaderControls() {
  const prefs = useSyncExternalStore(
    subscribe,
    getClientSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--reader-font-scale", SCALE_TO_CSS[prefs.scale]);
    if (prefs.focus) {
      root.setAttribute("data-reader-focus", "true");
    } else {
      root.removeAttribute("data-reader-focus");
    }
    return () => {
      root.style.removeProperty("--reader-font-scale");
      root.removeAttribute("data-reader-focus");
    };
  }, [prefs.scale, prefs.focus]);

  function stepScale(dir: -1 | 1) {
    const order: TextScale[] = ["sm", "md", "lg"];
    const idx = order.indexOf(prefs.scale);
    const nextIdx = Math.min(order.length - 1, Math.max(0, idx + dir));
    savePrefs({ ...prefs, scale: order[nextIdx] });
  }

  function toggleFocus() {
    savePrefs({ ...prefs, focus: !prefs.focus });
  }

  return (
    <div
      role="group"
      aria-label="Reader display controls"
      className="ml-auto flex flex-wrap items-center gap-1.5 print:hidden"
    >
      <button
        type="button"
        onClick={() => stepScale(-1)}
        disabled={prefs.scale === "sm"}
        aria-label="Decrease reading text size"
        title="Smaller text"
        className="min-h-[36px] min-w-[36px] rounded-full border border-gray-200 bg-white px-2.5 font-mono text-xs font-semibold text-gray-600 dark:border-[var(--border-default)] dark:bg-[var(--surface-card)] dark:text-[var(--ink-muted)] hover:border-navy hover:text-navy dark:hover:text-[var(--ink-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
      >
        A-
      </button>
      <button
        type="button"
        onClick={() => stepScale(1)}
        disabled={prefs.scale === "lg"}
        aria-label="Increase reading text size"
        title="Larger text"
        className="min-h-[36px] min-w-[36px] rounded-full border border-gray-200 bg-white px-2.5 font-mono text-xs font-semibold text-gray-600 dark:border-[var(--border-default)] dark:bg-[var(--surface-card)] dark:text-[var(--ink-muted)] hover:border-navy hover:text-navy dark:hover:text-[var(--ink-primary)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
      >
        A+
      </button>
      <button
        type="button"
        onClick={toggleFocus}
        aria-pressed={prefs.focus}
        title="Toggle focus mode (hide outline rails)"
        className={`min-h-[36px] rounded-full border px-3 font-mono text-xs font-semibold cursor-pointer transition-colors ${
          prefs.focus
            ? "border-navy bg-navy text-white dark:border-[var(--accent)] dark:bg-[var(--accent)] dark:text-white"
            : "border-gray-200 bg-white text-gray-600 dark:border-[var(--border-default)] dark:bg-[var(--surface-card)] dark:text-[var(--ink-muted)] hover:border-navy hover:text-navy dark:hover:text-[var(--ink-primary)]"
        }`}
      >
        Focus
      </button>
      <button
        type="button"
        onClick={() => window.print()}
        aria-label="Print article"
        title="Print or save PDF"
        className="min-h-[36px] rounded-full border border-gray-200 bg-white px-3 font-mono text-xs font-semibold text-gray-600 dark:border-[var(--border-default)] dark:bg-[var(--surface-card)] dark:text-[var(--ink-muted)] hover:border-navy hover:text-navy dark:hover:text-[var(--ink-primary)] cursor-pointer transition-colors"
      >
        Print
      </button>
    </div>
  );
}
