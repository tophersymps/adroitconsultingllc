/**
 * Canonical tag slug — the single source of truth for the `/tags/<slug>`
 * segment.
 *
 * The `/tags` index, the `/tags/[tag]` route and the tag vocabulary all build
 * URLs from the same rule: lowercase, every run of non-word characters
 * (spaces, slashes, ampersands) collapses to one hyphen, so a multi-word or
 * punctuated tag always maps to a single URL segment (B-22: UI/UX -> ui-ux).
 *
 * This module has NO imports on purpose: the hub's `PostTagChips` is a client
 * component and must not pull in `@/lib/tags`, which imports the 48 KB
 * `posts.ts` dataset (`@/lib/tags` imports this module instead).
 */
export function tagSlug(tag: string): string {
  return tag.toLowerCase().replace(/[^\w]+/g, "-");
}
