-- ═══════════════════════════════════════════════════════════════════
-- 012_site_features.sql — admin-controlled site feature flags
--
-- WHY
--   Stores global feature visibility toggles controlled from /admin/features
--   (e.g. toggling tools like Salesforce Automation Selector or site-wide
--   seasonal effects).
--
-- SECURITY / ACCESS
--   * RLS ENABLED with ZERO client policies (default-deny, leaving the
--     37-policy Data API RLS inventory undisturbed).
--   * REVOKE ALL from PUBLIC, authenticated, anonymous.
--   * Only the server-side DATABASE_URL path (src/lib/db/service.ts) reads
--     or writes these rows.
-- ═══════════════════════════════════════════════════════════════════

BEGIN;

CREATE TABLE IF NOT EXISTS public.site_features (
  feature_key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES public."user"(id) ON DELETE SET NULL
);

INSERT INTO public.site_features (feature_key, enabled)
VALUES
  ('salesforce_automation_selector', true),
  ('seasonal_effects', true)
ON CONFLICT (feature_key) DO NOTHING;

ALTER TABLE public.site_features ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.site_features FROM PUBLIC;
REVOKE ALL ON TABLE public.site_features FROM authenticated;
REVOKE ALL ON TABLE public.site_features FROM anonymous;

COMMIT;
