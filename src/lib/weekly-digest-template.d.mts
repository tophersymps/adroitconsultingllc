export interface PostNotificationPayload {
  slug: string;
  title: string;
  excerpt: string;
  category?: string;
  date?: string;
  readTime?: string;
  author?: string;
  ogImage?: string;
  tags?: string[];
  status?: "draft" | "published";
}

export interface DigestAtlasSpotlight {
  slug: string;
  name: string;
  lessonCount: number;
  description: string;
}

export interface WeeklyDigestTemplateOptions {
  recipientName?: string | null;
  siteUrl?: string;
  now?: Date;
  previewTheme?: "light" | "dark";
  editorNote?: string | null;
}

export function resolveSiteUrl(siteUrl?: string): string;
export function parsePostDateUtcDay(dateStr?: string): number | null;
export function selectRecentPublishedPosts<T extends PostNotificationPayload>(
  allPosts: readonly T[],
  opts?: { days?: number; now?: Date },
): T[];
export function appendUtmParams(url: string, campaignIso?: string): string;
export function buildPostUrl(
  slug: string,
  siteUrl?: string,
  campaignIso?: string,
): string;
export function buildUnsubscribeUrl(token: string, siteUrl?: string): string;
export function buildOneClickUnsubscribeUrl(token: string, siteUrl?: string): string;
export function computeTotalReadMinutes(posts: readonly PostNotificationPayload[]): number;
export function formatDigestIssueDate(
  posts: readonly PostNotificationPayload[],
  now?: Date,
): { display: string; iso: string };
export function buildWeeklyDigestSubject(posts: readonly PostNotificationPayload[]): string;
export function resolveDigestAtlasSpotlight(
  posts: readonly PostNotificationPayload[],
): DigestAtlasSpotlight;
export function buildWeeklyDigestText(
  posts: readonly PostNotificationPayload[],
  unsubscribeToken: string,
  opts?: Omit<WeeklyDigestTemplateOptions, "previewTheme">,
): string;
export function buildWeeklyDigestHtml(
  posts: readonly PostNotificationPayload[],
  unsubscribeToken: string,
  opts?: WeeklyDigestTemplateOptions,
): string;
