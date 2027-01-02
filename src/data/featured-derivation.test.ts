/**
 * scripts/build-posts.js auto-featured derivation (t_d79f8011).
 *
 * Runs the real generator in a throwaway sandbox so adding a newer MDX file is
 * enough to rotate the featured post, with no frontmatter change. The script
 * resolves its content/ and src/ paths from its own location, so it is copied
 * into the sandbox instead of symlinked.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const REPO_ROOT = process.cwd();
const BUILD_SCRIPT = path.join(REPO_ROOT, "scripts", "build-posts.js");

interface GeneratedPost {
  slug: string;
  date: string;
  featured: boolean;
  status: string;
}

let sandbox: string;

function mdx(slug: string, date: string, extra = ""): string {
  return `---
title: "Title for ${slug}"
slug: ${slug}
excerpt: "Excerpt for ${slug}"
category: "AI & Consulting"
categoryColor: ai
date: "${date}"
${extra}author: "Adroit Consulting"
---

Body for ${slug}.
`;
}

function writePost(slug: string, date: string, extra = ""): void {
  const dir = path.join(sandbox, "content", "blog");
  fs.writeFileSync(path.join(dir, `${slug}.mdx`), mdx(slug, date, extra));
}

function generate(): GeneratedPost[] {
  execFileSync(process.execPath, ["scripts/build-posts.js"], {
    cwd: sandbox,
    stdio: "pipe",
  });
  const out = fs.readFileSync(
    path.join(sandbox, "src", "data", "posts.ts"),
    "utf8",
  );
  const start = out.indexOf("[", out.indexOf("= ["));
  const end = out.lastIndexOf("]");
  return JSON.parse(out.slice(start, end + 1)) as GeneratedPost[];
}

beforeEach(() => {
  sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "build-posts-"));
  fs.mkdirSync(path.join(sandbox, "scripts"));
  fs.mkdirSync(path.join(sandbox, "src", "data"), { recursive: true });
  fs.mkdirSync(path.join(sandbox, "content", "blog"), { recursive: true });
  fs.copyFileSync(BUILD_SCRIPT, path.join(sandbox, "scripts", "build-posts.js"));
});

afterEach(() => {
  fs.rmSync(sandbox, { recursive: true, force: true });
});

describe("build-posts.js: auto-featured", () => {
  it("ignores a frontmatter featured flag on an older post", () => {
    writePost("old-flagged", "December 01, 2026", "featured: true\n");
    writePost("newer", "January 02, 2027");

    const posts = generate();
    const featured = posts.filter((p) => p.featured);
    expect(featured.map((p) => p.slug)).toEqual(["newer"]);
    expect(posts.find((p) => p.slug === "old-flagged")?.featured).toBe(false);
  });

  it("rotates to a newer MDX file on the next run with no frontmatter change", () => {
    writePost("first", "January 02, 2027");
    expect(generate().filter((p) => p.featured).map((p) => p.slug)).toEqual([
      "first",
    ]);

    writePost("second", "January 05, 2027");
    expect(generate().filter((p) => p.featured).map((p) => p.slug)).toEqual([
      "second",
    ]);
  });

  it("breaks a same-date tie on slug so the pick is deterministic", () => {
    writePost("bravo-tie", "January 03, 2027");
    writePost("alpha-tie", "January 03, 2027");

    const featured = generate().filter((p) => p.featured);
    expect(featured.map((p) => p.slug)).toEqual(["alpha-tie"]);
  });

  it("never lets a draft take the featured slot", () => {
    writePost("future-published", "January 02, 2027");
    writePost("future-draft", "February 01, 2027", "status: draft\n");

    const posts = generate();
    expect(posts.map((p) => p.slug)).not.toContain("future-draft");
    expect(posts.filter((p) => p.featured).map((p) => p.slug)).toEqual([
      "future-published",
    ]);
  });
});
