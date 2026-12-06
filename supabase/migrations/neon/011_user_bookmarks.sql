-- ═══════════════════════════════════════════════════════════════════
-- 011_user_bookmarks.sql — cross-device saved reading & lesson queue
--
-- WHY
--   Syncs saved Field Notes and Atlas lessons across devices for signed-in
--   users alongside instant client localStorage reactivity.
--
-- SECURITY / ACCESS
--   * RLS ENABLED with ZERO client policies (default-deny, leaving the
--     37-policy Data API RLS inventory undisturbed).
--   * REVOKE ALL from PUBLIC, authenticated, anonymous.
--   * Only the server-side DATABASE_URL path (src/lib/db/service.ts) reads
--     or writes these rows for the authenticated session user.
-- ═══════════════════════════════════════════════════════════════════

BEGIN;

CREATE TABLE IF NOT EXISTS public.user_bookmarks (
  user_id uuid NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  bookmark_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('post', 'lesson')),
  href text NOT NULL,
  title text NOT NULL,
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, bookmark_id)
);

CREATE INDEX IF NOT EXISTS user_bookmarks_user_saved_idx
  ON public.user_bookmarks (user_id, saved_at DESC);

ALTER TABLE public.user_bookmarks ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_bookmarks FROM PUBLIC;
REVOKE ALL ON TABLE public.user_bookmarks FROM authenticated;
REVOKE ALL ON TABLE public.user_bookmarks FROM anonymous;

COMMIT;
