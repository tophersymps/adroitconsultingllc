#!/usr/bin/env node
/**
 * Design document drift check.
 *
 * DESIGN.md is the documented contract; src/app/globals.css is the source of truth.
 * This script fails when the two disagree, in either direction:
 *
 *   - a palette token documented in DESIGN.md does not exist in CSS, or has a
 *     different value
 *   - a --color-* token shipped in the @theme block is not documented
 *   - a rounded / spacing token value disagrees with --radius-* / --space-*
 *   - a component references a token that does not exist
 *   - a component's text/background pair drops below WCAG AA (4.5:1), unless the
 *     component is a disabled control (WCAG 1.4.3 exempts inactive components)
 *
 * Zero dependencies. Run with: node scripts/check-design-doc.mjs
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const DESIGN = join(repoRoot, "DESIGN.md");
const CSS = join(repoRoot, "src/app/globals.css");

const failures = [];
const notes = [];
const fail = (check, detail) => failures.push({ check, detail });

/* ---------- DESIGN.md frontmatter ---------- */

function unquote(value) {
  return value.replace(/^["']/, "").replace(/["']$/, "");
}

function parseYamlSubset(text) {
  const root = {};
  const stack = [{ indent: -1, node: root }];
  for (const raw of text.split("\n")) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const indent = raw.match(/^\s*/)[0].length;
    const line = raw.trim();
    const match = line.match(/^([^:]+):\s*(.*)$/);
    if (!match) continue;
    const key = unquote(match[1].trim());
    const rest = match[2].trim();
    while (stack.length > 1 && stack[stack.length - 1].indent >= indent) stack.pop();
    const parent = stack[stack.length - 1].node;
    if (rest === "") {
      const child = {};
      parent[key] = child;
      stack.push({ indent, node: child });
    } else {
      parent[key] = unquote(rest);
    }
  }
  return root;
}

const designText = readFileSync(DESIGN, "utf8").replace(/\r\n/g, "\n");
const frontmatter = designText.match(/^---\n([\s\S]*?)\n---/);
if (!frontmatter) {
  console.error("DESIGN.md has no YAML frontmatter");
  process.exit(1);
}
const doc = parseYamlSubset(frontmatter[1]);
const docColors = doc.colors ?? {};
const docRounded = doc.rounded ?? {};
const docSpacing = doc.spacing ?? {};
const docTypography = doc.typography ?? {};
const docComponents = doc.components ?? {};

/* ---------- globals.css declarations ---------- */

const css = readFileSync(CSS, "utf8");

function themeBlocks(source) {
  const blocks = [];
  let index = 0;
  while (true) {
    const start = source.indexOf("@theme", index);
    if (start === -1) break;
    const open = source.indexOf("{", start);
    let depth = 0;
    let end = -1;
    for (let i = open; i < source.length; i += 1) {
      if (source[i] === "{") depth += 1;
      else if (source[i] === "}") {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) break;
    blocks.push(source.slice(start, end + 1));
    index = end + 1;
  }
  return blocks;
}

const declarations = new Map();
for (const match of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
  if (!declarations.has(match[1])) declarations.set(match[1], match[2].trim());
}

const themeColorTokens = new Map();
for (const block of themeBlocks(css)) {
  for (const match of block.matchAll(/(--color-[\w-]+)\s*:\s*([^;]+);/g)) {
    if (!themeColorTokens.has(match[1])) themeColorTokens.set(match[1], match[2].trim());
  }
}

/* ---------- value normalisation ---------- */

function toHex(value) {
  const v = value.trim().toLowerCase();
  const hex = v.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    return `#${h}`;
  }
  const rgba = v.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (rgba) {
    const [r, g, b] = [rgba[1], rgba[2], rgba[3]].map((n) => Math.round(Number(n)).toString(16).padStart(2, "0"));
    const a = rgba[4] === undefined ? "" : Math.round(Number(rgba[4]) * 255).toString(16).padStart(2, "0");
    return `#${r}${g}${b}${a}`;
  }
  return v;
}

function isColor(value) {
  return /^#[0-9a-f]{3,8}$/i.test(value.trim()) || /^rgba?\(/i.test(value.trim());
}

function relativeLuminance(hexValue) {
  const hex = toHex(hexValue).slice(1, 7);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const channel = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a, b) {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/* ---------- checks ---------- */

// 1. Documented colours exist in CSS and agree with it. Alias entries (a
//    reference to another colour) are role names, not new tokens.
const aliases = [];
for (const [name, value] of Object.entries(docColors)) {
  if (String(value).startsWith("{")) {
    aliases.push([name, value.replace(/[{}]/g, "").replace(/^colors\./, "")]);
    continue;
  }
  if (!isColor(value)) {
    fail("colors", `${name} is not a colour value: ${value}`);
    continue;
  }
  const token = `--color-${name}`;
  if (!themeColorTokens.has(token)) {
    fail("colors", `${name} is documented but ${token} does not exist in globals.css`);
    continue;
  }
  const shipped = toHex(themeColorTokens.get(token));
  if (shipped !== toHex(value)) {
    fail("colors", `${name}: DESIGN.md ${toHex(value)} vs globals.css ${shipped}`);
  }
}

for (const [name, target] of aliases) {
  if (!docColors[target]) fail("colors", `${name} aliases missing colour ${target}`);
  else notes.push(`alias ${name} -> colors.${target}`);
}

// 2. Every shipped --color-* token is documented.
for (const token of themeColorTokens.keys()) {
  const name = token.replace(/^--color-/, "");
  if (!(name in docColors)) {
    fail("color-coverage", `${token} ships in globals.css but is not documented in DESIGN.md`);
  }
}

// 3. rounded and spacing agree with their tokens.
for (const [name, value] of Object.entries(docRounded)) {
  const token = `--radius-${name}`;
  if (!declarations.has(token)) {
    fail("rounded", `${name} is documented but ${token} does not exist`);
    continue;
  }
  if (declarations.get(token) !== String(value)) {
    fail("rounded", `${name}: DESIGN.md ${value} vs globals.css ${declarations.get(token)}`);
  }
}
for (const [name, value] of Object.entries(docSpacing)) {
  const token = `--space-${name}`;
  if (!declarations.has(token)) {
    fail("spacing", `${name} is documented but ${token} does not exist`);
    continue;
  }
  if (declarations.get(token) !== String(value)) {
    fail("spacing", `${name}: DESIGN.md ${value} vs globals.css ${declarations.get(token)}`);
  }
}

// 4. Typography families come from a declared font token.
const fontTokens = [...declarations.entries()]
  .filter(([name]) => name.startsWith("--font-"))
  .map(([, value]) => value.toLowerCase());
for (const [name, scale] of Object.entries(docTypography)) {
  const family = String(scale.fontFamily ?? "").split(",")[0].trim().toLowerCase();
  if (!family) {
    fail("typography", `${name} has no fontFamily`);
    continue;
  }
  if (!fontTokens.some((token) => token.includes(family))) {
    fail("typography", `${name} uses "${family}", which no --font-* token declares`);
  }
  const size = String(scale.fontSize ?? "");
  if (!/^\d+(\.\d+)?(px|rem|em)$/.test(size)) {
    fail("typography", `${name} fontSize is not a valid dimension: ${size}`);
  }
}

// 5. Component references resolve, and text pairs clear AA.
function resolve(ref) {
  const match = String(ref).match(/^\{(colors|typography|rounded|spacing)\.([\w.-]+)\}$/);
  if (!match) return { literal: true, value: String(ref) };
  const [, group, key] = match;
  const table = { colors: docColors, typography: docTypography, rounded: docRounded, spacing: docSpacing }[group];
  if (!table[key]) {
    fail("references", `component reference {${group}.${key}} does not resolve`);
    return { missing: true };
  }
  const value = table[key];
  if (group === "colors" && String(value).startsWith("{")) {
    return { group, key, value: docColors[String(value).replace(/[{}]/g, "").replace(/^colors\./, "")] };
  }
  return { group, key, value };
}

for (const [name, component] of Object.entries(docComponents)) {
  if (typeof component !== "object") continue;
  for (const [prop, value] of Object.entries(component)) {
    if (String(value).includes("{")) {
      const resolved = resolve(value);
      if (resolved.missing) fail("references", `${name}.${prop}`);
    }
  }
  const background = component.backgroundColor ? resolve(component.backgroundColor) : null;
  const text = component.textColor ? resolve(component.textColor) : null;
  if (!background || !text || background.missing || text.missing) continue;
  if (typeof background.value !== "string" || typeof text.value !== "string") continue;
  if (!isColor(background.value) || !isColor(text.value)) continue;
  const ratio = contrast(background.value, text.value);
  if (name.startsWith("disabled-")) {
    notes.push(`${name} contrast ${ratio.toFixed(2)}:1 (disabled control, WCAG 1.4.3 exempt)`);
    continue;
  }
  if (ratio < 4.5) {
    fail("contrast", `${name}: ${toHex(text.value)} on ${toHex(background.value)} is ${ratio.toFixed(2)}:1, below 4.5:1`);
  }
}

/* ---------- report ---------- */

const counts = {
  colors: Object.keys(docColors).length,
  rounded: Object.keys(docRounded).length,
  spacing: Object.keys(docSpacing).length,
  typography: Object.keys(docTypography).length,
  components: Object.keys(docComponents).length,
  shippedColors: themeColorTokens.size,
};

if (failures.length === 0) {
  console.log(
    `DESIGN.md matches globals.css: ${counts.colors} colours (${counts.shippedColors} shipped), ` +
      `${counts.typography} type levels, ${counts.rounded} radii, ${counts.spacing} spacing steps, ` +
      `${counts.components} component mappings.`,
  );
  for (const note of notes) console.log(`  note: ${note}`);
  process.exit(0);
}

const unique = [...new Map(failures.map((f) => [`${f.check}:${f.detail}`, f])).values()];
console.error(`DESIGN.md is out of sync with globals.css (${unique.length} problem${unique.length === 1 ? "" : "s"}):`);
for (const { check, detail } of unique) console.error(`  [${check}] ${detail}`);
console.error("\nFix DESIGN.md to match the shipped tokens, or change the tokens deliberately and document them.");
process.exit(1);
