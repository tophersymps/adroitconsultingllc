"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  getBookmarksSnapshot,
  getServerBookmarksSnapshot,
  hydrateBookmarksFromServer,
  removeBookmark,
  subscribeBookmarks,
} from "@/lib/bookmarks";

type KindFilter = "all" | "post" | "lesson";

export default function SavedReadingList() {
  const items = useSyncExternalStore(
    subscribeBookmarks,
    getBookmarksSnapshot,
    getServerBookmarksSnapshot,
  );
  const [filter, setFilter] = useState<KindFilter>("all");

  useEffect(() => {
    void hydrateBookmarksFromServer();
  }, []);

  if (items.length === 0) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-[var(--ink-muted)]">
          No saved Field Notes or Atlas lessons yet. Click <strong>Save</strong> on any article or lesson to build a reading queue synced across devices when signed in.
        </p>
        <div className="flex flex-wrap gap-3 text-xs font-semibold">
          <Link href="/field-notes" className="text-[var(--accent)] hover:underline no-underline">
            Browse Field Notes &rarr;
          </Link>
          <Link href="/atlas" className="text-[var(--ink-primary)] hover:underline no-underline">
            Explore The Atlas &rarr;
          </Link>
        </div>
      </div>
    );
  }

  const postCount = items.filter((i) => i.kind === "post").length;
  const lessonCount = items.filter((i) => i.kind === "lesson").length;
  const visible =
    filter === "all" ? items : items.filter((i) => i.kind === filter);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Filter saved bookmarks"
          className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border-default)] bg-[var(--surface-page)] p-1 text-xs font-semibold"
        >
          {(
            [
              { value: "all", label: `All (${items.length})` },
              { value: "post", label: `Field Notes (${postCount})` },
              { value: "lesson", label: `Atlas Lessons (${lessonCount})` },
            ] as const
          ).map((tab) => {
            const active = filter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(tab.value)}
                className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--surface-inverse)] text-[var(--ink-on-inverse)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <Link
          href="/field-notes?read=saved"
          className="text-xs font-semibold text-[var(--accent)] hover:underline no-underline"
        >
          Open Saved on Field Notes &rarr;
        </Link>
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-[var(--ink-muted)]">
          No {filter === "post" ? "Field Notes" : "Atlas lessons"} saved in this filter yet.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {visible.map((item) => (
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
      )}
    </div>
  );
}
