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
  return true;
}

export function removeBookmark(id: string): void {
  const current = getBookmarksSnapshot();
  writeBookmarks(current.filter((item) => item.id !== id));
}
