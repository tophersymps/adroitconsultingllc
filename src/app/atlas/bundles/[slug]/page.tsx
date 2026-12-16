import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BundlePurchaseClient from "@/components/Payments/BundlePurchaseClient";
import { getAccessUserId } from "@/lib/access";
import {
  getLivePublicBundleBySlug,
  userOwnsAllCourses,
} from "@/lib/db/payments";
import { isCoursePaymentsEnabled } from "@/lib/payments/paywall-context";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const enabled = await isCoursePaymentsEnabled();
  if (!enabled) {
    return buildMetadata({
      title: "Track Bundles | Adroit Learn",
      description: "Adroit Academy track bundles.",
      path: `/atlas/bundles/${slug}`,
      noindex: true,
    });
  }
  const bundle = await getLivePublicBundleBySlug(slug).catch(() => null);
  if (!bundle) {
    return buildMetadata({
      title: "Track Bundles | Adroit Learn",
      description: "Adroit Academy track bundles.",
      path: `/atlas/bundles/${slug}`,
      noindex: true,
    });
  }
  return buildMetadata({
    title: `${bundle.title} | Adroit Learn`,
    description: bundle.description || `${bundle.title} course track bundle.`,
    path: `/atlas/bundles/${slug}`,
  });
}

export default async function BundleDetailPage({ params }: Props) {
  const { slug } = await params;
  const enabled = await isCoursePaymentsEnabled();
  if (!enabled) notFound();

  const [userId, bundle] = await Promise.all([
    getAccessUserId(),
    getLivePublicBundleBySlug(slug).catch(() => null),
  ]);
  if (!bundle) notFound();

  const alreadyOwnsAll = userId
    ? await userOwnsAllCourses(
        userId,
        bundle.courses.map((c) => c.courseId),
      ).catch(() => false)
    : false;

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main id="main" className="flex-1">
        <BundlePurchaseClient
          bundle={bundle}
          isSignedIn={Boolean(userId)}
          alreadyOwnsAll={alreadyOwnsAll}
        />
      </main>
      <Footer />
    </div>
  );
}
