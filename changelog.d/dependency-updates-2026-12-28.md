### Dependency updates: Next.js 16.5.3, Stripe pin, and patch/minor bumps

**What**

- Upgraded exact-pinned Next.js packages in `package.json` and `package-lock.json`:
  - `next`: `16.5.1` -> `16.5.3`
  - `eslint-config-next`: `16.5.1` -> `16.5.3`
- Applied in-range lockfile updates via `npm update`:
  - `@aws-sdk/client-s3`: `3.1187.0` -> `3.1198.0`
  - `@testing-library/user-event`: `14.6.14` -> `14.6.15`
  - `@types/node`: `24.19.4` -> `24.19.5`
  - `@types/react`: `19.3.3` -> `19.3.4`
  - `@vitejs/plugin-react`: `6.3.1` -> `6.4.0`
  - `framer-motion`: `15.0.2` -> `15.0.3`
  - `jsdom`: `31.0.1` -> `31.3.0`
- Exact-pinned `stripe` at `23.3.0` in `package.json` (previously `^23.3.0`).

**Why**

Keep production and test dependencies current without introducing peer-dependency or TypeScript compatibility regressions. Updating `stripe` to `23.4.0` changes `Stripe.LatestApiVersion` from `"2026-11-18.endive"` to `"2026-12-16.endive"`, which breaks `tsc --noEmit` on `STRIPE_API_VERSION` in `src/lib/payments/stripe-provider.ts`, so `stripe` is pinned at `23.3.0` until an intentional Stripe API version bump.

**Verified**

- `npm run lint`: exit 0.
- `npx tsc --noEmit`: exit 0.
- `npm test`: exit 0, `272` passed (`272` test files), `2441` passed (`2441` tests).
- `npm run build`: exit 0, `Next.js 16.5.3 (Turbopack)`, `1539` static pages generated.

**Known Issues**

- `npm audit` reports `9` high-severity transitive entries rooted in `domutils@3.2.2` (`<=4.0.2`) via `@neondatabase/auth` and `@neondatabase/neon-js` (`@neondatabase/auth-ui` -> `@daveyplate/better-auth-ui` -> `@react-email/components` -> `@react-email/render` -> `html-to-text` -> `htmlparser2@8.0.2`). No non-breaking upstream fix is available (`@neondatabase/auth@0.8.0-beta` still pulls `@neondatabase/auth-ui@0.5.0-beta` and `@daveyplate/better-auth-ui@3.4.0`), and the repo does not directly import `@react-email/*` or `domutils`.
- Held back major upgrades: `eslint` (`9.39.5` -> `10.17.0`, plugins bundled by `eslint-config-next@16.5.3` require `eslint <= 9`), `typescript` (`5.9.3` -> `7.1.2`, `eslint-config-next@16.5.3` and `typescript-eslint` require `>=4.8.4 <6.1.0`), `@types/node` (`^24` -> `26.6.12`, CI runs Node `24.x` in `.github/workflows/ci.yml`), and `@neondatabase/*` beta minor bumps (`@neondatabase/auth` `0.7.0-beta` error normalization).
- Local Node `v22.20.0` logs an `EBADENGINE` warning for `jsdom@31.3.0` (`^22.22.2 || ^24.15.0 || >=26.0.0`); CI runs Node `24.x`.
