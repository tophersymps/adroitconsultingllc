export type BookmarkKind = "post" | "lesson";

export interface SavedBookmark {
  id: string;
  kind: BookmarkKind;
  href: string;
  title: string;
  savedAt: string;
}

const STORAGE_KEY = "adroit:bookmarks:v1";
const CHANGE_EVENT = "adroit:bookmarks-change";

const EMPTY_BOOKMARKS: SavedBookmark[] = [];
let cachedRaw: string | null = null;
let cachedParsed: SavedBookmark[] = EMPTY_BOOKMARKS;
let hydrationInFlight: Promise<void> | null = null;
let hydrationDone = false;

function parseBookmarks(raw: string | null): SavedBookmark[] {
  if (!raw) return EMPTY_BOOKMARKS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return EMPTY_BOOKMARKS;
    return parsed.filter(
      (item): item is SavedBookmark =>
        Boolean(item) &&
        typeof item.id === "string" &&
        (item.kind === "post" || item.kind === "lesson") &&
        typeof item.href === "string" &&
        typeof item.title === "string",
    );
  } catch {
    return EMPTY_BOOKMARKS;
  }
}

export function getBookmarksSnapshot(): SavedBookmark[] {
  if (typeof window === "undefined") return EMPTY_BOOKMARKS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) return cachedParsed;
    cachedRaw = raw;
    cachedParsed = parseBookmarks(raw);
    return cachedParsed;
  } catch {
    return EMPTY_BOOKMARKS;
  }
}

export function getServerBookmarksSnapshot(): SavedBookmark[] {
  return EMPTY_BOOKMARKS;
}

export function subscribeBookmarks(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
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

function writeBookmarks(next: SavedBookmark[]) {
  if (typeof window === "undefined") return;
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

function syncUpsertToServer(entry: SavedBookmark): void {
  if (typeof window === "undefined" || typeof fetch !== "function") return;
  try {
    Promise.resolve(
      fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry),
      }),
    ).catch(() => {});
  } catch {
    // non-fatal: localStorage retains the save if offline/unauthed
  }
}

function syncDeleteFromServer(id: string): void {
  if (typeof window === "undefined" || typeof fetch !== "function") return;
  try {
    Promise.resolve(
      fetch("/api/bookmarks", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      }),
    ).catch(() => {});
  } catch {
    // non-fatal
  }
}

/**
 * Hydrate local bookmarks from `/api/bookmarks` once per browser session for
 * signed-in visitors. Any local-only bookmarks saved before sign-in are merged
 * and synced up idempotently so nothing is lost.
 */
export async function hydrateBookmarksFromServer(): Promise<void> {
  if (typeof window === "undefined" || typeof fetch !== "function") return;
  if (hydrationDone) return;
  if (hydrationInFlight) return hydrationInFlight;

  hydrationInFlight = (async () => {
    try {
      const res = await fetch("/api/bookmarks", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        signedIn?: boolean;
        bookmarks?: unknown;
      } | null;
      if (!json?.ok || !json.signedIn || !Array.isArray(json.bookmarks)) {
        return;
      }
      hydrationDone = true;

      const serverList = json.bookmarks.filter(
        (item): item is SavedBookmark =>
          Boolean(item) &&
          typeof (item as SavedBookmark).id === "string" &&
          ((item as SavedBookmark).kind === "post" ||
            (item as SavedBookmark).kind === "lesson") &&
          typeof (item as SavedBookmark).href === "string" &&
          typeof (item as SavedBookmark).title === "string",
      );

      const serverById = new Map<string, SavedBookmark>();
      for (const item of serverList) serverById.set(item.id, item);

      const localCurrent = getBookmarksSnapshot();
      const localOnly: SavedBookmark[] = [];
      for (const item of localCurrent) {
        if (!serverById.has(item.id)) {
          serverById.set(item.id, item);
          localOnly.push(item);
        }
      }

      const merged = Array.from(serverById.values()).sort((a, b) =>
        (b.savedAt ?? "").localeCompare(a.savedAt ?? ""),
      );
      writeBookmarks(merged);

      for (const item of localOnly) {
        syncUpsertToServer(item);
      }
    } catch {
      // non-fatal when offline or in test environments without base URL
    } finally {
      hydrationInFlight = null;
    }
  })();

  return hydrationInFlight;
}

/** Reset session hydration flags (for unit tests only). */
export function __resetBookmarksHydrationForTest(): void {
  hydrationInFlight = null;
  hydrationDone = false;
  cachedRaw = null;
  cachedParsed = EMPTY_BOOKMARKS;
}

export function isPostBookmarked(
  bookmarks: readonly SavedBookmark[],
  slug: string,
): boolean {
  const idKey = `blog/${slug}`;
  const hrefKey = `/field-notes/${slug}`;
  return bookmarks.some(
    (b) => b.kind === "post" && (b.id === idKey || b.href === hrefKey),
  );
}

export function savedAtlasSeriesSlugs(
  bookmarks: readonly SavedBookmark[],
): Set<string> {
  const slugs = new Set<string>();
  for (const b of bookmarks) {
    if (b.kind !== "lesson") continue;
    const match = b.href.match(/^\/atlas\/([^/?#]+)/);
    if (match?.[1]) slugs.add(match[1]);
  }
  return slugs;
}

export function toggleBookmark(input: {
  id: string;
  kind: BookmarkKind;
  href: string;
  title: string;
}): boolean {
  const current = getBookmarksSnapshot();
  const exists = current.some((item) => item.id === input.id);
  if (exists) {
    writeBookmarks(current.filter((item) => item.id !== input.id));
    syncDeleteFromServer(input.id);
    return false;
  }
  const entry: SavedBookmark = {
    id: input.id,
    kind: input.kind,
    href: input.href,
    title: input.title,
    savedAt: new Date().toISOString(),
  };
  writeBookmarks([entry, ...current]);
  syncUpsertToServer(entry);
  return true;
}

export function removeBookmark(id: string): void {
  const current = getBookmarksSnapshot();
  writeBookmarks(current.filter((item) => item.id !== id));
  syncDeleteFromServer(id);
}
