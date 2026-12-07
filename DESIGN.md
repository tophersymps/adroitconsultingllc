---
name: Adroit Consulting
description: "adroit.io design system: navy structure, one signal red, editorial density. Light-first, with dark mode as a token remap rather than a second palette."
colors:
  primary: "{colors.navy}"
  navy: "#0B1D3A"
  navy-light: "#132D54"
  navy-dark: "#060F1F"
  red: "#C8102E"
  red-dark: "#A00D24"
  red-light: "#E8354A"
  off-white: "#F7F8FA"
  carmine: "#A50044"
  carmine-dark: "#8A003A"
  carmine-light: "#C1175F"
  charcoal: "#1F2937"
  charcoal-light: "#374151"
  slate: "#4B5563"
  navy-royal: "#004D98"
  navy-royal-dark: "#003B75"
  navy-royal-light: "#0062C4"
  gray-50: "#F9FAFB"
  gray-100: "#F3F4F6"
  gray-200: "#E5E7EB"
  gray-300: "#D1D5DB"
  gray-400: "#9CA3AF"
  gray-450: "#646d7c"
  gray-500: "#6B7280"
  gray-600: "#4B5563"
  gray-700: "#374151"
  gray-800: "#1F2937"
  gray-900: "#111827"
  sky: "#0EA5E9"
  sky-light: "#E0F2FE"
  emerald: "#10B981"
  emerald-light: "#D1FAE5"
  amber: "#F59E0B"
  amber-light: "#FEF3C7"
  amber-700: "#B45309"
  amber-800: "#92400E"
  pink: "#EC4899"
  pink-light: "#FCE7F3"
  avatar-1: "#0B1D3A"
  avatar-2: "#132D54"
  avatar-3: "#C8102E"
  avatar-4: "#A00D24"
typography:
  display:
    fontFamily: "Inter"
    fontSize: 48px
    fontWeight: 800
    lineHeight: 1.05
    letterSpacing: -0.03em
  headline:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: -0.02em
  section:
    fontFamily: "Inter"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.02em
  title:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: -0.01em
  lead:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0em
  body:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.65
    letterSpacing: 0em
  body-sm:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
  label:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0.08em
  mono:
    fontFamily: "SF Mono"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 6px
  md: 8px
  lg: 12px
  xl: 16px
  panel: 20px
spacing:
  1: 4px
  2: 8px
  3: 12px
  4: 16px
  5: 20px
  6: 24px
  7: 28px
  8: 32px
  10: 40px
  14: 56px
  24: 96px
components:
  site-header:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.navy}"
    typography: "{typography.body-sm}"
  site-footer:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.gray-300}"
    typography: "{typography.body-sm}"
  primary-action:
    backgroundColor: "{colors.red}"
    textColor: "#FFFFFF"
    rounded: "{rounded.lg}"
    typography: "{typography.body-sm}"
    padding: "12px 20px"
  secondary-action:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.navy}"
    rounded: "{rounded.lg}"
    typography: "{typography.body-sm}"
    padding: "12px 20px"
  blog-card:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.navy}"
    rounded: "{rounded.xl}"
  article-body:
    backgroundColor: "{colors.off-white}"
    textColor: "{colors.charcoal}"
    typography: "{typography.body}"
  article-callout:
    backgroundColor: "{colors.gray-100}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.lg}"
    padding: "20px 24px"
  callout-proof:
    backgroundColor: "{colors.emerald-light}"
    textColor: "#047857"
    rounded: "{rounded.lg}"
  callout-warning:
    backgroundColor: "{colors.amber-light}"
    textColor: "{colors.amber-700}"
    rounded: "{rounded.lg}"
  status-chip:
    backgroundColor: "{colors.gray-100}"
    textColor: "{colors.gray-600}"
    rounded: "999px"
    typography: "{typography.label}"
  course-card:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.navy}"
    rounded: "{rounded.xl}"
  admin-sidebar:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.gray-300}"
  paywall-panel:
    backgroundColor: "{colors.navy-light}"
    textColor: "{colors.off-white}"
    rounded: "{rounded.panel}"
  form-field:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.md}"
    typography: "{typography.body-sm}"
  article-link:
    backgroundColor: "{colors.off-white}"
    textColor: "{colors.red}"
    typography: "{typography.body}"
  primary-action-hover:
    backgroundColor: "{colors.red-dark}"
    textColor: "#FFFFFF"
    rounded: "{rounded.lg}"
  focus-ring:
    backgroundColor: "{colors.red-light}"
  inverse-deep:
    backgroundColor: "{colors.navy-dark}"
  marketing-band:
    backgroundColor: "{colors.carmine}"
    textColor: "#FFFFFF"
    typography: "{typography.lead}"
  marketing-band-hover:
    backgroundColor: "{colors.carmine-dark}"
    textColor: "#FFFFFF"
  marketing-band-accent:
    backgroundColor: "{colors.carmine-light}"
  marketing-body-strong:
    backgroundColor: "{colors.off-white}"
    textColor: "{colors.charcoal-light}"
    typography: "{typography.body}"
  marketing-secondary:
    backgroundColor: "{colors.off-white}"
    textColor: "{colors.slate}"
    typography: "{typography.body-sm}"
  marketing-royal:
    backgroundColor: "{colors.navy-royal}"
    textColor: "#FFFFFF"
  marketing-royal-hover:
    backgroundColor: "{colors.navy-royal-dark}"
    textColor: "#FFFFFF"
  marketing-royal-accent:
    backgroundColor: "{colors.navy-royal-light}"
  page-surface:
    backgroundColor: "{colors.gray-50}"
  muted-caption:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.gray-450}"
    typography: "{typography.label}"
  muted-copy:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.gray-500}"
    typography: "{typography.body-sm}"
  data-label:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.gray-600}"
    typography: "{typography.label}"
  body-strong:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.gray-700}"
    typography: "{typography.body}"
  heading-ink:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.gray-800}"
    typography: "{typography.section}"
  heading-ink-max:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.gray-900}"
    typography: "{typography.headline}"
  disabled-control:
    backgroundColor: "#FFFFFF"
    textColor: "{colors.gray-400}"
    rounded: "{rounded.md}"
  practice-accent-salesforce:
    backgroundColor: "{colors.sky}"
  practice-tint-salesforce:
    backgroundColor: "{colors.sky-light}"
  practice-accent-engineering:
    backgroundColor: "{colors.emerald}"
  practice-accent-ai:
    backgroundColor: "{colors.amber}"
  practice-accent-marketing:
    backgroundColor: "{colors.pink}"
  practice-tint-marketing:
    backgroundColor: "{colors.pink-light}"
  divider:
    backgroundColor: "{colors.gray-200}"
  callout-warning-strong:
    backgroundColor: "{colors.amber-light}"
    textColor: "{colors.amber-800}"
    rounded: "{rounded.lg}"
  avatar-navy:
    backgroundColor: "{colors.avatar-1}"
    textColor: "#FFFFFF"
    rounded: "999px"
  avatar-navy-light:
    backgroundColor: "{colors.avatar-2}"
    textColor: "#FFFFFF"
    rounded: "999px"
  avatar-red:
    backgroundColor: "{colors.avatar-3}"
    textColor: "#FFFFFF"
    rounded: "999px"
  avatar-red-dark:
    backgroundColor: "{colors.avatar-4}"
    textColor: "#FFFFFF"
    rounded: "999px"
---

# Design System: Adroit Consulting

## Overview

Adroit Consulting is an institutional brand built for technical buyers. The structure is deep navy, the interaction driver is a single signal red, and the layout reads like a publication: a real grid, a visible measure, restrained chrome. Light is the default surface; dark mode is the same system with the semantic layer remapped.

Three characteristics define the system:

- **One accent.** Red is the only colour that means "act". Blue, green, amber and pink exist as practice-area signals, never as decoration.
- **Editorial density.** Small labels, tight display tracking, and long-form body copy at a readable measure. The site earns authority by being readable, not by being loud.
- **Semantic tokens over literals.** Pages consume `--surface-*`, `--ink-*`, `--border-*` and `--accent`, which is what makes the dark remap a one-block change. Palette tokens are the raw stock those semantics are built from.

This file is the documented contract, not the build input. `src/app/globals.css` remains the source of truth because it carries what this schema cannot express: 14 elevation tokens, rgba tints, gradients, aliased tokens, and the `html.dark` remap. See "Elevation & Depth" and "Do's and Don'ts".

## Colors

### Brand navy

- **Navy (#0B1D3A):** the primary ink on light surfaces and the inverse surface itself (footer, admin sidebar, inverse cards).
- **Navy Light (#132D54):** raised inverse panels, dividers inside inverse surfaces, paywall panel.
- **Navy Dark (#060F1F):** the deepest inverse field, used sparingly for contrast inside inverse surfaces.

### Accent red

- **Red (#C8102E):** primary action fill, link colour, active state. 5.88:1 against white.
- **Red Dark (#A00D24):** hover state and the on-tint text variant. 6.40:1 on the light red tints.
- **Red Light (#E8354A):** focus ring and dark-surface accent only. It measures 4.17:1 on white, so it never carries body text on a light surface.

### Marketing brand (merged namespace)

The marketing site brought its own palette and it lives alongside navy and red rather than replacing it. **Carmine (#A50044)**, with dark and light variants, is the marketing band accent at 7.83:1 against white. **Charcoal (#1F2937)** and **Charcoal Light (#374151)** are marketing body text. **Slate (#4B5563)** is secondary marketing copy. **Navy Royal (#004D98)** and its variants are the royal-blue support accent on marketing surfaces. These never theme-flip: they are brand constants.

### Neutral ladder

**Gray 50 to 900** is the standard Tailwind ladder, plus **Gray 450 (#646D7C)**, a caption step that exists because gray 400 (2.54:1 on white) is too light for text and gray 500 (4.83:1) is too dark for the quietest metadata. Gray 450 measures 5.22:1 and is the floor for muted copy.

### Signal hues

Hue encodes which practice a card belongs to, and success or warning state:

- **Sky:** Salesforce practice.
- **Emerald:** engineering and verified state. Emerald 700 (`#047857`) is the text-on-tint variant at 4.84:1 on the light emerald tint.
- **Amber:** AI practice and warnings. Amber 700 (4.51:1) and Amber 800 (6.37:1) are the text-on-tint steps.
- **Pink:** marketing practice.

Category glows in the elevation layer use these same hues, so a card's glow and its label agree.

The `primary` key in the token map is the role name for `navy`; tools that expect a primary/secondary/neutral convention read it without us duplicating a value.

### Avatar palette

Four deterministic initials colours (navy, navy light, red, red dark). All four pass AA with white initials.

### Named Rules

**The One Accent Rule.** Red means interaction. A second saturated colour on the same surface is either a practice signal or a defect.

**The Contrast Floor Rule.** Body copy and links hold 4.5:1 against their own surface. Decorative borders and dividers may sit at 3:1. The focus ring is non-text: 3:1 against the adjacent surface, and it must remain visible in both themes.

**The Theme Parity Rule.** Dark mode remaps `surface`, `ink`, `border` and `accent` only. Palette tokens do not flip, and category hues keep their identity in both themes.

**The No Literal Colours Rule.** Article and component CSS consumes tokens. A literal colour inside a themed block is how a component ends up unreadable in dark mode.

## Typography

Inter carries the narrative; SF Mono carries code, identifiers and tabular data.

The scale below is the set of Tailwind sizes this codebase actually uses, documented with the values those classes compile to. The usage distribution is honest about the system: `text-xs` (280 uses) and `text-sm` (163) dominate, display sizes are reserved for page openings, and `text-5xl`/`text-6xl` appear twice each and should stay rare.

### Hierarchy

- **Display** (800, 48px, 1.05, -0.03em): page openings only.
- **Headline** (800, 36px, 1.1): section leads and article titles.
- **Section** (700, 30px, 1.2): h2 level inside long-form pages.
- **Title** (700, 24px, 1.3): card and panel titles.
- **Lead** (400, 20px, 1.6): standfirst paragraph.
- **Body** (400, 16px, 1.65): default reading size.
- **Body Small** (400, 14px, 1.55): UI copy, table cells, card metadata.
- **Label** (600, 12px, 1.4, 0.08em): eyebrows, chips, column headers.
- **Mono** (400, 14px, 1.5): code, IDs, numeric data.

Weights in use: bold (394), semibold (385), medium (99), extrabold (86), normal (1). Extrabold belongs to display and headline only.

### Named Rules

**The One Family Rule.** One sans for prose, one mono for data. No display serif, no decorative face.

**The Tracking Rule.** Negative tracking below 24px display sizes; positive tracking (0.08em and up) only on uppercase labels.

**The Legibility Floor Rule.** Nothing below 12px carries a sentence. 11px and 10px labels exist in the admin surface and are metadata, not prose.

## Layout

The spacing scale is 4px based and tokenized from 1 (4px) to 24 (96px). Long-form pages breathe on 96px section rhythm; app surfaces tighten to 12px to 24px.

- **Page gutter:** `--space-6` (24px).
- **Section rhythm:** `--space-24` (96px) between major marketing sections.
- **Card padding:** 22px (`--space-card-pad`), 20px to 24px for callouts.
- **Reading measure:** body copy stays inside a constrained column; tables and diagrams may break out.
- **Grid:** 12 columns on marketing surfaces, single column with a sticky aside on tool pages.

## Elevation & Depth

This section is deliberately prose. The DESIGN.md schema has no elevation token group, so the 14 shadow tokens below cannot be expressed as tokens, and inventing a `shadow:` block would be silently dropped (verified against the CLI: the key is ignored, with no lint error). Treat this list as documentation and keep the values in `globals.css`.

- **Card** (`--shadow-card`): the resting elevation for content cards, navy-tinted.
- **Card Hover** (`--shadow-card-hover`): lift plus a faint red tint.
- **Practice glows** (`--shadow-glow-sf`, `-react`, `-ai`, `-mkt`, `-ux`, `-pm`): a 1px hue ring plus a wide soft halo, one per practice area.
- **Menu** (`--shadow-menu`) and **Dialog** (`--shadow-dialog`): overlay layers.
- **Legacy scale** (`--shadow-sm` to `--shadow-xl`): Tailwind defaults, still used by older surfaces.

**The Flat-at-Rest Rule.** A static card uses a border and a tint before it uses a shadow. Glow is a category signal, never a decoration on a neutral card.

## Shapes

Radii are 6px (controls), 8px (inputs and small panels), 12px (cards and buttons), 16px (feature panels), 20px (large panels, paywall). Chips and avatars use `rounded-full` from Tailwind rather than a token. Nothing in the system uses a sharp corner.

## Components

- **Site header:** white surface, navy ink, gray 200 divider, card shadow. Sticky at the top and never translucent over content.
- **Site footer:** inverse navy surface, gray 300 ink, navy light dividers.
- **Primary action:** red fill, white label, 12px radius, 12px by 20px padding, semibold. One per view.
- **Secondary action:** white fill, navy label, gray 200 border, same geometry as the primary.
- **Blog card:** white surface, navy title, gray 200 border, 16px radius, card shadow that lifts on hover.
- **Article body:** off-white page surface, charcoal ink, body size at 1.65 line height.
- **Article callouts:** gray 100 surface with an emerald (proof) or amber (warning) variant; both use the 700 step for text on tint to clear 4.5:1.
- **Status chip:** gray 100 fill, gray 600 ink, 12px label size, full radius. Status colour is carried by a dot or border, not by the chip fill, so the chip stays legible in dark mode.
- **Course card:** white surface, navy title, 16px radius, gray 200 border.
- **Admin sidebar:** navy surface, gray 300 ink, navy light dividers, red selected state.
- **Paywall panel:** navy light surface, off-white ink, 20px radius.
- **Form field:** white fill, charcoal ink, gray 300 border, 8px radius, red focus ring.
- **Article link:** red ink on the off-white page surface, underline on hover.
- **Divider:** gray 200 is the default border and divider colour, at 3:1 against white as a non-text boundary.
- **Disabled control:** white fill, gray 400 label. 2.54:1 is below AA for text, which is correct here: WCAG 1.4.3 exempts inactive components, and the state must stay visibly distinct from enabled controls.

## Do's and Don'ts

**Do**

- Consume semantic tokens (`--surface-*`, `--ink-*`, `--border-*`, `--accent`) in anything that renders inside the themed app.
- Use one accent per surface and let the practice hue do the categorizing.
- Let content-shaped pages (blog index, tags, learn catalog, search) open directly on the content grid. No banner above the inventory.
- Use real numbers, real screenshots and real client names, or say plainly that the example is illustrative.

**Don't**

- Don't add a palette token without documenting it here: the CI check fails on undocumented `--color-*` tokens.
- Don't use red light as text on white (4.17:1) or gray 400 as text on white (2.54:1).
- Don't put a decorative gradient or glow on a neutral surface.
- Don't introduce a hero on a content-shaped page, an eyebrow label above a heading, `01`/`02` heading prefixes, fake live dots, or cards nested inside cards.
- Don't use em-dashes or spaced en-dashes in copy. Commas, colons and parentheses.
- Don't make DESIGN.md the build input for `globals.css`. The schema cannot express elevation, rgba tints, gradients, aliases or the dark remap; an export round-trip loses them.

