### Route Seasonal Effects Around Main Reading Content

**What** - Added spatial masking (`src/lib/seasonal-mask.ts`) inside `SeasonalEffects` and lowered the overlay layer from `z-40` to `z-30` (below header and sticky audio player). Marked hero regions with `data-seasonal-hero="true"` and main reading/card/form containers with `data-seasonal-mask="true"` across marketing sections, Field Notes, and Atlas pages.

**Why** - Keeps snowfall, petals, and leaves visible over top of hero bands and along page gutters while smoothly fading particles out across main reading columns, forms, and card grids so reading stays distraction-free.

**Verified** - Ran `vitest`, `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, and `npm run build`.

**Known Issues** - None.
