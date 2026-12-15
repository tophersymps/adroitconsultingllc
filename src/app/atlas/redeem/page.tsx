import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RedeemVoucherClient from "@/components/Payments/RedeemVoucherClient";
import { getAccessUserId } from "@/lib/access";
import { isCoursePaymentsEnabled } from "@/lib/payments/paywall-context";
import { buildMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildMetadata({
  title: "Redeem Course Voucher | Adroit Learn",
  description:
    "Redeem a single-use 100%-off voucher code to unlock course access on Adroit Academy.",
  path: "/atlas/redeem",
  noindex: true,
});

export default async function RedeemVoucherPage() {
  const [userId, paymentsEnabled] = await Promise.all([
    getAccessUserId(),
    isCoursePaymentsEnabled(),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main id="main" className="flex-1">
        <RedeemVoucherClient
          isSignedIn={Boolean(userId)}
          paymentsEnabled={paymentsEnabled}
        />
      </main>
      <Footer />
    </div>
  );
}
