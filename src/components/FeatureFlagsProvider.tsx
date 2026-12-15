"use client";

import type { ReactNode } from "react";
import type { FeatureFlagsMap } from "@/lib/feature-flags";
import { FeatureFlagsContext } from "@/lib/hooks/useFeatureFlags";

export default function FeatureFlagsProvider({
  initialFlags,
  children,
}: {
  initialFlags: FeatureFlagsMap;
  children: ReactNode;
}) {
  return (
    <FeatureFlagsContext.Provider value={initialFlags}>
      {children}
    </FeatureFlagsContext.Provider>
  );
}
