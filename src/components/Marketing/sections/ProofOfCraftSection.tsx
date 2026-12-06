import Link from "next/link";
import type { ProofPostSummary, PublicAtlasPathSummary } from "@/lib/marketing-proof";

type Props = {
  heading: string;
  subtitle: string;
  posts: ReadonlyArray<ProofPostSummary>;
  atlasPaths?: ReadonlyArray<PublicAtlasPathSummary>;
  showHubLinks?: boolean;
};

export default function ProofOfCraftSection({
  heading,
  subtitle,
  posts,
  atlasPaths,
  showHubLinks = false,
}: Props) {
  return (
    <div>
      <div className="max-w-3xl">
        <div className="font-mono text-xs font-semibold uppercase tracking-[0.1em] text-[var(--accent-band)]">
          Published Architecture &amp; Playbooks
        </div>
        <h2 className="mt-2 text-3xl font-bold tracking-tight text-[var(--ink-heading)] sm:text-4xl">
          {heading}
        </h2>
        <p className="mt-4 text-lg leading-relaxed text-[var(--ink-muted)]">
          {subtitle}
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {posts.map((post) => (
          <Link
            key={post.slug}
            href={`/field-notes/${post.slug}`}
            className="group flex flex-col rounded-2xl border border-[var(--border-default)] bg-[var(--surface-card)] p-6 no-underline transition-all hover:border-[var(--ink-icon-chip)]/30 hover:shadow-[var(--shadow-card-hover)]"
          >
            <div className="flex items-center justify-between gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-faint)]">
              <span className="text-[var(--ink-icon-chip)]">{post.category}</span>
              <span>{post.readTime}</span>
            </div>
            <h3 className="mt-3 text-lg font-semibold leading-snug text-[var(--ink-strong)] group-hover:text-[var(--ink-icon-chip)]">
              {post.title}
            </h3>
            <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[var(--ink-muted)]">
              {post.excerpt}
            </p>
            <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[var(--ink-icon-chip)]">
              Read Field Note
              <svg className="h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
              </svg>
            </span>
          </Link>
        ))}
      </div>

      {atlasPaths && atlasPaths.length > 0 && (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {atlasPaths.map((path) => (
            <Link
              key={path.slug}
              href={`/atlas/${path.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-[var(--border-default)] border-l-[3px] border-l-[var(--accent-band)] bg-[var(--surface-card)] p-6 no-underline transition-all hover:shadow-[var(--shadow-card-hover)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-faint)]">
                  <span className="text-[var(--accent-band)]">Adroit Atlas Course</span>
                  <span>{path.lessonCount} lessons</span>
                </div>
                <h3 className="mt-2 text-lg font-semibold text-[var(--ink-strong)] group-hover:text-[var(--ink-icon-chip)]">
                  {path.name}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                  {path.description}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[var(--ink-icon-chip)]">
                Explore course syllabus
                <svg className="h-4 w-4 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                </svg>
              </span>
            </Link>
          ))}
        </div>
      )}

      {showHubLinks && (
        <div className="mt-8 flex flex-wrap items-center gap-6 text-sm font-semibold">
          <Link
            href="/field-notes"
            className="inline-flex items-center gap-1.5 text-[var(--ink-icon-chip)] hover:underline no-underline"
          >
            Browse all 200+ Field Notes &rarr;
          </Link>
          <Link
            href="/atlas"
            className="inline-flex items-center gap-1.5 text-[var(--ink-muted)] hover:text-[var(--ink-strong)] no-underline"
          >
            Explore Adroit Atlas courses &rarr;
          </Link>
        </div>
      )}
    </div>
  );
}
