import { NextResponse } from "next/server";
import { posts } from "@/data/posts";
import { requireAdminApi } from "@/lib/admin";
import { getEmailDigestAdminSummary } from "@/lib/db/service";
import { selectRecentPublishedPosts } from "@/lib/post-notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const { data: summary, error } = await getEmailDigestAdminSummary();
  if (error || !summary) {
    console.error("[admin-email-digest] DB error:", error?.message);
    return NextResponse.json(
      { ok: false, error: "Unable to load email digest metrics." },
      { status: 500 },
    );
  }

  const upcomingPosts = selectRecentPublishedPosts(posts, { days: 7 }).map(
    (post) => ({
      slug: post.slug,
      title: post.title,
      category: post.category,
      date: post.date,
      readTime: post.readTime,
    }),
  );

  return NextResponse.json(
    {
      ok: true,
      data: {
        ...summary,
        upcomingPosts,
      },
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
