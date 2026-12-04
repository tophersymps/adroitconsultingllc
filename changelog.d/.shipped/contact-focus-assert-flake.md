### /contact focus assertion awaits the effect instead of racing it (contact-focus-assert-flake)

**What** - `src/app/contact/page.test.tsx` now awaits the success-heading focus check:
`await waitFor(() => expect(screen.getByRole("heading", { name: "Thank you for your
inquiry" })).toHaveFocus())` in place of the bare synchronous `expect(...).toHaveFocus()`.
No product code changed: `src/app/contact/page.tsx` is byte-identical to `main`, and the
focus move itself (a `useEffect` on `status === "success"`) still runs unchanged.

**Why** - the bare assertion was a race, not a bug. The success panel mounts in the commit
that flips `status` to `"success"`, but the focus move runs in the passive `useEffect`, which
React flushes in a later task. `screen.findByRole("status")` resolves as soon as the DOM
mutation is observable, so the assertion could execute before the effect had run and see
`<body>` focused instead of the `<h2>`. Evidence, all on unchanged code:

- `main` run 45726410126 (2026-11-26) and run 45849392369 (2026-11-26) both failed with
  `FAIL src/app/contact/page.test.tsx > /contact submit status announcement (t_befe5aac F2) >
  announces success via role=status and moves focus to the success region` and
  `Error: expect(element).toHaveFocus()`, 1 failed / 207 passed in each.
- PR #480 failed the same test at 14:33Z on commit `54215fb3`, then passed on a re-run of the
  identical commit with no code change.
- Locally the same commit passes: `npx vitest run` 208 files / 2041 tests green, and the file
  alone passes 5 consecutive runs.

This matches the existing pattern in `src/components/AvatarMenu.test.tsx:79`, which already
awaits an effect-driven focus assertion with `waitFor`.

**Verified** - `npx vitest run src/app/contact/page.test.tsx`: 4 passed. `npx vitest run`:
208 files, 2041 tests, all passing. `npx tsc --noEmit` exits 0, `npm run lint` exits 0.
The assertion still bites: with the focus call in `page.tsx` temporarily disabled, the
hardened test fails after the 1s waitFor window (`Error: expect(element).toHaveFocus()`,
1019ms) rather than passing silently, and restoring the call turns it green again. `git diff
origin/main -- src/app/contact/page.tsx` is empty, so the fix is test-only.

**Known Issues** - None. The other `toHaveFocus()` assertions in the suite are not exposed
to the same race: they follow `fireEvent` / `userEvent` interactions, which are `act`-wrapped,
so React flushes the passive effect before the assertion runs. This one is driven by a `fetch`
promise continuation that resolves after the `act` scope of `fireEvent.submit` has exited.
