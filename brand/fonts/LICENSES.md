# Fonts: families, provenance, licence

Two families, both SIL Open Font Licence 1.1. These are the exact families adroit.io self-hosts:
Inter for furniture and display, Newsreader for reading prose (shipped through
`var(--font-display-serif)`). The repository held no font files before this folder, so every offline
or printed artifact that cites the brand rendered in whatever face the machine happened to have.

## Licence

Both families are released under the **SIL Open Font License, Version 1.1**. The full licence text
for each project sits beside the files:

| Family | Copyright | Licence text |
|---|---|---|
| Inter | Copyright 2020 The Inter Project Authors (https://github.com/rsms/inter) | `OFL-Inter.txt` |
| Newsreader | Copyright 2020 The Newsreader Project Authors (http://github.com/productiontype/Newsreader) | `OFL-Newsreader.txt` |

OFL 1.1 permits use, copying, merging, publishing, distributing and selling modified and unmodified
versions of the fonts, provided the licence notice travels with the files and the fonts are not sold
by themselves. Bundling the files in this repository and embedding them in documents complies.

## The files

Downloaded from the Google Fonts css2 endpoint (the documented download, not a scrape of the site's
`/_next/static/media/` files, so the licence and the subset provenance are verifiable). Google Fonts
serves **one variable file per subset** for each family: every weight requested in the css2 payload
for a given subset resolves to the same URL, so four files cover all eight weights the site uses.

| File | Family | Subset | Weights covered | Bytes | md5 |
|---|---|---|---|---|---|
| `Inter-latin.woff2` | Inter | latin | 100 to 900 (variable; site uses 300, 400, 500, 600, 700, 800) | 48260 | `9a9ca4b7b142447fa4b13e5904b5c84e` |
| `Inter-latin-ext.woff2` | Inter | latin-ext | 100 to 900 (variable) | 84800 | `9666098328ddfda886f9bb2b2e8b7c19` |
| `Newsreader-latin.woff2` | Newsreader | latin | 200 to 800 (variable; site uses 400, 500, 600) | 58152 | `ae1fc56ffd7e3e608e3a20ed39ddcc11` |
| `Newsreader-latin-ext.woff2` | Newsreader | latin-ext | 200 to 800 (variable) | 36328 | `e9872dc7e2ebe454dd0fa3fd67353a9f` |

Source URLs recorded from the Google Fonts css2 payload:

- Inter latin: `https://fonts.gstatic.com/s/inter/v21/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa1ZL7W0Q5nw.woff2`
- Inter latin-ext: `https://fonts.gstatic.com/s/inter/v21/UcC73FwrK3iLTeHuS_nVMrMxCp50SjIa25L7W0Q5n-wU.woff2`
- Newsreader latin: `https://fonts.gstatic.com/s/newsreader/v26/cY9VfjOCX1hbuyalUrK49dLac06G1ZGsZBtoBAbNJYQ5ayZC.woff2`
- Newsreader latin-ext: `https://fonts.gstatic.com/s/newsreader/v26/cY9VfjOCX1hbuyalUrK49dLac06G1ZGsZBtoBAbDJYQ5ayZCzn4.woff2`

## Using them

Declare the variable range in `@font-face` and let the browser interpolate the weights, which is how
the live site ships them:

```css
@font-face{font-family:'Inter';font-style:normal;font-weight:100 900;font-display:block;
  src:url(brand/fonts/Inter-latin.woff2) format('woff2')}
@font-face{font-family:'Newsreader';font-style:normal;font-weight:200 800;font-display:block;
  src:url(brand/fonts/Newsreader-latin.woff2) format('woff2')}
```

The latin-ext files carry the accented Latin ranges the latin subset omits; declare both with the
same family so the browser picks by unicode range. Sheets in `brand/reference/` inline these four
files as data URIs so they render the real faces from disk with no network.

## Not committed

- **SF Mono** is an Apple system face and is not redistributable. The shipped stack is
  `'SF Mono','Fira Code','Fira Mono',ui-monospace,monospace`; the specimen shows it through that
  stack and falls back to a system monospace where SF Mono is absent.
- **Fira Code / Fira Mono** are not shipped by the site either; they are fallback entries only.
