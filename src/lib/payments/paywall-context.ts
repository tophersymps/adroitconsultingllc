/**
 * src/lib/payments/paywall-context.ts — server-only loader that enriches locked
 * course pages with live commercial pricing, matching track bundles, and active
 * subscription plans when `site_features.course_payments` is enabled.
 *
 * Always fails closed to `null` (or `false`) when the feature flag is off or
 * when payment queries are unavailable so the ordinary static Paywall stays
 * resilient.
 */
import "server-only";
import {
  listActiveSubscriptionPlans,
  listLivePublicBundles,
} from "@/lib/db/payments";
import { getSiteFeatures } from "@/lib/feature-flags-server";
import type { CourseRow } from "@/shared/contracts-course-catalog";
import type {
  PaymentProviderId,
  PaywallCommerceContext,
} from "@/shared/contracts-payments";

export function getConfiguredPaymentProviderId(): PaymentProviderId {
  return process.env.PAYMENT_PROVIDER?.trim().toLowerCase() === "polar"
    ? "polar"
    : "stripe";
}

export async function isCoursePaymentsEnabled(): Promise<boolean> {
  try {
    const flags = await getSiteFeatures();
    return Boolean(flags.course_payments);
  } catch {
    return false;
  }
}

export async function loadPaywallCommerceContext(input: {
  courseRow: CourseRow | null;
  userId: string | null;
  returnPath: string;
  totalLessons?: number;
}): Promise<PaywallCommerceContext | null> {
  const { courseRow, userId, returnPath, totalLessons } = input;
  if (!courseRow || courseRow.status !== "live") return null;

  const model = courseRow.access_model;
  if (
    model !== "subscription" &&
    model !== "one-time" &&
    model !== "sub-or-one-time"
  ) {
    return null;
  }

  const enabled = await isCoursePaymentsEnabled();
  if (!enabled) return null;

  const allowsOneTime = model === "one-time" || model === "sub-or-one-time";
  const allowsSub = model === "subscription" || model === "sub-or-one-time";
  const providerId = getConfiguredPaymentProviderId();

  try {
    const [allBundles, activePlans] = await Promise.all([
      allowsOneTime ? listLivePublicBundles() : Promise.resolve([]),
      allowsSub ? listActiveSubscriptionPlans(providerId) : Promise.resolve([]),
    ]);

    const matchingBundles = allBundles.filter((b) =>
      b.courses.some((c) => c.courseId === courseRow.id),
    );
    const hasBuyableOneTime =
      allowsOneTime &&
      courseRow.price_cents !== null &&
      courseRow.price_cents >= 50;

    if (
      !hasBuyableOneTime &&
      matchingBundles.length === 0 &&
      activePlans.length === 0
    ) {
      return null;
    }

    return {
      paymentsEnabled: true,
      courseId: courseRow.id,
      seriesSlug: courseRow.series_slug,
      courseTitle: courseRow.title,
      accessModel: model,
      coursePriceCents: hasBuyableOneTime ? courseRow.price_cents : null,
      bundles: matchingBundles,
      plans: activePlans,
      isSignedIn: Boolean(userId),
      returnPath,
      totalLessons,
    };
  } catch {
    return null;
  }
}
