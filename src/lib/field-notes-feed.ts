/**
 * Field Notes hub feed derivations (UX pass part 3).
 *
 * Pure helpers behind the three-up featured rail, the "new since your last
 * visit" strip and the month dividers in the paginated grid. No React, no
 * localStorage — everything here is deterministic and unit-testable.
 *
 * Dates on a `BlogPost` are display strings like "August 5, 2026". `dateTime`
 * from `@/lib/sort` is the single date parser for listings: unparseable dates
 * return -Infinity and are excluded from "new since" comparisons and grouped
 * into an "unknown" bucket instead of silently landing in another month.
 */
import { dateTime, sortPosts } from "@/lib/sort";

/** One month section of the listing grid. */
export interface MonthGroup<T extends { date: string }> {
  /** Stable key, e.g. "2027-01" (or "unknown" for an unparseable date). */
  key: string;
  /** Display label, e.g. "January 2027". */
  label: string;
  /** Posts in the order they arrived (so both sort directions are preserved). */
  posts: T[];
}

const UNKNOWN_MONTH = { key: "unknown", label: "Date unknown" } as const;

/**
 * Month key + label for a post date. Parsed as local midnight, so the calendar
 * month is the same on the server prerender and in the browser regardless of
 * the timezone difference between the two.
 */
export function monthOf(date: string): { key: string; label: string } {
  const time = dateTime(date);
  if (!Number.isFinite(time)) return UNKNOWN_MONTH;
  const d = new Date(time);
  return {
    key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
    label: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
  };
}

/**
 * Split a page of posts into month groups, preserving the incoming order.
 * The grid is already sorted (newest or oldest) before grouping, so groups
 * simply run in that order; two runs of the same month are never merged
 * across a different month.
 */
export function groupPostsByMonth<T extends { date: string }>(
  posts: T[],
): MonthGroup<T>[] {
  const groups: MonthGroup<T>[] = [];
  for (const post of posts) {
    const { key, label } = monthOf(post.date);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.posts.push(post);
    else groups.push({ key, label, posts: [post] });
  }
  return groups;
}

/**
 * Posts published after the previous visit, newest first. A post dated
 * exactly at the stored timestamp is not "new" (a visit that happened at the
 * same moment already saw it). Posts with no parseable date never count.
 */
export function computeNewSinceVisit<T extends { date: string }>(
  posts: T[],
  lastVisit: number,
): T[] {
  if (!Number.isFinite(lastVisit)) return [];
  return sortPosts(posts, "newest").filter((post) => {
    const time = dateTime(post.date);
    return Number.isFinite(time) && time > lastVisit;
  });
}
