### Dependency updates: Next.js 16.5.1, Motion 15, jest-dom 8, and patch bumps

**What**

- Applied in-range lockfile updates via `npm update`:
  - `@aws-sdk/client-s3`: `3.1171.0` -> `3.1187.0`
  - `@neondatabase/serverless`: `1.2.1` -> `1.2.2`
  - `@testing-library/user-event`: `14.6.12` -> `14.6.14`
  - `@types/node`: `24.19.2` -> `24.19.4`
  - `@types/react`: `19.3.0` -> `19.3.3`
  - `@vitejs/plugin-react`: `6.3.0` -> `6.3.1`
  - `vitest`: `5.1.1` -> `5.1.2`
- Upgraded exact-pinned Next.js stack in `package.json` and `package-lock.json`:
  - `next`: `16.4.6` -> `16.5.1`
  - `eslint-config-next`: `16.4.6` -> `16.5.1`
  - `sharp`: `0.35.5` -> `0.35.6`
- Upgraded compatible major dependencies:
  - `framer-motion`: `14.14.0` -> `15.0.2` (audited across its 3 callers in `src/components/Marketing/effects/`; none use SVG motion attributes or layout/drag props)
  - `@testing-library/jest-dom`: `7.0.1` -> `8.0.0` (matches `vitest@5.1.2` and `@testing-library/react@16.3.3`)

**Why**

Keep production and test dependencies current without introducing peer-dependency conflicts or runtime regressions. Held `eslint` at `9.39.5` (plugins bundled by `eslint-config-next@16.5.1` cap at ESLint 9), `typescript` at `5.9.3` (`eslint-config-next@16.5.1` requires `>=4.8.4 <6.1.0`), and `@types/node` on `^24` to match the Node `24.x` runtime in `.github/workflows/ci.yml`.

**Verified**

- `npm audit`: exit 0, `0 vulnerabilities` across 955 packages.
- `npx tsc --noEmit`: exit 0.
- `npm run lint`: exit 0.
- `npm test`: exit 0, 252 passed (252 files), 2318 passed (2318 tests).
- `npm run build`: exit 0, `Next.js 16.5.1 (Turbopack)`, 1476 static pages generated.

**Known Issues**

- `npm run check:design` failed locally on Windows (`DESIGN.md has no YAML frontmatter`) because `DESIGN.md` has CRLF line endings in the Windows working tree while `scripts/check-design-doc.mjs` matches `/^---\n([\s\S]*?)\n---/` (LF). Verified in-memory that normalizing CRLF to LF matches the regex; CI runs on `ubuntu-latest`.
- Local Node `v22.20.0` logs an `EBADENGINE` warning for `jsdom@31.0.1` (`^22.22.2 || ^24.15.0 || >=26.0.0`). CI runs Node `24.x`.
