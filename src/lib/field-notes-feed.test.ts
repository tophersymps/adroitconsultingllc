/**
 * Pure feed helpers behind the Field Notes UX pass part 3: month grouping and
 * the "new since your last visit" computation.
 */
import { describe, it, expect } from "vitest";
import {
  computeNewSinceVisit,
  groupPostsByMonth,
  monthOf,
} from "./field-notes-feed";

const post = (slug: string, date: string) => ({ slug, date });

describe("monthOf", () => {
  it("keys and labels a month/year", () => {
    expect(monthOf("January 2, 2027")).toEqual({
      key: "2027-01",
      label: "January 2027",
    });
  });

  it("zero-pads the month so keys are unique and ordered", () => {
    expect(monthOf("September 5, 2026").key).toBe("2026-09");
    expect(monthOf("October 20, 2026").key).toBe("2026-10");
  });

  it("puts an unparseable date in the unknown bucket", () => {
    expect(monthOf("Date unknown")).toEqual({
      key: "unknown",
      label: "Date unknown",
    });
  });
});

describe("groupPostsByMonth", () => {
  const newestFirst = [
    post("a", "January 3, 2027"),
    post("b", "January 1, 2027"),
    post("c", "December 30, 2026"),
    post("d", "December 2, 2026"),
    post("e", "November 2, 2026"),
  ];

  it("groups consecutive posts by month/year, preserving incoming order", () => {
    const groups = groupPostsByMonth(newestFirst);
    expect(groups.map((g) => g.label)).toEqual([
      "January 2027",
      "December 2026",
      "November 2026",
    ]);
    expect(groups.map((g) => g.posts.map((p) => p.slug))).toEqual([
      ["a", "b"],
      ["c", "d"],
      ["e"],
    ]);
  });

  it("keeps oldest-first order intact", () => {
    const groups = groupPostsByMonth([...newestFirst].reverse());
    expect(groups.map((g) => g.label)).toEqual([
      "November 2026",
      "December 2026",
      "January 2027",
    ]);
    expect(groups.map((g) => g.posts.map((p) => p.slug))).toEqual([
      ["e"],
      ["d", "c"],
      ["b", "a"],
    ]);
  });

  it("returns no groups for an empty page", () => {
    expect(groupPostsByMonth([])).toEqual([]);
  });

  it("never merges two runs of the same month across a different month", () => {
    // Malformed order (not something the sort produces) still cannot merge.
    const groups = groupPostsByMonth([
      post("x", "January 3, 2027"),
      post("y", "December 3, 2026"),
      post("z", "January 1, 2027"),
    ]);
    expect(groups.map((g) => g.key)).toEqual([
      "2027-01",
      "2026-12",
      "2027-01",
    ]);
  });
});

describe("computeNewSinceVisit", () => {
  const posts = [
    post("dec", "December 31, 2026"),
    post("jan1", "January 1, 2027"),
    post("jan3", "January 3, 2027"),
    post("undated", "Date unknown"),
  ];

  it("keeps only posts dated after the previous visit, newest first", () => {
    const lastVisit = new Date(2026, 11, 31, 18, 0, 0).getTime();
    expect(computeNewSinceVisit(posts, lastVisit).map((p) => p.slug)).toEqual([
      "jan3",
      "jan1",
    ]);
  });

  it("excludes a post dated at the same instant as the visit", () => {
    const lastVisit = new Date("January 3, 2027").getTime();
    expect(computeNewSinceVisit(posts, lastVisit)).toEqual([]);
  });

  it("ignores undated posts and a non-finite timestamp", () => {
    const lastVisit = new Date(2026, 0, 1).getTime();
    expect(computeNewSinceVisit(posts, lastVisit).map((p) => p.slug)).not.toContain(
      "undated",
    );
    expect(computeNewSinceVisit(posts, Number.NaN)).toEqual([]);
  });
});
