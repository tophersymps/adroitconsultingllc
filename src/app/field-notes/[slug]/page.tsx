import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { posts } from "@/data/posts";
import { getMDXContent, getAllMDXSlugs, stripMDXFrontmatter, linkifySourceCitations } from "@/lib/mdx";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BackLink from "@/components/BackLink";
import ReadingProgress from "@/components/BlogPost/ReadingProgress";
import ShareBar from "@/components/BlogPost/ShareBar";
import PostNavigation from "@/components/BlogPost/PostNavigation";
import KeepLearning from "@/components/BlogPost/KeepLearning";
import BlueprintCallout from "@/components/BlogPost/BlueprintCallout";
import LessonOutline from "@/components/Learn/LessonOutline";
import DigestSubscribeCard from "@/components/Email/DigestSubscribeCard";
import BannerImage from "@/components/BlogListing/BannerImage";
import { Tag } from "@/components/Tag";
import { buildMetadata } from "@/lib/seo";
import { extractLessonOutline } from "@/lib/lesson-outline";
import MarkAsRead from "@/components/Progress/MarkAsRead";
import PostReadProgress from "@/components/Progress/PostReadProgress";
import MDXArticle from "@/components/MDX/MDXArticle";
import { AudioPlayerLazy } from "@/components/BlogPost/AudioPlayerLazy";
import { articleAudio } from "@/data/audio";

interface Props {
  params: Promise<{ slug: string }>;
}

// Every published post is prerendered from content/blog at build time. A slug that is
// missing from this list is not a 404 at build; it falls through to an on-demand render,
// which is why the static output has to be rebuilt whenever this module changes.
export async function generateStaticParams() {
  const mdxSlugs = getAllMDXSlugs();
  return mdxSlugs
    .filter((slug) => posts.some((p) => p.slug === slug))
    .map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  if (!post) return {};

  return buildMetadata({
    title: `${post.title} | Field Notes — Adroit Consulting`,
    description: post.excerpt,
    path: `/field-notes/${slug}`,
    publishedTime: post.date,
    tags: post.tags,
    // Per-post OG image (B-13): use the post's banner when present, else the
    // site default card — lifts social CTR on shared posts.
    ogImage: post.ogImage || post.bannerImage,
  });
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();

  // Load and compile MDX content from content/blog/[slug].mdx
  // (frontmatter stripped — same fix Learn already applies; without it the
  // YAML blob renders as a stray heading inside the article body)
  const mdxContent = getMDXContent(slug);
  if (!mdxContent) notFound();
  const mdxBody = linkifySourceCitations(stripMDXFrontmatter(mdxContent));
  const outlineItems = extractLessonOutline(mdxBody, { includeIntro: true });

  const currentIdx = posts.findIndex((p) => p.slug === slug);
  const prev = currentIdx > 0 ? posts[currentIdx - 1] : undefined;
  const next =
    currentIdx < posts.length - 1 ? posts[currentIdx + 1] : undefined;

  // A narrated entry for this slug, resolved from the static (build-time)
  // generated module — safe here (no fs) and used by the AudioPlayer.
  const audio = articleAudio.find((a) => a.slug === slug);

  const articleBody = (
    <article
      id={outlineItems[0]?.id === "introduction" ? "introduction" : undefined}
      className={
        outlineItems.length > 0
          ? "article-body max-w-[720px] w-full mx-auto pb-16"
          : "article-body max-w-[720px] mx-auto px-6 pb-16"
      }
      data-seasonal-mask="true"
    >
      <MDXArticle mdx={mdxBody} headingIds />
    </article>
  );

  return (
    <div
      className={`min-h-screen flex flex-col article-page${
        audio ? " article-page--has-audio" : ""
      }`}
    >
      <ReadingProgress />
      <Header />

      <main id="main" className="flex-1">
        {/* Post Hero */}
        <div
          data-seasonal-hero="true"
          className="max-w-[720px] mx-auto px-6 pt-10 pb-0"
        >
          <BackLink />

          {/* Author row */}
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-navy to-navy-light ring-2 ring-white dark:ring-[var(--surface-card)] shadow-sm flex items-center justify-center text-white font-bold text-xs transition-all duration-150 hover:ring-red">
              {post.authorInitials}
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-gray-800 dark:text-[var(--ink-primary)]">
                {post.author}
              </span>
              <div className="flex items-center text-xs text-gray-500 dark:text-[var(--ink-muted)]">
                <span>{post.date}</span>
                <span className="mx-3 h-3 w-px bg-gray-200 dark:bg-[var(--border-default)]" />
                <span>{post.readTime}</span>
              </div>
            </div>
          </div>

          {/* How we make these — authorship disclosure, Option A (Chris, 2026-12-10):
              company byline stays, the process is disclosed once and linked from the
              byline. Never a per-article "written by AI" badge. */}
          <p className="mb-4 text-xs text-gray-500 dark:text-[var(--ink-muted)] print:hidden">
            Written by an AI agent, reviewed by a person.{" "}
            <Link
              href="/editorial-standards"
              className="underline underline-offset-4 hover:text-navy dark:hover:text-[var(--ink-strong)]"
            >
              How we make these
            </Link>
          </p>

          <div className="flex items-center gap-2 mb-1">
            <Tag label={post.category} color={post.categoryColor} />
            {post.featured && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red/10 text-red dark:bg-red/15 dark:text-[var(--accent)] text-[0.6rem] font-bold uppercase tracking-wider">
                <span className="w-1 h-1 rounded-full bg-red animate-pulse" />
                Featured
              </span>
            )}
          </div>

          <h1 className="text-[clamp(1.875rem,4.5vw,2.625rem)] font-extrabold text-navy dark:text-[var(--ink-strong)] tracking-[-0.025em] leading-[1.12] mt-4 mb-4">
            {post.title}
          </h1>

          {/* Tags */}
          {post.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 text-[11px] font-medium hover:bg-gray-200 hover:text-navy dark:bg-[var(--surface-sunken)] dark:text-[var(--ink-muted)] dark:hover:bg-[var(--surface-card-soft)] dark:hover:text-[var(--ink-primary)] transition-colors duration-150"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="print:hidden">
            <ShareBar />

            {/* Read progress */}
            <div className="mt-4 pt-4 border-t border-gray-100 dark:border-[var(--border-subtle)]">
              <PostReadProgress slug={`blog/${post.slug}`} contentType="blog" unreadLabel="Not read yet" />
              <div className="mt-3">
                <MarkAsRead slug={`blog/${post.slug}`} contentType="blog" />
              </div>
            </div>
          </div>
        </div>

        {/* Post Banner — real image when present, gradient fallback */}
        {post.bannerImage && (
          <div
            data-seasonal-hero="true"
            className="max-w-[920px] mx-auto px-6 py-6"
          >
            <div className="relative rounded-2xl overflow-hidden shadow-lg shadow-navy/10 ring-1 ring-gray-200 dark:ring-[var(--border-default)]">
              <BannerImage
                post={post}
                className="h-[220px] md:h-[380px]"
                watermark
              />
              {/* Bottom scrim */}
              <div
                aria-hidden
                className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-navy/40 pointer-events-none"
              />
              {/* Category chip overlay */}
              <span className="absolute top-3.5 left-3.5 bg-navy/45 backdrop-blur-sm border border-white/18 px-2.5 py-1 rounded-full text-[10.5px] font-bold text-white uppercase tracking-[0.06em] z-10">
                {post.category}
              </span>
            </div>
          </div>
        )}

        {/* Article audio — auth-gated player (locked card for logged-out).
            Gated on `audio` so the AudioPlayer client JS chunk + its useAuth()
            session fetch are NOT shipped/run on the articles without a
            narration (avoids duplicating the Header's /api/auth/session call).
            No hard article count is stated here — `src/data/audio.ts` is
            generated and the backfill cron grows the narrated set, so any
            fixed figure goes stale by construction.
            Tier C FLOAT: the player is pinned sticky at the top of the article
            viewport, docked just BELOW the site header. The Header is
            `sticky top-0 z-50` (h-16 / 64px). This max-w-[920px] width wrapper
            itself is the sticky element: it is a DIRECT child of <main>, whose
            box spans the full article, so the wrapper's sticky range covers the
            whole article scroll (a nested sticky inside a short 119px wrapper
            would scroll away with it — verified live). It docks at top-16
            (64px, immediately below the header) at z-40 (header_z - 10) so it
            never covers the header. The max-w-[920px] width-fix constraint is
            preserved on this same element — the width card is not duplicated
            or replaced, and the player stays nested inside it. */}
        {audio && (
          <div className="sticky top-16 z-40 max-w-[920px] mx-auto px-6 my-6 print:hidden">
            <AudioPlayerLazy slug={post.slug} hasAudio />
          </div>
        )}

        {/* Collapsible article outline on mobile / tablet */}
        <LessonOutline
          items={outlineItems}
          variant="mobile"
          title="On this article"
          ariaLabel="Article outline"
          hasAudio={Boolean(audio)}
        />

        {/* Article Body + Desktop Right-Pane Outline */}
        {outlineItems.length > 0 ? (
          <div className="max-w-[1264px] mx-auto px-6 xl:grid xl:grid-cols-[minmax(0,240px)_minmax(0,720px)_240px] xl:gap-8">
            <div className="hidden xl:block" aria-hidden="true" />
            {articleBody}
            <LessonOutline
              items={outlineItems}
              variant="rail"
              title="On this article"
              ariaLabel="Article outline"
              courseHref="/field-notes"
              courseName="Field Notes"
              hasAudio={Boolean(audio)}
            />
          </div>
        ) : (
          articleBody
        )}

        {/* Topic-matched Consulting Blueprint Callout */}
        <BlueprintCallout post={post} />

        {/* Inline weekly digest CTA */}
        <DigestSubscribeCard />

        {/* Next/Prev */}
        <div className="print:hidden">
          <PostNavigation prev={prev} next={next} />

          {/* B-20 — Post → Learn funnel + related posts */}
          <KeepLearning post={post} allPosts={posts} />
        </div>
      </main>

      <Footer />
    </div>
  );
}
