"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  getBookmarksSnapshot,
  getServerBookmarksSnapshot,
  hydrateBookmarksFromServer,
  removeBookmark,
  subscribeBookmarks,
} from "@/lib/bookmarks";

export default function SavedReadingList() {
  const items = useSyncExternalStore(
    subscribeBookmarks,
    getBookmarksSnapshot,
    getServerBookmarksSnapshot,
  );

  useEffect(() => {
    void hydrateBookmarksFromServer();
  }, []);

  if (items.length === 0) {
    return (
      <p className="text-sm text-[var(--ink-muted)]">
        No saved Field Notes or Atlas lessons yet. Click <strong>Save</strong> on any article or lesson to build a reading queue synced across devices when signed in.
      </p>
    );
  }

  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] px-4 py-3"
        >
          <div className="min-w-0">
            <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--accent)]">
              {item.kind === "lesson" ? "Atlas Lesson" : "Field Note"}
            </span>
            <Link
              href={item.href}
              className="mt-0.5 block truncate text-sm font-semibold text-[var(--ink-primary)] hover:text-[var(--accent)] no-underline"
            >
              {item.title}
            </Link>
          </div>
          <button
            type="button"
            onClick={() => removeBookmark(item.id)}
            aria-label={`Remove saved item: ${item.title}`}
            className="flex-shrink-0 rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer transition-colors"
          >
            Remove
          </button>
        </li>
      ))}
    </ul>
  );
}
