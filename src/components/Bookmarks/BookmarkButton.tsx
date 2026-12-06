"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  getBookmarksSnapshot,
  getServerBookmarksSnapshot,
  hydrateBookmarksFromServer,
  subscribeBookmarks,
  toggleBookmark,
  type BookmarkKind,
} from "@/lib/bookmarks";

interface BookmarkButtonProps {
  id: string;
  kind: BookmarkKind;
  compact?: boolean;
}

export default function BookmarkButton({
  id,
  kind,
  compact = false,
}: BookmarkButtonProps) {
  const items = useSyncExternalStore(
    subscribeBookmarks,
    getBookmarksSnapshot,
    getServerBookmarksSnapshot,
  );
  const saved = items.some((item) => item.id === id);

  useEffect(() => {
    void hydrateBookmarksFromServer();
  }, []);

  function handleToggle() {
    const href =
      typeof window !== "undefined" ? window.location.pathname : "/";
    const rawTitle =
      typeof document !== "undefined" ? document.title : id;
    const title = rawTitle.split(" | ")[0]?.trim() || id;
    toggleBookmark({ id, kind, href, title });
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={saved}
      aria-label={saved ? "Saved for review" : "Save for review"}
      className={`inline-flex items-center gap-1.5 rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer print:hidden ${
        compact ? "px-3 min-h-9" : "px-3.5 min-h-9"
      } ${
        saved
          ? "border border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent-on-tint)]"
          : "border border-gray-200 bg-white text-gray-600 hover:border-navy hover:text-navy dark:border-[var(--border-default)] dark:bg-[var(--surface-card)] dark:text-[var(--ink-muted)] dark:hover:text-[var(--ink-primary)]"
      }`}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 24 24"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
      </svg>
      <span>{saved ? "Saved" : "Save"}</span>
    </button>
  );
}
