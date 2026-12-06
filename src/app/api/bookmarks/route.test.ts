import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    getUser: vi.fn(),
    listUserBookmarks: vi.fn(),
    upsertUserBookmark: vi.fn(),
    deleteUserBookmark: vi.fn(),
  },
}));

vi.mock("@/lib/db/server", () => ({
  getSupabaseServerClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));

vi.mock("@/lib/db/service", () => ({
  listUserBookmarks: mocks.listUserBookmarks,
  upsertUserBookmark: mocks.upsertUserBookmark,
  deleteUserBookmark: mocks.deleteUserBookmark,
}));

import { GET, POST, DELETE } from "./route";

function makeReq(
  method: string,
  body?: Record<string, unknown>,
  headers: Record<string, string> = {},
): NextRequest {
  return new NextRequest("http://localhost:3000/api/bookmarks", {
    method,
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "10.0.0.10",
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe("/api/bookmarks route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listUserBookmarks.mockResolvedValue({ data: [], error: null });
    mocks.upsertUserBookmark.mockResolvedValue({ error: null });
    mocks.deleteUserBookmark.mockResolvedValue({ error: null });
  });

  it("GET returns signedIn: false and empty bookmarks for guests", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const res = await GET();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toEqual({ ok: true, signedIn: false, bookmarks: [] });
    expect(mocks.listUserBookmarks).not.toHaveBeenCalled();
  });

  it("GET returns persisted bookmarks mapped cleanly for signed-in users", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "u-1" } } });
    mocks.listUserBookmarks.mockResolvedValue({
      data: [
        {
          bookmark_id: "blog/a2a",
          kind: "post",
          href: "/field-notes/a2a",
          title: "A2A Patterns",
          saved_at: "2026-12-06T12:00:00.000Z",
        },
      ],
      error: null,
    });

    const res = await GET();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toEqual({
      ok: true,
      signedIn: true,
      bookmarks: [
        {
          id: "blog/a2a",
          kind: "post",
          href: "/field-notes/a2a",
          title: "A2A Patterns",
          savedAt: "2026-12-06T12:00:00.000Z",
        },
      ],
    });
  });

  it("POST enforces origin check, validation, auth, and upserts bookmark", async () => {
    const crossOrigin = await POST(
      makeReq(
        "POST",
        { id: "blog/a2a", kind: "post", href: "/field-notes/a2a", title: "A2A" },
        { origin: "https://evil.example" },
      ),
    );
    expect(crossOrigin.status).toBe(403);

    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const unauth = await POST(
      makeReq("POST", {
        id: "blog/a2a",
        kind: "post",
        href: "/field-notes/a2a",
        title: "A2A",
      }),
    );
    expect(unauth.status).toBe(401);

    mocks.getUser.mockResolvedValue({ data: { user: { id: "u-1" } } });
    const badHref = await POST(
      makeReq("POST", {
        id: "blog/a2a",
        kind: "post",
        href: "https://evil.example/phish",
        title: "A2A",
      }),
    );
    expect(badHref.status).toBe(400);

    const badTraversal = await POST(
      makeReq("POST", {
        id: "../secret",
        kind: "post",
        href: "/field-notes/a2a",
        title: "A2A",
      }),
    );
    expect(badTraversal.status).toBe(400);

    const okRes = await POST(
      makeReq("POST", {
        id: "lesson/day-01",
        kind: "lesson",
        href: "/atlas/agentic-ai/day-01",
        title: "Day 1",
        savedAt: "2026-12-06T12:00:00.000Z",
      }),
    );
    expect(okRes.status).toBe(200);
    expect(mocks.upsertUserBookmark).toHaveBeenCalledWith("u-1", {
      id: "lesson/day-01",
      kind: "lesson",
      href: "/atlas/agentic-ai/day-01",
      title: "Day 1",
      savedAt: "2026-12-06T12:00:00.000Z",
    });
  });

  it("DELETE removes bookmark for signed-in users and rejects guests", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    const unauth = await DELETE(makeReq("DELETE", { id: "blog/a2a" }));
    expect(unauth.status).toBe(401);

    mocks.getUser.mockResolvedValue({ data: { user: { id: "u-1" } } });
    const okRes = await DELETE(makeReq("DELETE", { id: "blog/a2a" }));
    expect(okRes.status).toBe(200);
    expect(mocks.deleteUserBookmark).toHaveBeenCalledWith("u-1", "blog/a2a");
  });
});
