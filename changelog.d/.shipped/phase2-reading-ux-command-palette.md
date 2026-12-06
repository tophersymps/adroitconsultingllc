### Add click-to-zoom diagram lightbox, reader display controls, print polish, and command palette quick actions (feat/phase2-reading-ux-command-palette)

**What** - Upgraded `Figure` (`src/components/BlogPost/Figure.tsx`) with an accessible click-to-zoom lightbox dialog (`Escape` and backdrop close, focus restoration, and full-width preview), added `ReaderControls` (`src/components/Reader/ReaderControls.tsx`) inside `ShareBar` for persisted text sizing (`A-` / `A+`), Focus Mode (hides desktop side rails on Field Notes and Atlas lessons), and one-click print export, extended `.article-page` / `.lesson-page` `@media print` and focus rules in `src/app/globals.css`, and upgraded `SearchOverlay` with a `Cmd+K` shortcut badge plus keyboard-navigable Quick Actions when the search query is empty.

**Why** - Dense teaching diagrams in Field Notes and Atlas courses benefited from full-viewport zoom, readers had no font-size or distraction-free rail toggle, and the site search modal only surfaced typed search matches instead of high-frequency navigation actions.

**Verified** - Ran `npx vitest run src/components/BlogPost/Figure.test.tsx src/components/Reader/ReaderControls.test.tsx src/components/BlogPost/ShareBar.test.tsx src/components/SearchOverlay.test.tsx src/components/SearchOverlay.tracking.test.tsx` (5 files passed), `npx tsc --noEmit` (passed), `npm run lint` (passed), and `npm run build` (passed).

**Known Issues** - None.
