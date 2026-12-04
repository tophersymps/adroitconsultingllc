/**
 * Rehype plugin: hoist block-level media out of paragraphs.
 *
 * `Figure` is the MDX `img` override and renders a block-level `<figure>`
 * (`src/components/BlogPost/Figure.tsx`). remark parses a standalone markdown
 * image as the child of a paragraph, so without this pass the renderer emits
 *
 *     <p><figure class="my-8">…</figure></p>
 *
 * which is invalid HTML (`figure` may not be a descendant of `p`). React then
 * discards the server HTML and re-renders the subtree on hydration:
 * "In HTML, <figure> cannot be a descendant of <p>. This will cause a
 * hydration error." — one per image, on every article page that uses one.
 *
 * The split runs at the hast stage, before MDX maps `img` to `Figure`, so the
 * authored markdown is untouched and a paragraph that carries prose keeps it:
 * only the media element is hoisted, and the inline runs on either side of it
 * survive as their own paragraphs. A paragraph that is nothing but an image
 * (the documented authoring form, `![caption](</diagrams/…>)` on its own line)
 * collapses to the bare `<figure>` and leaves no empty `<p>` behind.
 *
 * Trailing footnote markers (`![…](…)[^4]`, the "source for this diagram"
 * form) stay in a paragraph after the figure rather than being dropped.
 */
import type { Element, ElementContent, Root, RootContent } from "hast";

/**
 * Elements the MDX components map renders as block-level media. Markdown
 * images become `img` elements at this stage; the map swaps in `<figure>`.
 */
const BLOCK_MEDIA_TAGS = new Set(["img"]);

function isElement(node: RootContent): node is Element {
  return node.type === "element";
}

function isBlockMedia(node: ElementContent): boolean {
  return isElement(node) && BLOCK_MEDIA_TAGS.has(node.tagName);
}

function isWhitespace(node: ElementContent): boolean {
  return node.type === "text" && node.value.trim() === "";
}

/** Drop the leading/trailing whitespace text nodes a split leaves behind. */
function trimEdges(nodes: ElementContent[]): ElementContent[] {
  let start = 0;
  let end = nodes.length;
  while (start < end && isWhitespace(nodes[start])) start += 1;
  while (end > start && isWhitespace(nodes[end - 1])) end -= 1;
  return nodes.slice(start, end);
}

function paragraph(children: ElementContent[]): Element {
  return { type: "element", tagName: "p", properties: {}, children };
}

/**
 * Rewrite one paragraph's children into a block sequence: every media element
 * stands on its own in the flow, and each inline run around it is re-wrapped
 * in its own `<p>`. Returns `null` when the paragraph carries no media, so the
 * caller can leave the node untouched.
 */
function hoistMedia(children: ElementContent[]): ElementContent[] | null {
  if (!children.some(isBlockMedia)) return null;

  const out: ElementContent[] = [];
  let inline: ElementContent[] = [];

  const flush = () => {
    const run = trimEdges(inline);
    inline = [];
    if (run.length === 0 || run.every(isWhitespace)) return;
    out.push(paragraph(run));
  };

  for (const child of children) {
    if (isBlockMedia(child)) {
      flush();
      out.push(child);
    } else {
      inline.push(child);
    }
  }
  flush();
  return out;
}

/** Depth-first rewrite: replace every paragraph that wraps media. */
function rewriteChildren(children: RootContent[]): RootContent[] {
  const out: RootContent[] = [];
  for (const child of children) {
    if (isElement(child)) {
      if (child.tagName === "p") {
        const hoisted = hoistMedia(child.children);
        if (hoisted) out.push(...hoisted);
        else out.push(child);
        continue;
      }
      child.children = rewriteChildren(
        child.children as unknown as RootContent[],
      ) as unknown as ElementContent[];
    }
    out.push(child);
  }
  return out;
}

/** Rehype plugin entry point (registered in `MDXArticle`'s pipeline). */
export function unwrapImageParagraphs() {
  return (tree: Root): Root => {
    tree.children = rewriteChildren(tree.children);
    return tree;
  };
}
