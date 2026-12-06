### Override `cross-spawn` to `>=7.1.0` (Dependabot #96)

**What** - Added `"cross-spawn": "^7.1.0"` to `overrides` in `package.json` and updated `package-lock.json` so `eslint` resolves `cross-spawn@7.1.2`.

**Why** - Resolves Dependabot high-severity alert #96 (`cross-spawn@7.0.6` Windows argument injection).

**Verified** - `npm ls cross-spawn` resolves `7.1.2`, `npm audit` reports no `cross-spawn` advisory, and `npm run lint`, `npx tsc --noEmit`, and `npm run build` pass.

**Known Issues** - None.
