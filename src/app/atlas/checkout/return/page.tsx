import { redirect } from "next/navigation";
import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CheckoutReturnClient from "@/components/Payments/CheckoutReturnClient";
import { getAccessUserId } from "@/lib/access";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildMetadata({
  title: "Confirming Enrollment | Adroit Learn",
  description: "Confirming your Adroit Academy course enrollment.",
  path: "/atlas/checkout/return",
  noindex: true,
});

export default async function CheckoutReturnPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const userId = await getAccessUserId();
  if (!userId) {
    redirect("/login?next=/settings#billing");
  }

  const resolvedParams = await searchParams;
  const rawSessionId = resolvedParams.session_id;
  const sessionId =
    typeof rawSessionId === "string" && rawSessionId.trim().length > 0
      ? rawSessionId.trim()
      : null;

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main id="main" className="flex-1">
        <CheckoutReturnClient sessionId={sessionId} />
      </main>
      <Footer />
    </div>
  );
}
