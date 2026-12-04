/**
 * src/lib/audio-narration.ts — turn article MDX into speakable narration prose.
 *
 * Phase 1 of the article-audio build (plan t_0ddd606c). Used by BOTH the
 * batch generator (scripts/build-audio.js, imported via Node) and the Vitest
 * suite. Kept pure (no fs, no React, no client imports) so it runs anywhere.
 *
 * Behaviour (per the plan + arch contract in src/lib/audio/contracts.ts):
 *   - strip the YAML frontmatter block
 *   - render `#`..`######` headings as section cues: `Section: <heading>.`
 *   - at each `![alt](<path>)` image, inject a spoken diagram description
 *     built from the markdown alt text (default `Diagram: <alt>.`), so a
 *     listener without visual access still hears what the diagram depicts.
 *     This is exactly the text the Figure component already uses as the
 *     accessible caption + aria-label (alt IS the diagram description).
 *   - collapse markdown emphasis / links / inline code to plain prose
 *   - speak a GFM table AS a table: one `Table: a, b, c.` lead-in naming the
 *     columns, then one `Row n: cell. cell.` line per body row, so a listener
 *     can tell which value belongs to which column. Delimiter rows (`| --- |`),
 *     pipes and alignment markers are never spoken (t_58c81fcf)
 *   - introduce the house-format MDX blocks instead of reading them as bare
 *     fragments (t_41323d25): `<TLDR>` gets ONE spoken lead-in before its
 *     bullets (the token "TLDR" is never spoken), `<Steps>` is read as a
 *     sequence — `Step one: <title>. <body>` per `<Step>`, with the title not
 *     repeated when the body already opens with it — and `<KeyTakeaways>` gets
 *     ONE recap lead-in. Tags and raw attributes are never spoken.
 *   - drop footnote markers `[^n]` and the trailing `## Sources` citation
 *     list (spoken as a single summary sentence instead)
 *
 * SPDX note: an optional per-diagram override is supported. If a line
 * immediately following an image starts with `description:: `, the narration
 * reads that text instead of the bare alt — for diagrams whose alt is terse.
 *
 * Lesson mode (ADR-106/107, opt-in via `opts.lesson`): the article path is
 * byte-for-byte unchanged when `lesson` is falsy. When truthy, section
 * routing is gated on an interactive-heading ALLOWLIST — `Try It` (replaced
 * by a single spoken bridge line), `Related Requirements` and `References`
 * (skipped, nothing emitted) — and the knowledge-check transition is appended
 * once as the final line. A Configuration Walkthrough section is BRIDGED AND
 * KEPT (ADR-106/107 keep + bridge): a spoken framing line is prepended before
 * it, then the section body (sequence + why + traps) is read as normal — it
 * is NOT cut like Try It. Everything else (Deep Dive, Worked example, Exam
 * Traps, What's Next, ...) is read as learning content.
 */

/** Diagram-source resolver: prefer an explicit description:: override, else alt. */
export interface NarrationOverrides {
  /** Wrapper for each spoken diagram line. Default: (alt) => `Diagram: ${alt}.` */
  leadIn?: (alt: string) => string;
  /** Optional diag-resolver extension point (contract NarrationOptions). */
  diagramSource?: (src: SpokenDiagramInput) => string;
  /**
   * Lesson-aware section routing (ADR-106/107). When truthy, the narration
   * reads only LEARNING content: the interactive sections a listener cannot
   * act on (`Try It`, `Related Requirements`, `References`) are cut — `Try
   * It` is replaced by a single spoken bridge line, the other two emit
   * nothing — and the knowledge-check transition is appended once as the
   * final line. `What's Next` is still read (recap + preview). Articles omit
   * this; the article path is byte-for-byte unchanged when it is falsy.
   */
  lesson?: boolean;
  /** Spoken line that replaces the `Try It` section body in lesson mode. */
  tryItBridge?: string;
  /**
   * Spoken framing line prepended before a Configuration Walkthrough section
   * in lesson mode (ADR-106/107 keep + bridge). The walkthrough body is NOT
   * cut (unlike Try It) — the bridge reframes the mouse-click steps for a
   * listener, then the section content (sequence + why + traps) is read as
   * normal. Defaults to a single em-dash-free line.
   */
  walkthroughBridge?: string;
  /** Closing knowledge-check hand-off, appended last in lesson mode. */
  knowledgeCheckTransition?: string;
  /**
   * Spoken lead-in emitted once before a `<TLDR>` block's bullets
   * (t_41323d25). Setting it must never spell the token "TLDR": the block is
   * introduced, not named. Defaults to the decisions the lesson settles
   * (`The decisions this lesson settles:`) in lesson mode, and to the block's
   * own on-page title (`The short version:`) in article mode.
   */
  tldrLeadIn?: string;
  /**
   * Spoken lead-in emitted once before a `<KeyTakeaways>` block's items
   * (t_41323d25). Defaults to `What to walk away with:`.
   */
  keyTakeawaysLeadIn?: string;
}

/** A figure's spoken-diagram source (mirrors contract SpokenDiagramSource). */
export interface SpokenDiagramInput {
  alt: string;
  /** Optional per-diagram override from a `description::` line. */
  description?: string;
}

const defaultLeadIn = (alt: string) => `Diagram: ${alt}.`;

/* Lesson-mode defaults (ADR-106/107). Em-dash-free spoken copy. */
const DEFAULT_TRY_IT_BRIDGE =
  "This lesson includes a hands-on exercise you can do in your sandbox.";
const DEFAULT_WALKTHROUGH_BRIDGE =
  "Here is how this is configured in a sandbox. I will walk through the steps and the reasoning. You can run the exact clicks when you are back at the UI.";
const DEFAULT_KC_TRANSITION =
  "That's the lesson. When you're ready, return to the lesson page to complete the knowledge check and test what you've heard.";

/*
 * House-format MDX block framing (t_41323d25). The blocks stay in the
 * narration — Chris's instruction (2026-12-03) is to keep them and introduce
 * them naturally, never to cut them or read them as raw bullets. Each lead-in
 * is emitted once per block, ends in a colon so the fragments that follow
 * parse as the list they are, and the token "TLDR" is never spoken.
 */
const DEFAULT_TLDR_LEAD_IN = "The decisions this lesson settles:";
/* `<TLDR>` renders with this as its visible title (src/components/MDX/TLDR.tsx),
 * so article narration says what the page says. */
const DEFAULT_ARTICLE_TLDR_LEAD_IN = "The short version:";
const DEFAULT_TAKEAWAYS_LEAD_IN = "What to walk away with:";
/*
 * 282 of the 291 `<KeyTakeaways>` blocks sit directly under a section cue that
 * already frames the recap (`## What a consultant should walk away with`), so
 * repeating that framing would stutter (`Section: What a consultant should
 * walk away with. What to walk away with:`). After a section cue the block is
 * introduced as the recap that follows, not re-announced.
 */
const DEFAULT_TAKEAWAYS_CONTINUATION = "Here is the recap:";
/** A section cue line, i.e. what the heading branch just emitted. */
const isSectionCue = (line: string): boolean => line.startsWith("Section: ");

/** Spoken ordinals for `<Step>` cues; past twelve the numeral reads fine. */
const STEP_ORDINALS = [
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
];

/** `1` -> `Step one:`, `13` -> `Step 13:` */
const stepCue = (ordinal: number): string =>
  `Step ${STEP_ORDINALS[ordinal - 1] ?? ordinal}:`;

/**
 * Interactive-heading classifier for lesson mode (ADR-106). The interactive
 * set a listener cannot act on is tiny and closed: `Try It` (with an optional
 * `: <subtitle>` suffix), `Related Requirements`, and `References`. Matching
 * is on the NORMALIZED heading text (trim + lowercase + collapse whitespace)
 * and anchored to the heading start, so near-miss headings that merely
 * contain the words ("Spotting invented references", "The try-it: run your
 * own extraction loop") do NOT match. Everything else is learning by default.
 */
const isTryIt = (normalized: string) => /^try it([:\s]|$)/.test(normalized);
const isExactInteractive = (normalized: string) =>
  normalized === "related requirements" || normalized === "references";

/**
 * Walkthrough-heading classifier for lesson mode (ADR-106/107 keep + bridge).
 * A Configuration Walkthrough section is written for a reader at the UI
 * (mouse-click steps), so the clicks are un-actionable to a listener — but it
 * is where the mechanism and exam traps live, so it is NOT cut (unlike Try
 * It). Instead a spoken framing line is prepended and the body is read as
 * normal. The heading text varies across lessons ("Configuration
 * Walkthrough", "Configuration steps", "Setup walkthrough", "Walkthrough"),
 * so matching is anchored to the heading start on the NORMALIZED text and
 * accepts a `configuration`/`config`/`setup` prefix followed by
 * `walkthrough`/`steps`, or a bare `walkthrough`. Near-miss headings that
 * merely contain the words ("Configuration: models and providers") do NOT
 * match.
 */
const isWalkthrough = (normalized: string) =>
  /^walkthrough([:\s]|$)/.test(normalized) ||
  /^(configuration|config|setup)\s+(walkthrough|steps?)([:\s]|$)/.test(normalized);

/** Normalize a heading's text for the interactive classifier. */
const normalizeHeading = (text: string): string =>
  text.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * GFM table markup — a delimiter row (`| --- | :-- |`, `---|---`, `| :---: |`).
 * Pure markup: it must never be spoken. A line qualifies when, after removing
 * pipes, colons, hyphens and whitespace, nothing is left, and it carries at
 * least one pipe or hyphen. `flattenLine`'s horizontal-rule check cannot see
 * it, because `--- ---` has interior spaces, so real lessons used to be read
 * aloud as `--- --- ---` (t_58c81fcf).
 */
function isTableSeparatorRow(line: string): boolean {
  const s = line.trim();
  if (!s || !/[|-]/.test(s)) return false;
  return s.replace(/[|:\s-]+/g, "") === "";
}

/** A line that carries a GFM cell delimiter (a table header or body row). */
const isTableRowLine = (line: string): boolean => line.trim().includes("|");

/**
 * Split a table row into its raw cells. The outer pipes are dropped, and a
 * pipe that is CONTENT rather than a delimiter — inside an inline-code span
 * or backslash-escaped (`\|`) — is kept in the cell instead of splitting it.
 */
const splitTableRow = (line: string): string[] => {
  const s = line.trim();
  const cells: string[] = [];
  let cell = "";
  let inCode = false;
  for (let k = 0; k < s.length; k++) {
    const ch = s[k];
    if (ch === "\\" && s[k + 1] === "|") {
      cell += "|";
      k += 1;
      continue;
    }
    if (ch === "`") {
      inCode = !inCode;
      cell += ch;
      continue;
    }
    if (ch === "|" && !inCode) {
      cells.push(cell);
      cell = "";
      continue;
    }
    cell += ch;
  }
  cells.push(cell);
  // the outer pipes leave an empty first/last cell — drop those, but keep a
  // genuinely empty middle cell's neighbours intact
  if (cells.length > 1 && cells[0].trim() === "") cells.shift();
  if (cells.length > 1 && cells[cells.length - 1].trim() === "") cells.pop();
  return cells;
};

/**
 * Strip a single trailing sentence-ending punctuation (`.`, `!`, `?`) from a
 * diagram's resolved text before the lead-in wraps it. Real lesson diagram
 * alts already end in a period, so without this the default lead-in's own `.`
 * produces a double stop (`...or products..`) that a TTS engine reads as two
 * pauses. Only the LAST punctuation char is removed — the lead-in supplies the
 * sentence-ending stop, so the spoken line always ends in exactly one.
 */
const stripTrailingSentencePunctuation = (text: string): string =>
  text.replace(/[.!?]$/, "");

/** Lowercase, punctuation-free form used to compare a step title to its body. */
const normalizeForMatch = (text: string): string =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Does this step's body already say its title? Most `<Step>` bodies in the
 * corpus open by repeating their title verbatim (`In Setup, open Report
 * Types...`), and the content generator truncates some long titles mid-word
 * (`... and verify the conne`). Speaking both halves would stutter the
 * listener, and speaking the truncated title alone would say a broken
 * sentence, so the body's fuller wording wins. A title whose every word but
 * the last already opens the body counts as the same opening (the truncated
 * and compressed-title cases).
 */
function stepBodyOpensWithTitle(title: string, body: string): boolean {
  const t = normalizeForMatch(title);
  const b = normalizeForMatch(body);
  if (!t || !b) return false;
  if (b === t || b.startsWith(`${t} `)) return true;
  const words = t.split(" ");
  if (words.length < 3) return false;
  const stem = words.slice(0, -1).join(" ");
  return stem.length >= 12 && b.startsWith(`${stem} `);
}

/**
 * One spoken `<Step>` line: the ordinal cue, the title as its own clause, then
 * the body. The title leaves the cue when the body already opens with it, so a
 * title is spoken exactly once per step and a truncated title is never the
 * spoken version.
 */
function speakStep(title: string, body: string, ordinal: number): string {
  const cue = stepCue(ordinal);
  const spokenTitle = flattenLine(title);
  const spokenBody = body.trim();
  if (!spokenBody) {
    return spokenTitle
      ? `${cue} ${stripTrailingSentencePunctuation(spokenTitle)}.`
      : "";
  }
  if (!spokenTitle || stepBodyOpensWithTitle(spokenTitle, spokenBody)) {
    return `${cue} ${spokenBody}`;
  }
  return `${cue} ${stripTrailingSentencePunctuation(spokenTitle)}. ${spokenBody}`;
}

/** Strip the `---` frontmatter block; returns the MDX body unchanged if absent. */
export function stripFrontmatter(raw: string): string {
  const lines = raw.split("\n");
  if (lines[0]?.trim() !== "---") return raw;
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  if (end === -1) return raw;
  return lines.slice(end + 1).join("\n");
}

/** Collapse a single markdown line into plain spoken prose. */
export function flattenLine(line: string): string {
  // A GFM table delimiter row (`| --- | :-- |`, `---|---`) is pure markup and
  // must never be spoken. This has to run before the horizontal-rule check
  // below, which rejects `--- ---` because of its interior spaces and let the
  // delimiter be read aloud as raw dashes (t_58c81fcf).
  if (isTableSeparatorRow(line)) return "";

  let s = line;

  // Code-fence delimiters carry no prose — drop a line that opens/closes a
  // fence. Handles bare ```, a language-tagged opener ```json, and ~~~.
  if (/^\s*(```|~~~)/.test(s)) {
    const after = s.replace(/^\s*(```|~~~)/, "").trim();
    const residue = after.replace(/[`~]/g, "").trim();
    // Only a short info-string (```json) or delimiters → no prose; drop.
    if (residue.length === 0 || (after.length <= 16 && !/\s/.test(residue))) return "";
  }

  // Protect inline-code spans: tokenize their literal contents so the HTML
  // strip below can't eat an angle-bracketed token (e.g. `` `<Item>` ``).
  const codeTokens: string[] = [];
  s = s.replace(/`([^`]+)`/g, (_, body) => {
    codeTokens.push(body);
    return `\u0000${codeTokens.length - 1}\u0000`;
  });

  // links: keep the label, drop the URL — `[label](url)` -> `label`
  s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  // raw HTML tags / bare autolink URLs: strip tags but keep wrapped prose
  // (`<strong>bold</strong>` -> `bold`; `<br>` -> nothing) so no markup text
  // is ever spoken, yet real sentence content survives
  s = s.replace(/<[^>]+>/g, "");
  // stray backtick fence markers that survived -> space
  s = s.replace(/`+/g, " ");
  // emphasis / strikethrough / blockquote / heading / pipe markers -> space
  s = s.replace(/[*_~#>|]+/g, " ");
  // footnote markers [^n]
  s = s.replace(/\[\^\d+\]/g, "");
  // strip leading list / bullet / numeric / blockquote markers
  // (`- x`, `* x`, `+ x`, `1. x`, `1) x`, `> x`, `## x`)
  s = s.replace(/^\s*(?:(?:[-*+]\s+)|(?:\d+[.)]\s+)|(?:>\s*)|(?:[#]+\s+))+/i, "");
  // horizontal-rule only lines (`---`, `***`) -> nothing
  if (/^[\s]*[-*_]{3,}[\s]*$/.test(s)) return "";
  // collapse whitespace
  s = s.replace(/\s+/g, " ").trim();
  // restore protected inline-code literals (after ALL stripping so `>` /
  // `=` / leading-space tokens inside backticks survive verbatim)
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => codeTokens[Number(i)]);
  return s;
}

/**
 * Convert article MDX into speakable narration text.
 * Returns normalized prose (newlines preserved per line), or "" for empty input.
 */
export function mdxToNarration(
  mdx: string,
  opts: NarrationOverrides = {},
): string {
  if (!mdx || !mdx.trim()) return "";
  const leadIn = opts.leadIn ?? defaultLeadIn;

  const body = stripFrontmatter(mdx);
  // resolve a diagram's spoken text: description:: override wins, else alt.
  // Normalize trailing sentence punctuation so the lead-in's own `.` never
  // produces a double stop (real lesson alts already end in a period).
  const resolveDiagram = (src: SpokenDiagramInput) => {
    const text = src.description?.trim() ? src.description : src.alt;
    return leadIn(stripTrailingSentencePunctuation(text));
  };

  const lines = body.split("\n");
  const out: string[] = [];
  // The trailing GFM citation block (its auto-generated "Sources" heading is
  // produced by the renderer, so it is NOT present in the MDX — the block is a
  // run of footnote *definition* lines `[^n]: ...`). Speak the summary once.
  let sourcesSpoken = false;

  // Lesson mode (ADR-106/107): while inside an interactive section (Try It /
  // Related Requirements / References), skip every line until a heading at
  // level <= the interactive heading's level arrives, then route that heading
  // normally (so `What's Next` is read). skipLevel === 0 means "not skipping".
  const lesson = Boolean(opts.lesson);
  const tryItBridge = opts.tryItBridge ?? DEFAULT_TRY_IT_BRIDGE;
  const walkthroughBridge = opts.walkthroughBridge ?? DEFAULT_WALKTHROUGH_BRIDGE;
  const kcTransition = opts.knowledgeCheckTransition ?? DEFAULT_KC_TRANSITION;
  const tldrLeadIn =
    opts.tldrLeadIn ??
    (lesson ? DEFAULT_TLDR_LEAD_IN : DEFAULT_ARTICLE_TLDR_LEAD_IN);
  const takeawaysLeadIn =
    opts.keyTakeawaysLeadIn ?? DEFAULT_TAKEAWAYS_LEAD_IN;
  // `<Steps>` sequence state: the ordinal advances once per `<Step>`, and a
  // step's title is held until its first body line so the two can be merged
  // into one spoken sentence (t_41323d25).
  let stepOrdinal = 0;
  let pendingStep: { title: string; ordinal: number } | null = null;
  const flushPendingStep = () => {
    if (!pendingStep) return;
    const line = speakStep(pendingStep.title, "", pendingStep.ordinal);
    pendingStep = null;
    if (line) out.push(line);
  };
  /** Attach a step's pending title to the first line of its body. */
  const withPendingStep = (line: string): string => {
    if (!line || !pendingStep) return line;
    const step = pendingStep;
    pendingStep = null;
    return speakStep(step.title, line, step.ordinal);
  };
  let skipLevel = 0;
  let tryItBridged = false;
  let walkthroughBridged = false;
  // True once any actual LEARNING line (heading, diagram, body prose) is
  // emitted. The Try It bridge alone is not lesson content, so a degenerate
  // interactive-only lesson must NOT get a KC hand-off pointing at a quiz
  // that never followed (ADR-107: transition appended only if learning was).
  let learningEmitted = false;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Heading: # ... -> "Section: ...." (also the section-boundary signal that
    // clears lesson-mode skipping).
    const heading = /^(#{1,6})\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushPendingStep();
      const level = heading[1].length;
      const text = flattenLine(heading[2]);
      const normalized = normalizeHeading(heading[2]);

      // A heading at level <= the interactive section's level ends the skip.
      if (skipLevel > 0 && level <= skipLevel) skipLevel = 0;

      if (lesson && skipLevel === 0) {
        if (isTryIt(normalized)) {
          // Interactive: replace the whole section body with one bridge line.
          skipLevel = level;
          if (!tryItBridged) {
            tryItBridged = true;
            out.push(tryItBridge);
          }
          continue;
        }
        if (isExactInteractive(normalized)) {
          // Interactive: skip the section body, emit nothing.
          skipLevel = level;
          continue;
        }
        if (isWalkthrough(normalized)) {
          // Keep + bridge (ADR-106/107): prepend a spoken framing line, then
          // fall through to read the section body as normal. Unlike Try It,
          // the walkthrough is NOT cut — the sequence, why, and traps must
          // still come through to the listener.
          if (!walkthroughBridged) {
            walkthroughBridged = true;
            out.push(walkthroughBridge);
          }
        }
      }

      if (text && level > 1 && !/^sources$/i.test(text)) {
        // Emit a section cue for h2+ headings. The h1 is the document title
        // (already shown on the page), so speaking it is redundant — and it
        // has no matching block in the player's scroll-sync extraction, so an
        // h1 cue segment would mis-align and jump the page past the opening
        // paragraphs (t_<lesson-followalong>). Skip it.
        out.push(`Section: ${text}.`);
        learningEmitted = lesson;
      }
      else if (/^sources$/i.test(text) && !sourcesSpoken) {
        // trailing Sources citation list — don't read URLs verbatim
        sourcesSpoken = true;
        out.push("Sources are listed at the end of the article.");
      }
      continue;
    }
    // Inside a skipped interactive section: drop paragraphs, diagrams,
    // footnote definitions, and deeper headings until the boundary above.
    if (skipLevel > 0) continue;

    /*
     * House-format MDX blocks (t_41323d25). The tags are markup and are never
     * spoken, but each block needs a spoken frame so a listener knows a
     * summary, a sequence, or a recap is starting. Framing is triggered by the
     * OPEN tag alone, so a block split by blank lines still gets exactly one
     * lead-in; two blocks of the same kind in one document get two.
     */
    if (/^<TLDR(\s[^>]*)?>$/i.test(trimmed)) {
      out.push(tldrLeadIn);
      if (lesson) learningEmitted = true;
      continue;
    }
    if (/^<KeyTakeaways(\s[^>]*)?>$/i.test(trimmed)) {
      // After a section cue the recap is already announced, so introduce it as
      // the recap that follows rather than repeating the heading's framing. A
      // caller-supplied lead-in always wins over that continuation.
      const afterSectionCue = isSectionCue(out[out.length - 1] ?? "");
      out.push(
        afterSectionCue && opts.keyTakeawaysLeadIn === undefined
          ? DEFAULT_TAKEAWAYS_CONTINUATION
          : takeawaysLeadIn,
      );
      if (lesson) learningEmitted = true;
      continue;
    }
    // `<Steps>` opens a fresh sequence; each `<Step>` advances the ordinal.
    if (/^<Steps(\s[^>]*)?>$/i.test(trimmed)) {
      flushPendingStep();
      stepOrdinal = 0;
      continue;
    }
    if (/^<\/Steps>$/i.test(trimmed)) {
      flushPendingStep();
      continue;
    }
    const stepOpen = /^<Step(?:\s([^>]*))?>$/i.exec(trimmed);
    if (stepOpen) {
      flushPendingStep();
      stepOrdinal += 1;
      const titleMatch = /title\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(
        stepOpen[1] ?? "",
      );
      pendingStep = {
        title: titleMatch?.[1] ?? titleMatch?.[2] ?? "",
        ordinal: stepOrdinal,
      };
      continue;
    }
    if (/^<\/Step>$/i.test(trimmed)) {
      flushPendingStep();
      continue;
    }

    // Diagram image line: ![alt](<path>)
    const img = /^!\[([^\]]*)\]\(([^)]+)\)/.exec(trimmed);
    if (img) {
      flushPendingStep();
      const alt = img[1] || "";
      // consume an immediately-following `description:: ` override
      const next = lines[i + 1]?.trim() ?? "";
      let description: string | undefined;
      if (next.startsWith("description::")) {
        description = next.slice("description::".length).trim();
        i += 1; // swallow the description line
      }
      const text = resolveDiagram({ alt, description });
      if (text) {
        out.push(text);
        if (lesson) learningEmitted = true;
      }
      continue;
    }

    // Footnote *definition* line `[^n]: <citation>` — the GFM Sources block.
    // Real articles never carry a `## Sources` heading in source (the renderer
    // auto-generates it), so the block is just these lines at the end. They
    // are citations, not prose: never read the title/URL aloud. Emit the
    // summary sentence once at the top of the block, then skip the rest.
    if (/^\[\^\d+\]\s*:/.test(trimmed)) {
      if (!sourcesSpoken) {
        sourcesSpoken = true;
        out.push("Sources are listed at the end of the article.");
      }
      continue;
    }

    // GFM table block: a header row followed by a delimiter row. Speak it AS a
    // table — one lead-in naming the columns, then one line per body row with
    // each cell its own clause — instead of flattening the header and body
    // rows into unlabeled word runs (t_58c81fcf). The delimiter row and the
    // header row are never read as data.
    if (isTableRowLine(trimmed) && isTableSeparatorRow(lines[i + 1] ?? "")) {
      flushPendingStep();
      const headers = splitTableRow(trimmed)
        .map(flattenLine)
        .filter(Boolean);
      if (headers.length > 0) {
        out.push(
          `Table: ${headers.map(stripTrailingSentencePunctuation).join(", ")}.`,
        );
        if (lesson) learningEmitted = true;
      }
      let rowNumber = 0;
      let j = i + 2;
      while (j < lines.length && isTableRowLine(lines[j])) {
        const cells = splitTableRow(lines[j])
          .map(flattenLine)
          .filter(Boolean);
        if (cells.length > 0) {
          rowNumber += 1;
          out.push(
            `Row ${rowNumber}: ${cells
              .map(stripTrailingSentencePunctuation)
              .join(". ")}.`,
          );
          if (lesson) learningEmitted = true;
        }
        j += 1;
      }
      i = j - 1; // resume at the first line after the table body
      continue;
    }

    // A bare delimiter row (table syntax without its header, or a horizontal
    // rule written with gaps) is never spoken.
    if (isTableSeparatorRow(trimmed)) continue;

    if (trimmed.startsWith("description::")) continue; // stray override line

    out.push(withPendingStep(flattenLine(trimmed)));
    if (lesson) learningEmitted = true;
  }

  // A `<Step>` whose body never arrived still gets its cue and title.
  flushPendingStep();

  // Lesson mode: append the knowledge-check transition once, as the final
  // line, only if learning content was actually emitted (ADR-107).
  if (lesson && learningEmitted) out.push(kcTransition);

  return out.filter(Boolean).join("\n");
}
