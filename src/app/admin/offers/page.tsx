import { Suspense } from "react";
import AdminOffersConsole from "@/components/Admin/Commerce/AdminOffersConsole";

export default function AdminOffersPage() {
  return (
    <div className="max-w-[1160px]">
      <Suspense
        fallback={
          <p role="status" className="text-sm text-[var(--ink-muted)] py-8">
            Loading commerce console...
          </p>
        }
      >
        <AdminOffersConsole />
      </Suspense>
    </div>
  );
}
