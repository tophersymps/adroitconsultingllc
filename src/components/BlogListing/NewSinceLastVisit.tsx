import Link from "next/link";
import { BlogPost } from "@/data/types";

/** Inline post links before the "+N more" count. */
export const NEW_SINCE_LINK_CAP = 3;

interface NewSinceLastVisitProps {
  /** Posts published after the previous visit, newest first. */
  posts: BlogPost[];
}

/**
 * "New since your last visit" strip (UX pass part 3).
 *
 * Rendered by the hub only on the unfiltered view and only after mount (the
 * previous visit timestamp lives in localStorage), with the posts dated after
 * that timestamp. First visit and zero-new-post visits render nothing — the
 * parent never mounts this component with an empty list.
 */
export default function NewSinceLastVisit({ posts }: NewSinceLastVisitProps) {
  if (posts.length === 0) return null;
  const shown = posts.slice(0, NEW_SINCE_LINK_CAP);
  const extra = posts.length - shown.length;

  return (
    <div
      data-field-notes-new-since
      className="mt-6 rounded-xl border border-gray-200 bg-white dark:border-[var(--border-default)] dark:bg-[var(--surface-card)] px-4 py-3 flex flex-wrap items-baseline gap-x-3 gap-y-2"
    >
      <p className="text-[12.5px] font-semibold text-navy dark:text-[var(--ink-primary)]">
        {posts.length} new since your last visit
      </p>
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 list-none m-0 p-0">
        {shown.map((post) => (
          <li key={post.slug}>
            <Link
              href={`/field-notes/${post.slug}`}
              className="text-[12.5px] text-gray-600 dark:text-[var(--ink-body)] underline underline-offset-2 decoration-red/40 hover:decoration-red transition-colors duration-150"
            >
              {post.title}
            </Link>
          </li>
        ))}
      </ul>
      {extra > 0 && (
        <span className="text-[12px] text-gray-500 dark:text-[var(--ink-muted)]">
          +{extra} more
        </span>
      )}
    </div>
  );
}
