export interface LessonOutlineItem {
  id: string;
  text: string;
  level: 2 | 3;
}

/**
 * Convert plain heading text to a URL-safe fragment identifier.
 */
export function slugifyHeading(text: string): string {
  const slug = text
    .toLowerCase()
    .trim()
    .replace(/['"\u2018\u2019\u201c\u201d]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "section";
}

/**
 * Stateful heading slugger so repeated heading titles receive deterministic
 * `-2`, `-3`, ... suffixes matching GitHub-style anchor uniqueness.
 */
export function createHeadingSlugger(): (text: string) => string {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base = slugifyHeading(text);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return count === 1 ? base : `${base}-${count}`;
  };
}

/**
 * Strip inline markdown syntax (`[text](url)`, `` `code` ``, emphasis,
 * footnote markers `[^1]`, HTML tags) so the outline label matches rendered text.
 */
export function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/\[\^[^\]]+\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/(\*\*|__|~~|\*|_)/g, "")
    .replace(/\s+#*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hasLeadingIntroContent(mdxBody: string): boolean {
  let inCodeFence = false;
  let fenceChar: "`" | "~" | null = null;

  for (const rawLine of mdxBody.split(/\r?\n/)) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      const char = trimmed[0] as "`" | "~";
      if (!inCodeFence) {
        inCodeFence = true;
        fenceChar = char;
      } else if (fenceChar === char) {
        inCodeFence = false;
        fenceChar = null;
      }
      return true;
    }

    if (inCodeFence) continue;
    if (!trimmed) continue;
    if (/^#{2,3}\s+/.test(trimmed)) return false;
    if (/^#\s+/.test(trimmed)) continue;
    return true;
  }

  return false;
}

/**
 * Extract `##` and `###` section headings from MDX body text while ignoring
 * headings inside fenced code blocks (`` ``` `` or `~~~`).
 * When `opts.includeIntro` is true and leading content precedes the first
 * heading, prepends `{ id: "introduction", text: "Introduction", level: 2 }`.
 */
export function extractLessonOutline(
  mdxBody: string,
  opts?: { includeIntro?: boolean },
): LessonOutlineItem[] {
  const slugger = createHeadingSlugger();
  const items: LessonOutlineItem[] = [];
  let inCodeFence = false;
  let fenceChar: "`" | "~" | null = null;

  for (const rawLine of mdxBody.split(/\r?\n/)) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith("```") || trimmed.startsWith("~~~")) {
      const char = trimmed[0] as "`" | "~";
      if (!inCodeFence) {
        inCodeFence = true;
        fenceChar = char;
      } else if (fenceChar === char) {
        inCodeFence = false;
        fenceChar = null;
      }
      continue;
    }

    if (inCodeFence) continue;

    const match = /^(#{2,3})\s+(.+?)\s*#*$/.exec(trimmed);
    if (!match) continue;

    const level = match[1]!.length as 2 | 3;
    const text = stripInlineMarkdown(match[2]!);
    if (!text) continue;

    items.push({
      id: slugger(text),
      text,
      level,
    });
  }

  if (
    opts?.includeIntro &&
    items.length > 0 &&
    hasLeadingIntroContent(mdxBody) &&
    !items.some((item) => item.id === "introduction")
  ) {
    items.unshift({
      id: "introduction",
      text: "Introduction",
      level: 2,
    });
  }

  return items;
}
