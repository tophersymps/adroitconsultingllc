-- ═══════════════════════════════════════════════════════════════════
-- 010_email_subscriptions.sql — blog post email subscription & delivery log
--
-- WHY
--   Supports the Settings "Email me new posts" feature without exposing
--   subscriber lists or unsubscribe tokens to client JWTs, and guarantees a
--   given post is delivered at most once per subscriber.
--
-- SECURITY / ACCESS
--   * Both tables have RLS ENABLED with ZERO client policies (default-deny,
--     matching 009_contact_inquiries.sql and leaving the 37-policy Data API
--     RLS inventory undisturbed).
--   * REVOKE ALL from PUBLIC, authenticated, anonymous.
--   * Only the server-side DATABASE_URL path (src/lib/db/service.ts) reads
--     or writes these rows.
-- ═══════════════════════════════════════════════════════════════════

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_subscriptions (
  user_id uuid PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
  email_new_posts boolean NOT NULL DEFAULT false,
  unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_subscriptions_active_idx
  ON public.email_subscriptions (user_id)
  WHERE email_new_posts = true;

CREATE TABLE IF NOT EXISTS public.email_post_deliveries (
  post_slug text NOT NULL,
  user_id uuid NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  resend_id text,
  sent_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_slug, user_id)
);

CREATE INDEX IF NOT EXISTS email_post_deliveries_sent_at_idx
  ON public.email_post_deliveries (sent_at DESC);

ALTER TABLE public.email_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_post_deliveries ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  REVOKE ALL ON TABLE public.email_subscriptions FROM PUBLIC;
  REVOKE ALL ON TABLE public.email_post_deliveries FROM PUBLIC;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.email_subscriptions FROM authenticated';
    EXECUTE 'REVOKE ALL ON TABLE public.email_post_deliveries FROM authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anonymous') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.email_subscriptions FROM anonymous';
    EXECUTE 'REVOKE ALL ON TABLE public.email_post_deliveries FROM anonymous';
  END IF;
END $$;

COMMIT;
