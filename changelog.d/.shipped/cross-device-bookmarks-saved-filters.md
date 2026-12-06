### Added
- Added Neon table `public.user_bookmarks` (`011_user_bookmarks.sql`, RLS enabled with zero client policies) and server helpers (`listUserBookmarks`, `upsertUserBookmark`, `deleteUserBookmark`) in `src/lib/db/service.ts`.
- Added authenticated `/api/bookmarks` (`GET`, `POST`, `DELETE`) route and cross-device hydration/sync inside `src/lib/bookmarks.ts`, `BookmarkButton`, and `SavedReadingList`.
- Added `Saved` filter chips to `/field-notes` (`ReadFilter` + `BlogListingClient`) and `/atlas` (`LearnFilters` + `LearnHub`).
