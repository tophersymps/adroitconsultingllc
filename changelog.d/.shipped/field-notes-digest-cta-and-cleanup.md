### Field Notes: inline weekly digest subscribe CTA and StubBadge removal

**What** - Added `DigestSubscribeCard` (`src/components/Email/DigestSubscribeCard.tsx`) and rendered it below Field Notes articles in `src/app/field-notes/[slug]/page.tsx` so guests see a sign-in prompt and signed-in readers can subscribe to the Monday digest in one click via `/api/email/subscription`; removed the unused `src/components/StubBadge.tsx` component; added unit tests in `src/components/Email/DigestSubscribeCard.test.tsx`.

**Why** - Surfaces weekly digest opt-in where readers finish articles rather than hiding it inside `/settings`, and cleans up dead code now that zero `COMING SOON` stubs remain.

**Verified** - `npx vitest run src/components/Email/DigestSubscribeCard.test.tsx src/proxy.matcher.test.ts`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` (confirming `/field-notes/[slug]` stays SSG).

**Known Issues** - None.
