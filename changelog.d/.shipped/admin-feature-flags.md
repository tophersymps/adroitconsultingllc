### Admin Site Features Console and Feature Flags

**What** - Added `public.site_features` (`supabase/migrations/neon/012_site_features.sql`) with server-side caching (`src/lib/feature-flags-server.ts`), public cached `GET /api/features`, admin-only `GET / PATCH /api/admin/features`, and a new **Site Features** page (`/admin/features`) under `AdminShell`. Wired two initial toggles: `salesforce_automation_selector` (Header dropdown, Mobile drawer, Footer Services, `GET /api/search`, and 404 gate on `/tools/automation-selector`) and `seasonal_effects` (`SeasonalEffects` canvas and `SeasonalToggle` in Footer and `/settings`).

**Why** - Allows administrators to enable or hide individual site tools and ambient seasonal animations directly from `/admin/features` with audit logging (`feature.toggle`) and immediate cache revalidation, without a code deploy.

**Verified** - Applied and verified `012_site_features.sql` on Neon branch `dev-admin-ux` (`rowsecurity = true`, 0 client policies, 2 seeded rows); ran Vitest unit/route/component suites, `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, and `npm run build`.

**Known Issues** - None. Requires applying `supabase/migrations/neon/012_site_features.sql` to `production` at deploy time.
