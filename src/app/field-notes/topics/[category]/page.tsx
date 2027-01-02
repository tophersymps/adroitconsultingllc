/**
 * /field-notes/topics/[category] — prerendered category landing pages
 * (Field Notes UX pass part 5, option 6a).
 *
 * Why these routes exist: /field-notes is force-static and applies ?category=
 * only after hydration, so a filtered deep link rendered the unfiltered first
 * page and swapped, and filtered URLs were not crawlable. A real route per
 * category is server-rendered post-filtered (the same card grid, pagination,
 * sort and read filters as the hub), is indexable, and carries its own title /
 * description / canonical / h1.
 *
 * The route lives under the STATIC segment `topics`, so it can never shadow the
 * article route /field-notes/[slug]: a post whose slug equals a category slug
 * still resolves at /field-notes/<slug>.
 *
 * PRERENDER CONTRACT (same as the hub, see src/app/field-notes/page.tsx):
 * `force-static` + `revalidate = 3600` and no request-time API (no searchParams,
 * cookies() or headers()). `dynamicParams = false` limits the route to the slugs
 * generateStaticParams returns — every category that has posts — so an empty
 * category (currently `marketing`), an unknown slug or a crafted URL 404s at the
 * CDN edge instead of rendering a thin empty page.
 */
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { posts } from "@/data/posts";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BlogListingClient from "@/components/BlogListing/BlogListingClient";
import DigestSubscribeCard from "@/components/Email/DigestSubscribeCard";
import { buildMetadata } from "@/lib/seo";
import {
  topicBySlug,
  topicPath,
  topicPostCount,
  topicsWithPosts,
} from "@/lib/field-notes-topics";

/**
 * Prerender + CDN cache. Explicit because it is load-bearing: an accidental
 * `await searchParams`, `cookies()` or `headers()` in this segment would flip
 * the route to per-request rendering and hand the CPU back to crawlers.
 */
export const dynamic = "force-static";

/** ISR: hourly revalidation, matching /field-notes and /atlas. */
export const revalidate = 3600;

/**
 * Only the generated slugs resolve. Anything else is a 404, not an on-demand
 * render.
 */
export const dynamicParams = false;

interface Props {
  params: Promise<{ category: string }>;
}

/** Every category that has at least one published post (empty ones excluded). */
export function generateStaticParams(): { category: string }[] {
  return topicsWithPosts(posts).map((topic) => ({ category: topic.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category } = await params;
  const topic = topicBySlug(category);
  if (!topic || topicPostCount(posts, topic.key) === 0) return {};

  return buildMetadata({
    title: `${topic.label} | Field Notes | Adroit Consulting`,
    description: `${topic.description} Field Notes from Adroit Consulting.`,
    path: topicPath(topic.slug),
  });
}

export default async function FieldNotesTopicPage({ params }: Props) {
  const { category } = await params;
  const topic = topicBySlug(category);
  if (!topic || topicPostCount(posts, topic.key) === 0) notFound();

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main id="main" className="flex-1">
        {/*
          The island gets the full dataset so the pills (counts and links to the
          other topics) stay honest; `topic` locks the listing to this category
          and swaps the hub hero for the topic hero. No featured rail and no hub
          visit furniture on a topic page — those are keyed to the unfiltered
          hub.
        */}
        <BlogListingClient posts={posts} topic={topic} />
        <DigestSubscribeCard variant="hub" />
      </main>

      <Footer />
    </div>
  );
}
