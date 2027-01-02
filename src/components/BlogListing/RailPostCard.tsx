import Link from "next/link";
import { BlogPost } from "@/data/types";
import BannerImage from "@/components/BlogListing/BannerImage";

interface RailPostCardProps {
  post: BlogPost;
}

/**
 * Compact rail card — the two subordinate slots beside the large featured
 * card in the hub's three-up rail. Same visual language as `PostCard`
 * (rounded card, banner, bold title, mono date/read time) but horizontal and
 * quieter: no excerpt, no category chip, smaller type.
 */
export default function RailPostCard({ post }: RailPostCardProps) {
  return (
    <Link
      href={`/field-notes/${post.slug}`}
      className="group flex h-full min-h-[148px] rounded-xl overflow-hidden border border-gray-200 bg-white dark:bg-[var(--surface-card)] dark:border-[var(--border-default)] shadow-card hover:shadow-card-hover hover:border-navy/15 hover:-translate-y-1 transition-all duration-300 no-underline"
    >
      <div className="relative w-[38%] shrink-0 overflow-hidden">
        <div className="h-full transition-transform duration-500 ease-out group-hover:scale-[1.04]">
          <BannerImage
            post={post}
            className="h-full min-h-[148px]"
            watermark={false}
            decorative
          />
        </div>
      </div>
      <div className="flex-1 min-w-0 p-4 flex flex-col justify-center">
        <h3 className="text-[15px] font-bold leading-snug tracking-tight text-gray-900 group-hover:text-red dark:text-[var(--ink-primary)] transition-colors duration-200 line-clamp-2">
          {post.title}
        </h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.7rem] font-mono text-gray-500 dark:text-[var(--ink-muted)] tabular-nums">
          <span>{post.date}</span>
          <span
            aria-hidden="true"
            className="w-[3px] h-[3px] rounded-full bg-gray-300 dark:bg-[var(--border-strong)]"
          />
          <span>{post.readTime}</span>
        </div>
      </div>
    </Link>
  );
}
