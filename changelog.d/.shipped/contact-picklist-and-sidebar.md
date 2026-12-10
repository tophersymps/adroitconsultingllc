### Polish Contact Picklists and Add Static Process Sidebar

**What** - Styled the `Service Interest` and `Project Timeline` `<select>` controls on `/contact` cleanly (`appearance-none`, single-line layout, custom chevron) and paired the form with a static, commitment-free "What happens after you reach out" and "Prefer direct outreach?" sidebar alongside a `/blueprints` link.

**Why** - Improves dropdown legibility on `/contact` and clarifies how inquiries are handled without premature fixed-week or deliverable anchoring.

**Verified** - Ran `npx vitest run src/app/contact/page.test.tsx src/lib/contact-notifications.test.ts`, `npx next typegen`, `npx tsc --noEmit`, `npm run lint`, and `npm run build` (`/contact` remains statically rendered `○`).

**Known Issues** - None.
