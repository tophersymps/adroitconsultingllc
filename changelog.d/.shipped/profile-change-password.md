### Wire up real Change password flow on /profile (profile-change-password)

**What** - added `POST /api/auth/change-password` (`src/app/api/auth/change-password/route.ts`) backed by Neon Auth `changePassword()` and `<ChangePasswordSection />` (`src/components/Profile/ChangePasswordSection.tsx`), replacing the static `COMING SOON` password stub on `/profile` (`src/app/profile/page.tsx`). Includes origin checking, per-IP rate limiting, session enforcement, cookie rotation via `withAuthCookies`, client/server password validation, optional sign-out of other devices, safe fixed error mapping, and unit tests in `src/app/api/auth/change-password/route.test.ts` and `src/components/Profile/ChangePasswordSection.test.tsx`.

**Why** - complete the password management control on `/profile` using the existing Neon Auth server integration with zero database changes.

**Verified** - `npx vitest run src/app/api/auth/change-password/ src/components/Profile/ src/app/profile/page.test.tsx` (4 files, 12 tests passing); `npx tsc --noEmit` (0 errors); `npm run lint` (0 errors); `npm run build` (0 errors, 1437 static pages generated).

**Known Issues** - None.
