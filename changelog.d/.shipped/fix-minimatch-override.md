### Override `minimatch` to `>=11.0.10` (Dependabot #97)

**What** - Bumped the `minimatch` override in `package.json` from `^11.0.1` to `^11.0.10` and updated the locked `node_modules/minimatch` entry in `package-lock.json` to `11.0.10`.

**Why** - Resolves Dependabot low-severity alert #97 without pruning cross-platform optional lockfile entries.

**Verified** - `git diff origin/main -- package-lock.json` changed only `node_modules/minimatch`, `npm ci` exited 0, `npm ls minimatch` resolved `11.0.10`, `npm audit` reported 0 vulnerabilities, and `npm run lint` plus `npx tsc --noEmit` passed.

**Known Issues** - None.
