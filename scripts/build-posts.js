/**
 * Build-time script: reads MDX frontmatter from content/blog/,
 * generates src/data/posts.ts with the static posts array.
 * Run before "next build" or "npm run build".
 */
const fs = require("fs");
const path = require("path");

const BLOG_DIR = path.join(__dirname, "..", "content", "blog");
const OUT_PATH = path.join(__dirname, "..", "src", "data", "posts.ts");

// One allow-list for the blog taxonomy. `categoryColor` is the union in
// src/data/types.ts (BlogPost.categoryColor); `category` is the label readers see.
// Frontmatter carries both, so validate them here and fail the CONTENT build with a
// readable error instead of emitting a posts.ts that dies in next build's typecheck
// (2026-12-11: `categoryColor: salesforce` errored three Vercel production deploys).
const CATEGORY_LABELS = {
  sf: "Salesforce",
  react: "React & Web Dev",
  ai: "AI & Consulting",
  mkt: "Marketing",
  ux: "UI/UX",
  pm: "Project Management",
};
// Legacy spelling already present in published content. Normalized with a warning so the
// queue keeps moving, but the warning is the signal to fix the source file.
const CATEGORY_COLOR_ALIASES = { salesforce: "sf" };
const ALLOWED_COLORS = Object.keys(CATEGORY_LABELS).join("|");
const ALLOWED_LABELS = Object.values(CATEGORY_LABELS).join(" | ");

function parseFrontmatter(raw) {
  const lines = raw.split("\n");
  if (lines[0].trim() !== "---") return [null, raw];
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (end === -1) return [null, raw];
  const fm = {};
  for (const line of lines.slice(1, end)) {
    const ci = line.indexOf(":");
    if (ci === -1) continue;
    let k = line.slice(0, ci).trim();
    let v = line.slice(ci + 1).trim();
    if (v === "true") v = true;
    else if (v === "false") v = false;
    else if (v.startsWith("[")) {
      v = v.slice(1, -1).split(",").map(s => s.trim().replace(/^["']|["']$/g, "")).filter(Boolean);
    } else v = v.replace(/^["']|["']$/g, "");
    fm[k] = v;
  }
  return [fm, lines.slice(end + 1).join("\n")];
}

const files = fs.readdirSync(BLOG_DIR).filter(f => f.endsWith(".mdx")).sort();
const posts = [];
const categoryErrors = [];

for (const file of files) {
  const slug = file.replace(/\.mdx$/, "");
  const raw = fs.readFileSync(path.join(BLOG_DIR, file), "utf-8");
  const [fm] = parseFrontmatter(raw);
  if (!fm) {
    console.warn(`Warning: ${file} has no frontmatter, skipping`);
    continue;
  }
  const status = fm.status === "draft" ? "draft" : "published";
  if (status === "draft") {
    console.log(`Skipping draft: ${file}`);
    continue;
  }

  // Validate the pair before it can reach posts.ts. Drafts are exempt (scratch files).
  const rawColor = String(fm.categoryColor || "sf").trim().toLowerCase();
  const colorKey = CATEGORY_COLOR_ALIASES[rawColor] || rawColor;
  const colorKnown = Object.prototype.hasOwnProperty.call(CATEGORY_LABELS, colorKey);
  if (rawColor !== colorKey) {
    console.warn(`Warning: ${file}: categoryColor "${fm.categoryColor}" normalized to "${colorKey}" (fix the frontmatter)`);
  }
  if (!colorKnown) {
    categoryErrors.push(`${file}: categoryColor "${fm.categoryColor}" is not one of ${ALLOWED_COLORS}`);
  }
  const expectedLabel = colorKnown ? CATEGORY_LABELS[colorKey] : "";
  let categoryLabel = String(fm.category || "").trim();
  if (!categoryLabel && expectedLabel) categoryLabel = expectedLabel;
  if (categoryLabel && expectedLabel && categoryLabel !== expectedLabel) {
    categoryErrors.push(`${file}: category "${categoryLabel}" does not match categoryColor "${colorKey}" (expected "${expectedLabel}")`);
  }

  posts.push({
    slug: fm.slug || slug,
    title: fm.title || "",
    excerpt: fm.excerpt || "",
    category: categoryLabel,
    categoryColor: colorKey,
    categoryGradient: fm.categoryGradient || "",
    date: fm.date || "",
    author: fm.author || "Adroit Consulting",
    authorInitials: fm.authorInitials || "AC",
    readTime: fm.readTime || "5 min read",
    // Derived below: the newest published post is the featured one. A frontmatter
    // `featured: true` is no longer the selector (it never rotated, so the hero
    // stayed on the same article for months).
    featured: false,
    tags: fm.tags || [],
    bannerImage: fm.bannerImage || undefined,
    ogImage: fm.ogImage || undefined,
    status,
  });
}

// Fail the content build with the file name and the allowed values, and never write a
// posts.ts that would break `next build`. Reported per file so one pass fixes them all.
if (categoryErrors.length) {
  console.error(`\nERROR: ${categoryErrors.length} post(s) failed category validation; ${OUT_PATH} was not rewritten.`);
  for (const err of categoryErrors) console.error(`  - ${err}`);
  console.error(`Allowed categoryColor: ${ALLOWED_COLORS}`);
  console.error(`Allowed category labels: ${ALLOWED_LABELS}`);
  process.exit(1);
}

// Newest first. Ties break on slug so the order (and therefore the featured
// post) is deterministic when two articles share a date.
posts.sort((a, b) => {
  const diff = new Date(b.date).getTime() - new Date(a.date).getTime();
  if (!Number.isNaN(diff) && diff !== 0) return diff;
  return a.slug.localeCompare(b.slug);
});

// Auto-featured: exactly one post carries featured=true, the newest published
// one. `status: draft` files never reach this array, so a draft cannot take the
// featured slot before it is published.
posts.forEach((post, index) => {
  post.featured = index === 0;
});

const content = `import { BlogPost } from "./types";

export const posts: BlogPost[] = ${JSON.stringify(posts, null, 2)};
`;

fs.writeFileSync(OUT_PATH, content);
console.log(`Generated posts.ts: ${posts.length} posts from ${files.length} MDX files`);
