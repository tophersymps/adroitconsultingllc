### Add Blueprints hub, interactive diagnostics, Field Notes blueprint callouts, and branded OG cards (feat/phase1-blueprints-diagnostics-og)

**What** - Added the `/blueprints` hub (`src/app/blueprints/page.tsx`), interactive 60-second self-assessment diagnostics (`BlueprintDiagnosticWidget`) on `/blueprints/[slug]` with live SVG 2x2 priority quadrant and score-band readouts that pass pre-filled `?service=` and `?context=` query strings into `/contact`, dynamic `next/og` `opengraph-image.tsx` cards for `/blueprints` and `/blueprints/[slug]`, topic-matched consulting blueprint callouts (`BlueprintCallout`) inside `/field-notes/[slug]`, and blueprint entries in `/sitemap.xml`.

**Why** - Visiting `/blueprints` previously returned 404, social links shared flat default cards instead of Adroit Navy/Crimson blueprint previews, and Field Notes articles lacked contextual paths into the interactive blueprint diagnostics and consulting discovery flow.

**Verified** - Ran `npx vitest run src/components/Marketing/BlueprintDiagnosticWidget.test.tsx src/components/BlogPost/BlueprintCallout.test.tsx src/app/contact/page.test.tsx src/app/sitemap.degraded.test.ts src/components/Marketing/BlueprintDownloadCard.test.tsx src/app/api/blueprints/request/route.test.ts` (6 files, 21 tests passed), `npx tsc --noEmit` (passed), `npm run lint` (0 errors, 0 warnings), and `npm run build` (1447 static pages built including `/blueprints`, `/blueprints/[slug]`, and OG image routes).

**Known Issues** - None.
