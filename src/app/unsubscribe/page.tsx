import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import UnsubscribeClient from "@/components/Email/UnsubscribeClient";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Unsubscribe — Adroit Consulting",
  path: "/unsubscribe",
  description: "Manage Field Notes email notifications.",
  noindex: true,
});

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawToken = Array.isArray(params.token) ? params.token[0] : params.token;
  const token = rawToken?.trim() || null;

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main id="main" className="flex-1">
        <div className="max-w-[560px] mx-auto px-6 py-14">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold text-[var(--accent)] uppercase tracking-[0.08em] mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
            Field Notes — Email Updates
          </div>
          <h1 className="text-3xl font-extrabold text-[var(--ink-primary)] tracking-[-0.02em] mb-2">
            Email notifications
          </h1>
          <p className="text-[14px] text-[var(--ink-muted)] mb-7">
            One-click opt-out for Adroit Consulting Field Notes publication alerts.
          </p>
          <UnsubscribeClient token={token} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
