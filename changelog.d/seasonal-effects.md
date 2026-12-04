### Add automatic date-based seasonal effects across the site (seasonal-effects)

**What** - added `src/lib/seasonal.ts`, `src/components/Seasonal/SeasonalEffects.tsx`, and `src/components/Seasonal/SeasonalToggle.tsx`, and wired them into `src/app/layout.tsx`, `src/components/Footer.tsx`, and `src/app/settings/page.tsx`. Ambient canvas particle effects activate automatically by calendar month for all four seasons (Winter snowfall Dec-Feb, Spring blossom petals Mar-May, Summer fireflies Jun-Aug, Autumn falling leaves Sep-Nov) with paired light and dark mode palettes, lower-density/opacity `subtle` mode on long-form reading routes (`/atlas/[series]/[slug]`, `/field-notes/[slug]`, `/preview/*`), automatic `off` mode on exams, cram sheets, checks, certificates, `/admin`, `/lab/*`, `prefers-reduced-motion: reduce`, and print views, a `?season=winter|spring|summer|autumn|off` preview override, and synchronized opt-out switches persisted in `localStorage` in both the footer and `/settings`.

**Why** - bring tasteful seasonal atmosphere (like Winter snow) to the site year-round while protecting focus on exams, cram sheets, and reading pages and respecting user motion and opt-out preferences without affecting cached HTML or lesson audio.

**Verified** - `npx vitest run src/lib/seasonal.test.ts src/components/Seasonal/ src/app/settings/page.degraded.test.tsx src/components/Theme/ src/components/Header.test.tsx` (6 files, 29 tests passing); `npx tsc --noEmit` (0 errors); `npm run lint` (0 errors); `npm run build` (0 errors, 1436 static pages generated).

**Known Issues** - The opt-out toggle is stored per browser in `localStorage` (`adroit-seasonal-effects`) rather than synced to `user_profiles` in Postgres.
