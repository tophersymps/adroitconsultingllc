import { BlogPost } from "@/data/types";
import { FeaturedPostCard } from "@/components/BlogListing/FeaturedPost";
import RailPostCard from "@/components/BlogListing/RailPostCard";

interface FeaturedRailProps {
  /** Up to three posts, newest first: the lead card plus up to two compact. */
  posts: BlogPost[];
}

/**
 * Three-up featured rail (UX pass part 3).
 *
 * The newest post keeps the full featured treatment (`FeaturedPostCard`,
 * Featured chip, priority image); the next two render as compact cards.
 * Layout at lg is lead left (7fr) and the two compact cards stacked right
 * (5fr), so the rail is about as tall as the old single hero while showing
 * three posts. At md the lead spans the full width with the two compact cards
 * side by side underneath; below md everything stacks with the lead first.
 *
 * The compact cards are plain links (image, title, date, read time) — the
 * read/bookmark controls stay on the grid cards below, same as the old hero.
 */
export default function FeaturedRail({ posts }: FeaturedRailProps) {
  if (posts.length === 0) return null;
  const [lead, ...rest] = posts.slice(0, 3);

  return (
    <div
      data-field-notes-rail
      className="max-w-[1120px] mx-auto mb-8 px-6"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-5">
        <div className="min-w-0 md:col-span-2 lg:col-span-1 lg:row-span-2">
          <FeaturedPostCard post={lead} />
        </div>
        {rest.map((post) => (
          <div key={post.slug} className="min-w-0">
            <RailPostCard post={post} />
          </div>
        ))}
      </div>
    </div>
  );
}
