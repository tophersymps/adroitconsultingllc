import type { Metadata } from "next";
import SiteFeaturesPanel from "@/components/Admin/SiteFeaturesPanel";

export const metadata: Metadata = {
  title: "Site Features",
};

export default function AdminFeaturesPage() {
  return <SiteFeaturesPanel />;
}
