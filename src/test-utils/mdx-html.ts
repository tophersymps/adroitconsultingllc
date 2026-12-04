/**
 * Extra helpers for asserting on rendered MDX output.
 *
 * Kept separate from `renderMdx` so the core helper stays free of string
 * post-processing that could hide a real difference.
 */

/**
 * Remove the `<p>` wrapper around a block image.
 *
 * `unwrapImageParagraphs` intentionally changes the output for every markdown
 * image: an image-only paragraph is hoisted to a bare block element so the
 * `Figure` override never renders `<figure>` inside `<p>`. Any "output is
 * unchanged" guard therefore normalises both sides through this function, and
 * asserts the fix separately (`<p><img>` gone) so a regression cannot hide
 * behind the normalisation.
 */
export function stripImageParagraphWrappers(html: string): string {
  return html.replace(/<p>(<img\b[^>]*>)\s*<\/p>/g, "$1");
}
