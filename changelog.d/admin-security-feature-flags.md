### Harden admin lifecycle guards, bulk user ops, and SSR feature flags (admin-security-feature-flags)

**What** - Count only non-frozen, non-tombstoned admins in all last-admin lockout guards (`role`, `status`, `DELETE /api/admin/users/[id]`, and `POST /api/admin/users/bulk`), decrementing the remaining admin count inside bulk loops. Updated `POST /api/admin/users/bulk` to soft-revoke course entitlements (`revoked_at`), enforce the 3-column entitlement upsert contract with `granted_by` and sanitized errors, skip frozen/deleted users on bulk password reset with `redirectTo`, and remove duplicate session revocation. Made `getUserAccountBlockState` fail closed on database errors in `readSessionUser`. Added audit logging (`email.preview_send`) to `POST /api/admin/email/preview`, error checks and course existence validation to `POST /api/admin/users`, and safe `limit` clamping on `GET /api/admin/audit`. Seeded client feature flags from `RootLayout` via `FeatureFlagsProvider` with a 60s TTL, added feature-gated tool routes to `sitemap.ts` with `/` and `/sitemap.xml` revalidation on flag toggle, and updated `SiteFeaturesPanel` and `AdminShell` metadata labels.

**Why** - Frozen or soft-deleted admin accounts could previously satisfy last-admin checks, bulk `revoke-course` hard-deleted entitlement rows instead of soft-revoking per ADR-203, transient DB failures silently unblocked frozen sessions, failed `POST /api/admin/users` writes still returned 201, email previews bypassed `admin_audit_log`, and toggling default-on feature flags off flickered on page load.

**Verified** - Ran `npm test`, `npm run lint`, and `npm run build` cleanly on the branch.

**Known Issues** - None.
