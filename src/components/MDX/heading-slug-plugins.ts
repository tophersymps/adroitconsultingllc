import type { Root, RootContent } from "hast";
import { createHeadingSlugger } from "@/lib/lesson-outline";
import { isFootnoteSection, type HastNode } from "./footnote-plugins";

type ElementLike = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

function extractPlainText(node: HastNode): string {
  const candidate = node as unknown as ElementLike;
  if (candidate.type === "text") {
    return typeof candidate.value === "string" ? candidate.value : "";
  }
  if (candidate.type === "element" && candidate.tagName === "sup") {
    return "";
  }
  if (!Array.isArray(candidate.children)) {
    return "";
  }
  return candidate.children.map(extractPlainText).join("");
}

/**
 * Assign deterministic `id` attributes to `<h2>` and `<h3>` elements using the
 * same slugger rule as `extractLessonOutline()`, skipping the footnotes section.
 */
export function addHeadingIds() {
  return (tree: Root): Root => {
    const slugger = createHeadingSlugger();

    const walk = (node: HastNode) => {
      if (isFootnoteSection(node)) return;
      const candidate = node as unknown as ElementLike;
      if (
        candidate.type === "element" &&
        (candidate.tagName === "h2" || candidate.tagName === "h3")
      ) {
        const props = candidate.properties ?? {};
        const existingId =
          typeof props.id === "string" ? props.id.trim() : "";
        if (!existingId) {
          const text = extractPlainText(node).replace(/\s+/g, " ").trim();
          if (text) {
            candidate.properties = { ...props, id: slugger(text) };
          }
        }
      }
      candidate.children?.forEach((child: RootContent | HastNode) => walk(child));
    };

    walk(tree);
    return tree;
  };
}
