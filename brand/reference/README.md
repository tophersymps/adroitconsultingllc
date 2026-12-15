# Adroit Consulting brand reference

**Reference, not deliverable.** These sheets are never shipped to a client. A client document carries
the mark, the palette and the type; it never carries the mood board, and it never carries this folder.

**One entity per file.** Adroit Consulting only. No other company's name, colour, asset or template
appears anywhere in this set. A partner deliverable is produced by swapping the mark slot and the accent
on the partner plate of sheet 05, not by mixing identities in one file. The only non-Adroit names in the
set are the fictional placeholder HALCYON PARTNERS (with its HP monogram) in sheet 06 plate 05, labelled as a
placeholder on the sheet, and the unnamed partner placeholders PARTNER MARK and Partner entity on the partner
plate of sheet 05.

## The sheets

| Sheet | Question it answers | Who consumes it |
|---|---|---|
| `01-moodboard.html` | What does an Adroit artifact look and feel like? Navy structural field, off-white paper, one carmine band, red held for action, editorial density, negative display tracking. | Designer starting a new artifact; QA as the tone reference when a piece feels generic. |
| `02-palette.html` | What is each colour for, what surface does it actually sit on, and what is its measured ratio there? Carries the two-accent split: carmine `#A50044` for the band and the live call to action, red `#C8102E` for the interactive accent, and red is never decoration. | Designer and developer (hex values and roles); QA checking a palette against the live system. |
| `03-type-specimen.html` | Which face at which size, weight and tracking, and what each one must not be used for. Inter 300 to 800, Newsreader 400 to 600 for reading prose, SF Mono for evidence literals, the negative display tracking at -0.025em with the positive-tracked caps counter-example, and the scale converted to points for print. | Designer and developer (family, size, tracking, leading); QA when a document reads as not-Adroit. |
| `04-logo-usage.html` | Which mark variant goes on which ground, the clear space measured from the height of the A, minimum sizes at 120 px full lockup, 32 px icon-only and 1 in / 25 mm print, the prohibited treatments shown, and the five places the written guidelines disagree with the files and the live site. | Designer and developer (which file on which ground); QA; partner-facing work, where the mark slot is swapped. |
| `05-application-sheet.html` | How a document from this company is laid out at print size: the cover plate (light default and inverse), the running sheet furniture on A4 and US Letter, the register table and its continuation, the severity band with its computed greyscale proof, the callout in carmine and red, and the partner plate that swaps mark and accent with the layout unchanged. | Developer building a printed report or any document from the brand; QA; partner-facing work (plate 06 is the swap template). |
| `06-do-dont.html` | The failures, shown rather than described, each as a good and bad pair and each bad example labelled with why it is bad: a wordmark typeset as text spans, positive tracking with an off-palette accent, red spent as decoration, a band unreadable in greyscale, another entity's name and colour leaked in, a second system's type. | QA as the rejection checklist; designer learning the traps; partner-facing work (the entity-leak pair). |

Each sheet has a PNG export beside it in `screenshots/`, captured from a real browser render of the
committed HTML at twice the sheet width.

## Source of truth: the kit and the live-site scan, and the scan wins on conflict

Every colour, size, weight and tracking value in these sheets comes from one of two places, and from
nothing else:

1. **The live site**, read off adroit.io on 2026-12-14 with a real browser and recorded in
   `~/.hermes/plans/brand-site-scan-2026-12-14.md`. The raw capture sits in the same scratch folder as
   the scan (`brand-scan/adroit-io.json` plus the two shipped CSS bundles).
2. **The kit**, in `brand/logo/` and `brand/logo/guidelines/`.

**Where the two disagree, the live site wins**, and the disagreement is named on the sheet rather than
smoothed over. `02-palette.html` plate 06 records all three that were found; `04-logo-usage.html` plate 06 records five; `05-application-sheet.html` records the one that reaches print in
the CHECKS block after plate 06 (and in the plate 01 inverse note): on the inverse ground the band accent is
carmine light `#C1175F`, which is 3.24:1 on the deepest navy and 2.32:1 on the raised panel, so it is a rule
and a fill there and never a label.

The document application in sheet 05 is derived, not remembered: its band tokens are the palette from
sheet 02 given a print job (ink, tint, stroke weight, pips, word), its type is the scale from sheet 03
in points, and its mark is the kit asset.

## Contrast ratios are computed, not estimated

Every ratio on sheet 02 recomputes with the repository's own tool:

```bash
node scripts/contrast.js <fg-hex> <bg-hex>
```

It implements WCAG 2.x sRGB relative luminance. As a check on the tool, the three ratios the live-site
scan recorded by hand reproduce exactly: carmine `#A50044` on white 7.83:1, red `#C8102E` on white
5.88:1, red light `#E8354A` on white 4.17:1.

Sheet 05 plate 04 also prints relative luminance and the 8 bit grey value for every band ink and tint,
from the same function. That is the greyscale proof: HIGH, MEDIUM and LOW land at grey 82, 78 and 84
of 255, so the band carries its severity in stroke weight, pip count and the spelled word as well as in
colour.

## Assets and type

- **The mark is the kit asset**, placed whole from `assets/logo/`. It is never a name typeset into text
  spans, and it is never recoloured beyond the approved variants. Sheets 05 and 06 reference the copies
  under `reference/assets/logo/`; sheet 05 uses the 300 dpi print PNGs for the printed covers.
- **Inter and Newsreader** are committed under `brand/fonts/` as latin and latin-ext variable woff2
  subsets from Google Fonts (SIL Open Font Licence 1.1), with the licence notices and provenance in
  `brand/fonts/LICENSES.md`. Each sheet also embeds the subsets it needs as data URIs so that it
  renders the company's real type from disk with no network. SF Mono is the shipped stack for evidence
  literals; it is an Apple system face, is not redistributable, and is not committed.
- **The logo variants** used by sheets 04 to 06 are byte-for-byte copies under `reference/assets/logo/`,
  with their md5s and source paths in `reference/assets/logo/README.md`. Never redraw the mark.
- **No network request.** Each sheet opens from a file path with no server, no CDN and no fetched
  asset. There is no generated imagery in this set: atmosphere comes from the site's own hero field
  values (the navy constellation, reduced to a plate motif on the sheet 05 covers) and from CSS work,
  so a future worker cannot mistake an exploration for a brand asset.

## `assets/` conventions

- `assets/logo/` holds the kit's logo files as byte copies, with `assets/logo/README.md` listing each
  file, its md5 and the `brand/logo/` path it came from. Nothing in `assets/logo/` is edited; a new
  variant comes from the kit, never from a redraw.
- **Any imagery that is not a company asset and not a kit file** goes in `assets/` with an `exploratory-`
  filename prefix (for example `assets/exploratory-<topic>.png`) and a line in this README saying it is
  an exploration, not a brand asset. A generated or composed image must never be mistakable for
  something the company ships. There are none at present: this set contains no generated imagery.
- Composed plates that are not assets (for example a partner placeholder produced to prove a swap) stay
  inline in the sheet that explains them, and are labelled as placeholders on the sheet.

## Consuming these sheets

Point at the sheet, not at a description. A downstream card should say "match `01-moodboard.html` and
`02-palette.html`", or "match the cover and the register in `05-application-sheet.html`", and check its
output against them rather than re-deriving a palette or a layout from prose. That is the failure these
sheets exist to prevent: a document that carries the company's name while carrying none of its identity.

For a printed document, the order to read them in is 02 (colours and roles), 03 (faces, sizes in
points), 04 (which mark on which ground), then 05 (the cover, the running furniture, the table, the
band, the callout, the partner swap). Sheet 06 is what QA checks the result against.
