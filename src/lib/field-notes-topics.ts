/**
 * Field Notes category registry (UX pass part 5, option 6a).
 *
 * One source of truth for the category pills, the prerendered topic routes and
 * the sitemap. Before this module the key -> label map lived inside
 * BlogListingClient, so a category route could drift from the pill that links
 * to it. Every consumer now reads the same list:
 *
 *   - /field-notes           pills are links to the matching topic route
 *   - /field-notes/topics/[category]   the route itself (generateStaticParams)
 *   - /sitemap.xml           one entry per topic that has posts
 *
 * Route shape: the topic routes sit under the STATIC segment `topics`
 * (/field-notes/topics/<slug>), never directly under /field-notes/<slug>. The
 * article route owns the single segment /field-notes/<slug>, so no topic slug
 * can ever shadow an article slug — a post whose slug happens to equal a topic
 * slug still resolves at /field-notes/<slug>.
 *
 * Posts carry the category as `categoryColor` (the key below). Dates are
 * display strings like "January 01, 2027"; `dateTime` from `@/lib/sort` is the
 * one date parser used by listings, so "newest" here means the same thing it
 * means in the grid.
 */
import type { BlogPost } from "@/data/types";
import { dateTime } from "@/lib/sort";

/** The /field-notes hub path. */
export const FIELD_NOTES_HUB_PATH = "/field-notes";

/** Static segment every topic route lives under. */
export const FIELD_NOTES_TOPIC_BASE = "/field-notes/topics";

/** Pill key and label for the unfiltered hub. */
export const ALL_POSTS_KEY = "all";
export const ALL_POSTS_LABEL = "All Posts";

/** A category key exactly as stored on a post (`categoryColor`). */
export type FieldNotesCategoryKey = BlogPost["categoryColor"];

export interface FieldNotesTopic {
  /** Matches `BlogPost.categoryColor`. */
  key: FieldNotesCategoryKey;
  /** Route segment under /field-notes/topics/ (also the URL slug). */
  slug: string;
  /** Pill label and page h1. */
  label: string;
  /** Topic page hero paragraph and the prefix of the meta description. */
  description: string;
}

/**
 * The six Field Notes categories. Descriptions are the category blurbs already
 * published on /field-notes/categories (not a copy rewrite).
 */
export const FIELD_NOTES_TOPICS: readonly FieldNotesTopic[] = [
  {
    key: "sf",
    slug: "salesforce",
    label: "Salesforce",
    description:
      "Flow design tips, Apex patterns, integration guides, and release highlights.",
  },
  {
    key: "react",
    slug: "react-web-dev",
    label: "React & Web Dev",
    description:
      "Architecture patterns, component design, performance, and Next.js.",
  },
  {
    key: "ai",
    slug: "ai-consulting",
    label: "AI & Consulting",
    description:
      "How AI accelerates Salesforce delivery, AI-assisted React dev, and agent workflows.",
  },
  {
    key: "mkt",
    slug: "marketing",
    label: "Marketing",
    description:
      "Showcasing Adroit's capabilities and how we can help your business.",
  },
  {
    key: "ux",
    slug: "ui-ux",
    label: "UI/UX",
    description:
      "Design systems, user research, accessibility, and interface patterns that make software people actually want to use.",
  },
  {
    key: "pm",
    slug: "project-management",
    label: "Project Management",
    description:
      "Agile delivery, estimation, stakeholder alignment, and running consulting engagements without the chaos.",
  },
];

/** Look a topic up by its route slug. */
export function topicBySlug(slug: string): FieldNotesTopic | undefined {
  return FIELD_NOTES_TOPICS.find((topic) => topic.slug === slug);
}

/** Look a topic up by its post category key (`categoryColor`). */
export function topicByKey(key: string): FieldNotesTopic | undefined {
  return FIELD_NOTES_TOPICS.find((topic) => topic.key === key);
}

/** Canonical path of a topic page. */
export function topicPath(slug: string): string {
  return `${FIELD_NOTES_TOPIC_BASE}/${slug}`;
}

/** The posts that belong to a topic, in the order they arrived. */
export function topicPosts<T extends { categoryColor: string }>(
  posts: readonly T[],
  key: string,
): T[] {
  return posts.filter((post) => post.categoryColor === key);
}

/** Published post count for a topic. */
export function topicPostCount(
  posts: readonly { categoryColor: string }[],
  key: string,
): number {
  return topicPosts(posts, key).length;
}

/**
 * Topics that have at least one post. An empty category has no landing page:
 * a prerendered empty page would be a thin page submitted to crawlers, so it is
 * left out of generateStaticParams and out of sitemap.xml (and requests for it
 * 404 because the route sets `dynamicParams = false`).
 */
export function topicsWithPosts<T extends { categoryColor: string }>(
  posts: readonly T[],
): FieldNotesTopic[] {
  return FIELD_NOTES_TOPICS.filter((topic) => topicPostCount(posts, topic.key) > 0);
}

/**
 * Link target for a category card or CTA.
 *
 * A category that has posts also has a prerendered topic route (it is in
 * `generateStaticParams`), so it links there. A category with no posts has no
 * topic page — `dynamicParams = false` makes that URL a 404 — so it falls back
 * to the hub's legacy `?category=` filter, which the listing island still
 * applies client-side. The choice is derived from the posts, so the first post
 * in an empty category flips its card to the topic route with no code change.
 */
export function categoryHref(
  key: string,
  posts: readonly { categoryColor: string }[],
): string {
  const topic = topicByKey(key);
  if (topic && topicPostCount(posts, topic.key) > 0) return topicPath(topic.slug);
  return `${FIELD_NOTES_HUB_PATH}?category=${encodeURIComponent(key)}`;
}

/**
 * The publish date of the newest post in a topic — the sitemap lastmod for that
 * topic page. `undefined` when the topic has no posts (or none with a parsable
 * date), so the caller omits lastmod rather than inventing one.
 */
export function topicLastModified(
  posts: readonly { categoryColor: string; date: string }[],
  key: string,
): string | undefined {
  let newest: { date: string; time: number } | undefined;
  for (const post of topicPosts(posts, key)) {
    const time = dateTime(post.date);
    if (!Number.isFinite(time)) continue;
    if (!newest || time > newest.time) newest = { date: post.date, time };
  }
  return newest?.date;
}
