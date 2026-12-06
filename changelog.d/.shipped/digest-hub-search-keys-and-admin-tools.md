### Field Notes Hub Digest Signup, Search Arrow-Key Navigation, and Admin Email Tools

**What** - Added `variant="hub"` on `DigestSubscribeCard` and mounted it on the `/field-notes` listing page, added `ArrowDown`, `ArrowUp`, and `Enter` result selection with `aria-activedescendant` and a shortcut footer in `SearchOverlay`, added optional `editorNote` support to `weekly-digest-template.mjs`, `post-notifications.ts`, and `/api/admin/email/preview`, and surfaced `eligibleRecipientsCount` plus **Copy HTML** and live **Editor's note** controls on `/admin/email`.

**Why** - Increases weekly digest discovery from the main `/field-notes` hub, finishes end-to-end keyboard search navigation, and gives admins full pre-send inspection (eligible Monday recipients, custom editorial note, and clipboard HTML copy).

**Verified** - Full Vitest suite, `npx tsc --noEmit`, `npm run lint`, and `npm run build` passed with `/field-notes` remaining statically prerendered (`○ (Static)`).

**Known Issues** - None.
