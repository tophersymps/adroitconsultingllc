import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  __resetBookmarksHydrationForTest,
  getBookmarksSnapshot,
  hydrateBookmarksFromServer,
  isPostBookmarked,
  removeBookmark,
  savedAtlasSeriesSlugs,
  toggleBookmark,
} from "./bookmarks";

describe("bookmarks store", () => {
  beforeEach(() => {
    window.localStorage.clear();
    __resetBookmarksHydrationForTest();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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
    expect(isPostBookmarked(getBookmarksSnapshot(), "test-post")).toBe(true);

    removeBookmark("blog/test-post");
    expect(getBookmarksSnapshot()).toEqual([]);
  });

  it("hydrates server bookmarks, merges local-only saves, and pushes local saves up", async () => {
    toggleBookmark({
      id: "blog/local-only",
      kind: "post",
      href: "/field-notes/local-only",
      title: "Local Save",
    });

    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          signedIn: true,
          bookmarks: [
            {
              id: "lesson/day-01",
              kind: "lesson",
              href: "/atlas/agentic-ai/day-01",
              title: "Day 1",
              savedAt: "2026-12-06T12:00:00.000Z",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await hydrateBookmarksFromServer();

    const merged = getBookmarksSnapshot();
    expect(merged.map((b) => b.id)).toEqual([
      "blog/local-only",
      "lesson/day-01",
    ]);
    expect(Array.from(savedAtlasSeriesSlugs(merged))).toEqual(["agentic-ai"]);
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/bookmarks",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
