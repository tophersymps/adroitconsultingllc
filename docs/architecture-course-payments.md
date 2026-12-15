# Course Payments, Coupons, Vouchers, Bundles & Subscriptions — Discovery, Processor Decision & System Architecture

> **Status:** Proposed / Ready for Review (Discovery & Architecture Phase Only)  
> **Scope Guardrail:** No production code, API routes, UI components, or database migrations have been modified or executed yet.  
> **Target Stack:** Next.js 16.5.1 (App Router, React 19), Vercel, Neon Postgres (`@neondatabase/serverless` + Neon Data API 37-policy RLS baseline), Managed Better Auth, Resend, and Standard Stripe Checkout (+ Stripe Tax later) behind a provider-agnostic adapter.

---

## Executive Summary

Adroit Academy already has a production course catalog (`public.courses`), a server-side access seam (`src/lib/access.ts`, `src/lib/access-gate.ts`), three-tier server-graded quizzes and certificates, lesson-1 previews (`/atlas/[series]/preview`), a locked paywall shell (`src/components/Catalog/Paywall.tsx`), a read-only `public.subscriptions` table, an `admin_audit_log`, and an `/admin/offers` placeholder (`ADR-224`).

This document captures the approved **Product Discovery Brief**, the **Payment Processor Evaluation & Decision (ADR-300)**, the **Security-Reconciled Learner & Admin UX Specification**, the **Hardened Neon Postgres + Stripe Adapter Architecture**, the **20-Finding Adversarial Security Threat Model**, and a **5-PR Phased Implementation Plan** ready for engineering execution.

### Grounded Codebase Inventory (What Exists Today)

| Layer | Existing Asset | Current State & Constraint for Payments |
|---|---|---|
| **Catalog & Pricing** | `supabase/migrations/008_course_catalog.sql`, `009_learn_catalog.sql`, `src/app/api/admin/courses/[slug]/route.ts` | `public.courses` already has `status` (`pending \| live \| archived`), `access_model` (`free \| subscription \| one-time \| sub-or-one-time \| granted`), `price_cents`, `section_id`, `group_id`, `track`, `level`. Needs integer `>= 50` cent validation for commercial launch. |
| **Entitlements & Subscriptions** | `public.user_entitlements`, `public.subscriptions`, `src/lib/access.ts` | `user_entitlements` has `source IN ('granted', 'one-time')`, `revoked_at`, and `CONSTRAINT unique_active_entitlement UNIQUE (user_id, course_id, source)` used by PostgREST upserts in 4 admin routes. `subscriptions` is read-only (`active \| trialing \| canceled \| past_due`). |
| **Access Gating & Previews** | `src/lib/access.ts`, `src/lib/access-gate.ts`, `src/components/Catalog/Paywall.tsx`, `src/app/atlas/[series]/preview/page.tsx` | Authoritative fail-closed server seam across lessons, quizzes (`:lesson`, `:check`, `:exam`), certificates, and progress APIs. `granted` courses are stealth-hidden (`404` / `not-launched` per ADR-218). R2-5 degraded state must stay inside `.paywall-panel` for AA contrast. |
| **Auth & Session** | `src/lib/session.ts` (`getSessionUser`), `docs/decisions/2026-10-23-require-email-verification.md` | Managed Better Auth (`neon_auth."user"`) with `requireEmailVerification = true` in production and `frozen_at` / `deleted_at` lifecycle controls (`008_user_lifecycle.sql`). |
| **Neon RLS Baseline** | `supabase/migrations/neon/001_rls.sql`, `012_site_features.sql`, `scripts/rls-isolation-check.py` | Enforces an **exact 37-policy** Data API inventory. New server-owned tables MUST use `RLS ENABLED` + **zero client policies** + `REVOKE ALL FROM PUBLIC, authenticated, anonymous`, accessed solely via `import "server-only"` direct SQL (`DATABASE_URL`). |
| **Proxy Matcher Contract** | `src/proxy.ts`, `src/proxy.matcher.test.ts` | CI fails if any auth/access-reading page sits outside `config.matcher`. Learner commerce routes must live under `/atlas/**` and `/settings`; admin routes under `/admin/**`. |
| **Admin, Settings & Email** | `/admin/offers`, `src/lib/admin.ts`, `/settings/page.tsx`, `src/lib/contact-notifications.ts` | `writeAuditLog()` writes mutations to `admin_audit_log`; `/settings` holds Appearance & Email preferences; Resend HTTP API is already used for notifications. |

---

## 1. Feature Discovery Brief (Approved)

### 1.1 Problem & Business Goal

Enable self-serve monetization of Adroit Academy courses, multi-course track bundles, and all-access memberships while supporting marketing campaign discounts and B2B client-cohort 100%-off vouchers without requiring a credit card.

### 1.2 Personas & Access Matrix

| Persona | Primary Context | Core Capabilities in v1 | Boundaries & Guardrails |
|---|---|---|---|
| **Guest Visitor** | `/atlas/[series]`, `/atlas/[series]/preview`, `/atlas/redeem` | Browse live public courses, bundles, and Lesson 1 previews; select an offer or enter a code in UI state. | Cannot initiate Stripe Checkout, validate coupons against Postgres, or redeem vouchers until signed in (`401` on APIs; round-trips via `/login?next=...`). Never sees `pending`, `archived`, or stealth `granted` courses. |
| **Signed-In Verified Learner** | Paywall, `/atlas/redeem`, `/atlas/checkout/return`, `/settings#billing` | Purchase single courses, bundles, or All-Access subscriptions via Stripe Checkout (with company name & Tax/VAT ID); apply 1 partial coupon; instant zero-card unlock with 100%-off vouchers; view orders, PDF invoices, and launch Stripe Billing Portal. | Cannot buy already-owned courses or duplicate active subscriptions (`409`); cannot stack codes; frozen/tombstoned/unverified accounts blocked. |
| **B2B Expense Buyer** | Stripe Checkout + `/settings#billing` | Enter company name, billing address, and VAT/GST/EIN Tax ID at Checkout; download itemized PDF invoices/receipts after payment. | Self-serve individual checkout in v1; multi-seat team portals and Net-30 PO invoicing are deferred. |
| **B2B Cohort Learner** | `/atlas/redeem` or Paywall | Redeem a single-use 100%-off voucher code with zero credit card and unlock the target course or bundle immediately. | Cannot burn a single-use voucher on an already-owned course; subject to strict persistent rate limits. |
| **Adroit Admin** | `/admin/offers`, `/admin/courses`, `/admin/users` | Set course prices; create/edit bundles and subscription plans; create campaign coupons; mint & export 100%-off voucher batches (1–500); pause/revoke codes; search orders and issue full refunds with immediate access revocation. | Every mutation requires `requireAdminApi()`, strict CSRF checks, and writes an `admin_audit_log` row. Cannot delete historical order ledgers. |

### 1.3 Confirmed v1 Scope & Testable Acceptance Criteria

1. **Four Pricing Models:**
   - **One-time per-course purchases** using `courses.price_cents` (`>= 50` cents).
   - **Multi-course track bundles** (e.g., Hermes Consultant Track L1–L3) unlocking all included live commercial courses atomically.
   - **All-access recurring subscriptions** (Monthly & Annual) populating `public.subscriptions` (`active`, `trialing`, `canceled`, `past_due`).
   - **Free courses & Lesson-1 previews** (`/atlas/[series]/preview`) remain free and unchanged.
2. **Coupons & 100%-Off Vouchers:**
   - Reusable campaign codes (`%` off `1–99.99%` or fixed `\$` off `> 0`) with optional `starts_at` / `expires_at`, `max_redemptions`, `max_per_user` (default `1`), and no code stacking.
   - Targeting scopes: `site_wide` (all live commercial courses & bundles), `course`, `bundle`, or `subscription` (with `once` / `repeating` / `forever` duration).
   - Bulk-generated single-use `100%`-off vouchers (up to `500` per batch, 60-bit crypto-random entropy, one-time CSV download with direct `/atlas/redeem` links).
   - **Zero-card instant redemption:** Any `100%`-off voucher (or `fixed_cents >= list_price` on a course/bundle) bypasses Stripe completely and commits order + entitlement atomically in Postgres.
3. **Account Gating & B2B Receipts:**
   - Signed-in verified account required before coupon validation, voucher redemption, or Stripe Checkout.
   - Stripe Checkout collects billing address, company name, and Tax/VAT ID (`tax_id_collection: { enabled: true }`) and generates formal invoices (`invoice_creation: { enabled: true }` for one-time; automatic invoices for subscriptions).
4. **Refunds, Disputes, Emails & Admin Controls:**
   - Full refund or chargeback/dispute (`charge.refunded`, `charge.dispute.created`) automatically soft-revokes only the entitlement(s) tied to that `order_id` (`revoked_at`), preserving any separate admin `'granted'` row, voucher, overlapping bundle, or active subscription.
   - Admin-triggered full refunds from `/admin/offers?tab=orders` refund via Stripe API, cancel linked subscriptions if refunding a subscription invoice, revoke access, and log to `admin_audit_log`.
   - Transactional Resend emails (purchase receipt, voucher unlock, subscription started, refund confirmation) with idempotent `payment_email_deliveries` tracking and `dev-admin-ux` safety isolation.

### 1.4 Explicit v1 Non-Goals

- Multi-seat B2B team administration, seat assignment/reassignment, or corporate SSO portals.
- Manual Net-30 / PO invoicing outside Stripe Checkout.
- Coupon stacking (multiple codes on a single order).
- Embedded custom card forms (Stripe Elements) that expand PCI-DSS scope beyond SAQ A.
- Guest (unauthenticated) checkout or guest database coupon lookups.
- Automated partial refunds via `/admin` (v1 admin UI supports **full refund + revoke**; partial refunds via Stripe Dashboard update `orders.status = 'partially_refunded'` without revoking access).

---

## 2. Payment Processor Evaluation & Decision (ADR-300)

### 2.1 Standard Payment Processor vs. Merchant of Record (MoR)

- **Standard Payment Processor (Standard Stripe Checkout):** Moves funds from the buyer's card to your bank (`2.9% + \$0.30`). **Adroit Consulting LLC** remains the legal seller of record and handles tax registration/filing once state economic nexus thresholds (typically `\$100k`/yr or 200 transactions per state in the US) or international VAT obligations apply. Stripe Tax (`+0.5%` where registered) calculates rates at checkout.
- **Merchant of Record (Polar.sh, Stripe Managed Payments, Paddle):** The MoR legally resells the digital course, collecting and remitting global VAT/GST/US sales tax under its own tax registrations in exchange for a higher per-transaction fee (~`4%–6.4%`).

### 2.2 Four-Way Processor Comparison (Next.js + Vercel + Neon)

| Criteria | **Standard Stripe Checkout** *(Selected)* | **Polar.sh (MoR)** | **Stripe Managed Payments (MoR)** | **Paddle Billing (MoR)** |
|---|---|---|---|---|
| **Legal Seller & Tax Filing** | **Adroit Consulting LLC** (Stripe Tax calculates; Adroit registers/files as nexus thresholds are crossed) | **Polar** (MoR handles US & global VAT/GST automatically) | **Stripe/Link** (MoR across 80+ countries) | **Paddle** (MoR across 300+ markets) |
| **US Domestic Card Fee** | **2.9% + \$0.30** (`+0.5%` Stripe Tax only in registered jurisdictions) | **5.0% + \$0.50** (`\$0/mo` Starter) or **3.8% + \$0.40** (`\$20/mo` Pro) | **~6.4% + \$0.30** (`2.9% + \$0.30 + 3.5%` MoR fee on tax-inclusive total) | **5.0% + \$0.50** (`\$0/mo`; items `< \$10` ineligible) |
| **Net on \$199 US Course** | **~\$192.93** (before any state tax filing costs) | **~\$187.80** (Starter) / **~\$190.20** (Pro) | **~\$185.96** | **~\$188.55** |
| **Online Courses & Consulting Brand Fit** | **Yes** (unrestricted for Adroit) | **Yes** (explicitly allowed in AUP) | **Yes** | **Friction risk** (Paddle strictly scrutinizes consulting/services brands) |
| **Coupons, Subscriptions & B2B Invoices** | **Best-in-class** (`price_data`, ephemeral coupons, `invoice_creation`, `tax_id_collection`, Billing Portal) | Good (ad-hoc prices, discounts, Customer Portal, EU VAT reverse-charge) | Restricted (Link-only checkout; no migrating subs; 48-hr auto-refund rule) | Good native Discounts & B2B VAT invoicing |
| **Dev/Test Ergonomics (`dev-admin-ux`)** | Gold-standard Test Mode + Stripe CLI webhook forwarding | Dedicated Sandbox | Stripe Test Mode | Dedicated Sandbox |

### 2.3 Approved Decision (ADR-300)

- **v1 Processor:** **Standard Stripe Checkout** (+ Stripe Billing Portal, `tax_id_collection: { enabled: true }`, `invoice_creation: { enabled: true }` for one-time B2B receipts, and `STRIPE_AUTOMATIC_TAX_ENABLED` feature-flagged off until tax registrations are active).
- **Provider-Agnostic Adapter:** Every Stripe call is encapsulated behind `PaymentProvider` (`src/lib/payments/types.ts`), and every external ID in Neon is provider-namespaced (`provider`, `provider_*_id`). If international VAT volume grows to justify an MoR later, implementing `PolarPaymentProvider` swaps the checkout engine with **zero database migrations and zero UI rewrites**.

---

## 3. Learner & Admin UX Flows (Security-Reconciled)

> **UX + Security Reconciliation Rulings Applied:**
> 1. **Authenticated Code Validation:** Guests never query Neon to validate codes (`401` on API). Guests type or carry `?code=` / `?offer=` in client/URL state and round-trip through `/login?next=...` before validation executes.
> 2. **Stealth `granted` Isolation (ADR-218):** `access_model === "granted"` courses remain strictly `404` (`not-launched`) for non-entitled visitors. They never show a paywall voucher form and cannot be targeted by bundles, coupons, or vouchers.
> 3. **Proxy Matcher Routes:** All learner commerce routes live under `/atlas/**` (`/atlas/redeem`, `/atlas/checkout/return`, `/atlas/bundles/[slug]`) and `/settings`; `/redeem` redirects `307` to `/atlas/redeem` via `next.config.ts` so `src/proxy.matcher.test.ts` stays clean.
> 4. **Standardized APIs & Caps:** All learner endpoints use `/api/payments/*`; batch generation is capped at `1–500` everywhere; bulk voucher codes default to hash-only storage (`code_hash` + `code_hint`) with a one-time CSV download at generation (or optional prod-only encrypted re-export).

### 3.1 Information Architecture & Navigation

```text
Learner Surfaces
├── /atlas/[series]                   # Syllabus (adds SyllabusUnlockBar when decision === 'paywall')
│   ├── /atlas/[series]/preview       # Read-only Lesson 1 excerpt (model-aware CTA copy)
│   └── /atlas/[series]/[slug]        # Lesson page (renders upgraded Paywall.tsx when locked)
├── /atlas/bundles/[slug]             # Dedicated bundle landing & purchase view
├── /atlas/redeem                     # Direct 100%-off voucher redemption page (Referrer-Policy: no-referrer)
│   └── /redeem                       # Static next.config.ts redirect -> /atlas/redeem
├── /atlas/checkout/return            # Stripe Checkout return + webhook settlement polling page
├── /login?next=...                   # Preserves sanitized offer + code intent across login/email verification
├── /profile                          # Adds quiet link -> /settings#billing
└── /settings                         # Widened to max-w-[760px]; adds Billing & Access (#billing) above Appearance

Admin Surfaces (/admin — AdminShell)
├── /admin/users                      # AccessPanel: Purchased/Voucher/Granted/Subscribed chips + Billing tab
├── /admin/courses                    # Pricing >= $0.50 guardrail + bundle membership chips
└── /admin/offers?tab=...             # Tabbed Commerce Console:
    ├── ?tab=coupons                  # Campaign Coupons + Bulk 100%-Off Voucher Batches
    ├── ?tab=bundles                  # Multi-course Track Bundles
    ├── ?tab=plans                    # All-Access Subscription Plans (Monthly / Annual Stripe Price IDs)
    └── ?tab=orders                   # Searchable Orders & Refunds Ledger + 2-Step Refund Modal
```

### 3.2 Updated `Paywall.tsx` (Locked Course Surface)

Preserves `.paywall-panel` (`#132D54`, `rounded-[20px]`, radial red accent) and keeps `DEGRADED_PAYWALL_MESSAGE` inside `.paywall-panel` for AA contrast. Renders only real applicable offers (`Course Bundle`, `This Course One-Time`, `All-Access Membership` with inline `Annual | Monthly` toggle) in a native `<fieldset>` radio group with **exactly one Signal Red (`--color-red`) primary CTA**.

```text
+-------------------------------------------------------------------------+
| [.paywall-panel bg:#132D54, rounded-[20px], p-8 sm:p-10]                |
|                                                                         |
|  [Lock icon] MEMBERS-ONLY CONTENT                                       |
|  Hermes L1: Architecting Production Agents                              |
|  Choose an access option to unlock all 12 lessons, practice checks,     |
|  and the completion certificate.                                        |
|                                                                         |
|  +- [fieldset / radiogroup: "Access options"] -----------------------+  |
|  |  (o) This course: One-time purchase                      $149     |  |
|  |      Lifetime access to all 12 lessons and certificate.  one-time |  |
|  |                                                                   |  |
|  |  ( ) Hermes Consultant Track Bundle (3 courses)          $349     |  |
|  |      Includes L1, L2, and L3. [Save $98]                 one-time |  |
|  |                                                                   |  |
|  |  ( ) All-Access Membership                         $29/mo         |  |
|  |      Full Adroit Academy catalog. Cancel anytime.  billed $348/yr |  |
|  |      [ Annual (Save 25%) | Monthly ($39/mo) ]  <-- when selected  |  |
|  +-------------------------------------------------------------------+  |
|                                                                         |
|  > Have a coupon or voucher code?                                       |
|  +-------------------------------------------+  +--------------------+  |
|  | [font-mono uppercase]  SPRING25           |  | Apply (or Sign in) |  |
|  +-------------------------------------------+  +--------------------+  |
|  [Applied]: SPRING25 applied: 25% off                       [Remove]    |
|  Updated total: ~~$149~~  $111.75  (You save $37.25)                    |
|                                                                         |
|  +-------------------------------------------------------------------+  |
|  | [PRIMARY CTA - bg:--color-red, text-white, h-12, w-full]          |  |
|  |   Signed-in (paid):    "Continue to checkout ($111.75)"           |  |
|  |   Signed-in (100%):    "Unlock course for free (no card required)"|  |
|  |   Guest:               "Sign in to continue ($149)"               |  |
|  +-------------------------------------------------------------------+  |
|  Need an expense receipt? Add company name and Tax/VAT ID at checkout.  |
|  ---------------------------------------------------------------------  |
|  Preview first lesson ->            Redeem a team voucher ->            |
+-------------------------------------------------------------------------+
```

- **Switching offers with an applied code:** Silently re-validates via `POST /api/payments/coupons/validate`. If incompatible with the newly selected offer, displays an amber notice inside `.paywall-panel` (`This code does not apply to All-Access Membership. Switch back or remove the code.`) and disables checkout until removed or switched — never silently charging full price.
- **R2-5 Degraded state:** Disables offer radios, hides coupon/checkout controls, renders `DEGRADED_PAYWALL_MESSAGE` inside `.paywall-panel`, and swaps the CTA to `Reload page` while keeping `Preview first lesson` active.

### 3.3 Guest Round-Trip & Direct Voucher Redemption (`/atlas/redeem`)

```mermaid
flowchart TD
    A["Guest views Paywall or /atlas/redeem"] --> B["Selects offer and optionally types code"]
    B --> C["Clicks 'Sign in to continue' or 'Sign in to redeem'"]
    C --> D["Navigates to /login?next=sanitizedReturnUrl"]
    D --> E{"Immediate sign-in or new sign-up?"}
    E -- "Existing account" --> F["Redirects to sanitized next URL"]
    E -- "New sign-up (email verification)" --> G["Saves intent in sessionStorage and email next param"]
    G --> H["User verifies email and signs in"] --> F
    F --> I["Signed-in Paywall or /atlas/redeem loads"]
    I --> J["Auto-validates carried code against Neon"]
    J --> K{"Already owns course?"}
    K -- "Yes" --> L["Renders lesson immediately without burning voucher"]
    K -- "No" --> M["Shows ready-to-click primary CTA with confirmed price"]
```

- **Zero-Card 100%-Off Voucher Redemption:**
  - `/atlas/redeem` strips any `?code=` query param from browser history via `window.history.replaceState` after reading it into component state and sends `Referrer-Policy: no-referrer` so single-use codes do not leak in `Referer` headers.
  - Clicking `Unlock course for free (no card required)` calls `POST /api/payments/vouchers/redeem` (with synchronous `inFlight` ref guard).
  - Success transitions in-place to an `aria-live="polite"` confirmation card showing unlocked course(s) and a focused `Start Lesson 1` primary CTA.
- **Uniform Non-Leaky Validation Copy:** Invalid, inactive, not-started, expired, exhausted, and out-of-scope batch voucher checks return a uniform message: `"This code is not valid or is no longer active. Check the spelling and try again."` (Public campaign codes whose `expires_at` has passed may show `"This code has expired."` once authenticated; `ALREADY_OWNED` is checked *after* cap/exhaustion checks so exhausted codes cannot be probed).

### 3.4 Post-Checkout Return & Webhook Settlement (`/atlas/checkout/return`)

```mermaid
stateDiagram-v2
    [*] --> Checking: "GET /api/payments/checkout-status?session_id=..."
    Checking --> Unlocked: "status = paid (webhook already landed)"
    Checking --> Polling: "status = pending (webhook in flight)"
    Polling --> Unlocked: "Poll succeeds (1.5s, 2s, 2.5s, 3s, 3s, 3s; 15s max)"
    Polling --> StillConfirming: "15s elapsed, still pending"
    StillConfirming --> Checking: "User clicks 'Check status again'"
    Checking --> FailedOrExpired: "status = expired or failed or 404"
```

- **State A (Unlocked):** Shows emerald `You are enrolled` summary, discount/amount paid, `"Receipt and invoice sent to <email>"`, primary red CTA (`Start Lesson 1` or bundle course list), and secondary link to `/settings#billing`.
- **State B (Polling 0–15s):** Calm spinner (static dot under `prefers-reduced-motion`) with `aria-live="polite"` status `"Payment received by Stripe. Activating your access now."` Backend performs throttled read-through reconciliation (`> 2s` pending, max 1 Stripe call per 5s) if webhooks lag.
- **State C (15s+ Still Confirming):** Calm amber state assuring the learner not to pay again, offering `Check status again`, `/settings#billing`, and support reference (`Ref: ord_...`).
- **Cancel Return (`?checkout=canceled`):** Returns directly to the Paywall or syllabus with a dismissible notice (`"Checkout canceled. No charge was made."`) and preserves the selected offer.

### 3.5 Learner Billing History & Portal (`/settings#billing`)

Widen `/settings` container from `max-w-[560px]` to `max-w-[760px]` and place **Billing & Access** (`#billing`) above Appearance and Email updates:
1. **Subscription Card:** Shows `Active`, `Canceling` (with end date), `Past due` (with red `Update payment method` CTA), or `No active All-Access membership`. Renders `Manage subscription & payment methods` (`POST /api/payments/portal`) only when the learner has a `billing_customers` record.
2. **Active Course Access (Vouchers, Bundles & Grants):** Clarifies non-subscription unlocks (`Voucher`, `Bundle`, `Purchased`, `Granted`).
3. **Billing History & Receipts Table** (collapses to stacked cards on `<640px`): Item, Date, Amount Paid, Coupon/Voucher Tag, Status badge (`Paid`, `Voucher`, `Refunded`, `Disputed`), and external `Invoice PDF` / `Receipt` links (`rel="noopener noreferrer"`).

### 3.6 Admin Commerce Console (`/admin/offers`, `/admin/courses`, `/admin/users`)

- **`/admin/offers?tab=coupons|bundles|plans|orders`:**
  - **Coupons & Vouchers Tab:**
    - *Campaign Coupons Table:* Search, status filters, `+ New Campaign Coupon` dialog (live discount preview, scope selector for `site_wide` / `course` / `bundle` / `subscription`, `once`/`repeating`/`forever` subscription duration, `max_redemptions`, `max_per_user`, schedule window; locks `code` and discount value once redeemed).
    - *Voucher Batches Table:* Grouped by batch (`prefix`, client/cohort note, target course/bundle, `redeemed / total` bar, expiry, `Revoke remaining` confirmation). `+ Generate Voucher Batch` modal (quantity `1–500`, prefix, target course/bundle, note, expiry) displays a **one-time CSV Download** immediately on creation (`code,redeem_url,target_name,expires_at,batch_note`) and warns that raw codes are not stored in plaintext once closed.
  - **Bundles Tab:** Create/edit live bundles (`>= 2` live commercial courses, `>= $0.50`), displays individual price sum vs. bundle savings.
  - **Plans Tab:** Manage Monthly/Annual `subscription_plans` and Stripe recurring `provider_price_id`.
  - **Orders & Refunds Tab:** Searchable ledger by email, order ID, Stripe PI, or coupon; expandable detail drawer with `Open in Stripe Dashboard`, `Download Invoice PDF`, and two-step **`Issue Full Refund & Revoke Access`** modal:
    - Shows learner email, exact dollar refund, list of courses to be revoked, and a warning if the order is a **subscription** (refunding cancels the Stripe subscription immediately) or if the user holds an **active subscription / separate admin grant** that will keep them entitled.
    - Requires a refund reason + explicit confirmation checkbox before calling `POST /api/admin/orders/[id]/refund`.
- **`/admin/courses` & `/admin/users`:**
  - `/admin/courses` flags `one-time`/`sub-or-one-time` courses missing `price_cents >= 50` and shows bundle membership chips.
  - `/admin/users` (`AccessPanel.tsx`) distinguishes `Purchased`, `Voucher`, `Granted`, `Subscribed`, `Free`, `None`; blocks accidental 1-click inline revoke on paid orders (directing admins to `Orders & Refunds` so money and access stay in sync); and populates Tab 3 (`Billing & Subscriptions`) with live Stripe subscription & recent order data.

### 3.7 Accessibility & `DESIGN.md` Guardrails

- **One Accent Rule:** Strictly one `--color-red` CTA per panel/dialog.
- **No Em-Dashes in New Copy:** Use commas, colons, or parentheses in all new UI copy (`DEGRADED_PAYWALL_MESSAGE` remains untouched).
- **WCAG 2.2 AA:** `aria-live="polite"` for coupon price deltas and `/atlas/checkout/return` state transitions; `role="alert"` for hard errors; `>= 4.5:1` text contrast inside `#132D54` `.paywall-panel` (`emerald-200`, `amber-200`, `red-200`); `min-h-[44px]` touch targets; Tab focus traps + Escape restore on all admin modals; `prefers-reduced-motion` static fallbacks.

---

## 4. System Architecture & Hardened Neon Schema

### 4.1 Hard Repo Invariants Enforced by This Design

1. **Exact 37-Policy RLS Baseline (`001_rls.sql`, `scripts/rls-isolation-check.py`):** All 13 new tables enable RLS with **zero client policies** and `REVOKE ALL FROM PUBLIC, authenticated, anonymous`. Every query runs through `src/lib/db/payments.ts` (`import "server-only"`, `DATABASE_URL`).
2. **Existing Test-Harness Insert Shapes (`scripts/rls-isolation-check.py`):** Additive columns on `public.subscriptions` and `public.user_entitlements` are all nullable or carry `DEFAULT` values so `INSERT INTO public.subscriptions(user_id)` and `INSERT INTO public.user_entitlements(user_id, course_id, source)` continue passing.
3. **Existing PostgREST Upserts:** Retaining `CONSTRAINT unique_active_entitlement UNIQUE (user_id, course_id, source)` keeps all 4 admin PostgREST `.upsert(..., { onConflict: "user_id, course_id, source" })` routes working cleanly.
4. **Stateless HTTP `@neondatabase/serverless`:** Because `neon()` executes stateless HTTP queries (no interactive `BEGIN`/`FOR UPDATE` across round-trips), all locking/branching mutations execute inside **`SECURITY DEFINER` PL/pgSQL functions** (`REVOKE ALL FROM PUBLIC, authenticated, anonymous`).
5. **Strict Module Boundary:** Every file in `src/lib/payments/*` (except pure `pricing.ts` if shared) and `src/lib/db/payments.ts` begins with `import "server-only";`.

### 4.2 Provider-Agnostic Adapter Layer (`src/lib/payments/`)

```text
src/lib/payments/
├── types.ts                # PaymentProvider interface & NormalizedPaymentEvent union
├── index.ts                # Lazy getPaymentProvider() factory (PAYMENT_PROVIDER env)
├── stripe-provider.ts      # Concrete StripePaymentProvider (Checkout, Portal, Refunds, Webhooks)
├── pricing.ts              # Pure discount math & $0 / $0.01-$0.49 floor validation
├── checkout-service.ts     # Reservation, zero-card bypass, Stripe session creation & compensation
├── fulfillment-service.ts  # Idempotent webhook & read-through fulfillment + Resend emails
├── refund-service.ts       # Two-phase admin refund + subscription cancel + selective revocation
└── emails.ts               # Idempotent Resend templates + dev-admin-ux isolation guard

src/lib/db/payments.ts      # server-only direct SQL + PL/pgSQL RPC wrappers
src/shared/contracts-payments.ts  # Shared learner & admin API DTOs
```

#### Concrete `StripePaymentProvider` Configuration
- **Lazy SDK Instantiation:** `new Stripe(secretKey, { apiVersion: "..." })` initialized on demand so `next build` passes without runtime secrets. Enforces `VERCEL_ENV === "production"` requires `sk_live_`, and non-prod / `NEON_BRANCH === "dev-admin-ux"` requires `sk_test_`.
- **Customers (`ensureCustomer`):** Cached in `public.billing_customers (user_id, provider)`. Creates Stripe Customer with idempotency key `cust:${userId}` and `metadata: { user_id }`.
- **Checkout Sessions (`createCheckoutSession`):**
  - `customer`, `customer_update: { address: "auto", name: "auto" }`, `client_reference_id: orderId`, `tax_id_collection: { enabled: true }`, `automatic_tax: { enabled: process.env.STRIPE_AUTOMATIC_TAX_ENABLED === "true" }`, `expires_at` (31 min from now), and `allow_promotion_codes` omitted (anti-stacking).
  - **One-time course / bundle (`mode: "payment"`):** Dynamic `price_data` (`unit_amount` in USD cents, `tax_behavior: "exclusive"`), `invoice_creation: { enabled: true }` for formal B2B PDF invoices, and `payment_intent_data.metadata`.
  - **Subscription (`mode: "subscription"`):** Canonical recurring `providerPriceId` from `subscription_plans`, `subscription_data.metadata: { order_id, user_id, plan_slug }`.
- **Partial Coupon Mechanism — Ephemeral Single-Use Stripe Coupon:**
  - When a partial coupon applies, `createCheckoutSession` creates an ephemeral Stripe Coupon (`max_redemptions: 1`, `redeem_by: expiresAtUnix + 300`, `name: discount.code`, idempotency key `ephemeral-coupon:${orderId}`) and attaches `discounts: [{ coupon }]`.
  - **Why Ephemeral Coupon wins over reduced `price_data` or synced Promo Codes:** Preserves itemized original price + discount line on B2B invoices, lets `automatic_tax` compute tax on post-discount totals, natively supports `once` / `repeating` / `forever` subscription durations, and keeps all caps/scopes atomic in Neon.
  - **Minimum Charge & Zero-Total Guards:**
    - On `course` / `bundle`: if `fixed_cents >= list_price`, bypass Stripe and execute `redeem_voucher_atomic` (`$0` instant unlock). If net total falls between `1` and `49` cents (below Stripe's `\$0.50` USD minimum), reject with `400`.
    - On `subscription`: `site_wide` coupons never apply to subscriptions (`scope_type = 'subscription'` only); net recurring price must remain `>= 50` cents (`amount_off_cents <= plan.price_cents - 50`).

### 4.3 Hardened Neon Schema (`supabase/migrations/neon/013_course_payments.sql`)

All 13 new tables enable RLS with zero policies and `REVOKE ALL FROM PUBLIC, authenticated, anonymous`.

```sql
-- Planned migration: supabase/migrations/neon/013_course_payments.sql
BEGIN;

-- 1. billing_customers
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

-- 2. course_bundles + course_bundle_items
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
CREATE INDEX IF NOT EXISTS course_bundles_status_sort_idx ON public.course_bundles (status, sort_order);

CREATE TABLE IF NOT EXISTS public.course_bundle_items (
  bundle_id  uuid NOT NULL REFERENCES public.course_bundles(id) ON DELETE CASCADE,
  course_id  uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  sort_order int  NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bundle_id, course_id)
);
CREATE INDEX IF NOT EXISTS course_bundle_items_course_idx ON public.course_bundle_items (course_id);

-- 3. subscription_plans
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

-- 4. subscriptions (additive only; preserves 001_rls & rls-isolation-check.py)
ALTER TABLE public.subscriptions
  ADD COLUMN IF NOT EXISTS plan_id                    uuid REFERENCES public.subscription_plans(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS provider                   text NOT NULL DEFAULT 'stripe',
  ADD COLUMN IF NOT EXISTS provider_subscription_id   text,
  ADD COLUMN IF NOT EXISTS provider_customer_id       text,
  ADD COLUMN IF NOT EXISTS provider_status            text,
  ADD COLUMN IF NOT EXISTS billing_interval           text CHECK (billing_interval IS NULL OR billing_interval IN ('month', 'year')),
  ADD COLUMN IF NOT EXISTS cancel_at_period_end       boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS canceled_at                timestamptz,
  ADD COLUMN IF NOT EXISTS last_provider_event_epoch  bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS updated_at                 timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS subscriptions_provider_sub_uidx
  ON public.subscriptions (provider, provider_subscription_id) WHERE provider_subscription_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS subscriptions_provider_cust_idx
  ON public.subscriptions (provider, provider_customer_id) WHERE provider_customer_id IS NOT NULL;

-- 5. voucher_batches + coupons + coupon_targets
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
  -- Public campaigns keep `code` for admin display; bulk vouchers leave `code` NULL
  -- and store HMAC-SHA256(VOUCHER_PEPPER, normalized_code) + masked `code_hint` so
  -- dev-admin-ux DB forks never expose unredeemed production vouchers.
  code                text,
  code_hash           text NOT NULL,
  code_hint           text NOT NULL,
  code_ciphertext     text, -- Optional AES-256-GCM only if post-mint CSV re-export is enabled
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
CREATE INDEX IF NOT EXISTS coupons_batch_idx ON public.coupons (batch_id) WHERE batch_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS coupons_active_idx ON public.coupons (active, expires_at);

CREATE TABLE IF NOT EXISTS public.coupon_targets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id   uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('course', 'bundle', 'subscription_plan')),
  target_id   uuid NOT NULL,
  CONSTRAINT coupon_targets_uniq UNIQUE (coupon_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS coupon_targets_lookup_idx ON public.coupon_targets (target_type, target_id);

-- 6. orders + order_items
CREATE TABLE IF NOT EXISTS public.orders (
  id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                      uuid REFERENCES public."user"(id) ON DELETE SET NULL,
  customer_email_snapshot      text NOT NULL,
  provider                     text NOT NULL CHECK (provider IN ('stripe', 'polar', 'internal_voucher')),
  order_kind                   text NOT NULL CHECK (order_kind IN ('course', 'bundle', 'subscription_initial', 'subscription_renewal')),
  target_id                    uuid, -- course_id | bundle_id | subscription_plan_id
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
CREATE INDEX IF NOT EXISTS orders_user_created_idx ON public.orders (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS orders_status_created_idx ON public.orders (status, created_at DESC);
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
CREATE INDEX IF NOT EXISTS order_items_order_idx ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_course_idx ON public.order_items (course_id) WHERE course_id IS NOT NULL;

-- 7. coupon_redemptions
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

-- 8. payment_webhook_events (with 90s stuck-processing lease recovery)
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

-- 9. payment_email_deliveries (Resend idempotency)
CREATE TABLE IF NOT EXISTS public.payment_email_deliveries (
  order_id   uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  email_type text NOT NULL CHECK (email_type IN (
               'purchase_confirmation', 'voucher_unlock', 'subscription_started', 'refund_confirmation'
             )),
  resend_id  text,
  sent_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (order_id, email_type)
);

-- 10. api_rate_limits (persistent cross-instance sliding window for payment endpoints)
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  bucket_key   text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hit_count    int NOT NULL DEFAULT 1,
  expires_at   timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS api_rate_limits_expires_idx ON public.api_rate_limits (expires_at);

-- 11. user_entitlements evolution (additive; preserves unique_active_entitlement)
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

-- 12. Kill switch (default OFF until live verification passes)
INSERT INTO public.site_features (feature_key, enabled)
VALUES ('course_payments', false)
ON CONFLICT (feature_key) DO NOTHING;

-- 13. Zero-policy RLS + REVOKE ALL across all 13 new tables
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

COMMIT;
```

### 4.4 Hardened Atomic PL/pgSQL Functions & State Machines

Every `SECURITY DEFINER` function uses `SET search_path = public, pg_catalog` and ends with `REVOKE ALL ON FUNCTION ... FROM PUBLIC, authenticated, anonymous;` so PostgREST `/rpc/` can never invoke it.

1. **`public.check_rate_limit_atomic(p_bucket_key text, p_max_hits int, p_window_seconds int)`**
   - Opportunistically deletes up to 50 expired rows, atomically increments or resets the bucket row, and returns `(allowed, remaining, retry_after_seconds)`.
2. **`public.redeem_voucher_atomic(p_user_id uuid, p_customer_email text, p_code_hash text, p_target_type text, p_target_id uuid)`**
   - **Active User Guard:** Verifies `public."user"` has `frozen_at IS NULL AND deleted_at IS NULL AND emailverified = true`.
   - **Row Lock:** `SELECT * FROM public.coupons WHERE code_hash = p_code_hash FOR UPDATE`.
   - **Commercial Target Validation (`SEC-01` & `SEC-02`):** Course must have `status = 'live'`, `access_model IN ('one-time', 'sub-or-one-time')`, and `price_cents IS NOT NULL AND price_cents >= 50` (never `COALESCE(..., 0)`). Bundles must be `live`, `price_cents >= 50`, and *every* member course must be `live`, commercial, and `price_cents >= 50`.
   - **Order of Checks (`SEC-05`):** Evaluates active/window/scope/caps (`max_redemptions`, `max_per_user`) **before** `ALREADY_OWNED`, eliminating any exhausted-code oracle. Returns uniform `CODE_INVALID` for inactive/not-started/expired/exhausted/out-of-scope batch vouchers.
   - **Zero-Total Commit:** Inserts `orders (provider = 'internal_voucher', total_cents = 0, status = 'paid')`, `order_items`, `coupon_redemptions (status = 'committed')`, and upserts `user_entitlements (source = 'voucher')` atomically.
3. **`public.create_pending_order_atomic(...)`**
   - Acquires `pg_advisory_xact_lock(hashtext('checkout:' || p_user_id::text))` for **all** checkouts (coupon and non-coupon alike, eliminating `SEC-07` concurrent tab double-charges/double-subscriptions).
   - Verifies active non-frozen/non-deleted verified user, verifies user does not already hold target entitlement or active subscription, expires any stale `pending` order for `(user_id, order_kind, target_id)` (returning its `provider_session_id` to expire at Stripe), and enforces max 3 active `pending` orders per user and max 3 active `'reserved'` rows per `(coupon_id, ip_hash)` (`SEC-06`).
4. **`public.fulfill_order_paid_atomic(...)`**
   - Locks `orders WHERE id = p_order_id FOR UPDATE`, transitions `pending | expired -> paid` atomically, commits `coupon_redemptions -> 'committed'`, and upserts `user_entitlements` (`one-time` or `bundle`) or `subscriptions` in **one single round-trip** (`SEC-04`).
   - If `orders.user_id IS NULL` (user was hard-deleted mid-checkout), transitions `orders -> 'paid'`, skips entitlement insert, logs `[payments] orphan_paid_order_user_deleted`, and returns cleanly so Stripe does not retry for 72 hours (`SEC-15`).
5. **`public.reconcile_entitlements_on_order_revoke(p_order_id uuid, p_reason text)`** & **`public.complete_order_refund_atomic(...)`**
   - Revokes ONLY `user_entitlements` linked to `p_order_id` — unless another `paid` non-refunded order of the same `source` still covers `(user_id, course_id)` (overlapping bundles), in which case it re-points `order_id` to the surviving order. Never touches `'granted'`, `'voucher'`, or active subscriptions.
   - `complete_order_refund_atomic` updates `orders`, calls `reconcile_entitlements_on_order_revoke`, cancels `subscriptions` (for subscription refunds), and writes `admin_audit_log` inside one transaction.

### 4.5 Webhook & Read-Through Resilience

- **Atomic Webhook Lease (`POST /api/webhooks/stripe`):**
  - Enforces max `256 KB` body, reads raw text (`await req.text()`), verifies `Stripe-Signature` with `300s` tolerance and asserts `event.livemode === stripeKeyIsLive` (`SEC-12`).
  - Claims event via `INSERT INTO payment_webhook_events ... ON CONFLICT (provider, event_id) DO UPDATE ... WHERE status = 'failed' OR (status = 'processing' AND processing_started_at < now() - interval '90 seconds') RETURNING ...`. If claim returns 0 rows and existing status is fresh `'processing'`, returns **`503`** so Stripe retries (`SEC-03`); if `'processed'`/`'ignored'`, returns `200 { deduped: true }`.
- **Out-of-Order & Monotonic Subscriptions (`SEC-11`):**
  - `charge.refunded` / `dispute.*` resolves orders via `provider_payment_intent_id` OR `metadata.order_id`; if the order is still `'pending'`, returns `500` so Stripe retries after `checkout.completed` lands.
  - `subscriptions` upserts guard with `WHERE subscriptions.last_provider_event_epoch <= EXCLUDED.last_provider_event_epoch` so stale `subscription.updated` events never resurrect a canceled subscription.
- **Throttled Read-Through (`GET /api/payments/checkout-status`):**
  - Scoped `WHERE provider_session_id = $1 AND user_id = $2` (uniform `404` for non-owner/missing). Throttles Stripe fallback checks via `orders.last_reconciled_at` (max 1 Stripe API call per 5s per order) and verifies `retrievedSession.orderId === order.id && retrievedSession.userId === user.id`.

### 4.6 Access Seam & Existing Route Hardening (`src/lib/access.ts` & Admin Routes)

- Extend `EntitlementSource = "granted" | "one-time" | "bundle" | "voucher"`.
- Add `hasDirectCourseEntitlementFor(courseId, entitlements)` (`source IN ('one-time', 'bundle', 'voucher')`).
- Keep `courseGrantsAccess` for `"granted"` restricted strictly to `source === "granted"` (stealth ADR-218).
- Update `effectiveAccessState` (`src/lib/access.ts:163-169`) to use `hasDirectCourseEntitlementFor` so `bundle` and `voucher` rows map to `"one-time"` instead of falling through to `"subscribed"`/`"none"`.
- Harden `PATCH /api/admin/courses/[slug]` to enforce integer `price_cents >= 50` on live commercial courses, and update `DELETE /api/admin/entitlements` so paid rows (`order_id IS NOT NULL`) cannot be accidentally revoked without explicit `allowPaidRevoke: true` (`SEC-01`, `SEC-18`).

### 4.7 Standardized API Route Surface

| Surface | Method & Path | Security Gates | Purpose |
|---|---|---|---|
| **Public** | `GET /api/payments/catalog` | Reads `site_features.course_payments` (fail-closed `false`); excludes any bundle with non-live/non-commercial courses | Returns `paymentsEnabled`, live bundles, active subscription plans |
| **Learner** | `POST /api/payments/coupons/validate` | `getSessionUser()` (`401`), `checkStrictMutationOrigin`, `check_rate_limit_atomic` (`10/5m` user, `20/5m` IP), `course_payments` flag | Validates coupon/voucher against target course/bundle/plan |
| **Learner** | `POST /api/payments/vouchers/redeem` | `getSessionUser()` (`401`), `checkStrictMutationOrigin`, `check_rate_limit_atomic` (`5/15m` user, `10/15m` IP), `course_payments` flag | Zero-card atomic unlock via `redeem_voucher_atomic` + Resend email |
| **Learner** | `POST /api/payments/checkout` | `getSessionUser()` (`401`), `checkStrictMutationOrigin`, `check_rate_limit_atomic` (`5/10m` user, `10/10m` IP), `expectedNetTotalCents` check | Initiates Stripe Checkout (with optional ephemeral coupon) or zero-card unlock |
| **Learner** | `GET /api/payments/checkout-status` | `getSessionUser()` (`401`), owner filter, rate-limited, 5s read-through throttle | Polls order status & performs fallback Stripe reconciliation |
| **Learner** | `GET /api/payments/billing` | `getSessionUser()` (`401`) | Returns learner subscription, orders, receipts & portal eligibility |
| **Learner** | `POST /api/payments/portal` | `getSessionUser()` (`401`), `checkStrictMutationOrigin`, `sanitizePaymentReturnPath` | Creates Stripe Billing Portal session |
| **Webhook** | `POST /api/webhooks/stripe` | 256KB max body, raw-body HMAC verify, `livemode` check, 90s lease claim | Processes `checkout.session.*`, `invoice.*`, `subscription.*`, `charge.refunded`, `charge.dispute.*` |
| **Admin** | `GET/POST /api/admin/offers`, `PATCH /api/admin/offers/[id]` | `requireAdminApi()`, `checkStrictMutationOrigin`, `writeAuditLog` | List, create, and update campaign coupons |
| **Admin** | `POST /api/admin/offers/batches`, `GET /api/admin/offers/batches/[id]/export` | `requireAdminApi()`, `checkStrictMutationOrigin`, `escapeCsvCell`, `writeAuditLog` | Mint 1–500 bulk 100%-off vouchers & export sanitized CSV |
| **Admin** | `GET/POST /api/admin/bundles`, `PATCH /api/admin/bundles/[id]` | `requireAdminApi()`, `checkStrictMutationOrigin`, commercial course guard, `writeAuditLog` | Manage multi-course track bundles |
| **Admin** | `GET/POST /api/admin/plans`, `PATCH /api/admin/plans/[id]` | `requireAdminApi()`, `checkStrictMutationOrigin`, `writeAuditLog` | Manage recurring subscription plans & Stripe Price IDs |
| **Admin** | `GET /api/admin/orders`, `POST /api/admin/orders/[id]/refund` | `requireAdminApi()`, `checkStrictMutationOrigin`, atomic refund lock, `writeAuditLog` | Search order ledger & execute full refund + subscription cancel + entitlement revoke |

---

## 5. Security Threat Model & Hardening Controls

An adversarial review across auth, Neon RLS, Stripe webhooks, concurrency, and admin operations identified 20 findings (`2 Critical`, `8 High`, `8 Medium`, `2 Low`). Every finding below is baked into the hardened schema and implementation plan above:

| ID | Sev | Finding | Baked-In Control |
|---|---|---|---|
| **SEC-01** | **Crit** | `$0` course unlock via `NULL`/`0` `price_cents` + `fixed_cents` coupon | Enforce `price_cents >= 50` in `redeem_voucher_atomic`, `create_pending_order_atomic`, and `PATCH /api/admin/courses/[slug]` |
| **SEC-02** | **Crit** | Stealth `granted` course exposure on Paywall / bundles & `effectiveAccessState` mismatch | Keep `granted` strictly `404` (`not-launched`), reject `granted` in bundles/coupons/vouchers, and update `effectiveAccessState` with `hasDirectCourseEntitlementFor` |
| **SEC-03** | **High** | Stuck-`processing` webhook poison pill | Atomic `90s` lease claim SQL on `payment_webhook_events`; return `503` while fresh lease active |
| **SEC-04** | **High** | Webhook vs. `checkout-status` read-through race & Stripe API flood | Single atomic `fulfill_order_paid_atomic` PL/pgSQL RPC + `5s` `last_reconciled_at` throttle + strict owner check (`404`) |
| **SEC-05** | **High** | In-memory serverless rate-limit bypass, voucher enumeration & weak entropy | Auth-gated validation + persistent Neon `check_rate_limit_atomic` (user + IP) + 60-bit unbiased voucher codes (`randomBytes(12)` & `byte & 31`) + uniform `CODE_INVALID` |
| **SEC-06** | **High** | Coupon reservation griefing / exhaustion DoS | Verified email required; max 1 `'reserved'` per `(coupon, user)`, max 3 `'pending'` orders per user, max 3 `'reserved'` per `(coupon, ip_hash)` |
| **SEC-07** | **High** | Concurrent same-user Checkout double-charge / double-subscription | `pg_advisory_xact_lock` per user + partial unique index `orders_one_pending_per_user_target_uidx` |
| **SEC-08** | **High** | Subscription refund leaves Stripe subscription active + non-atomic audit | Cancel Stripe subscription + update `public.subscriptions` during subscription refund; conditional `refund_requested_at` lock + `complete_order_refund_atomic` |
| **SEC-09** | **High** | Open redirect & `Host`-header poisoning in `returnPath` / `cancel_url` | Canonical origin + `sanitizePaymentReturnPath` (rejects `/@evil.com`, backslashes, control chars, non-`/atlas/`/`/settings` paths) |
| **SEC-10** | **High** | CSV formula injection & plaintext voucher leak on `dev-admin-ux` forks | `escapeCsvCell` prefixing `[=+\-@\t\r]` with `'` + `code_hash` (HMAC-SHA256 with prod-only `VOUCHER_PEPPER`) + `code_hint` |
| **SEC-11** | **Med** | Out-of-order webhook races (`charge.refunded` / `subscription.updated`) | Fallback lookup by `metadata.order_id` (`500` defer if `pending`) + `subscriptions.last_provider_event_epoch` monotonic guard |
| **SEC-12** | **Med** | Webhook body DoS & `livemode` mismatch | `256 KB` max payload, HMAC verify before DB, assert `event.livemode === stripeKeyIsLive` |
| **SEC-13** | **Med** | Subscription coupon `site_wide` / `\$0` forever bypass | `site_wide` excludes subscriptions; subscription discounts require recurring total `>= 50` cents |
| **SEC-14** | **Med** | Missing-`Origin` CSRF gap on commerce/admin mutations | `checkStrictMutationOrigin` requiring `application/json`, non-`cross-site` `sec-fetch-site`, and verified `Origin`/`Referer` |
| **SEC-15** | **Med** | Frozen / tombstoned / hard-deleted user race | Active-user check in PL/pgSQL (`frozen_at IS NULL AND deleted_at IS NULL AND emailverified`); graceful orphan-order handling on webhook |
| **SEC-16** | **Med** | PostgREST `/rpc/` exposure of `SECURITY DEFINER` functions | `REVOKE ALL` on every function + new catalog assertion in `scripts/rls-isolation-check.py` |
| **SEC-17** | **Med** | Test vs. live Stripe key & `dev-admin-ux` email leak | Fail-closed runtime `VERCEL_ENV` vs `sk_live_`/`sk_test_` guard + `PAYMENT_EMAILS_MODE` forced to `log` off prod unless allowlisted |
| **SEC-18** | **Med** | Price drift & `DELETE /api/admin/entitlements` paid-row footgun | `expectedNetTotalCents` check (`409 PRICE_CHANGED`) + guard paid rows in `DELETE /api/admin/entitlements` |
| **SEC-19** | **Low** | `?code=` leakage in browser history / `Referer` / logs | `Referrer-Policy: no-referrer` on `/atlas/redeem` + `history.replaceState` cleanup + zero code logging |
| **SEC-20** | **Low** | Client bundle secret hygiene & internal order field exposure | `import "server-only"` on all payment modules + strip `ephemeral_provider_coupon_id` / `refunded_by` from learner DTOs |

### Key Hardening Primitives

- **60-Bit Unbiased Voucher Generation:** `randomBytes(12)` mapped across the 32-char alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` via `ALPHABET[byte & 31]` (`256 % 32 === 0`, zero modulo bias), formatted `${PREFIX}-${4}-${4}-${4}` (`60` bits entropy).
- **Zero-PCI Scope (SAQ A):** All payment card entry, 3DS, Apple/Google Pay, and payment method updates run exclusively on Stripe-hosted Checkout and Billing Portal domains.
- **`scripts/rls-isolation-check.py` Extensions:** Assert exact `37` policies unchanged, assert all `13` new tables have `relrowsecurity = true` with `0` policies (`42501` denied to `authenticated`/`anonymous`), and assert zero `SECURITY DEFINER` functions in `public` (other than `is_admin()`) are executable by `PUBLIC`, `authenticated`, or `anonymous`.

---

## 6. Dev/Test-Mode (`dev-admin-ux`), Rollout Runbook & Phased PR Plan

### 6.1 Environment Variables

| Variable | Local / Preview (`dev-admin-ux`) | Production | Purpose |
|---|---|---|---|
| `PAYMENT_PROVIDER` | `stripe` | `stripe` | Active `PaymentProvider` adapter |
| `STRIPE_SECRET_KEY` | `sk_test_...` | `sk_live_...` | Server-only Stripe API key (enforced against `VERCEL_ENV`) |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` (`stripe listen`) | `whsec_...` (Dashboard) | Raw-body webhook signature secret |
| `STRIPE_AUTOMATIC_TAX_ENABLED` | `false` | `false` -> `true` | Enables `automatic_tax` once registrations are active |
| `VOUCHER_PEPPER` | Dev-only random secret | Prod-only secret | HMAC-SHA256 key for `coupons.code_hash` |
| `PAYMENT_EMAILS_MODE` | `log` | `live` | Prevents emailing prod-copied users from `dev-admin-ux` |
| `PAYMENT_EMAIL_ALLOWLIST` | `kelex1812+*@gmail.com` | *(unset)* | Optional allowlist for dev Resend testing |
| `PAYMENT_EMAIL_FROM` | `Adroit Academy <billing@adroit.io>` | `Adroit Academy <billing@adroit.io>` | Verified Resend sender |

### 6.2 `dev-admin-ux` & Stripe CLI Local Workflow

1. Verify `.env.local` targets Neon branch `dev-admin-ux` (`br-silent-sunset-b7g7vvph`, never `production`).
2. Apply migration to `dev-admin-ux`: `psql "$DATABASE_URL_UNPOOLED" -X -v ON_ERROR_STOP=1 --single-transaction -f supabase/migrations/neon/013_course_payments.sql`.
3. Run `python3 scripts/rls-isolation-check.py` (must report `PASS` with exact `37` policies).
4. Forward Stripe test webhooks: `stripe listen --forward-to http://localhost:3000/api/webhooks/stripe`.
5. Use `node scripts/qa-create-test-user.cjs payments-e2e` (and `--delete` afterwards) for E2E verification; deleting QA users succeeds cleanly because `billing_customers` cascades and `orders`/`coupon_redemptions` use `ON DELETE SET NULL`.

### 6.3 Phased PR Breakdown

Every PR must add a unique `changelog.d/<ticket-id>.md` fragment (never edit `CHANGELOG.md`), open as `kelex1812`, and request review from `@tophersymps`.

| PR | Scope | Key Files | Dependencies | Verification Gate |
|---|---|---|---|---|
| **PR 1: Hardened Schema, RLS & Access Seam** | `013_course_payments.sql` (13 zero-policy tables, additive `subscriptions`/`user_entitlements`, 6 `SECURITY DEFINER` PL/pgSQL RPCs), `scripts/rls-isolation-check.py` extensions, `access.ts` (`bundle`/`voucher` + `effectiveAccessState`), `course_payments` feature flag (`false`), `PATCH /api/admin/courses/[slug]` & `DELETE /api/admin/entitlements` guards | `supabase/migrations/neon/013_course_payments.sql`, `scripts/rls-isolation-check.py`, `src/lib/access.ts`, `src/shared/contracts-course-catalog.ts`, `src/lib/feature-flags.ts`, `src/app/api/admin/{courses/[slug],entitlements,access/effective}/route.ts` | None | Apply on `dev-admin-ux`; `python3 scripts/rls-isolation-check.py` passes (37 policies + 13 zero-policy tables + RPC revoke check); `vitest` `access.ts` tests; `npm run build` |
| **PR 2: Payment Adapter, DB Layer & Webhook Engine** | Install `stripe`, implement `src/lib/payments/*`, `src/lib/db/payments.ts`, `sanitizePaymentReturnPath` & `checkStrictMutationOrigin`, and `POST /api/webhooks/stripe` | `package.json`, `src/lib/payments/*`, `src/lib/db/payments.ts`, `src/lib/redirect.ts`, `src/lib/api-security.ts`, `src/shared/contracts-payments.ts`, `src/app/api/webhooks/stripe/route.ts` | PR 1 | `vitest` unit tests (`pricing.ts`, webhook lease recovery, out-of-order events, selective revocation, open-redirect fuzzing); Stripe CLI `stripe trigger` E2E against `dev-admin-ux` |
| **PR 3: Learner Payment APIs & Zero-Card Voucher API** | `/api/payments/*` routes (`catalog`, `coupons/validate`, `vouchers/redeem`, `checkout`, `checkout-status`, `billing`, `portal`) with persistent rate limits | `src/app/api/payments/**/route.ts` | PR 2 | `vitest` route tests (`401`/`403`/`409`/`429`/`503` kill switch); concurrent `Promise.all` single-use voucher race test on `dev-admin-ux` proving exactly 1 winner |
| **PR 4: Learner UI (Paywall, Redeem, Checkout Return & `/settings#billing`)** | Upgrade `Paywall.tsx` & `PreviewFirstLesson.tsx`; add `SyllabusUnlockBar`, `/atlas/redeem` (+ `/redeem` redirect in `next.config.ts`), `/atlas/checkout/return`, `/atlas/bundles/[slug]`, and `/settings#billing` | `src/components/Catalog/Paywall.tsx`, `src/components/Payments/*`, `src/app/atlas/**`, `src/app/settings/page.tsx`, `src/app/profile/page.tsx`, `next.config.ts` | PR 3 | `vitest` (`src/proxy.matcher.test.ts`, `Paywall.test.tsx` contrast/a11y); Playwright/Stripe CLI E2E across all 4 models, partial coupon, 100% voucher, and Billing Portal |
| **PR 5: Admin Commerce Console & Refund Controls** | `/api/admin/{offers,bundles,plans,orders}/**`, upgraded `/admin/offers?tab=coupons\|bundles\|plans\|orders`, `/admin/courses` price/bundle tags, `/admin/users` `AccessPanel` billing & chips, CSV export sanitizer | `src/app/api/admin/{offers,bundles,plans,orders}/**`, `src/app/admin/offers/page.tsx`, `src/components/Admin/**` | PR 3 | `vitest` admin auth (`403` non-admin, CSV injection neutralization, `admin_audit_log` on every mutation, subscription + one-time refund verification); `npm run lint && npm run check:design && npm run build` |

### 6.4 Rollback Strategy

- **Instant Kill Switch (<5s, zero deploy):** Toggle `site_features.course_payments` to `false` in `/admin/features` — disables new checkouts and voucher redemptions (`503`) while keeping existing entitlements, active webhooks, refunds, and `/settings#billing` portal working.
- **Code Rollback:** `git revert` PR 5 through PR 2 cleanly; PR 1's additive schema is fully backward-compatible with existing code.

### 6.5 Architecture Decision Record (ADR) Summary

| ADR | Decision | Rationale |
|---|---|---|
| **ADR-300** | Standard Stripe Checkout (+ Stripe Tax later) behind `PaymentProvider` adapter | Lowest US fees (`2.9% + \$0.30`), native B2B invoices & Tax IDs, clean MoR swap path later via provider-namespaced Neon schema |
| **ADR-301** | 13 zero-policy RLS tables (`REVOKE ALL`) via `server-only` SQL | Preserves exact 37-policy Neon Data API inventory & prevents direct client reads/writes |
| **ADR-302** | `SECURITY DEFINER` PL/pgSQL RPCs for atomic voucher/order/refund mutations | `@neondatabase/serverless` HTTP `neon()` has no interactive `FOR UPDATE` transactions; single-HTTP-trip PL/pgSQL prevents races & connection leaks |
| **ADR-303** | Ephemeral single-use Stripe Coupons (`max_redemptions: 1`) for partial discounts | Preserves itemized B2B invoices, `automatic_tax` accuracy, and subscription durations while Neon enforces caps & anti-stacking |
| **ADR-304** | Zero-card `$0` bypass for `voucher_100` & full `fixed_cents` coverage | Eliminates Stripe fees and card entry friction on B2B cohort vouchers |
| **ADR-305** | HMAC-SHA256 `code_hash` + `code_hint` storage for vouchers | Prevents unredeemed production vouchers from leaking onto `dev-admin-ux` copy-on-write forks |
| **ADR-306** | Expand `user_entitlements.source` with `'bundle'` & `'voucher'` + `order_id` linkage | Preserves existing PostgREST upserts while isolating cash purchases from manual admin grants during refunds |
| **ADR-307** | Persistent Postgres rate limiter (`api_rate_limits`) for payment routes | Defeats multi-instance serverless cold-start bypass of in-memory rate limits on 100%-off voucher endpoints |
| **ADR-308** | 90s webhook lease recovery + throttled read-through reconciliation | Prevents lost paid orders from Vercel timeouts while eliminating post-checkout webhook lag |
| **ADR-309** | `site_features.course_payments` kill switch (`defaultEnabled: false`) | Instant rollback safety before and after production launch |
