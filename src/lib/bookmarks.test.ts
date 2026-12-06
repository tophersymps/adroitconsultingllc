import { describe, it, expect, beforeEach } from "vitest";
import {
  getBookmarksSnapshot,
  removeBookmark,
  toggleBookmark,
} from "./bookmarks";

describe("bookmarks store", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("toggles bookmarks in and out of localStorage and removes by id", () => {
    expect(getBookmarksSnapshot()).toEqual([]);

    const added = toggleBookmark({
      id: "blog/test-post",
      kind: "post",
      href: "/field-notes/test-post",
      title: "Test Field Note",
    });
    expect(added).toBe(true);
    expect(getBookmarksSnapshot()).toHaveLength(1);
    expect(getBookmarksSnapshot()[0]?.title).toBe("Test Field Note");

    removeBookmark("blog/test-post");
    expect(getBookmarksSnapshot()).toEqual([]);
  });
});
