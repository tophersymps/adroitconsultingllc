# Adroit Consulting brand reference

**Reference, not deliverable.** These sheets are never shipped to a client. A client document carries
the mark, the palette and the type; it never carries the mood board, and it never carries this folder.

**One entity per file.** Adroit Consulting only. No other company's name, colour, asset or template
appears anywhere in this set.

## The sheets

| Sheet | Question it answers |
|---|---|
| `01-moodboard.html` | What does an Adroit artifact look and feel like? Navy structural field, off-white paper, one carmine band, red held for action, editorial density, negative display tracking. |
| `02-palette.html` | What is each colour for, what surface does it actually sit on, and what is its measured ratio there? Carries the two-accent split: carmine `#A50044` for the band and the live call to action, red `#C8102E` for the interactive accent, and red is never decoration. |
| `03-type-specimen.html` | Which face at which size, weight and tracking, and what each one must not be used for. Inter 300 to 800, Newsreader 400 to 600 for reading prose, SF Mono for evidence literals, the negative display tracking at -0.025em with the positive-tracked caps counter-example, and the scale converted to points for print. |
| `04-logo-usage.html` | Which mark variant goes on which ground, the clear space measured from the height of the A, minimum sizes at 120 px full lockup, 32 px icon-only and 1 in / 25 mm print, the prohibited treatments shown, and the five places the written guidelines disagree with the files and the live site. |
| `05-application-sheet.html` | Planned (RA3). How a document from this company is laid out: cover plate, section header, table furniture, running footer, band. |
| `06-do-dont.html` | Planned (RA3). The failures, shown rather than described, each as a good and bad pair. |

Each sheet has a PNG export beside it in `screenshots/`, captured from a real browser render of the
committed HTML at twice the sheet width.

## How the values were established

Every colour, size, weight and tracking value in these sheets comes from one of two places, and from
nothing else:

1. **The live site**, read off adroit.io on 2026-12-14 with a real browser and recorded in
   `~/.hermes/plans/brand-site-scan-2026-12-14.md`. The raw capture sits in the same scratch folder as
   the scan (`brand-scan/adroit-io.json` plus the two shipped CSS bundles).
2. **The kit**, in `brand/logo/` and `brand/logo/guidelines/`.

Where the two disagree, **the live site wins**, and the disagreement is named on the sheet rather than
smoothed over. `02-palette.html` plate 06 records all three that were found.

## Contrast ratios are computed, not estimated

Every ratio on sheet 02 recomputes with the repository's own tool:

```bash
node scripts/contrast.js <fg-hex> <bg-hex>
```

It implements WCAG 2.x sRGB relative luminance. As a check on the tool, the three ratios the live-site
scan recorded by hand reproduce exactly: carmine `#A50044` on white 7.83:1, red `#C8102E` on white
5.88:1, red light `#E8354A` on white 4.17:1.

## Assets and type

- **The mark is the kit asset**, embedded whole as a data URI from `brand/logo/web/`. It is never a
  name typeset into text spans, and it is never recoloured beyond the approved variants.
- **Inter and Newsreader** are committed under `brand/fonts/` as latin and latin-ext variable woff2
  subsets from Google Fonts (SIL Open Font Licence 1.1), with the licence notices and provenance in
  `brand/fonts/LICENSES.md`. Each sheet also embeds the subsets it needs as data URIs so that it
  renders the company's real type from disk with no network.
- **The logo variants** used by sheet 04 are byte-for-byte copies under `reference/assets/logo/`,
  with their md5s and source paths in `reference/assets/logo/README.md`. Never redraw the mark.
- **No network request.** Each sheet opens from a file path with no server, no CDN and no fetched
  asset. There is no generated imagery in this set: atmosphere comes from the site's own hero field
  values and from CSS work, so a future worker cannot mistake an exploration for a brand asset.

## Consuming these sheets

Point at the sheet, not at a description. A downstream card should say "match `01-moodboard.html` and
`02-palette.html`", and check its output against the palette rather than re-deriving a palette from
prose. That is the failure these sheets exist to prevent: a document that carries the company's name
while carrying none of its identity.
