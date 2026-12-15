-- ═══════════════════════════════════════════════════════════════════
-- 013_course_payments.sql — Hardened Course Payments, Coupons & Vouchers
--
-- Architecture Spec: docs/architecture-course-payments.md (§4.3–§4.4)
--
-- WHAT THIS MIGRATION DOES
--   1. Adds 13 server-owned payment tables (billing_customers,
--      course_bundles, course_bundle_items, subscription_plans,
--      voucher_batches, coupons, coupon_targets, orders, order_items,
--      coupon_redemptions, payment_webhook_events,
--      payment_email_deliveries, api_rate_limits).
--   2. Evolves public.subscriptions (additive nullable/default columns)
--      and public.user_entitlements (expands source CHECK to include
--      'bundle' and 'voucher', adds order_id/redemption_id/revoked_reason
--      while preserving unique_active_entitlement).
--   3. Seeds the `course_payments` kill switch in public.site_features
--      (disabled by default until live verification).
--   4. Locks down all 13 new tables with RLS ENABLED + ZERO policies +
--      REVOKE ALL FROM PUBLIC, authenticated, anonymous — keeping the
--      37-policy Neon Data API RLS inventory undisturbed.
--   5. Creates 6 SECURITY DEFINER PL/pgSQL RPCs for atomic checkout,
--      rate limiting, voucher redemption, fulfillment, and refunds, with
--      EXECUTE revoked from PUBLIC, authenticated, and anonymous.
--
-- HOW TO APPLY (dev-admin-ux first, never production directly):
--   psql "$DATABASE_URL_UNPOOLED" -X -v ON_ERROR_STOP=1 --single-transaction \
--     -f supabase/migrations/neon/013_course_payments.sql
--   Verify with: python3 scripts/rls-isolation-check.py
-- ═══════════════════════════════════════════════════════════════════

BEGIN;

-- ─────────────────────────────────────────────────────────────────────
-- 1. billing_customers — Adroit user <-> payment provider customer
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.billing_customers (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
  provider             text NOT NULL DEFAULT 'stripe' CHECK (provider IN ('stripe', 'polar')),
  provider_customer_id text NOT NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT billing_customers_user_provider_uniq UNIQUE (user_id, provider),
  CONSTRAINT billing_customers_provider_cust_uniq UNIQUE (provider, provider_customer_id)
);

-- ─────────────────────────────────────────────────────────────────────
-- 2. course_bundles + course_bundle_items — multi-course tracks
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.course_bundles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        text NOT NULL UNIQUE,
  title       text NOT NULL,
  description text NOT NULL DEFAULT '',
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'archived')),
  price_cents int  NOT NULL CHECK (price_cents >= 50),
  sort_order  int  NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS course_bundles_status_sort_idx
  ON public.course_bundles (status, sort_order);

CREATE TABLE IF NOT EXISTS public.course_bundle_items (
  bundle_id  uuid NOT NULL REFERENCES public.course_bundles(id) ON DELETE CASCADE,
  course_id  uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  sort_order int  NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bundle_id, course_id)
);

CREATE INDEX IF NOT EXISTS course_bundle_items_course_idx
  ON public.course_bundle_items (course_id);

-- ─────────────────────────────────────────────────────────────────────
-- 3. subscription_plans — recurring all-access plan catalog
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug              text NOT NULL UNIQUE,
  name              text NOT NULL,
  description       text NOT NULL DEFAULT '',
  billing_interval  text NOT NULL CHECK (billing_interval IN ('month', 'year')),
  price_cents       int  NOT NULL CHECK (price_cents >= 50),
  provider          text NOT NULL DEFAULT 'stripe' CHECK (provider IN ('stripe', 'polar')),
  provider_price_id text NOT NULL,
  active            boolean NOT NULL DEFAULT true,
  sort_order        int  NOT NULL DEFAULT 0,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscription_plans_provider_price_uniq UNIQUE (provider, provider_price_id)
);

-- ─────────────────────────────────────────────────────────────────────
-- 4. subscriptions evolution (additive; preserves rls-isolation-check.py)
-- ─────────────────────────────────────────────────────────────────────
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS plan_id                   uuid REFERENCES public.subscription_plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS provider                  text NOT NULL DEFAULT 'stripe',
  ADD COLUMN IF NOT EXISTS provider_subscription_id  text,
  ADD COLUMN IF NOT EXISTS provider_customer_id      text,
  ADD COLUMN IF NOT EXISTS provider_status           text,
  ADD COLUMN IF NOT EXISTS billing_interval          text CHECK (billing_interval IS NULL OR billing_interval IN ('month', 'year')),
  ADD COLUMN IF NOT EXISTS cancel_at_period_end      boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS canceled_at               timestamptz,
  ADD COLUMN IF NOT EXISTS last_provider_event_epoch bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at                timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_provider_sub_uidx
  ON public.subscriptions (provider, provider_subscription_id)
  WHERE provider_subscription_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS subscriptions_provider_cust_idx
  ON public.subscriptions (provider, provider_customer_id)
  WHERE provider_customer_id IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────
-- 5. voucher_batches + coupons + coupon_targets
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.voucher_batches (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  prefix     text NOT NULL,
  quantity   int  NOT NULL CHECK (quantity BETWEEN 1 AND 500),
  scope_type text NOT NULL CHECK (scope_type IN ('site_wide', 'course', 'bundle')),
  notes      text,
  created_by uuid REFERENCES public."user"(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coupons (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Public campaigns keep `code` for admin display; bulk vouchers leave `code`
  -- NULL and store HMAC-SHA256(VOUCHER_PEPPER, normalized_code) + masked `code_hint`
  -- so dev-admin-ux DB forks never expose unredeemed production vouchers.
  code                text,
  code_hash           text NOT NULL,
  code_hint           text NOT NULL,
  code_ciphertext     text,
  kind                text NOT NULL CHECK (kind IN ('percent', 'fixed_cents', 'voucher_100')),
  percent_off         numeric(5,2) CHECK (percent_off IS NULL OR (percent_off > 0 AND percent_off <= 100)),
  amount_off_cents    int          CHECK (amount_off_cents IS NULL OR amount_off_cents > 0),
  sub_duration        text NOT NULL DEFAULT 'once' CHECK (sub_duration IN ('once', 'repeating', 'forever')),
  sub_duration_months int CHECK (sub_duration_months IS NULL OR sub_duration_months BETWEEN 1 AND 36),
  scope_type          text NOT NULL DEFAULT 'site_wide'
                      CHECK (scope_type IN ('site_wide', 'course', 'bundle', 'subscription')),
  starts_at           timestamptz,
  expires_at          timestamptz,
  max_redemptions     int CHECK (max_redemptions IS NULL OR max_redemptions >= 1),
  max_per_user        int NOT NULL DEFAULT 1 CHECK (max_per_user >= 1),
  active              boolean NOT NULL DEFAULT true,
  batch_id            uuid REFERENCES public.voucher_batches(id) ON DELETE CASCADE,
  description         text,
  created_by          uuid REFERENCES public."user"(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT coupons_code_hash_uniq UNIQUE (code_hash),
  CONSTRAINT coupons_kind_values_chk CHECK (
    (kind = 'percent'     AND percent_off IS NOT NULL AND percent_off < 100 AND amount_off_cents IS NULL) OR
    (kind = 'fixed_cents' AND amount_off_cents IS NOT NULL AND percent_off IS NULL) OR
    (kind = 'voucher_100' AND percent_off = 100 AND amount_off_cents IS NULL AND scope_type <> 'subscription')
  ),
  CONSTRAINT coupons_sub_duration_months_chk CHECK (
    (sub_duration = 'repeating' AND sub_duration_months IS NOT NULL) OR
    (sub_duration <> 'repeating' AND sub_duration_months IS NULL)
  ),
  CONSTRAINT coupons_date_window_chk CHECK (
    starts_at IS NULL OR expires_at IS NULL OR expires_at > starts_at
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS coupons_public_code_uidx
  ON public.coupons (upper(btrim(code))) WHERE code IS NOT NULL;
CREATE INDEX IF NOT EXISTS coupons_batch_idx
  ON public.coupons (batch_id) WHERE batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS coupons_active_idx
  ON public.coupons (active, expires_at);

CREATE TABLE IF NOT EXISTS public.coupon_targets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id   uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('course', 'bundle', 'subscription_plan')),
  target_id   uuid NOT NULL,
  CONSTRAINT coupon_targets_uniq UNIQUE (coupon_id, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS coupon_targets_lookup_idx
  ON public.coupon_targets (target_type, target_id);

-- ─────────────────────────────────────────────────────────────────────
-- 6. orders + order_items — immutable commercial ledger
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.orders (
  id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                      uuid REFERENCES public."user"(id) ON DELETE SET NULL,
  customer_email_snapshot      text NOT NULL,
  provider                     text NOT NULL CHECK (provider IN ('stripe', 'polar', 'internal_voucher')),
  order_kind                   text NOT NULL CHECK (order_kind IN ('course', 'bundle', 'subscription_initial', 'subscription_renewal')),
  target_id                    uuid,
  status                       text NOT NULL DEFAULT 'pending'
                               CHECK (status IN ('pending', 'paid', 'refunded', 'partially_refunded', 'disputed', 'expired', 'failed')),
  currency                     text NOT NULL DEFAULT 'usd',
  subtotal_cents               int  NOT NULL CHECK (subtotal_cents >= 0),
  discount_cents               int  NOT NULL DEFAULT 0 CHECK (discount_cents >= 0),
  tax_cents                    int  NOT NULL DEFAULT 0 CHECK (tax_cents >= 0),
  total_cents                  int  NOT NULL CHECK (total_cents >= 0),
  refunded_cents               int  NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0),
  coupon_id                    uuid REFERENCES public.coupons(id) ON DELETE SET NULL,
  bundle_id                    uuid REFERENCES public.course_bundles(id) ON DELETE SET NULL,
  subscription_plan_id         uuid REFERENCES public.subscription_plans(id) ON DELETE SET NULL,
  provider_session_id          text,
  provider_payment_intent_id   text,
  provider_charge_id           text,
  provider_invoice_id          text,
  provider_subscription_id     text,
  ephemeral_provider_coupon_id text,
  receipt_url                  text,
  invoice_url                  text,
  refund_reason                text,
  refunded_by                  uuid REFERENCES public."user"(id) ON DELETE SET NULL,
  refund_requested_at          timestamptz,
  last_reconciled_at           timestamptz,
  paid_at                      timestamptz,
  refunded_at                  timestamptz,
  disputed_at                  timestamptz,
  expires_at                   timestamptz,
  created_at                   timestamptz NOT NULL DEFAULT now(),
  updated_at                   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS orders_user_created_idx
  ON public.orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_created_idx
  ON public.orders (status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS orders_provider_session_uidx
  ON public.orders (provider, provider_session_id) WHERE provider_session_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS orders_provider_invoice_uidx
  ON public.orders (provider, provider_invoice_id) WHERE provider_invoice_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS orders_one_pending_per_user_target_uidx
  ON public.orders (user_id, order_kind, target_id)
  WHERE status = 'pending' AND user_id IS NOT NULL AND target_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS orders_provider_pi_idx
  ON public.orders (provider, provider_payment_intent_id) WHERE provider_payment_intent_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.order_items (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id       uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  item_type      text NOT NULL CHECK (item_type IN ('course', 'bundle', 'subscription_plan')),
  course_id      uuid REFERENCES public.courses(id) ON DELETE SET NULL,
  bundle_id      uuid REFERENCES public.course_bundles(id) ON DELETE SET NULL,
  plan_id        uuid REFERENCES public.subscription_plans(id) ON DELETE SET NULL,
  title_snapshot text NOT NULL,
  unit_cents     int  NOT NULL CHECK (unit_cents >= 0),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS order_items_order_idx
  ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_course_idx
  ON public.order_items (course_id) WHERE course_id IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────
-- 7. coupon_redemptions — reservation & commit ledger
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id      uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  user_id        uuid REFERENCES public."user"(id) ON DELETE SET NULL,
  order_id       uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  status         text NOT NULL CHECK (status IN ('reserved', 'committed', 'released', 'expired')),
  discount_cents int  NOT NULL CHECK (discount_cents >= 0),
  ip_hash        text,
  reserved_at    timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz,
  committed_at   timestamptz,
  released_at    timestamptz
);

CREATE INDEX IF NOT EXISTS coupon_redemptions_coupon_active_idx
  ON public.coupon_redemptions (coupon_id, status) WHERE status IN ('reserved', 'committed');
CREATE INDEX IF NOT EXISTS coupon_redemptions_coupon_user_idx
  ON public.coupon_redemptions (coupon_id, user_id) WHERE status IN ('reserved', 'committed');
CREATE INDEX IF NOT EXISTS coupon_redemptions_coupon_ip_reserved_idx
  ON public.coupon_redemptions (coupon_id, ip_hash) WHERE status = 'reserved' AND ip_hash IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────
-- 8. payment_webhook_events — 90s stuck-processing lease recovery
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  provider              text NOT NULL,
  event_id              text NOT NULL,
  event_type            text NOT NULL,
  status                text NOT NULL DEFAULT 'processing'
                        CHECK (status IN ('processing', 'processed', 'failed', 'ignored')),
  payload_sha256        text NOT NULL,
  summary               jsonb,
  error_message         text,
  processing_started_at timestamptz NOT NULL DEFAULT now(),
  attempt_count         int NOT NULL DEFAULT 1,
  received_at           timestamptz NOT NULL DEFAULT now(),
  processed_at          timestamptz,
  PRIMARY KEY (provider, event_id)
);

CREATE INDEX IF NOT EXISTS payment_webhook_events_received_idx
  ON public.payment_webhook_events (received_at DESC);

-- ─────────────────────────────────────────────────────────────────────
-- 9. payment_email_deliveries — Resend idempotency
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.payment_email_deliveries (
  order_id   uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  email_type text NOT NULL CHECK (email_type IN (
               'purchase_confirmation', 'voucher_unlock', 'subscription_started', 'refund_confirmation'
             )),
  resend_id  text,
  sent_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (order_id, email_type)
);

-- ─────────────────────────────────────────────────────────────────────
-- 10. api_rate_limits — persistent cross-instance sliding window
-- ─────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  bucket_key   text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hit_count    int NOT NULL DEFAULT 1,
  expires_at   timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS api_rate_limits_expires_idx
  ON public.api_rate_limits (expires_at);

-- ─────────────────────────────────────────────────────────────────────
-- 11. user_entitlements evolution (preserves unique_active_entitlement)
-- ─────────────────────────────────────────────────────────────────────
ALTER TABLE public.user_entitlements
  DROP CONSTRAINT IF EXISTS user_entitlements_source_check;

ALTER TABLE public.user_entitlements
  ADD CONSTRAINT user_entitlements_source_check
  CHECK (source IN ('granted', 'one-time', 'bundle', 'voucher'));

ALTER TABLE public.user_entitlements
  ADD COLUMN IF NOT EXISTS order_id       uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS redemption_id  uuid REFERENCES public.coupon_redemptions(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS revoked_reason text;

CREATE INDEX IF NOT EXISTS user_entitlements_order_idx
  ON public.user_entitlements (order_id) WHERE order_id IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────
-- 12. Kill switch (default OFF until live verification passes)
-- ─────────────────────────────────────────────────────────────────────
INSERT INTO public.site_features (feature_key, enabled)
VALUES ('course_payments', false)
ON CONFLICT (feature_key) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────
-- 13. Zero-policy RLS + REVOKE ALL across all 13 new tables
-- ─────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  tbl text;
  new_tables CONSTANT text[] := ARRAY[
    'billing_customers', 'course_bundles', 'course_bundle_items',
    'subscription_plans', 'voucher_batches', 'coupons', 'coupon_targets',
    'orders', 'order_items', 'coupon_redemptions',
    'payment_webhook_events', 'payment_email_deliveries', 'api_rate_limits'
  ];
BEGIN
  FOREACH tbl IN ARRAY new_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC', tbl);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', tbl);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anonymous') THEN
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anonymous', tbl);
    END IF;
  END LOOP;
END $$;

-- ═════════════════════════════════════════════════════════════════════
-- 14. Hardened Atomic PL/pgSQL RPCs (all SECURITY DEFINER, search_path
--     pinned, and EXECUTE revoked from PUBLIC/authenticated/anonymous)
-- ═════════════════════════════════════════════════════════════════════

-- 14a. Persistent rate limiter (SEC-05)
CREATE OR REPLACE FUNCTION public.check_rate_limit_atomic(
  p_bucket_key     text,
  p_max_hits       int,
  p_window_seconds int
)
RETURNS TABLE (
  allowed             boolean,
  remaining           int,
  retry_after_seconds int
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_now        timestamptz := now();
  v_expires_at timestamptz;
  v_hits       int;
BEGIN
  IF p_bucket_key IS NULL OR btrim(p_bucket_key) = '' OR p_max_hits < 1 OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'Invalid rate-limit arguments';
  END IF;

  -- Opportunistic bounded cleanup so expired buckets do not accumulate forever.
  DELETE FROM public.api_rate_limits
   WHERE bucket_key IN (
     SELECT r.bucket_key
       FROM public.api_rate_limits r
      WHERE r.expires_at < v_now
      LIMIT 50
   );

  v_expires_at := v_now + make_interval(secs => p_window_seconds);

  INSERT INTO public.api_rate_limits (bucket_key, window_start, hit_count, expires_at)
  VALUES (p_bucket_key, v_now, 1, v_expires_at)
  ON CONFLICT (bucket_key) DO UPDATE SET
    window_start = CASE
      WHEN public.api_rate_limits.expires_at <= v_now THEN v_now
      ELSE public.api_rate_limits.window_start
    END,
    expires_at = CASE
      WHEN public.api_rate_limits.expires_at <= v_now THEN v_expires_at
      ELSE public.api_rate_limits.expires_at
    END,
    hit_count = CASE
      WHEN public.api_rate_limits.expires_at <= v_now THEN 1
      ELSE public.api_rate_limits.hit_count + 1
    END
  RETURNING hit_count, expires_at INTO v_hits, v_expires_at;

  IF v_hits <= p_max_hits THEN
    RETURN QUERY SELECT true, GREATEST(0, p_max_hits - v_hits), 0;
  ELSE
    RETURN QUERY SELECT false, 0, GREATEST(1, ceil(extract(epoch FROM (v_expires_at - v_now)))::int);
  END IF;
END;
$$;

-- 14b. Zero-card atomic 100%-off voucher / full-coverage fixed coupon redemption
CREATE OR REPLACE FUNCTION public.redeem_voucher_atomic(
  p_user_id        uuid,
  p_customer_email text,
  p_code_hash      text,
  p_target_type    text,   -- 'course' | 'bundle'
  p_target_id      uuid
)
RETURNS TABLE (
  ok               boolean,
  error_code       text,
  order_id         uuid,
  unlocked_courses uuid[]
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_now            timestamptz := now();
  v_user_eligible  boolean := false;
  v_coupon         public.coupons%ROWTYPE;
  v_is_batch       boolean := false;
  v_list_price     int;
  v_target_title   text;
  v_course_ids     uuid[];
  v_total_items    int;
  v_valid_items    int;
  v_total_used     int;
  v_user_used      int;
  v_already_owned  int;
  v_order_id       uuid;
  v_redemption_id  uuid;
BEGIN
  -- 1. Active, non-frozen, non-tombstoned, email-verified user check (SEC-15)
  SELECT EXISTS (
    SELECT 1
      FROM public."user" u
     WHERE u.id = p_user_id
       AND u.frozen_at IS NULL
       AND u.deleted_at IS NULL
       AND u.emailverified = true
  ) INTO v_user_eligible;

  IF NOT v_user_eligible THEN
    RETURN QUERY SELECT false, 'ACCOUNT_INELIGIBLE', NULL::uuid, NULL::uuid[];
    RETURN;
  END IF;

  -- 2. Lock the coupon row FOR UPDATE to serialize concurrent redemptions
  SELECT * INTO v_coupon
    FROM public.coupons c
   WHERE c.code_hash = p_code_hash
   FOR UPDATE;

  IF NOT FOUND OR NOT v_coupon.active THEN
    RETURN QUERY SELECT false, 'CODE_INVALID', NULL::uuid, NULL::uuid[];
    RETURN;
  END IF;

  v_is_batch := (v_coupon.batch_id IS NOT NULL);

  IF v_coupon.starts_at IS NOT NULL AND v_now < v_coupon.starts_at THEN
    RETURN QUERY SELECT false, 'CODE_INVALID', NULL::uuid, NULL::uuid[];
    RETURN;
  END IF;

  IF v_coupon.expires_at IS NOT NULL AND v_now > v_coupon.expires_at THEN
    RETURN QUERY SELECT false,
      CASE WHEN v_is_batch THEN 'CODE_INVALID' ELSE 'COUPON_EXPIRED' END,
      NULL::uuid, NULL::uuid[];
    RETURN;
  END IF;

  -- 3. Validate commercial target (live, >= 50 cents, never free or stealth 'granted') (SEC-01, SEC-02)
  IF p_target_type = 'course' THEN
    SELECT c.price_cents, c.title, ARRAY[c.id]
      INTO v_list_price, v_target_title, v_course_ids
      FROM public.courses c
     WHERE c.id = p_target_id
       AND c.status = 'live'
       AND c.access_model IN ('one-time', 'sub-or-one-time')
       AND c.price_cents IS NOT NULL
       AND c.price_cents >= 50;

    IF NOT FOUND THEN
      RETURN QUERY SELECT false, 'TARGET_UNAVAILABLE', NULL::uuid, NULL::uuid[];
      RETURN;
    END IF;
  ELSIF p_target_type = 'bundle' THEN
    SELECT b.price_cents, b.title
      INTO v_list_price, v_target_title
      FROM public.course_bundles b
     WHERE b.id = p_target_id
       AND b.status = 'live'
       AND b.price_cents >= 50;

    IF NOT FOUND THEN
      RETURN QUERY SELECT false, 'TARGET_UNAVAILABLE', NULL::uuid, NULL::uuid[];
      RETURN;
    END IF;

    SELECT
      count(*)::int,
      count(*) FILTER (
        WHERE c.status = 'live'
          AND c.access_model IN ('one-time', 'sub-or-one-time')
          AND c.price_cents IS NOT NULL
          AND c.price_cents >= 50
      )::int,
      COALESCE(array_agg(bi.course_id ORDER BY bi.sort_order), ARRAY[]::uuid[])
      INTO v_total_items, v_valid_items, v_course_ids
      FROM public.course_bundle_items bi
      JOIN public.courses c ON c.id = bi.course_id
     WHERE bi.bundle_id = p_target_id;

    -- Every item in a commercial bundle must itself be a live commercial course.
    IF v_total_items < 1 OR v_valid_items <> v_total_items THEN
      RETURN QUERY SELECT false, 'TARGET_UNAVAILABLE', NULL::uuid, NULL::uuid[];
      RETURN;
    END IF;
  ELSE
    RETURN QUERY SELECT false, 'TARGET_UNAVAILABLE', NULL::uuid, NULL::uuid[];
    RETURN;
  END IF;

  -- 4. Require zero net total (voucher_100 OR fixed_cents >= list_price)
  IF NOT (
    v_coupon.kind = 'voucher_100' OR
    (v_coupon.kind = 'fixed_cents' AND v_coupon.amount_off_cents >= v_list_price)
  ) THEN
    RETURN QUERY SELECT false, 'NOT_ZERO_TOTAL_COUPON', NULL::uuid, NULL::uuid[];
    RETURN;
  END IF;

  -- 5. Verify coupon scope covers target (SEC-05 uniform batch response)
  IF v_coupon.scope_type <> 'site_wide' THEN
    IF v_coupon.scope_type <> p_target_type OR NOT EXISTS (
      SELECT 1 FROM public.coupon_targets t
       WHERE t.coupon_id = v_coupon.id
         AND t.target_type = p_target_type
         AND t.target_id = p_target_id
    ) THEN
      RETURN QUERY SELECT false,
        CASE WHEN v_is_batch THEN 'CODE_INVALID' ELSE 'COUPON_SCOPE_MISMATCH' END,
        NULL::uuid, NULL::uuid[];
      RETURN;
    END IF;
  END IF;

  -- 6. Sweep expired reservations, then enforce caps BEFORE ALREADY_OWNED (SEC-05)
  UPDATE public.coupon_redemptions cr
     SET status = 'expired', released_at = v_now
   WHERE cr.coupon_id = v_coupon.id
     AND cr.status = 'reserved'
     AND cr.expires_at < v_now;

  SELECT
    count(*) FILTER (WHERE r.status IN ('reserved', 'committed'))::int,
    count(*) FILTER (WHERE r.status IN ('reserved', 'committed') AND r.user_id = p_user_id)::int
    INTO v_total_used, v_user_used
    FROM public.coupon_redemptions r
   WHERE r.coupon_id = v_coupon.id;

  IF v_coupon.max_redemptions IS NOT NULL AND v_total_used >= v_coupon.max_redemptions THEN
    RETURN QUERY SELECT false,
      CASE WHEN v_is_batch THEN 'CODE_INVALID' ELSE 'COUPON_EXHAUSTED' END,
      NULL::uuid, NULL::uuid[];
    RETURN;
  END IF;

  IF v_user_used >= v_coupon.max_per_user THEN
    RETURN QUERY SELECT false,
      CASE WHEN v_is_batch THEN 'CODE_INVALID' ELSE 'COUPON_USER_LIMIT_REACHED' END,
      NULL::uuid, NULL::uuid[];
    RETURN;
  END IF;

  -- 7. Prevent burning a valid voucher when user already owns ALL target courses
  SELECT count(DISTINCT e.course_id)::int
    INTO v_already_owned
    FROM public.user_entitlements e
   WHERE e.user_id = p_user_id
     AND e.course_id = ANY(v_course_ids)
     AND e.revoked_at IS NULL;

  IF v_already_owned >= array_length(v_course_ids, 1) THEN
    RETURN QUERY SELECT false, 'ALREADY_OWNED', NULL::uuid, NULL::uuid[];
    RETURN;
  END IF;

  -- 8. Commit zero-dollar order, expanded items, redemption, and entitlements atomically
  INSERT INTO public.orders (
    user_id, customer_email_snapshot, provider, order_kind, target_id, status,
    currency, subtotal_cents, discount_cents, tax_cents, total_cents,
    coupon_id, bundle_id, paid_at
  )
  VALUES (
    p_user_id, p_customer_email, 'internal_voucher', p_target_type, p_target_id, 'paid',
    'usd', v_list_price, v_list_price, 0, 0,
    v_coupon.id, CASE WHEN p_target_type = 'bundle' THEN p_target_id ELSE NULL END, v_now
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_items (
    order_id, item_type, course_id, bundle_id, title_snapshot, unit_cents
  )
  SELECT
    v_order_id,
    'course',
    c.id,
    CASE WHEN p_target_type = 'bundle' THEN p_target_id ELSE NULL END,
    c.title,
    c.price_cents
  FROM public.courses c
  WHERE c.id = ANY(v_course_ids);

  INSERT INTO public.coupon_redemptions (
    coupon_id, user_id, order_id, status, discount_cents, committed_at
  )
  VALUES (v_coupon.id, p_user_id, v_order_id, 'committed', v_list_price, v_now)
  RETURNING id INTO v_redemption_id;

  INSERT INTO public.user_entitlements (
    user_id, course_id, source, grant_note, order_id, redemption_id,
    granted_at, revoked_at, revoked_reason
  )
  SELECT
    p_user_id,
    cid,
    'voucher',
    'Redeemed code ' || COALESCE(v_coupon.code, v_coupon.code_hint),
    v_order_id,
    v_redemption_id,
    v_now,
    NULL,
    NULL
  FROM unnest(v_course_ids) AS cid
  ON CONFLICT (user_id, course_id, source) DO UPDATE SET
    order_id       = EXCLUDED.order_id,
    redemption_id  = EXCLUDED.redemption_id,
    grant_note     = EXCLUDED.grant_note,
    granted_at     = EXCLUDED.granted_at,
    revoked_at     = NULL,
    revoked_reason = NULL;

  RETURN QUERY SELECT true, NULL::text, v_order_id, v_course_ids;
END;
$$;

-- 14c. Atomic pending-order creation & coupon reservation (SEC-06, SEC-07, SEC-13)
CREATE OR REPLACE FUNCTION public.create_pending_order_atomic(
  p_user_id                 uuid,
  p_customer_email          text,
  p_provider                text,
  p_target_type             text,   -- 'course' | 'bundle' | 'subscription_plan'
  p_target_id               uuid,
  p_code_hash               text DEFAULT NULL,
  p_ip_hash                 text DEFAULT NULL,
  p_expected_net_total_cents int DEFAULT NULL,
  p_reservation_ttl_seconds int DEFAULT 2100
)
RETURNS TABLE (
  ok                           boolean,
  error_code                   text,
  order_id                     uuid,
  coupon_id                    uuid,
  redemption_id                uuid,
  subtotal_cents               int,
  discount_cents               int,
  net_total_cents              int,
  is_zero_total                boolean,
  expired_provider_session_id  text,
  expired_ephemeral_coupon_id  text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_now                   timestamptz := now();
  v_user_eligible         boolean := false;
  v_order_kind            text;
  v_subtotal              int;
  v_target_title          text;
  v_course_ids            uuid[];
  v_total_items           int;
  v_valid_items           int;
  v_already_owned         int;
  v_active_sub            boolean := false;
  v_pending_count         int;
  v_coupon                public.coupons%ROWTYPE;
  v_is_batch              boolean := false;
  v_total_used            int;
  v_user_used             int;
  v_user_reserved         int;
  v_ip_reserved           int;
  v_discount              int := 0;
  v_net_total             int;
  v_coupon_id             uuid := NULL;
  v_redemption_id         uuid := NULL;
  v_order_id              uuid := NULL;
  v_expires_at            timestamptz;
  v_prev_order_id         uuid;
  v_prev_session_id       text := NULL;
  v_prev_ephemeral_id     text := NULL;
BEGIN
  -- 1. Serialize concurrent checkouts for the same user (SEC-07)
  PERFORM pg_advisory_xact_lock(hashtext('checkout:' || p_user_id::text));

  IF p_provider NOT IN ('stripe', 'polar') OR p_reservation_ttl_seconds < 60 THEN
    RETURN QUERY SELECT false, 'INVALID_REQUEST', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
    RETURN;
  END IF;

  -- 2. Active, verified user check (SEC-15)
  SELECT EXISTS (
    SELECT 1
      FROM public."user" u
     WHERE u.id = p_user_id
       AND u.frozen_at IS NULL
       AND u.deleted_at IS NULL
       AND u.emailverified = true
  ) INTO v_user_eligible;

  IF NOT v_user_eligible THEN
    RETURN QUERY SELECT false, 'ACCOUNT_INELIGIBLE', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
    RETURN;
  END IF;

  -- 3. Validate target & current ownership (SEC-01, SEC-02)
  IF p_target_type = 'course' THEN
    v_order_kind := 'course';
    SELECT c.price_cents, c.title, ARRAY[c.id]
      INTO v_subtotal, v_target_title, v_course_ids
      FROM public.courses c
     WHERE c.id = p_target_id
       AND c.status = 'live'
       AND c.access_model IN ('one-time', 'sub-or-one-time')
       AND c.price_cents IS NOT NULL
       AND c.price_cents >= 50;

    IF NOT FOUND THEN
      RETURN QUERY SELECT false, 'TARGET_UNAVAILABLE', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    SELECT count(DISTINCT e.course_id)::int INTO v_already_owned
      FROM public.user_entitlements e
     WHERE e.user_id = p_user_id AND e.course_id = ANY(v_course_ids) AND e.revoked_at IS NULL;

    IF v_already_owned >= 1 THEN
      RETURN QUERY SELECT false, 'ALREADY_OWNED', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

  ELSIF p_target_type = 'bundle' THEN
    v_order_kind := 'bundle';
    SELECT b.price_cents, b.title
      INTO v_subtotal, v_target_title
      FROM public.course_bundles b
     WHERE b.id = p_target_id
       AND b.status = 'live'
       AND b.price_cents >= 50;

    IF NOT FOUND THEN
      RETURN QUERY SELECT false, 'TARGET_UNAVAILABLE', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    SELECT
      count(*)::int,
      count(*) FILTER (
        WHERE c.status = 'live'
          AND c.access_model IN ('one-time', 'sub-or-one-time')
          AND c.price_cents IS NOT NULL
          AND c.price_cents >= 50
      )::int,
      COALESCE(array_agg(bi.course_id ORDER BY bi.sort_order), ARRAY[]::uuid[])
      INTO v_total_items, v_valid_items, v_course_ids
      FROM public.course_bundle_items bi
      JOIN public.courses c ON c.id = bi.course_id
     WHERE bi.bundle_id = p_target_id;

    IF v_total_items < 1 OR v_valid_items <> v_total_items THEN
      RETURN QUERY SELECT false, 'TARGET_UNAVAILABLE', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    SELECT count(DISTINCT e.course_id)::int INTO v_already_owned
      FROM public.user_entitlements e
     WHERE e.user_id = p_user_id AND e.course_id = ANY(v_course_ids) AND e.revoked_at IS NULL;

    IF v_already_owned >= array_length(v_course_ids, 1) THEN
      RETURN QUERY SELECT false, 'ALREADY_OWNED', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

  ELSIF p_target_type = 'subscription_plan' THEN
    v_order_kind := 'subscription_initial';
    SELECT sp.price_cents, sp.name
      INTO v_subtotal, v_target_title
      FROM public.subscription_plans sp
     WHERE sp.id = p_target_id
       AND sp.active = true
       AND sp.provider = p_provider
       AND sp.price_cents >= 50;

    IF NOT FOUND THEN
      RETURN QUERY SELECT false, 'TARGET_UNAVAILABLE', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    SELECT EXISTS (
      SELECT 1
        FROM public.subscriptions s
       WHERE s.user_id = p_user_id
         AND s.status IN ('active', 'trialing', 'past_due')
         AND (s.current_period_end IS NULL OR s.current_period_end > v_now)
    ) INTO v_active_sub;

    IF v_active_sub THEN
      RETURN QUERY SELECT false, 'ALREADY_SUBSCRIBED', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

  ELSE
    RETURN QUERY SELECT false, 'TARGET_UNAVAILABLE', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
    RETURN;
  END IF;

  -- 4. Sweep user's expired pending orders first, then enforce max 3 active pending orders (SEC-06)
  WITH expired_orders AS (
    UPDATE public.orders
       SET status = 'expired', updated_at = v_now
     WHERE user_id = p_user_id
       AND status = 'pending'
       AND expires_at IS NOT NULL
       AND expires_at < v_now
     RETURNING id
  )
  UPDATE public.coupon_redemptions cr
     SET status = 'expired', released_at = v_now
    FROM expired_orders eo
   WHERE cr.order_id = eo.id
     AND cr.status = 'reserved';

  SELECT count(*)::int INTO v_pending_count
    FROM public.orders o
   WHERE o.user_id = p_user_id
     AND o.status = 'pending'
     AND NOT (o.order_kind = v_order_kind AND o.target_id IS NOT DISTINCT FROM p_target_id);

  IF v_pending_count >= 3 THEN
    RETURN QUERY SELECT false, 'TOO_MANY_PENDING_ORDERS', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
    RETURN;
  END IF;

  -- Look up any active pending order for this same user+target (expired at step 7 once validated)
  SELECT o.id, o.provider_session_id, o.ephemeral_provider_coupon_id
    INTO v_prev_order_id, v_prev_session_id, v_prev_ephemeral_id
    FROM public.orders o
   WHERE o.user_id = p_user_id
     AND o.order_kind = v_order_kind
     AND o.target_id = p_target_id
     AND o.status = 'pending'
   FOR UPDATE;

  -- 5. Validate optional coupon / voucher & compute discount (SEC-05, SEC-06, SEC-13)
  IF p_code_hash IS NOT NULL THEN
    SELECT * INTO v_coupon
      FROM public.coupons c
     WHERE c.code_hash = p_code_hash
     FOR UPDATE;

    IF NOT FOUND OR NOT v_coupon.active THEN
      RETURN QUERY SELECT false, 'CODE_INVALID', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    v_is_batch := (v_coupon.batch_id IS NOT NULL);

    IF v_coupon.starts_at IS NOT NULL AND v_now < v_coupon.starts_at THEN
      RETURN QUERY SELECT false, 'CODE_INVALID', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    IF v_coupon.expires_at IS NOT NULL AND v_now > v_coupon.expires_at THEN
      RETURN QUERY SELECT false,
        CASE WHEN v_is_batch THEN 'CODE_INVALID' ELSE 'COUPON_EXPIRED' END,
        NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    -- Scope check: site_wide excludes subscription_plan (SEC-13)
    IF p_target_type = 'subscription_plan' THEN
      IF v_coupon.scope_type <> 'subscription' OR v_coupon.kind = 'voucher_100' OR NOT EXISTS (
        SELECT 1 FROM public.coupon_targets t
         WHERE t.coupon_id = v_coupon.id
           AND t.target_type = 'subscription_plan'
           AND t.target_id = p_target_id
      ) THEN
        RETURN QUERY SELECT false,
          CASE WHEN v_is_batch THEN 'CODE_INVALID' ELSE 'COUPON_SCOPE_MISMATCH' END,
          NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
        RETURN;
      END IF;
    ELSIF v_coupon.scope_type <> 'site_wide' THEN
      IF v_coupon.scope_type <> p_target_type OR NOT EXISTS (
        SELECT 1 FROM public.coupon_targets t
         WHERE t.coupon_id = v_coupon.id
           AND t.target_type = p_target_type
           AND t.target_id = p_target_id
      ) THEN
        RETURN QUERY SELECT false,
          CASE WHEN v_is_batch THEN 'CODE_INVALID' ELSE 'COUPON_SCOPE_MISMATCH' END,
          NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
        RETURN;
      END IF;
    END IF;

    -- Sweep expired reservations on this coupon (also ignore prev same-target reservation about to be replaced)
    UPDATE public.coupon_redemptions cr
       SET status = 'expired', released_at = v_now
     WHERE cr.coupon_id = v_coupon.id
       AND cr.status = 'reserved'
       AND cr.expires_at < v_now;

    SELECT
      count(*) FILTER (WHERE r.status IN ('reserved', 'committed') AND r.order_id IS DISTINCT FROM v_prev_order_id)::int,
      count(*) FILTER (WHERE r.status IN ('reserved', 'committed') AND r.user_id = p_user_id AND r.order_id IS DISTINCT FROM v_prev_order_id)::int,
      count(*) FILTER (WHERE r.status = 'reserved' AND r.user_id = p_user_id AND r.order_id IS DISTINCT FROM v_prev_order_id)::int,
      count(*) FILTER (WHERE r.status = 'reserved' AND p_ip_hash IS NOT NULL AND r.ip_hash = p_ip_hash AND r.order_id IS DISTINCT FROM v_prev_order_id)::int
      INTO v_total_used, v_user_used, v_user_reserved, v_ip_reserved
      FROM public.coupon_redemptions r
     WHERE r.coupon_id = v_coupon.id;

    IF v_coupon.max_redemptions IS NOT NULL AND v_total_used >= v_coupon.max_redemptions THEN
      RETURN QUERY SELECT false,
        CASE WHEN v_is_batch THEN 'CODE_INVALID' ELSE 'COUPON_EXHAUSTED' END,
        NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    IF v_user_used >= v_coupon.max_per_user THEN
      RETURN QUERY SELECT false,
        CASE WHEN v_is_batch THEN 'CODE_INVALID' ELSE 'COUPON_USER_LIMIT_REACHED' END,
        NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    -- Anti-griefing reservation caps (SEC-06)
    IF v_user_reserved >= 1 OR (p_ip_hash IS NOT NULL AND v_ip_reserved >= 3) THEN
      RETURN QUERY SELECT false, 'COUPON_RESERVATION_LIMIT', NULL::uuid, NULL::uuid, NULL::uuid, 0, 0, 0, false, NULL::text, NULL::text;
      RETURN;
    END IF;

    IF v_coupon.kind = 'voucher_100' THEN
      v_discount := v_subtotal;
    ELSIF v_coupon.kind = 'percent' THEN
      v_discount := LEAST(v_subtotal, round(v_subtotal * (v_coupon.percent_off / 100.0))::int);
    ELSIF v_coupon.kind = 'fixed_cents' THEN
      v_discount := LEAST(v_subtotal, v_coupon.amount_off_cents);
    END IF;

    v_coupon_id := v_coupon.id;
  END IF;

  v_net_total := GREATEST(0, v_subtotal - v_discount);

  -- 6. Stripe minimum-charge floor & zero-total bypass validation (SEC-01, SEC-13, SEC-18)
  IF p_target_type = 'subscription_plan' THEN
    IF v_net_total < 50 THEN
      RETURN QUERY SELECT false, 'DISCOUNT_BELOW_MINIMUM', NULL::uuid, v_coupon_id, NULL::uuid, v_subtotal, v_discount, v_net_total, false, NULL::text, NULL::text;
      RETURN;
    END IF;
  ELSE
    IF v_net_total BETWEEN 1 AND 49 THEN
      RETURN QUERY SELECT false, 'DISCOUNT_BELOW_MINIMUM', NULL::uuid, v_coupon_id, NULL::uuid, v_subtotal, v_discount, v_net_total, false, NULL::text, NULL::text;
      RETURN;
    END IF;
  END IF;

  IF p_expected_net_total_cents IS NOT NULL AND v_net_total <> p_expected_net_total_cents THEN
    RETURN QUERY SELECT false, 'PRICE_CHANGED', NULL::uuid, v_coupon_id, NULL::uuid, v_subtotal, v_discount, v_net_total, (v_net_total = 0), NULL::text, NULL::text;
    RETURN;
  END IF;

  -- If one-time course/bundle reaches $0 net total, signal caller to run zero-card voucher path.
  IF v_net_total = 0 THEN
    RETURN QUERY SELECT true, NULL::text, NULL::uuid, v_coupon_id, NULL::uuid, v_subtotal, v_discount, 0, true, NULL::text, NULL::text;
    RETURN;
  END IF;

  -- 7. Expire superseded pending order for the same (user, kind, target) & release its reservation
  IF v_prev_order_id IS NOT NULL THEN
    UPDATE public.orders
       SET status = 'expired', updated_at = v_now
     WHERE id = v_prev_order_id;

    UPDATE public.coupon_redemptions cr
       SET status = 'released', released_at = v_now
     WHERE cr.order_id = v_prev_order_id
       AND cr.status = 'reserved';
  END IF;

  v_expires_at := v_now + make_interval(secs => p_reservation_ttl_seconds);

  -- 8. Insert pending order, expanded order_items, and optional reserved coupon_redemption
  INSERT INTO public.orders (
    user_id, customer_email_snapshot, provider, order_kind, target_id, status,
    currency, subtotal_cents, discount_cents, tax_cents, total_cents,
    coupon_id, bundle_id, subscription_plan_id, expires_at
  )
  VALUES (
    p_user_id,
    p_customer_email,
    p_provider,
    v_order_kind,
    p_target_id,
    'pending',
    'usd',
    v_subtotal,
    v_discount,
    0,
    v_net_total,
    v_coupon_id,
    CASE WHEN p_target_type = 'bundle' THEN p_target_id ELSE NULL END,
    CASE WHEN p_target_type = 'subscription_plan' THEN p_target_id ELSE NULL END,
    v_expires_at
  )
  RETURNING id INTO v_order_id;

  IF p_target_type IN ('course', 'bundle') THEN
    INSERT INTO public.order_items (
      order_id, item_type, course_id, bundle_id, title_snapshot, unit_cents
    )
    SELECT
      v_order_id,
      'course',
      c.id,
      CASE WHEN p_target_type = 'bundle' THEN p_target_id ELSE NULL END,
      c.title,
      c.price_cents
    FROM public.courses c
    WHERE c.id = ANY(v_course_ids);
  ELSE
    INSERT INTO public.order_items (
      order_id, item_type, plan_id, title_snapshot, unit_cents
    )
    VALUES (v_order_id, 'subscription_plan', p_target_id, v_target_title, v_subtotal);
  END IF;

  IF v_coupon_id IS NOT NULL THEN
    INSERT INTO public.coupon_redemptions (
      coupon_id, user_id, order_id, status, discount_cents, ip_hash, expires_at
    )
    VALUES (
      v_coupon_id, p_user_id, v_order_id, 'reserved', v_discount, p_ip_hash, v_expires_at
    )
    RETURNING id INTO v_redemption_id;
  END IF;

  RETURN QUERY SELECT
    true, NULL::text, v_order_id, v_coupon_id, v_redemption_id,
    v_subtotal, v_discount, v_net_total, false,
    v_prev_session_id, v_prev_ephemeral_id;
END;
$$;

-- 14d. Single-round-trip atomic order fulfillment (SEC-04, SEC-11, SEC-15)
CREATE OR REPLACE FUNCTION public.fulfill_order_paid_atomic(
  p_order_id                  uuid,
  p_provider_session_id       text DEFAULT NULL,
  p_provider_payment_intent_id text DEFAULT NULL,
  p_provider_charge_id        text DEFAULT NULL,
  p_provider_invoice_id       text DEFAULT NULL,
  p_provider_subscription_id  text DEFAULT NULL,
  p_provider_customer_id      text DEFAULT NULL,
  p_tax_cents                 int DEFAULT NULL,
  p_total_cents               int DEFAULT NULL,
  p_receipt_url               text DEFAULT NULL,
  p_invoice_url               text DEFAULT NULL,
  p_sub_status                text DEFAULT NULL,
  p_sub_current_period_end    timestamptz DEFAULT NULL,
  p_sub_cancel_at_period_end  boolean DEFAULT false,
  p_event_epoch               bigint DEFAULT 0
)
RETURNS TABLE (
  ok               boolean,
  transitioned     boolean,
  orphan_user      boolean,
  order_status     text,
  unlocked_courses uuid[]
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_now          timestamptz := now();
  v_order        public.orders%ROWTYPE;
  v_redemption_id uuid;
  v_source       text;
  v_course_ids   uuid[] := ARRAY[]::uuid[];
  v_plan_slug    text;
  v_interval     text;
BEGIN
  SELECT * INTO v_order
    FROM public.orders o
   WHERE o.id = p_order_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, false, false, NULL::text, ARRAY[]::uuid[];
    RETURN;
  END IF;

  -- Already paid: idempotently backfill late-arriving receipt/invoice/PI URLs without double-granting
  IF v_order.status = 'paid' THEN
    UPDATE public.orders
       SET provider_session_id        = COALESCE(provider_session_id, p_provider_session_id),
           provider_payment_intent_id = COALESCE(provider_payment_intent_id, p_provider_payment_intent_id),
           provider_charge_id         = COALESCE(provider_charge_id, p_provider_charge_id),
           provider_invoice_id        = COALESCE(provider_invoice_id, p_provider_invoice_id),
           provider_subscription_id   = COALESCE(provider_subscription_id, p_provider_subscription_id),
           receipt_url                = COALESCE(receipt_url, p_receipt_url),
           invoice_url                = COALESCE(invoice_url, p_invoice_url),
           updated_at                 = v_now
     WHERE id = v_order.id;

    RETURN QUERY SELECT true, false, (v_order.user_id IS NULL), 'paid', ARRAY[]::uuid[];
    RETURN;
  END IF;

  -- Never regress terminal / post-paid states
  IF v_order.status NOT IN ('pending', 'expired') THEN
    RETURN QUERY SELECT true, false, (v_order.user_id IS NULL), v_order.status, ARRAY[]::uuid[];
    RETURN;
  END IF;

  UPDATE public.orders
     SET status                     = 'paid',
         provider_session_id        = COALESCE(p_provider_session_id, provider_session_id),
         provider_payment_intent_id = COALESCE(p_provider_payment_intent_id, provider_payment_intent_id),
         provider_charge_id         = COALESCE(p_provider_charge_id, provider_charge_id),
         provider_invoice_id        = COALESCE(p_provider_invoice_id, provider_invoice_id),
         provider_subscription_id   = COALESCE(p_provider_subscription_id, provider_subscription_id),
         tax_cents                  = COALESCE(p_tax_cents, tax_cents),
         total_cents                = COALESCE(p_total_cents, total_cents),
         receipt_url                = COALESCE(p_receipt_url, receipt_url),
         invoice_url                = COALESCE(p_invoice_url, invoice_url),
         paid_at                    = COALESCE(paid_at, v_now),
         updated_at                 = v_now
   WHERE id = v_order.id;

  -- Commit linked coupon reservation if present (even if user was subsequently deleted)
  UPDATE public.coupon_redemptions cr
     SET status = 'committed',
         committed_at = COALESCE(cr.committed_at, v_now),
         released_at = NULL
   WHERE cr.order_id = v_order.id
     AND cr.status IN ('reserved', 'expired')
  RETURNING cr.id INTO v_redemption_id;

  -- If user was hard-deleted mid-checkout (user_id IS NULL), commit order without failing webhook (SEC-15)
  IF v_order.user_id IS NULL THEN
    RETURN QUERY SELECT true, true, true, 'paid', ARRAY[]::uuid[];
    RETURN;
  END IF;

  IF v_order.order_kind IN ('course', 'bundle') THEN
    v_source := CASE WHEN v_order.order_kind = 'bundle' THEN 'bundle' ELSE 'one-time' END;

    SELECT COALESCE(array_agg(oi.course_id), ARRAY[]::uuid[])
      INTO v_course_ids
      FROM public.order_items oi
     WHERE oi.order_id = v_order.id
       AND oi.course_id IS NOT NULL;

    IF array_length(v_course_ids, 1) IS NULL THEN
      IF v_order.order_kind = 'course' AND v_order.target_id IS NOT NULL THEN
        v_course_ids := ARRAY[v_order.target_id];
      ELSIF v_order.order_kind = 'bundle' AND v_order.bundle_id IS NOT NULL THEN
        SELECT COALESCE(array_agg(bi.course_id ORDER BY bi.sort_order), ARRAY[]::uuid[])
          INTO v_course_ids
          FROM public.course_bundle_items bi
         WHERE bi.bundle_id = v_order.bundle_id;
      END IF;
    END IF;

    IF array_length(v_course_ids, 1) IS NOT NULL THEN
      INSERT INTO public.user_entitlements (
        user_id, course_id, source, grant_note, order_id, redemption_id,
        granted_at, revoked_at, revoked_reason
      )
      SELECT
        v_order.user_id,
        cid,
        v_source,
        CASE WHEN v_order.order_kind = 'bundle' THEN 'Bundle order ' ELSE 'Course order ' END || v_order.id::text,
        v_order.id,
        v_redemption_id,
        v_now,
        NULL,
        NULL
      FROM unnest(v_course_ids) AS cid
      ON CONFLICT (user_id, course_id, source) DO UPDATE SET
        order_id       = EXCLUDED.order_id,
        redemption_id  = EXCLUDED.redemption_id,
        grant_note     = EXCLUDED.grant_note,
        granted_at     = EXCLUDED.granted_at,
        revoked_at     = NULL,
        revoked_reason = NULL;
    END IF;

    RETURN QUERY SELECT true, true, false, 'paid', COALESCE(v_course_ids, ARRAY[]::uuid[]);
    RETURN;
  END IF;

  -- Subscription initial / renewal order: upsert public.subscriptions monotonically (SEC-11)
  IF p_provider_subscription_id IS NOT NULL THEN
    SELECT sp.slug, sp.billing_interval
      INTO v_plan_slug, v_interval
      FROM public.subscription_plans sp
     WHERE sp.id = v_order.subscription_plan_id;

    INSERT INTO public.subscriptions (
      user_id, plan, status, current_period_end,
      plan_id, provider, provider_subscription_id, provider_customer_id,
      provider_status, billing_interval, cancel_at_period_end,
      canceled_at, last_provider_event_epoch, updated_at
    )
    VALUES (
      v_order.user_id,
      COALESCE(v_plan_slug, 'learn'),
      COALESCE(NULLIF(p_sub_status, ''), 'active'),
      p_sub_current_period_end,
      v_order.subscription_plan_id,
      v_order.provider,
      p_provider_subscription_id,
      p_provider_customer_id,
      COALESCE(NULLIF(p_sub_status, ''), 'active'),
      v_interval,
      COALESCE(p_sub_cancel_at_period_end, false),
      NULL,
      COALESCE(p_event_epoch, 0),
      v_now
    )
    ON CONFLICT (provider, provider_subscription_id) WHERE provider_subscription_id IS NOT NULL DO UPDATE SET
      plan                      = COALESCE(EXCLUDED.plan, public.subscriptions.plan),
      status                    = EXCLUDED.status,
      current_period_end        = COALESCE(EXCLUDED.current_period_end, public.subscriptions.current_period_end),
      plan_id                   = COALESCE(EXCLUDED.plan_id, public.subscriptions.plan_id),
      provider_customer_id      = COALESCE(EXCLUDED.provider_customer_id, public.subscriptions.provider_customer_id),
      provider_status           = EXCLUDED.provider_status,
      billing_interval          = COALESCE(EXCLUDED.billing_interval, public.subscriptions.billing_interval),
      cancel_at_period_end      = EXCLUDED.cancel_at_period_end,
      canceled_at               = CASE WHEN EXCLUDED.status = 'canceled' THEN COALESCE(public.subscriptions.canceled_at, v_now) ELSE NULL END,
      last_provider_event_epoch = EXCLUDED.last_provider_event_epoch,
      updated_at                = v_now
    WHERE public.subscriptions.last_provider_event_epoch <= EXCLUDED.last_provider_event_epoch;
  END IF;

  RETURN QUERY SELECT true, true, false, 'paid', ARRAY[]::uuid[];
END;
$$;

-- 14e. Selective entitlement revocation preserving grants & overlapping bundles
CREATE OR REPLACE FUNCTION public.reconcile_entitlements_on_order_revoke(
  p_order_id uuid,
  p_reason   text
)
RETURNS TABLE (
  revoked_course_ids    uuid[],
  reassigned_course_ids uuid[]
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_now          timestamptz := now();
  v_ent          public.user_entitlements%ROWTYPE;
  v_surviving_id uuid;
  v_revoked      uuid[] := ARRAY[]::uuid[];
  v_reassigned   uuid[] := ARRAY[]::uuid[];
BEGIN
  FOR v_ent IN
    SELECT *
      FROM public.user_entitlements e
     WHERE e.order_id = p_order_id
       AND e.revoked_at IS NULL
     FOR UPDATE
  LOOP
    -- Check if another paid, non-refunded order of the same source still grants (user_id, course_id)
    SELECT o2.id
      INTO v_surviving_id
      FROM public.orders o2
     WHERE o2.id <> p_order_id
       AND o2.user_id = v_ent.user_id
       AND o2.status IN ('paid', 'partially_refunded')
       AND (
         (v_ent.source = 'one-time' AND o2.order_kind = 'course') OR
         (v_ent.source = 'bundle'   AND o2.order_kind = 'bundle') OR
         (v_ent.source = 'voucher'  AND o2.provider = 'internal_voucher')
       )
       AND EXISTS (
         SELECT 1
           FROM public.order_items oi
          WHERE oi.order_id = o2.id
            AND oi.course_id = v_ent.course_id
       )
     ORDER BY o2.paid_at DESC NULLS LAST, o2.created_at DESC
     LIMIT 1;

    IF v_surviving_id IS NOT NULL THEN
      UPDATE public.user_entitlements
         SET order_id = v_surviving_id
       WHERE id = v_ent.id;
      v_reassigned := array_append(v_reassigned, v_ent.course_id);
    ELSE
      UPDATE public.user_entitlements
         SET revoked_at     = v_now,
             revoked_reason = p_reason
       WHERE id = v_ent.id;
      v_revoked := array_append(v_revoked, v_ent.course_id);
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_revoked, v_reassigned;
END;
$$;

-- 14f. Atomic refund / dispute completion + subscription cancel + audit log (SEC-08)
CREATE OR REPLACE FUNCTION public.complete_order_refund_atomic(
  p_order_id            uuid,
  p_refunded_cents      int,
  p_new_status          text,     -- 'refunded' | 'partially_refunded' | 'disputed'
  p_reason              text,
  p_actor_user_id       uuid DEFAULT NULL,
  p_cancel_subscription boolean DEFAULT false,
  p_event_epoch         bigint DEFAULT 0,
  p_audit_details       jsonb DEFAULT NULL
)
RETURNS TABLE (
  ok                    boolean,
  order_status          text,
  revoked_course_ids    uuid[],
  reassigned_course_ids uuid[],
  subscription_canceled boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
DECLARE
  v_now          timestamptz := now();
  v_order        public.orders%ROWTYPE;
  v_revoked      uuid[] := ARRAY[]::uuid[];
  v_reassigned   uuid[] := ARRAY[]::uuid[];
  v_sub_canceled boolean := false;
  v_sub_rows     int := 0;
  v_audit_detail jsonb;
BEGIN
  IF p_new_status NOT IN ('refunded', 'partially_refunded', 'disputed') OR p_refunded_cents < 0 THEN
    RAISE EXCEPTION 'Invalid refund state arguments';
  END IF;

  SELECT * INTO v_order
    FROM public.orders o
   WHERE o.id = p_order_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::text, ARRAY[]::uuid[], ARRAY[]::uuid[], false;
    RETURN;
  END IF;

  UPDATE public.orders
     SET status         = p_new_status,
         refunded_cents = GREATEST(refunded_cents, p_refunded_cents),
         refund_reason  = COALESCE(NULLIF(p_reason, ''), refund_reason),
         refunded_by    = COALESCE(p_actor_user_id, refunded_by),
         refunded_at    = CASE
           WHEN p_new_status IN ('refunded', 'partially_refunded') THEN COALESCE(refunded_at, v_now)
           ELSE refunded_at
         END,
         disputed_at    = CASE
           WHEN p_new_status = 'disputed' THEN COALESCE(disputed_at, v_now)
           ELSE disputed_at
         END,
         updated_at     = v_now
   WHERE id = v_order.id;

  IF p_new_status IN ('refunded', 'disputed') THEN
    SELECT r.revoked_course_ids, r.reassigned_course_ids
      INTO v_revoked, v_reassigned
      FROM public.reconcile_entitlements_on_order_revoke(v_order.id, p_reason) r;
  END IF;

  IF p_cancel_subscription AND v_order.provider_subscription_id IS NOT NULL THEN
    UPDATE public.subscriptions s
       SET status                    = 'canceled',
           provider_status           = 'canceled',
           cancel_at_period_end      = false,
           canceled_at               = COALESCE(s.canceled_at, v_now),
           last_provider_event_epoch = GREATEST(s.last_provider_event_epoch, COALESCE(p_event_epoch, 0)),
           updated_at                = v_now
     WHERE s.provider = v_order.provider
       AND s.provider_subscription_id = v_order.provider_subscription_id
       AND (p_event_epoch = 0 OR s.last_provider_event_epoch <= p_event_epoch);

    GET DIAGNOSTICS v_sub_rows = ROW_COUNT;
    v_sub_canceled := (v_sub_rows > 0);
  END IF;

  IF p_actor_user_id IS NOT NULL THEN
    v_audit_detail := jsonb_build_object(
      'new_status', p_new_status,
      'refunded_cents', GREATEST(v_order.refunded_cents, p_refunded_cents),
      'reason', p_reason,
      'revoked_course_ids', v_revoked,
      'reassigned_course_ids', v_reassigned,
      'subscription_canceled', v_sub_canceled
    ) || COALESCE(p_audit_details, '{}'::jsonb);

    INSERT INTO public.admin_audit_log (actor_user_id, action, target_type, target_id, details)
    VALUES (p_actor_user_id, 'order.' || p_new_status, 'order', v_order.id::text, v_audit_detail);
  END IF;

  RETURN QUERY SELECT true, p_new_status, v_revoked, v_reassigned, v_sub_canceled;
END;
$$;

-- ─────────────────────────────────────────────────────────────────────
-- 15. Lock down EXECUTE on all 6 payment RPCs (no PostgREST /rpc/ access)
-- ─────────────────────────────────────────────────────────────────────
DO $$
DECLARE
  fn text;
  fns CONSTANT text[] := ARRAY[
    'public.check_rate_limit_atomic(text, int, int)',
    'public.redeem_voucher_atomic(uuid, text, text, text, uuid)',
    'public.create_pending_order_atomic(uuid, text, text, text, uuid, text, text, int, int)',
    'public.fulfill_order_paid_atomic(uuid, text, text, text, text, text, text, int, int, text, text, text, timestamptz, boolean, bigint)',
    'public.reconcile_entitlements_on_order_revoke(uuid, text)',
    'public.complete_order_refund_atomic(uuid, int, text, text, uuid, boolean, bigint, jsonb)'
  ];
BEGIN
  FOREACH fn IN ARRAY fns LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', fn);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', fn);
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anonymous') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anonymous', fn);
    END IF;
  END LOOP;
END $$;

COMMIT;
