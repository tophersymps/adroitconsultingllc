/**
 * src/lib/db/service.ts — the PRIVILEGED write path, over a direct
 * `DATABASE_URL` connection (Phase 3 of the Neon migration, R2-2).
 *
 * WHY THIS FILE EXISTS AT ALL. The Neon Data API has no service key: every
 * request is authorized by the caller's JWT and then filtered by RLS. That is
 * the point of the migration — but three tables are deliberately
 * server-write-only, because a client that can write them can forge progress:
 *
 *   | table                 | policy shipped in supabase/migrations/neon/001_rls.sql |
 *   |-----------------------|-------------------------------------------------------|
 *   | quiz_attempt          | "quiz_attempt deny client insert/update/delete"       |
 *   | quiz_run              | "quiz_run deny client insert"                         |
 *   | completion_events     | "completion_events deny client insert"                |
 *   | contact_inquiries     | 009_contact_inquiries.sql (RLS enabled, zero policies)|
 *   | email_subscriptions   | 010_email_subscriptions.sql (RLS, zero policies)      |
 *   | email_post_deliveries | 010_email_subscriptions.sql (RLS, zero policies)      |
 *
 * Their legitimate writers (the quiz routes and the completion log) are
 * server-side code that has already recomputed the value being written, so
 * they connect directly as the database role in `DATABASE_URL` instead of
 * asking RLS for permission a client cannot be granted.
 *
 * SCOPE RULE (R2-2): this module is the ONLY place in `src/` that writes SQL,
 * and it is only for those deny-client-insert writes. Everything else — every
 * read, every user-scoped write, every admin operation — goes through the Data
 * API client (`server.ts`) and is gated by RLS, including the `is_admin()`
 * policies for the admin surface. Do not grow a query builder here; if a call
 * site needs a read or a user-scoped write, use `getSupabaseServerClient()`.
 *
 * FAILS CLOSED: a missing `DATABASE_URL` throws when a helper is called, which
 * the routes surface as a 500 — never a silently skipped progress write.
 */

// Build-time guard (review F-7, restored for R2-2 / SEC-R2-2-M2):
// `DATABASE_URL` is the most privileged credential in the app. Importing this
// module from a Client Component must fail the build instead of silently
// shipping the direct-SQL path to the browser.
import "server-only";
import { neon } from "@neondatabase/serverless";

export interface QuizAttemptWrite {
  user_id: string;
  quiz_name: string;
  question_index: number;
  correct_answer_index: number;
  user_answer_index: number;
  is_correct: boolean;
  attempted_at: string;
}

export interface QuizRunWrite {
  user_id: string;
  quiz_name: string;
  correct: number;
  total: number;
  score: number;
  completed_at: string;
}

export interface CompletionEventWrite {
  user_id: string;
  course_id: string | null;
  event_type: string;
  lesson: number | null;
  lesson_slug: string | null;
  metadata: Record<string, unknown> | null;
  completed_at: string;
}

export interface ContactInquiryWrite {
  full_name: string;
  email: string;
  company: string;
  role?: string | null;
  service: string;
  timeline?: string | null;
  message?: string | null;
}

export interface EmailSubscriptionRow {
  user_id: string;
  email_new_posts: boolean;
  unsubscribe_token: string;
  updated_at: string;
}

export interface SubscribedRecipient {
  user_id: string;
  email: string;
  name: string | null;
  unsubscribe_token: string;
}

export interface DigestRecipient {
  user_id: string;
  email: string;
  name: string | null;
  unsubscribe_token: string;
  unsent_slugs: string[];
}

export interface PostEmailDeliveryWrite {
  post_slug: string;
  user_id: string;
  resend_id?: string | null;
}

export interface AdminEmailSubscriberRow {
  user_id: string;
  email: string | null;
  name: string | null;
  email_verified: boolean;
  updated_at: string;
}

export interface AdminEmailDeliverySummaryRow {
  post_slug: string;
  recipient_count: number;
  last_sent_at: string;
}

export interface AdminEmailDigestSummary {
  activeSubscribers: number;
  verifiedActiveSubscribers: number;
  totalDeliveries: number;
  subscribers: AdminEmailSubscriberRow[];
  recentDeliveries: AdminEmailDeliverySummaryRow[];
}

export interface WriteResult {
  error: Error | null;
}

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required");
  return url;
}

function sqlClient() {
  return neon(databaseUrl());
}

/**
 * Upsert server-graded attempts. Conflicts on the same
 * (user_id, quiz_name, question_index) replace the previous answer, which is
 * the semantics the retired `upsert(..., { onConflict })` had.
 */
export async function upsertQuizAttempts(
  rows: QuizAttemptWrite[],
): Promise<WriteResult> {
  if (rows.length === 0) return { error: null };
  try {
    const sql = sqlClient();
    for (const row of rows) {
      await sql.query(
        `INSERT INTO public.quiz_attempt
           (user_id, quiz_name, question_index, correct_answer_index,
            user_answer_index, is_correct, attempted_at)
         VALUES ($1::uuid, $2, $3::int, $4::int, $5::int, $6::boolean, $7::timestamptz)
         ON CONFLICT (user_id, quiz_name, question_index) DO UPDATE SET
           correct_answer_index = EXCLUDED.correct_answer_index,
           user_answer_index = EXCLUDED.user_answer_index,
           is_correct = EXCLUDED.is_correct,
           attempted_at = EXCLUDED.attempted_at`,
        [
          row.user_id,
          row.quiz_name,
          row.question_index,
          row.correct_answer_index,
          row.user_answer_index,
          row.is_correct,
          row.attempted_at,
        ],
      );
    }
    return { error: null };
  } catch (err) {
    return { error: err as Error };
  }
}

/** Append one run row (best-score MAX semantics are computed by the caller). */
export async function insertQuizRun(row: QuizRunWrite): Promise<WriteResult> {
  try {
    const sql = sqlClient();
    await sql.query(
      `INSERT INTO public.quiz_run
         (user_id, quiz_name, correct, total, score, completed_at)
       VALUES ($1::uuid, $2, $3::int, $4::int, $5::int, $6::timestamptz)`,
      [
        row.user_id,
        row.quiz_name,
        row.correct,
        row.total,
        row.score,
        row.completed_at,
      ],
    );
    return { error: null };
  } catch (err) {
    return { error: err as Error };
  }
}

/** Append one row to the immutable completion log (ADR-211). */
export async function insertCompletionEvent(
  row: CompletionEventWrite,
): Promise<WriteResult> {
  try {
    const sql = sqlClient();
    await sql.query(
      `INSERT INTO public.completion_events
         (user_id, course_id, event_type, lesson, lesson_slug, metadata, completed_at)
       VALUES ($1::uuid, $2::uuid, $3, $4::int, $5, $6::jsonb, $7::timestamptz)`,
      [
        row.user_id,
        row.course_id,
        row.event_type,
        row.lesson,
        row.lesson_slug,
        row.metadata === null ? null : JSON.stringify(row.metadata),
        row.completed_at,
      ],
    );
    return { error: null };
  } catch (err) {
    return { error: err as Error };
  }
}

/** Append one contact inquiry submission. */
export async function insertContactInquiry(
  lead: ContactInquiryWrite,
): Promise<WriteResult> {
  try {
    const sql = sqlClient();
    await sql.query(
      `INSERT INTO public.contact_inquiries
         (full_name, email, company, role, service, timeline, message)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        lead.full_name,
        lead.email,
        lead.company,
        lead.role ?? null,
        lead.service,
        lead.timeline ?? null,
        lead.message ?? null,
      ],
    );
    return { error: null };
  } catch (err) {
    return { error: err as Error };
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Read a user's blog post email subscription state. */
export async function getEmailSubscription(
  userId: string,
): Promise<{ data: EmailSubscriptionRow | null; error: Error | null }> {
  try {
    const sql = sqlClient();
    const rows = (await sql.query(
      `SELECT user_id, email_new_posts, unsubscribe_token, updated_at
       FROM public.email_subscriptions
       WHERE user_id = $1::uuid`,
      [userId],
    )) as EmailSubscriptionRow[];
    return { data: rows[0] ?? null, error: null };
  } catch (err) {
    return { data: null, error: err as Error };
  }
}

/** Upsert a user's opt-in preference for new Field Notes emails. */
export async function setEmailSubscription(
  userId: string,
  emailNewPosts: boolean,
): Promise<{ data: EmailSubscriptionRow | null; error: Error | null }> {
  try {
    const sql = sqlClient();
    const rows = (await sql.query(
      `INSERT INTO public.email_subscriptions (user_id, email_new_posts)
       VALUES ($1::uuid, $2::boolean)
       ON CONFLICT (user_id) DO UPDATE
         SET email_new_posts = EXCLUDED.email_new_posts,
             updated_at = now()
       RETURNING user_id, email_new_posts, unsubscribe_token, updated_at`,
      [userId, emailNewPosts],
    )) as EmailSubscriptionRow[];
    return { data: rows[0] ?? null, error: null };
  } catch (err) {
    return { data: null, error: err as Error };
  }
}

/** One-click unsubscribe via tokenized link without requiring an active session. */
export async function unsubscribeByToken(
  token: string,
): Promise<{ unsubscribed: boolean; error: Error | null }> {
  const trimmed = token.trim();
  if (!UUID_RE.test(trimmed)) {
    return { unsubscribed: false, error: null };
  }
  try {
    const sql = sqlClient();
    const rows = (await sql.query(
      `UPDATE public.email_subscriptions
       SET email_new_posts = false,
           updated_at = now()
       WHERE unsubscribe_token = $1::uuid
       RETURNING user_id`,
      [trimmed],
    )) as Array<{ user_id: string }>;
    return { unsubscribed: rows.length > 0, error: null };
  } catch (err) {
    return { unsubscribed: false, error: err as Error };
  }
}

/** List verified active users opted into new-post emails who have not received `postSlug` yet. */
export async function listSubscribedRecipientsForPost(
  postSlug: string,
): Promise<{ data: SubscribedRecipient[]; error: Error | null }> {
  try {
    const sql = sqlClient();
    const rows = (await sql.query(
      `SELECT s.user_id, u.email, u.name, s.unsubscribe_token
       FROM public.email_subscriptions s
       JOIN public."user" u ON u.id = s.user_id
       WHERE s.email_new_posts = true
         AND u.email IS NOT NULL
         AND u.emailverified = true
         AND u.deleted_at IS NULL
         AND u.frozen_at IS NULL
         AND NOT EXISTS (
           SELECT 1
           FROM public.email_post_deliveries d
           WHERE d.post_slug = $1
             AND d.user_id = s.user_id
         )
       ORDER BY s.created_at ASC`,
      [postSlug],
    )) as SubscribedRecipient[];
    return { data: rows, error: null };
  } catch (err) {
    return { data: [], error: err as Error };
  }
}

/** Record that a new-post email was sent so subsequent runs stay idempotent. */
export async function recordPostEmailDelivery(
  row: PostEmailDeliveryWrite,
): Promise<WriteResult> {
  try {
    const sql = sqlClient();
    await sql.query(
      `INSERT INTO public.email_post_deliveries (post_slug, user_id, resend_id)
       VALUES ($1, $2::uuid, $3)
       ON CONFLICT (post_slug, user_id) DO NOTHING`,
      [row.post_slug, row.user_id, row.resend_id ?? null],
    );
    return { error: null };
  } catch (err) {
    return { error: err as Error };
  }
}

/** List verified active subscribers with at least one unsent post in `postSlugs`. */
export async function listDigestRecipientsForPosts(
  postSlugs: string[],
): Promise<{ data: DigestRecipient[]; error: Error | null }> {
  if (postSlugs.length === 0) {
    return { data: [], error: null };
  }
  try {
    const sql = sqlClient();
    const rows = (await sql.query(
      `SELECT
         s.user_id,
         u.email,
         u.name,
         s.unsubscribe_token,
         COALESCE(
           ARRAY(
             SELECT p.slug
             FROM unnest($1::text[]) WITH ORDINALITY AS p(slug, ord)
             WHERE NOT EXISTS (
               SELECT 1
               FROM public.email_post_deliveries d
               WHERE d.post_slug = p.slug
                 AND d.user_id = s.user_id
             )
             ORDER BY p.ord
           ),
           '{}'::text[]
         ) AS unsent_slugs
       FROM public.email_subscriptions s
       JOIN public."user" u ON u.id = s.user_id
       WHERE s.email_new_posts = true
         AND u.email IS NOT NULL
         AND u.emailverified = true
         AND u.deleted_at IS NULL
         AND u.frozen_at IS NULL
         AND EXISTS (
           SELECT 1
           FROM unnest($1::text[]) AS p(slug)
           WHERE NOT EXISTS (
             SELECT 1
             FROM public.email_post_deliveries d
             WHERE d.post_slug = p.slug
               AND d.user_id = s.user_id
           )
         )
       ORDER BY s.created_at ASC`,
      [postSlugs],
    )) as DigestRecipient[];
    return { data: rows, error: null };
  } catch (err) {
    return { data: [], error: err as Error };
  }
}

/** Batch-record sent digest post deliveries idempotently. */
export async function recordPostEmailDeliveries(
  rows: PostEmailDeliveryWrite[],
): Promise<WriteResult> {
  if (rows.length === 0) {
    return { error: null };
  }
  try {
    const sql = sqlClient();
    const slugs = rows.map((row) => row.post_slug);
    const userIds = rows.map((row) => row.user_id);
    const resendIds = rows.map((row) => row.resend_id ?? null);
    await sql.query(
      `INSERT INTO public.email_post_deliveries (post_slug, user_id, resend_id)
       SELECT slug, uid, rid
       FROM unnest($1::text[], $2::uuid[], $3::text[]) AS t(slug, uid, rid)
       ON CONFLICT (post_slug, user_id) DO NOTHING`,
      [slugs, userIds, resendIds],
    );
    return { error: null };
  } catch (err) {
    return { error: err as Error };
  }
}

/** Aggregate opt-in subscriber counts and recent weekly digest delivery history for /admin/email. */
export async function getEmailDigestAdminSummary(): Promise<{
  data: AdminEmailDigestSummary | null;
  error: Error | null;
}> {
  try {
    const sql = sqlClient();
    const [rawCountRows, rawSubscriberRows, rawTotalDeliveryRows, rawRecentDeliveryRows] =
      await Promise.all([
        sql.query(
          `SELECT
             COUNT(*)::int AS active_subscribers,
             COUNT(*) FILTER (
               WHERE u.email IS NOT NULL
                 AND u.emailverified = true
                 AND u.deleted_at IS NULL
                 AND u.frozen_at IS NULL
             )::int AS verified_active_subscribers
           FROM public.email_subscriptions s
           LEFT JOIN public."user" u ON u.id = s.user_id
           WHERE s.email_new_posts = true`,
        ),
        sql.query(
          `SELECT
             s.user_id,
             u.email,
             u.name,
             COALESCE(u.emailverified, false) AS email_verified,
             s.updated_at
           FROM public.email_subscriptions s
           LEFT JOIN public."user" u ON u.id = s.user_id
           WHERE s.email_new_posts = true
             AND u.deleted_at IS NULL
             AND u.frozen_at IS NULL
           ORDER BY s.updated_at DESC
           LIMIT 50`,
        ),
        sql.query(
          `SELECT COUNT(*)::int AS total_deliveries
           FROM public.email_post_deliveries`,
        ),
        sql.query(
          `SELECT
             post_slug,
             COUNT(*)::int AS recipient_count,
             MAX(sent_at) AS last_sent_at
           FROM public.email_post_deliveries
           GROUP BY post_slug
           ORDER BY MAX(sent_at) DESC
           LIMIT 25`,
        ),
      ]);

    const countRows = rawCountRows as Array<{
      active_subscribers: number;
      verified_active_subscribers: number;
    }>;
    const subscriberRows = rawSubscriberRows as AdminEmailSubscriberRow[];
    const totalDeliveryRows = rawTotalDeliveryRows as Array<{
      total_deliveries: number;
    }>;
    const recentDeliveryRows =
      rawRecentDeliveryRows as AdminEmailDeliverySummaryRow[];

    const counts = countRows[0] ?? {
      active_subscribers: 0,
      verified_active_subscribers: 0,
    };
    const totalDeliveries = totalDeliveryRows[0]?.total_deliveries ?? 0;

    return {
      data: {
        activeSubscribers: Number(counts.active_subscribers ?? 0),
        verifiedActiveSubscribers: Number(
          counts.verified_active_subscribers ?? 0,
        ),
        totalDeliveries: Number(totalDeliveries ?? 0),
        subscribers: subscriberRows,
        recentDeliveries: recentDeliveryRows,
      },
      error: null,
    };
  } catch (err) {
    return { data: null, error: err as Error };
  }
}

export interface UserBookmarkRow {
  bookmark_id: string;
  kind: "post" | "lesson";
  href: string;
  title: string;
  saved_at: string;
}

/** Return the authenticated user's persisted bookmarks ordered newest first. */
export async function listUserBookmarks(
  userId: string,
): Promise<{ data: UserBookmarkRow[]; error: Error | null }> {
  try {
    const sql = sqlClient();
    const rows = (await sql.query(
      `SELECT bookmark_id, kind, href, title, saved_at::text AS saved_at
       FROM public.user_bookmarks
       WHERE user_id = $1
       ORDER BY saved_at DESC
       LIMIT 200`,
      [userId],
    )) as UserBookmarkRow[];
    return { data: rows, error: null };
  } catch (err) {
    return { data: [], error: err as Error };
  }
}

/** Upsert a saved bookmark for the authenticated user. */
export async function upsertUserBookmark(
  userId: string,
  row: {
    id: string;
    kind: "post" | "lesson";
    href: string;
    title: string;
    savedAt?: string;
  },
): Promise<WriteResult> {
  try {
    const sql = sqlClient();
    await sql.query(
      `INSERT INTO public.user_bookmarks (user_id, bookmark_id, kind, href, title, saved_at)
       VALUES ($1, $2, $3, $4, $5, COALESCE($6::timestamptz, now()))
       ON CONFLICT (user_id, bookmark_id) DO UPDATE SET
         kind = EXCLUDED.kind,
         href = EXCLUDED.href,
         title = EXCLUDED.title,
         saved_at = EXCLUDED.saved_at`,
      [userId, row.id, row.kind, row.href, row.title, row.savedAt ?? null],
    );
    return { error: null };
  } catch (err) {
    return { error: err as Error };
  }
}

/** Remove one saved bookmark owned by the authenticated user. */
export async function deleteUserBookmark(
  userId: string,
  bookmarkId: string,
): Promise<WriteResult> {
  try {
    const sql = sqlClient();
    await sql.query(
      `DELETE FROM public.user_bookmarks
       WHERE user_id = $1 AND bookmark_id = $2`,
      [userId, bookmarkId],
    );
    return { error: null };
  } catch (err) {
    return { error: err as Error };
  }
}

export interface SiteFeatureRow {
  feature_key: string;
  enabled: boolean;
  updated_at: string;
  updated_by: string | null;
}

/** Return all stored admin-controlled site feature rows. */
export async function listSiteFeatures(): Promise<{
  data: SiteFeatureRow[];
  error: Error | null;
}> {
  try {
    const sql = sqlClient();
    const rows = (await sql.query(
      `SELECT feature_key, enabled, updated_at::text AS updated_at, updated_by::text AS updated_by
       FROM public.site_features
       ORDER BY feature_key ASC`,
    )) as SiteFeatureRow[];
    return { data: rows, error: null };
  } catch (err) {
    return { data: [], error: err as Error };
  }
}

/** Persist a site feature toggle state and record the acting admin user. */
export async function upsertSiteFeature(
  featureKey: string,
  enabled: boolean,
  actorUserId: string | null,
): Promise<{ data: SiteFeatureRow | null; error: Error | null }> {
  try {
    const sql = sqlClient();
    const rows = (await sql.query(
      `INSERT INTO public.site_features (feature_key, enabled, updated_at, updated_by)
       VALUES ($1, $2, now(), $3)
       ON CONFLICT (feature_key) DO UPDATE SET
         enabled = EXCLUDED.enabled,
         updated_at = now(),
         updated_by = EXCLUDED.updated_by
       RETURNING feature_key, enabled, updated_at::text AS updated_at, updated_by::text AS updated_by`,
      [featureKey, enabled, actorUserId],
    )) as SiteFeatureRow[];
    return { data: rows[0] ?? null, error: null };
  } catch (err) {
    return { data: null, error: err as Error };
  }
}
