"use client";

/**
 * BlogListingClient — the interactive blog listing "island".
 *
 * B-08 (ride-along): the /field-notes route is a server component that resolves the
 * 48 KB `posts.ts` dataset server-side only, keeping it out of the client JS
 * bundle, and passes it here as a serialized RSC prop. The island does NOT call
 * `useSearchParams()` — that call forces the client tree up to the nearest
 * Suspense boundary to be client-rendered during prerendering
 * (BAILOUT_TO_CLIENT_SIDE_RENDERING), leaving only a "Loading posts…" fallback
 * in the initial HTML. The island therefore renders fully on the server and the
 * first page of post cards is present in the initial document (fixes LCP / INP /
 * CWV, Brainiac #3 + #9).
 *
 * t_dc2f7d85: /field-notes is now prerendered + ISR (no request-time API), so the
 * server page can no longer thread `searchParams` through — a prop that changed
 * per request was what made the route dynamic and re-rendered it for every
 * crawler hit. The unfiltered view is what gets prerendered; a shared or
 * deep-linked query string (?category= / ?read= / ?sort=) is read from the live
 * URL through `useSyncExternalStore`, whose server snapshot is empty — so the
 * prerendered markup still matches the hydration render (no mismatch, no
 * "Loading posts…" fallback). `useSearchParams()` is deliberately NOT used for
 * that read: on a prerendered route it would bail this subtree out to
 * client-side rendering and drop the first page of cards from the initial HTML —
 * the exact CWV regression B-08 fixed.
 *
 * This component owns the interactive state (read filter, sort toggle, in-page
 * search, pagination) and writes `?read=` / `?sort=` / `?q=` back to the URL
 * via `router.replace` so filter choices stay shareable and survive refresh.
 * The search box is in-page and posts only: it filters the listing below, never
 * the tools/blueprints/lessons in the header SearchOverlay.
 *
 * t_a2c765bb (UX pass part 5, option 6a): the category pills are now LINKS to
 * the prerendered topic routes (/field-notes/topics/<slug>), so a category view
 * is a real crawlable URL that renders filtered on the server. Two modes:
 *
 *   - hub  (no `topic` prop): pills link out to the topic routes; the legacy
 *     `?category=<key>` deep link still filters client-side for back-compat and
 *     the island repoints <link rel="canonical"> at the topic route so the old
 *     URL consolidates instead of competing with it.
 *   - topic (`topic` prop, /field-notes/topics/[category]): the listing is
 *     locked to one category, the hero is the topic's own h1 + description,
 *     and the hub-only furniture (featured rail, new-since strip, continue
 *     reading, last-visit write) stays off.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  getBookmarksSnapshot,
  getServerBookmarksSnapshot,
  hydrateBookmarksFromServer,
  isPostBookmarked,
  subscribeBookmarks,
} from "@/lib/bookmarks";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { BlogPost } from "@/data/types";
import FeaturedRail from "@/components/BlogListing/FeaturedRail";
import HubSearch from "@/components/BlogListing/HubSearch";
import NewSinceLastVisit from "@/components/BlogListing/NewSinceLastVisit";
import { groupPostsByMonth, computeNewSinceVisit } from "@/lib/field-notes-feed";
import {
  getLastVisitSnapshot,
  getServerLastVisitSnapshot,
  subscribeLastVisit,
  writeLastVisit,
} from "@/lib/field-notes-visit";
import PostCardWithRead from "@/components/BlogListing/PostCardWithRead";
import PostTagChips from "@/components/BlogListing/PostTagChips";
import ReadFilter, { type ReadFilterValue } from "@/components/BlogListing/ReadFilter";
import SortToggle from "@/components/BlogListing/SortToggle";
import { sortPosts, type SortOrder } from "@/lib/sort";
import MarkAsRead from "@/components/Progress/MarkAsRead";
import BlogReadProgress from "@/components/Progress/BlogReadProgress";
import BookmarkButton from "@/components/Bookmarks/BookmarkButton";
import { useProgressSummary } from "@/lib/hooks/useProgressSummary";
import { useAuth } from "@/lib/hooks/useAuth";
import {
  ALL_POSTS_KEY,
  ALL_POSTS_LABEL,
  FIELD_NOTES_HUB_PATH,
  FIELD_NOTES_TOPICS,
  topicByKey,
  topicPath,
  type FieldNotesTopic,
} from "@/lib/field-notes-topics";
import { siteConfig } from "@/lib/seo";

/**
 * Pill list: "All Posts" plus one entry per topic in the shared registry, so
 * the pill label, the topic route slug and the sitemap entry can never drift.
 * `slug` is null for "All Posts".
 */
const categories: { key: string; label: string; slug: string | null }[] = [
  { key: ALL_POSTS_KEY, label: ALL_POSTS_LABEL, slug: null },
  ...FIELD_NOTES_TOPICS.map((topic) => ({
    key: topic.key as string,
    label: topic.label,
    slug: topic.slug as string | null,
  })),
];

/** The server-threaded page `searchParams` shape (values may be repeated). */
type SearchParams = { [key: string]: string | string[] | undefined };

/** Minimum characters before the hub search narrows the listing. */
export const HUB_SEARCH_MIN_CHARS = 2;
/** Quiet period after the last keystroke before the query filters and hits ?q=. */
export const HUB_SEARCH_DEBOUNCE_MS = 150;

/** Trim, collapse whitespace and lowercase a query so tokens compare cleanly. */
export function normalizeQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Does a post match the hub query? Every whitespace-separated token must hit
 * somewhere in the title, excerpt, tags or category label, so "agentforce
 * flow" narrows to posts that mention both.
 */
export function postMatchesQuery(post: BlogPost, query: string): boolean {
  const tokens = normalizeQuery(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return true;
  const label =
    categories.find((c) => c.key === post.categoryColor)?.label ?? post.category;
  const haystack = [
    post.title,
    post.excerpt,
    post.category,
    label,
    ...(post.tags ?? []),
  ]
    .join(" ")
    .toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

/** Read a single value for a key (first value when repeated). */
function getParam(searchParams: SearchParams, key: string): string | null {
  const v = searchParams[key];
  if (v === undefined) return null;
  return Array.isArray(v) ? v[0] : v;
}

/** Rebuild a URLSearchParams preserving every param (used when rewriting the URL). */
function toSearchParams(searchParams: SearchParams): URLSearchParams {
  const usp = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) value.forEach((v) => usp.append(key, v));
    else usp.append(key, value);
  }
  return usp;
}

/** Inverse of `toSearchParams` — a URLSearchParams back into the param shape. */
function fromSearchParams(usp: URLSearchParams): SearchParams {
  const out: SearchParams = {};
  usp.forEach((value, key) => {
    const existing = out[key];
    if (existing === undefined) out[key] = value;
    else if (Array.isArray(existing)) existing.push(value);
    else out[key] = [existing, value];
  });
  return out;
}

/**
 * Live URL query string, read through an external store (t_dc2f7d85).
 *
 * /field-notes is prerendered, so the server has no `searchParams` to thread
 * down and the query string only exists in the browser. `useSyncExternalStore`
 * is the SSR-safe way to read it: React uses the server snapshot (empty) for the
 * prerender AND for the hydration render — the unfiltered first page therefore
 * stays in the document with no hydration mismatch — and switches to the live
 * value immediately afterwards. A mount effect calling setState would do the
 * same job through a cascading render (react-hooks/set-state-in-effect).
 */
function subscribeToUrl(): () => void {
  // Filter clicks rewrite the URL through the router, which re-renders this
  // tree, and that re-render re-reads the snapshot below — no listener needed.
  return () => {};
}

function getUrlSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getServerUrlSearch(): string {
  return "";
}

/**
 * Does the LIVE browser URL describe the unfiltered hub?
 *
 * Used only by the last-visit write effect. On a hydrated /field-notes deep
 * link (?category= or ?read= or ?q=) the first client render still carries the
 * server snapshot of the URL (empty), so the component state briefly reads
 * "unfiltered" before the URL is adopted; reading window.location here keeps a
 * filtered deep link from being recorded as a full-hub visit.
 */
function isUnfilteredLocation(): boolean {
  if (typeof window === "undefined") return false;
  const live = new URLSearchParams(window.location.search);
  const category = live.get("category");
  const read = live.get("read");
  const q = (live.get("q") ?? "").trim();
  const categoryOk =
    !category ||
    category === "all" ||
    !categories.some((c) => c.key === category);
  const readOk =
    !read || read === "all" || (read !== "unread" && read !== "read" && read !== "saved");
  return categoryOk && readOk && q.length < HUB_SEARCH_MIN_CHARS;
}

/** Set (or delete, when `value` is null) one param, preserving all others. */
function withParam(
  searchParams: SearchParams,
  key: string,
  value: string | null,
): SearchParams {
  const next = toSearchParams(searchParams);
  if (value === null) next.delete(key);
  else next.set(key, value);
  return fromSearchParams(next);
}

/** One entry in the pagination row: a page number or a gap marker. */
export type PaginationItem = number | "ellipsis";

/**
 * Windowed page list: first, last, current and its immediate neighbours, with
 * an ellipsis wherever the gap is wider than one page.
 *
 * A 223-post hub at 8/page is 28 pages; rendering every page number produced a
 * block of 28 buttons. This never yields more than 5 numbers (1, current-1,
 * current, current+1, last), so prev + numbers + next + two gap markers stays
 * a single row on a 375px viewport.
 */
export function buildPaginationRange(
  currentPage: number,
  totalPages: number,
): PaginationItem[] {
  if (totalPages <= 0) return [];
  const pages = new Set<number>([1, totalPages]);
  for (const page of [currentPage - 1, currentPage, currentPage + 1]) {
    if (page >= 1 && page <= totalPages) pages.add(page);
  }
  const sorted = [...pages].sort((a, b) => a - b);
  const items: PaginationItem[] = [];
  let previous: number | undefined;
  for (const page of sorted) {
    if (previous !== undefined && page - previous > 1) items.push("ellipsis");
    items.push(page);
    previous = page;
  }
  return items;
}

/**
 * The sign-in prompt is dismissible, and the dismissal survives reloads.
 * Stored as a flag in localStorage; read through `useSyncExternalStore` so the
 * server snapshot (not dismissed) matches the hydration render and the stored
 * value is adopted right after — the same pattern as the URL read above.
 */
const SIGNIN_PROMPT_KEY = "adroit:field-notes:signin-prompt-dismissed";
const SIGNIN_PROMPT_EVENT = "adroit:field-notes:signin-prompt-changed";

function subscribeSignInPrompt(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === SIGNIN_PROMPT_KEY) callback();
  };
  window.addEventListener(SIGNIN_PROMPT_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(SIGNIN_PROMPT_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getSignInPromptDismissed(): boolean {
  try {
    return window.localStorage.getItem(SIGNIN_PROMPT_KEY) === "1";
  } catch {
    return false;
  }
}

function getServerSignInPromptDismissed(): boolean {
  return false;
}

function dismissSignInPrompt(): void {
  try {
    window.localStorage.setItem(SIGNIN_PROMPT_KEY, "1");
  } catch {
    // storage blocked: the prompt just comes back next load
  }
  window.dispatchEvent(new Event(SIGNIN_PROMPT_EVENT));
}

interface BlogListingClientProps {
  /** Full published post dataset, server-serialized into the RSC payload. */
  posts: BlogPost[];
  /**
   * Prerender-time seed. `/field-notes` is prerendered (static + ISR,
   * t_dc2f7d85) so the server page passes nothing and the island reads the live
   * URL instead; a server page that DOES have params to hand down can seed them
   * here. Once the URL carries params they win.
   */
  searchParams?: SearchParams;
  /**
   * Topic landing-page mode (UX pass part 5). Locks the listing to this
   * category, renders the topic's own h1 + description instead of the hub hero
   * and makes the category pills links between topic routes. Absent = the
   * /field-notes hub.
   */
  topic?: FieldNotesTopic;
}

function BlogListingContent({
  posts,
  searchParams: seed = {},
  topic,
}: BlogListingClientProps) {
  const router = useRouter();

  const urlSearch = useSyncExternalStore(
    subscribeToUrl,
    getUrlSearch,
    getServerUrlSearch,
  );
  const params = urlSearch ? fromSearchParams(new URLSearchParams(urlSearch)) : seed;

  // A topic route IS the category filter, so its URL never carries ?category=.
  const categoryParam = topic ? topic.key : getParam(params, "category") || ALL_POSTS_KEY;
  const urlCategory = categories.some((c) => c.key === categoryParam)
    ? categoryParam
    : ALL_POSTS_KEY;
  // Read filter from ?read=all|unread|read|saved (design brief §4.2)
  const readParam = getParam(params, "read");
  const urlRead: ReadFilterValue =
    readParam === "unread" || readParam === "read" || readParam === "saved"
      ? readParam
      : "all";
  const urlSort: SortOrder =
    getParam(params, "sort") === "oldest" ? "oldest" : "newest";
  const urlQuery = (getParam(params, "q") ?? "").trim();

  /**
   * Interaction state: the fields a click has touched. Absent means "follow the
   * URL", which is how a shared/deep-linked view filters itself after
   * hydration — and how it keeps filtering once a pill is clicked.
   */
  const [clicked, setClicked] = useState<{
    category?: string;
    read?: ReadFilterValue;
    sort?: SortOrder;
  }>({});

  const activeCategory = topic ? topic.key : (clicked.category ?? urlCategory);
  const readFilter = clicked.read ?? urlRead;
  const sortOrder = clicked.sort ?? urlSort;

  // Published-post count per category pill. A category with zero posts has no
  // pill: a 0-count pill looks like a filter that does something and only
  // produces the empty state when clicked.
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const post of posts) {
      counts.set(post.categoryColor, (counts.get(post.categoryColor) ?? 0) + 1);
    }
    return counts;
  }, [posts]);

  /**
   * Back-compat canonical (UX pass part 5). Old links carry the category as a
   * query param (/field-notes?category=sf). The client-side filter below keeps
   * them working, and this repoints <link rel="canonical"> at the category's
   * topic route so crawlers consolidate the two URLs instead of indexing a
   * filtered copy of the hub. Only a category that actually has a topic route
   * (at least one post, see topicsWithPosts) is pointed at — the empty category
   * has no page. /field-notes is prerendered, so the query string is only
   * visible to the client and this effect is the one place it can react.
   */
  const legacyCategoryTopic =
    !topic && activeCategory !== ALL_POSTS_KEY && (categoryCounts.get(activeCategory) ?? 0) > 0
      ? topicByKey(activeCategory)
      : undefined;
  useEffect(() => {
    if (topic || typeof document === "undefined") return;
    const link = document.querySelector('link[rel="canonical"]');
    if (!link) return;
    const href = legacyCategoryTopic
      ? `${siteConfig.url}${topicPath(legacyCategoryTopic.slug)}`
      : `${siteConfig.url}${FIELD_NOTES_HUB_PATH}`;
    if (link.getAttribute("href") !== href) link.setAttribute("href", href);
  }, [topic, legacyCategoryTopic]);

  /**
   * Typed search. `null` means "follow the URL", the same convention as
   * `clicked`: the field echoes ?q= until the reader types. Once they do,
   * `value` is what the input shows and `settled` is the debounced value that
   * filters the list, resets the page and is written back to ?q=.
   */
  const [typed, setTyped] = useState<{
    value: string;
    settled: string;
  } | null>(null);
  const queryInput = typed ? typed.value : urlQuery;
  const settledQuery = (typed ? typed.settled : urlQuery).trim();
  const searchActive = settledQuery.length >= HUB_SEARCH_MIN_CHARS;

  const [currentPage, setCurrentPage] = useState(1);
  // B-08: bump 4/page -> 8/page.
  const postsPerPage = 8;

  const filtered = posts.filter((post) => {
    if (activeCategory !== "all" && post.categoryColor !== activeCategory) {
      return false;
    }
    if (searchActive && !postMatchesQuery(post, settledQuery)) return false;
    return true;
  });

  // Canonical read keys for the visible category set (cheap — ≤13 posts)
  const readKeys = filtered.map((post) => `blog/${post.slug}`);

  const { merge } = useProgressSummary(readKeys, []);
  const bookmarks = useSyncExternalStore(
    subscribeBookmarks,
    getBookmarksSnapshot,
    getServerBookmarksSnapshot,
  );

  // Apply the read / saved filter against merged read & bookmark state
  const readFiltered = useMemo(() => {
    if (readFilter === "all") return filtered;
    if (readFilter === "saved") {
      return filtered.filter((post) => isPostBookmarked(bookmarks, post.slug));
    }
    return filtered.filter((post) => {
      const isRead = merge.read.has(`blog/${post.slug}`);
      return readFilter === "read" ? isRead : !isRead;
    });
  }, [filtered, readFilter, merge.read, bookmarks]);

  // Defensive sort — never trust generated array order in a view.
  const sorted = sortPosts(readFiltered, sortOrder);

  /*
   * The unfiltered hub: no category pill, no read filter and no active query.
   * The three-up featured rail, the "new since your last visit" strip and the
   * visit timestamp only apply to this view — the same rule the old single
   * featured hero followed.
   */
  const unfilteredHub =
    activeCategory === "all" && readFilter === "all" && !searchActive;

  // Three newest posts (newest first), independent of the sort toggle: the
  // rail is always "the newest", even when the grid below is sorted oldest.
  const railPosts = useMemo(
    () =>
      unfilteredHub ? sortPosts(readFiltered, "newest").slice(0, 3) : [],
    [unfilteredHub, readFiltered],
  );
  const showRail = railPosts.length > 0;
  const railSlugs = new Set(railPosts.map((post) => post.slug));
  // When the rail is shown its three posts are removed from the grid; on any
  // filtered or searched view the rail is gone and every match is a grid card.
  const gridPosts = showRail
    ? sorted.filter((post) => !railSlugs.has(post.slug))
    : sorted;

  /*
   * "New since your last visit". `previousVisit` is the timestamp stored by
   * the PREVIOUS visit (frozen for this page session so writing the current
   * visit cannot empty the strip mid-session). The write happens in the effect
   * below, after the new list has been computed from that previous value.
   */
  const previousVisit = useSyncExternalStore(
    subscribeLastVisit,
    getLastVisitSnapshot,
    getServerLastVisitSnapshot,
  );
  const newSinceVisit = useMemo(
    () =>
      previousVisit === null
        ? []
        : computeNewSinceVisit(posts, previousVisit),
    [posts, previousVisit],
  );
  const showNewSince =
    unfilteredHub && previousVisit !== null && newSinceVisit.length > 0;

  /*
   * "Continue reading" — only on the unfiltered All Posts / All status view,
   * and only when the reader is part-way through (at least one read, at least
   * one unread). It points at the NEWEST unread post by date, regardless of
   * the sort toggle: the newest unread article is what a returning reader
   * most likely wants next.
   */
  const newestUnread = useMemo(() => {
    if (searchActive) return null;
    if (activeCategory !== "all" || readFilter !== "all") return null;
    if (posts.length === 0) return null;
    const byNewest = sortPosts(posts, "newest");
    const unread = byNewest.filter((p) => !merge.read.has(`blog/${p.slug}`));
    if (unread.length === 0) return null;
    if (unread.length === posts.length) return null;
    return unread[0];
  }, [searchActive, activeCategory, readFilter, posts, merge.read]);

  const totalPages = Math.max(
    1,
    Math.ceil(gridPosts.length / postsPerPage),
  );
  const startIdx = (currentPage - 1) * postsPerPage;
  const paginatedPosts = gridPosts.slice(startIdx, startIdx + postsPerPage);

  /**
   * The query string the currently-visible view corresponds to. Every filter,
   * including a non-empty query, accumulates so the URL stays shareable. A
   * topic route IS the category, so it never writes ?category=.
   */
  const visibleParams = useCallback((): SearchParams => {
    let p: SearchParams = {};
    if (!topic && activeCategory !== ALL_POSTS_KEY) {
      p = withParam(p, "category", activeCategory);
    }
    if (readFilter !== "all") p = withParam(p, "read", readFilter);
    if (sortOrder !== "newest") p = withParam(p, "sort", sortOrder);
    if (settledQuery) p = withParam(p, "q", settledQuery);
    return p;
  }, [topic, activeCategory, readFilter, sortOrder, settledQuery]);

  /** The route the filters rewrite: the hub, or this topic page. */
  const basePath = topic ? topicPath(topic.slug) : FIELD_NOTES_HUB_PATH;

  /** Rewrite the URL the filters produce, so the view stays shareable. */
  const commitParams = useCallback(
    (next: SearchParams) => {
      const qs = toSearchParams(next).toString();
      router.replace(qs ? `${basePath}?${qs}` : basePath, {
        scroll: false,
      });
    },
    [router, basePath],
  );

  /**
   * Only the hub's "All Posts" pill still filters in place: it clears a legacy
   * ?category= param on the same route. Category pills are links to the topic
   * routes now.
   */
  function handleCategoryClick(key: string) {
    setClicked((prev) => ({ ...prev, category: key }));
    setCurrentPage(1);
    commitParams(withParam(visibleParams(), "category", key === ALL_POSTS_KEY ? null : key));
  }

  function handleReadFilterChange(value: ReadFilterValue) {
    setClicked((prev) => ({ ...prev, read: value }));
    setCurrentPage(1);
    commitParams(withParam(visibleParams(), "read", value === "all" ? null : value));
  }

  function handleSortChange(order: SortOrder) {
    setClicked((prev) => ({ ...prev, sort: order }));
    commitParams(withParam(visibleParams(), "sort", order === "newest" ? null : order));
  }

  /** Keystroke: the input echoes immediately, the filter waits for the debounce. */
  function handleQueryChange(value: string) {
    setTyped((prev) => ({
      value,
      settled: prev ? prev.settled : urlQuery,
    }));
  }

  function handleQueryClear() {
    setTyped({ value: "", settled: "" });
    setCurrentPage(1);
    commitParams(withParam(visibleParams(), "q", null));
  }

  // Debounce: once the input has been quiet for HUB_SEARCH_DEBOUNCE_MS the
  // query settles, filtering the grid and resetting to page 1.
  useEffect(() => {
    if (typed === null || typed.value === typed.settled) return;
    const handle = setTimeout(() => {
      setTyped((prev) =>
        prev ? { value: prev.value, settled: prev.value } : prev,
      );
      setCurrentPage(1);
    }, HUB_SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(handle);
  }, [typed]);

  // Write the settled query to ?q= (the query string also feeds a reloaded or
  // shared view). Only a settle the URL does not already carry is written.
  useEffect(() => {
    if (typed === null || typed.value !== typed.settled) return;
    if (settledQuery === urlQuery) return;
    commitParams(visibleParams());
  }, [typed, settledQuery, urlQuery, visibleParams, commitParams]);

  const { user, isLoading: authLoading } = useAuth();
  const signInPromptDismissed = useSyncExternalStore(
    subscribeSignInPrompt,
    getSignInPromptDismissed,
    getServerSignInPromptDismissed,
  );
  const showSignInPrompt = !authLoading && !user && !signInPromptDismissed;

  useEffect(() => {
    if (user || readFilter === "saved") {
      void hydrateBookmarksFromServer();
    }
  }, [user, readFilter]);

  /*
   * Record this visit AFTER the new-since list above has been derived from the
   * previous timestamp. Only an unfiltered hub counts as a visit (a deep-linked
   * category, read filter or query is not the full hub), and the live URL is
   * checked so the pre-adoption hydration render of a deep link cannot record
   * one either.
   */
  useEffect(() => {
    if (!unfilteredHub || !isUnfilteredLocation()) return;
    writeLastVisit(Date.now());
  }, [unfilteredHub, urlSearch]);

  const monthGroups = groupPostsByMonth(paginatedPosts);
  const showEmptyState = paginatedPosts.length === 0 && !showRail;

  return (
    <>
      {/* Hero */}
      <div data-seasonal-hero="true" className="relative overflow-hidden">
        {/* Ambient brand glow — subtle depth behind the hero */}
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(60% 120% at 12% -10%, rgba(200,16,46,0.07) 0%, transparent 60%), radial-gradient(50% 100% at 88% -20%, rgba(11,29,58,0.08) 0%, transparent 55%)",
          }}
        />
        {/* Mobile hero tightening (UX pass part 4, option 10a): the phone's
            first screen is the hero, so top padding, the eyebrow/h1/paragraph
            gaps and the gap before the control row are compressed below sm and
            kept exactly as designed from sm up. The RSS Feed link lived here
            and now sits in the site footer (the head carries the autodiscovery
            link instead). */}
        <div className="max-w-[1120px] mx-auto px-6 pt-5 sm:pt-14 pb-0 relative hero-fade-in">
          {/* Topic pages (UX pass part 5): a back link to the hub, the topic's
              own h1 and its category description. The hub's featured rail and
              visit furniture never render here. */}
          {topic && (
            <Link
              href={FIELD_NOTES_HUB_PATH}
              className="flex w-fit items-center gap-1.5 text-gray-500 text-xs font-medium no-underline mb-3 hover:text-navy dark:text-[var(--ink-muted)] dark:hover:text-[var(--ink-primary)] transition-colors duration-150"
            >
              &larr; All Field Notes
            </Link>
          )}
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold text-red uppercase tracking-[0.08em] mb-2.5 sm:mb-[14px]">
            <span className="w-1.5 h-1.5 rounded-full bg-red" />
            {topic ? "Field Notes" : "Adroit Consulting — Field Notes"}
          </div>
          <h1 className="text-[clamp(2.25rem,5vw,3rem)] font-extrabold text-navy tracking-[-0.03em] leading-[1.05] mb-1.5 sm:mb-3 bg-gradient-to-r from-navy to-navy-light dark:from-slate-100 dark:to-slate-300 bg-clip-text text-transparent">
            {topic ? topic.label : "Field Notes"}
          </h1>
          <p className="text-[1.0625rem] text-gray-500 max-w-[560px] leading-relaxed">
            {topic
              ? topic.description
              : "Insights on Salesforce, React, AI, and digital transformation to help your business scale smarter."}
          </p>

          {/* Hub search + Category Pills + Read Filter + Sort. The search box
              leads the control row so typing never moves it; an active query
              hides the featured hero instead of jumping the input. */}
          <div className="flex flex-wrap items-center gap-2 mt-4 pb-5 sm:mt-7 sm:pb-8 border-b border-gray-200">
            <HubSearch
              value={queryInput}
              onChange={handleQueryChange}
              onClear={handleQueryClear}
            />
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const count =
                  cat.key === ALL_POSTS_KEY
                    ? posts.length
                    : (categoryCounts.get(cat.key) ?? 0);
                if (count === 0) return null;
                const active = activeCategory === cat.key;
                const pillClass = `group inline-flex items-center gap-1.5 pl-4 pr-1.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer no-underline transition-all duration-150 active:scale-[0.98] ${
                  active
                    ? "bg-navy text-white shadow-md shadow-navy/20"
                    : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-50 hover:border-gray-300 hover:-translate-y-px dark:bg-[var(--surface-card)] dark:text-[var(--ink-body)] dark:border-[var(--border-default)] dark:hover:bg-[var(--surface-card-soft)] dark:hover:border-[var(--border-strong)]"
                }`;
                const badge = (
                  <span
                    className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full font-mono text-[10.5px] font-bold tabular-nums transition-colors duration-150 ${
                      active
                        ? "bg-white/15 text-white"
                        : "bg-gray-100 text-gray-600 group-hover:bg-gray-200 group-hover:text-gray-700 dark:bg-[var(--surface-sunken)] dark:text-[var(--ink-muted)] dark:group-hover:bg-[var(--surface-sunken)] dark:group-hover:text-[var(--ink-body)]"
                    }`}
                  >
                    {count}
                  </span>
                );

                // On the hub, "All Posts" is the one pill that still filters in
                // place: it clears a legacy ?category= param on the same route.
                if (cat.key === ALL_POSTS_KEY && !topic) {
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => handleCategoryClick(ALL_POSTS_KEY)}
                      aria-pressed={active}
                      className={pillClass}
                    >
                      {cat.label}
                      {badge}
                    </button>
                  );
                }

                // Every category pill is a real link to its prerendered topic
                // route (UX pass part 5). On a topic page the active pill is
                // aria-current="page"; on the hub a back-compat ?category=
                // deep link marks its pill aria-current="true".
                const href = cat.slug ? topicPath(cat.slug) : FIELD_NOTES_HUB_PATH;
                return (
                  <Link
                    key={cat.key}
                    href={href}
                    aria-current={active ? (topic ? "page" : "true") : undefined}
                    className={pillClass}
                  >
                    {cat.label}
                    {badge}
                  </Link>
                );
              })}
            </div>
            {/* Read Filter + Sort — wrap on narrow viewports so the
                controls never clip off the right edge (390px QA finding) */}
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              <ReadFilter
                readKeys={readKeys}
                value={readFilter}
                onChange={handleReadFilterChange}
              />
              <SortToggle sort={sortOrder} onChange={handleSortChange} />
            </div>
            {/* Sign-in prompt — compact, one line, inside the filter row so it
                does not push the grid down like the old standalone band. Guests
                only (useAuth gates it); dismissible, and the dismissal sticks
                across reloads. */}
            {showSignInPrompt && (
              <div className="w-full flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold text-gray-500 dark:text-[var(--ink-muted)]">
                  <span className="hidden sm:inline">
                    Progress is saved on this device.{" "}
                  </span>
                  <Link
                    href={`/login?next=${basePath}`}
                    className="text-navy dark:text-[var(--ink-primary)] underline underline-offset-2 decoration-red/40 hover:decoration-red transition-colors duration-150"
                  >
                    Sign in to sync
                  </Link>
                </p>
                <button
                  type="button"
                  onClick={dismissSignInPrompt}
                  aria-label="Dismiss sign-in prompt"
                  className="inline-flex items-center justify-center w-6 h-6 rounded-full text-gray-500 hover:bg-gray-100 hover:text-navy cursor-pointer dark:text-[var(--ink-muted)] dark:hover:bg-[var(--surface-card-soft)] dark:hover:text-[var(--ink-primary)]"
                >
                  <span aria-hidden="true">&times;</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Three-up featured rail: the 3 newest posts (1 large + 2 compact).
          Unfiltered view only, same rule as the old single featured hero. */}
      {showRail && (
        <div className="mt-5 sm:mt-8" data-seasonal-mask="true">
          <FeaturedRail posts={railPosts} />
        </div>
      )}

      {/* Reading progress — real merged read count across the listing, with a
          "Continue reading" jump to the newest unread post once the reader is
          part-way through on the unfiltered view. */}
      <div className="max-w-[1120px] mx-auto flex items-center gap-3 sm:gap-4">
        <div className="flex-1 min-w-0">
          <BlogReadProgress postSlugs={filtered.map((p) => p.slug)} />
        </div>
        {newestUnread && (
          <Link
            href={`/field-notes/${newestUnread.slug}`}
            className="mr-6 shrink-0 whitespace-nowrap inline-flex items-center gap-1 text-[11px] font-semibold text-navy dark:text-[var(--ink-primary)] underline underline-offset-2 decoration-red/40 hover:decoration-red transition-colors duration-150"
          >
            Continue reading
            <span className="sr-only">: {newestUnread.title}</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
        )}
      </div>

      {/* Post Cards Grid */}
      <div
        data-seasonal-mask="true"
        className="max-w-[1120px] mx-auto px-6 pb-24"
      >
        {/* "New since your last visit" — client-only strip above the grid,
            unfiltered view only. Derived from the previous visit timestamp. */}
        {showNewSince && <NewSinceLastVisit posts={newSinceVisit} />}

        {showEmptyState ? (
          <div className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white/60 px-6 py-12 text-center dark:border-[var(--border-default)] dark:bg-[var(--surface-card)]">
            {searchActive ? (
              <>
                <p className="text-[14.5px] font-semibold text-gray-700 dark:text-[var(--ink-body)]">
                  No posts match &ldquo;{settledQuery}&rdquo;.
                </p>
                <p className="text-[12.5px] text-gray-500 mt-1.5">
                  Try a different keyword or{" "}
                  <button
                    type="button"
                    onClick={handleQueryClear}
                    className="font-semibold text-navy underline underline-offset-2 decoration-red/40 hover:decoration-red cursor-pointer bg-none border-none dark:text-[var(--ink-primary)]"
                  >
                    Clear search
                  </button>
                  .
                </p>
              </>
            ) : (
              <>
                <p className="text-[14.5px] font-semibold text-gray-700">
                  {readFilter === "unread"
                    ? "No unread posts in this category."
                    : readFilter === "read"
                      ? "No read posts in this category yet."
                      : "No posts in this category yet."}
                </p>
                <p className="text-[12.5px] text-gray-500 mt-1.5">
                  {readFilter !== "all" ? (
                    <>
                      Try the{" "}
                      <button
                        onClick={() => handleReadFilterChange("all")}
                        className="font-semibold text-navy underline underline-offset-2 decoration-red/40 hover:decoration-red cursor-pointer bg-none border-none"
                      >
                        All
                      </button>{" "}
                      filter to see everything.
                    </>
                  ) : (
                    "Check back soon for new posts."
                  )}
                </p>
              </>
            )}
          </div>
        ) : monthGroups.length > 0 ? (
          /* Cards grouped under month/year dividers. Groups follow the current
             sort order (newest or oldest); the month label is an h2 inside a
             labelled section, above the h3 card titles, so the outline stays
             h1 (page) -> h2 (month) -> h3 (card). */
          <div className="mt-6 flex flex-col gap-8">
            {monthGroups.map((group) => (
              <section
                key={group.key}
                aria-labelledby={`field-notes-month-${group.key}`}
              >
                <div className="flex items-center gap-3 mb-4">
                  <h2
                    id={`field-notes-month-${group.key}`}
                    data-field-notes-month={group.key}
                    className="text-[13px] font-semibold text-navy dark:text-[var(--ink-primary)]"
                  >
                    {group.label}
                  </h2>
                  <span
                    aria-hidden="true"
                    className="h-px flex-1 bg-gray-200 dark:bg-[var(--border-default)]"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {group.posts.map((post) => (
                    <div key={post.slug} className="relative">
                      <PostCardWithRead post={post} />
                      <div className="mt-2 px-1 flex flex-wrap items-center gap-2">
                        <MarkAsRead slug={`blog/${post.slug}`} contentType="blog" showLabel={false} label={post.title} />
                        <BookmarkButton
                          id={`blog/${post.slug}`}
                          kind="post"
                          compact
                          label={post.title}
                          title={post.title}
                          href={`/field-notes/${post.slug}`}
                        />
                        {/* Tag chips sit outside the card link — a card is a Link
                            wrapping the whole tile, so a chip anchor inside it
                            would be an anchor inside an anchor. */}
                        <PostTagChips tags={post.tags ?? []} />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : null}

        {/* Pagination — windowed: first, last, current ±1 and an ellipsis per
            gap. A 28-page hub no longer renders 28 buttons. Neighbour pages
            collapse on mobile so the row stays one line at 375px (5 x 44px
            buttons + 2 x 16px gaps = 288px inside a 327px grid). */}
        {totalPages > 1 && paginatedPosts.length > 0 && (
          <nav
            aria-label="Pagination"
            className="flex items-center justify-center gap-1.5 mt-8"
          >
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              aria-label="Previous page"
              className="inline-flex min-w-[44px] min-h-[44px] rounded-md border border-gray-200 bg-white items-center justify-center text-xs font-medium text-gray-600 cursor-pointer hover:bg-gray-50 hover:border-gray-300 transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] dark:bg-[var(--surface-card)] dark:border-[var(--border-default)] dark:text-[var(--ink-body)] dark:hover:bg-[var(--surface-card-soft)] dark:hover:border-[var(--border-strong)]"
            >
              &lsaquo;
            </button>
            {buildPaginationRange(currentPage, totalPages).map((item, index) => {
              if (item === "ellipsis") {
                return (
                  <span
                    key={`ellipsis-${index}`}
                    aria-hidden="true"
                    className="inline-flex w-4 items-center justify-center text-xs text-gray-500 select-none"
                  >
                    &hellip;
                  </span>
                );
              }
              const page = item;
              const isCurrent = page === currentPage;
              const isNeighbour = !isCurrent && page !== 1 && page !== totalPages;
              return (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  aria-current={isCurrent ? "page" : undefined}
                  aria-label={`Page ${page}`}
                  className={`min-w-[44px] min-h-[44px] rounded-md border ${
                    isNeighbour ? "hidden sm:inline-flex" : "inline-flex"
                  } items-center justify-center text-xs font-medium cursor-pointer transition-all duration-150 active:scale-[0.98] ${
                    isCurrent
                      ? "bg-navy text-white border-navy dark:bg-[var(--surface-inverse)] dark:border-[var(--surface-inverse)]"
                      : "border-gray-200 bg-white text-gray-600 hover:bg-gray-50 hover:border-gray-300 dark:bg-[var(--surface-card)] dark:border-[var(--border-default)] dark:text-[var(--ink-body)] dark:hover:bg-[var(--surface-card-soft)] dark:hover:border-[var(--border-strong)]"
                  }`}
                >
                  {page}
                </button>
              );
            })}
            <button
              onClick={() =>
                setCurrentPage(Math.min(totalPages, currentPage + 1))
              }
              disabled={currentPage === totalPages}
              aria-label="Next page"
              className="inline-flex min-w-[44px] min-h-[44px] rounded-md border border-gray-200 bg-white items-center justify-center text-sm font-medium text-gray-600 cursor-pointer hover:bg-gray-50 hover:border-gray-300 transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] dark:bg-[var(--surface-card)] dark:border-[var(--border-default)] dark:text-[var(--ink-body)] dark:hover:bg-[var(--surface-card-soft)] dark:hover:border-[var(--border-strong)]"
            >
              &rsaquo;
            </button>
          </nav>
        )}
      </div>
    </>
  );
}

export default function BlogListingClient({
  posts,
  searchParams,
  topic,
}: BlogListingClientProps) {
  return (
    <BlogListingContent posts={posts} searchParams={searchParams} topic={topic} />
  );
}
