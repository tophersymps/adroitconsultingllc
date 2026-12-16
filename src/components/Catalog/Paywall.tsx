import Link from "next/link";
import PaywallCommercePanel from "@/components/Payments/PaywallCommercePanel";
import type { PaywallView } from "@/shared/contracts-course-catalog";
import type { PaywallCommerceContext } from "@/shared/contracts-payments";

/**
 * Copy for the R2-5 degraded state. Deliberately vague: no HTTP status, no
 * token route, no error class — a member must not learn anything about the
 * backend from it, only that the answer is not final.
 */
export const DEGRADED_PAYWALL_MESSAGE =
  "Some content is temporarily unavailable — try reloading in a moment.";

/**
 * Paywall — Decide/Learn locked-content surface, server-rendered with the
 * course's REAL access options (from src/lib/access.ts → PaywallView).
 * kara tokens (design-tokens-course-catalog-admin.css §4): deep-navy panel +
 * red glow + locked-row dim. Only rendered for a live course the user cannot
 * access — never for not-launched (404) or admin-preview.
 */
export default function Paywall({
  view,
  seriesSlug,
  degraded = false,
  commerce = null,
}: {
  view: PaywallView;
  seriesSlug: string;
  /**
   * R2-5: the access decision could not be resolved (anonymous Data API token
   * unavailable), so this paywall is a fail-closed GUEST view rather than a
   * real access denial. Announced in an aria-live status region so a
   * screen-reader user learns the page state is provisional, and rendered as
   * text (never colour alone) so it is distinguishable from a plain lock.
   */
  degraded?: boolean;
  /** Live pricing, bundles, and plans when `course_payments` is enabled. */
  commerce?: PaywallCommerceContext | null;
}) {
  const showInteractiveCommerce = Boolean(!degraded && commerce);

  return (
    <div className="max-w-[720px] mx-auto px-6 pt-10 pb-16">
      <div className="paywall-panel">
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              "radial-gradient(circle at 85% 10%, rgba(200,16,46,0.28) 0%, transparent 42%)",
          }}
        />
        <div className="relative p-8 sm:p-10">
          {/* R2-5 degraded status. It MUST stay inside .paywall-panel: its
              text-white / bg-white-8% / border-white-25 styling only reaches
              AA contrast on the navy panel (#132D54 -> 13.5:1). Outside the
              panel it paints white-on-#F7F8FA in the default light theme
              (1.05:1) — the exact light-mode trap documented at
              globals.css:250-262. Guarded by a regression assertion in
              Paywall.test.tsx (A11Y-C1, t_01ffc1ea). */}
          {degraded ? (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-xl border border-white/25 bg-white/[0.08] px-4 py-3 text-[14px] leading-relaxed text-white"
            >
              {DEGRADED_PAYWALL_MESSAGE}
            </div>
          ) : null}
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-white/70 uppercase tracking-[0.08em] mb-4">
            <svg
              aria-hidden
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            Members-only content
          </div>

          <h1 className="text-[clamp(1.5rem,3vw,2rem)] font-extrabold text-white tracking-[-0.02em] leading-tight mb-3">
            {view.courseName}
          </h1>
          <p className="text-white/70 text-[15px] leading-relaxed mb-6 max-w-[480px]">
            This course is locked for you right now. Choose an access option to
            start learning in order.
          </p>

          {/* Live commerce offers (when enabled & healthy) or static access options fallback */}
          {showInteractiveCommerce && commerce ? (
            <PaywallCommercePanel
              commerce={commerce}
              peekLessonSlug={view.peekLessonSlug}
            />
          ) : (
            <>
              <ul className="space-y-2.5 mb-6">
                {view.options.map((opt) => (
                  <li
                    key={opt.model}
                    className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.06] border border-white/10 px-4 py-3"
                    style={{
                      opacity: opt.actionable ? 1 : "var(--paywall-locked-row-opacity)",
                    }}
                  >
                    <span className="text-[14px] font-semibold text-white">
                      {opt.label}
                    </span>
                    {opt.actionable ? (
                      <span className="font-mono text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--paywall-accent)]">
                        Available
                      </span>
                    ) : (
                      <span className="font-mono text-[11px] font-bold uppercase tracking-[0.05em] text-white/60">
                        Info
                      </span>
                    )}
                  </li>
                ))}
              </ul>

              {view.peekLessonSlug ? (
                <Link
                  href={`/atlas/${seriesSlug}/preview`}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/80 no-underline hover:text-white transition-colors min-h-[44px] px-2"
                >
                  Preview first lesson
                  <span aria-hidden>&rarr;</span>
                </Link>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
