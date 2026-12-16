import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import GuestCTA from "@/components/Progress/GuestCTA";
import MissedDrillWidget from "@/components/Progress/MissedDrillWidget";
import { LockedContentPage } from "@/components/Catalog/LockedContentPage";
import { loadPaywallCommerceContext } from "@/lib/payments/paywall-context";
import { learnSeries } from "@/data/learn";
import { getLessonsForSeries, getSeriesBySlug } from "@/lib/learn";
import type { QuizAttemptRow } from "@/lib/quiz";
import { buildMissedQuestionDrill } from "@/lib/missed-questions";
import { buildMetadata } from "@/lib/seo";
import { getSupabaseServerClient } from "@/lib/db/server";
import { isDbTokenUnavailable } from "@/lib/db/degraded-client";
import { isPubliclyLaunchedSeries } from "@/lib/atlas-launch";
import { mayDiscloseSeriesLive } from "@/lib/atlas-disclosure";
import {
  accessSeam,
  getAccessUserId,
  getCourseRowBySlug,
} from "@/lib/access";
import {
  buildDegradedPaywallView,
  buildPaywallView,
} from "@/lib/paywall";

interface Props {
  params: Promise<{ series: string }>;
}

export const dynamic = "force-dynamic";

export async function generateStaticParams() {
  return learnSeries.map((s) => ({ series: s.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { series } = await params;
  const s = getSeriesBySlug(series);
  if (!s) return {};

  if (!(await mayDiscloseSeriesLive(series))) {
    return buildMetadata({
      title: "Atlas | Adroit Learn",
      description: "Course catalogue for Salesforce and AI practitioners.",
      path: `/atlas/${series}/review`,
      noindex: true,
    });
  }

  return buildMetadata({
    title: `Missed Questions Drill | ${s.name} | Adroit Learn`,
    description: `Practice the questions you previously missed across ${s.name}.`,
    path: `/atlas/${series}/review`,
    noindex: true,
  });
}

export default async function SeriesReviewPage({ params }: Props) {
  const { series } = await params;
  const s = getSeriesBySlug(series);
  if (!s) notFound();

  const userId = await getAccessUserId();
  let decision: Awaited<ReturnType<typeof accessSeam.decideCourseAccess>> | null =
    null;
  let degraded = false;
  try {
    decision = await accessSeam.decideCourseAccess(userId, series);
  } catch (err) {
    if (!isDbTokenUnavailable(err)) throw err;
    degraded = true;
  }

  if (decision?.kind === "not-launched") notFound();
  if (degraded && !isPubliclyLaunchedSeries(series)) notFound();
  if (degraded || decision?.kind === "paywall") {
    const lessons = getLessonsForSeries(series);
    const courseRow = degraded ? null : await getCourseRowBySlug(series);
    if (!degraded && !courseRow) notFound();
    const commerce =
      !degraded && decision?.kind === "paywall" && courseRow
        ? await loadPaywallCommerceContext({
            courseRow,
            userId,
            returnPath: `/atlas/${series}/review`,
            totalLessons: s.totalLessons,
          })
        : null;
    return (
      <LockedContentPage
        seriesSlug={series}
        degraded={degraded}
        commerce={commerce}
        view={
          courseRow
            ? buildPaywallView({
                course: courseRow,
                series: s,
                peekLessonSlug: lessons[0]?.slug ?? null,
              })
            : buildDegradedPaywallView(s, lessons[0]?.slug ?? null)
        }
      />
    );
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const isAuthed = Boolean(user);

  let missedItems: ReturnType<typeof buildMissedQuestionDrill> = [];
  if (isAuthed) {
    const { data } = await supabase
      .from("quiz_attempt")
      .select("quiz_name, question_index, is_correct")
      .eq("user_id", user!.id)
      .or(`quiz_name.eq.${series},quiz_name.like.${series}:%`);

    missedItems = buildMissedQuestionDrill(
      series,
      (data ?? []) as QuizAttemptRow[],
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main id="main" className="flex-1">
        <div className="max-w-[720px] mx-auto px-6 pt-10 pb-24">
          <Link
            href={`/atlas/${series}`}
            className="inline-flex items-center gap-1.5 text-gray-500 text-xs font-medium no-underline mb-5 hover:text-navy transition-colors duration-150"
          >
            &larr; Back to {s.name}
          </Link>

          <div className="mb-8">
            <div className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent)]">
              Targeted Review Queue
            </div>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[var(--ink-heading)]">
              Drill Missed Questions
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
              Focus directly on concepts you previously missed across {s.name} quizzes and knowledge checks.
            </p>
          </div>

          {!isAuthed ? (
            <GuestCTA tier="check" kind={s.examKind} />
          ) : (
            <MissedDrillWidget
              series={series}
              seriesName={s.name}
              items={missedItems}
            />
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
