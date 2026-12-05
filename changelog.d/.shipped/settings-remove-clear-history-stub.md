### Settings: remove unused clear reading history stub

**What** - Removed the unbacked Reading progress / Clear reading history stub section and unused `StubBadge` import from `src/app/settings/page.tsx`, and updated the page intro copy now that all remaining controls on `/settings` are live.

**Why** - Wiping all Atlas progress, quiz runs, and Field Notes history at once carries high accidental-reset risk and low reader value. Removing the stub leaves `/settings` with zero placeholder badges.

**Verified** - `npx vitest run src/proxy.matcher.test.ts` (36 tests passed), `npx tsc --noEmit`, `npm run lint`, and `npm run build` (1439 static pages generated).

**Known Issues** - None.
