"use client";

import type { ReactNode } from "react";
import type { FeatureFlagKey } from "@/lib/feature-flags";
import { useFeatureEnabled } from "@/lib/hooks/useFeatureFlags";

interface FeatureGateProps {
  flag: FeatureFlagKey;
  children: ReactNode;
}

/** Renders children only when the specified site feature flag is enabled. */
export default function FeatureGate({ flag, children }: FeatureGateProps) {
  const enabled = useFeatureEnabled(flag);
  if (!enabled) return null;
  return <>{children}</>;
}
