/**
 * SEO configuration for Adroit Consulting Blog
 *
 * Site-wide defaults and per-page metadata helpers.
 */

export const siteConfig = {
  name: "Adroit Consulting",
  title: "Adroit Consulting",
  description:
    "Salesforce platform strategy, operational intelligence, and AI-enhanced digital experiences for growing businesses.",
  url: "https://adroit.io",
  blogPath: "/field-notes",
  learnPath: "/atlas",
  logo: "/adroit-logo-fullcolor-256.png",
  defaultOgImage: "/adroit-og-image-1200x630.png",
} as const;

/**
 * RSS autodiscovery descriptor (UX pass part 4, option 10a).
 *
 * The visible "RSS Feed" link moved from the /field-notes hero to the site
 * footer, so feed discovery now depends on the head: every page built through
 * `buildMetadata` emits
 *   <link rel="alternate" type="application/rss+xml" href="/feed.xml" title="Adroit Field Notes">
 * (Next resolves the href against `metadataBase`, so the rendered attribute is
 * the absolute https://adroit.io/feed.xml). Feed readers key off `type`, and
 * the title is what they show in their subscription list.
 */
export const FEED_AUTODISCOVERY = {
  type: "application/rss+xml",
  url: "/feed.xml",
  title: "Adroit Field Notes",
} as const;

export interface PageSEO {
  title: string;
  description: string;
  path: string;
  ogImage?: string;
  publishedTime?: string;
  tags?: string[];
  noindex?: boolean;
}

export function buildMetadata(page: PageSEO) {
  const url = `${siteConfig.url}${page.path}`;
  const ogImagePath = page.ogImage || siteConfig.defaultOgImage;
  const imageUrl = `${siteConfig.url}${ogImagePath}`;
  const images = [{ url: imageUrl, width: 1200, height: 630 }];

  return {
    title: page.title,
    description: page.description,
    alternates: {
      canonical: url,
      types: {
        [FEED_AUTODISCOVERY.type]: [
          { url: FEED_AUTODISCOVERY.url, title: FEED_AUTODISCOVERY.title },
        ],
      },
    },
    metadataBase: new URL(siteConfig.url),
    openGraph: {
      title: page.title,
      description: page.description,
      url,
      siteName: siteConfig.name,
      type: "article" as const,
      images,
      ...(page.publishedTime ? { publishedTime: page.publishedTime } : {}),
    },
    twitter: {
      card: "summary_large_image" as const,
      title: page.title,
      description: page.description,
      images: [imageUrl],
    },
    robots: page.noindex
      ? { index: false, follow: false }
      : { index: true, follow: true },
  };
}
