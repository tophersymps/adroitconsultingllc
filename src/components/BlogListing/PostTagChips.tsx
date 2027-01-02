/**
 * PostTagChips — the topic tags under a hub card, each linking to the
 * existing /tags/<slug> route.
 *
 * These chips must live OUTSIDE the card's link: the whole PostCard tile is an
 * anchor, and an anchor inside an anchor is invalid HTML (and the browser
 * closes the outer one, breaking the card). The hub renders this beside the
 * read / bookmark controls in the row under the card.
 *
 * Slugs come from the same `tagSlug` rule the /tags index uses, so a chip and
 * the index link to the identical URL.
 */
import Link from "next/link";
import { tagSlug } from "@/lib/tag-slug";

interface PostTagChipsProps {
  tags: string[];
  /** How many chips to show before the list is cut off. */
  max?: number;
}

export default function PostTagChips({ tags, max = 2 }: PostTagChipsProps) {
  const visible = tags
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0)
    .slice(0, max);

  if (visible.length === 0) return null;

  return (
    <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
      {visible.map((tag) => (
        <Link
          key={tag}
          href={`/tags/${tagSlug(tag)}`}
          aria-label={`Tag: ${tag}`}
          className="inline-flex min-h-[32px] items-center rounded-full border border-gray-200 bg-white px-3 text-[11px] font-medium text-gray-600 no-underline transition-colors duration-150 hover:border-navy hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--focus-ring)] dark:border-[var(--border-default)] dark:bg-[var(--surface-card)] dark:text-[var(--ink-muted)] dark:hover:border-[var(--border-strong)] dark:hover:text-[var(--ink-primary)]"
        >
          {tag}
        </Link>
      ))}
    </div>
  );
}
