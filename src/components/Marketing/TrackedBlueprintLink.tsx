"use client";

import { trackBlueprintDownload } from "@/lib/analytics";

type Props = {
  slug: string;
  href: string;
  source: "direct" | "email-confirm" | "hub";
  className?: string;
  children: React.ReactNode;
};

export default function TrackedBlueprintLink({
  slug,
  href,
  source,
  className,
  children,
}: Props) {
  return (
    <a
      href={href}
      download
      onClick={() => trackBlueprintDownload({ slug, source })}
      className={className}
    >
      {children}
    </a>
  );
}
