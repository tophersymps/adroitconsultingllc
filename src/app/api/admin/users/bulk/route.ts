/**
 * POST /api/admin/users/bulk — execute batch operations on multiple users.
 * Supports: freeze, unfreeze, reset-password, delete (soft/hard), role, grant-course, revoke-course.
 * Enforces self-lockout guards and last-admin protection.
 * Writes audit log rows with action `user.bulk_<action>`.
 */
import { NextRequest, NextResponse } from "next/server";
import { getActiveAdminCount, requireAdminApi, writeAuditLog } from "@/lib/admin";
import { getSupabaseServerClient } from "@/lib/db/server";
import { getAuthServer } from "@/lib/auth/server";
import * as authUsersModule from "@/lib/auth/users";
import { buildPasswordResetRedirect } from "@/lib/auth-emails";
import { checkOrigin, checkRateLimit, getClientIp } from "@/lib/api-security";
import type {
  AdminBulkUsersRequest,
  AdminBulkUsersResult,
  UserRole,
} from "@/shared/contracts-course-catalog";

const MAX_BULK_USERS = 200;

async function isActiveAdminTarget(
  service: Awaited<ReturnType<typeof getSupabaseServerClient>>,
  userId: string,
): Promise<boolean> {
  const { data: roleRow, error } = await service
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  if ((roleRow as { role?: UserRole } | null)?.role !== "admin") return false;

  if (typeof authUsersModule.getUserAccountBlockState === "function") {
    const blockState = await authUsersModule.getUserAccountBlockState(userId);
    if (blockState.blocked) return false;
  }
  return true;
}

export async function POST(req: NextRequest) {
  const gate = await requireAdminApi();
  if (!gate.ok) return gate.response;

  const originErr = checkOrigin(req);
  if (originErr) return NextResponse.json({ error: originErr }, { status: 403 });
  if (!checkRateLimit(getClientIp(req))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let body: AdminBulkUsersRequest;
  try {
    body = (await req.json()) as AdminBulkUsersRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { userIds, action } = body;
  if (!Array.isArray(userIds) || userIds.length === 0) {
    return NextResponse.json({ error: "userIds array required" }, { status: 400 });
  }

  if (userIds.length > MAX_BULK_USERS) {
    return NextResponse.json(
      { error: `userIds exceeds maximum limit of ${MAX_BULK_USERS}` },
      { status: 400 },
    );
  }

  const validActions = [
    "freeze",
    "unfreeze",
    "reset-password",
    "delete",
    "role",
    "grant-course",
    "revoke-course",
  ];
  if (!validActions.includes(action)) {
    return NextResponse.json(
      { error: `Unsupported bulk action: ${action}` },
      { status: 400 },
    );
  }

  const service = await getSupabaseServerClient();
  const errors: Array<{ userId: string; error: string }> = [];
  let succeeded = 0;
  let skipped = 0;

  // Pre-load active admin count only for actions that can remove an active admin.
  let activeAdminCount = 0;
  const needsAdminCount =
    action === "freeze" ||
    action === "delete" ||
    (action === "role" && body.role === "member");
  if (needsAdminCount) {
    try {
      activeAdminCount = await getActiveAdminCount(service);
    } catch (err) {
      console.error("[admin] bulk active admin count failed", err);
      return NextResponse.json(
        { ok: false, error: "Unable to verify active admin count" },
        { status: 500 },
      );
    }
  }

  if (action === "freeze" || action === "unfreeze") {
    const shouldFreeze = action === "freeze";
    const reason =
      typeof body.reason === "string" && body.reason.trim().length > 0
        ? body.reason.trim().slice(0, 300)
        : null;

    for (const userId of userIds) {
      if (shouldFreeze && userId === gate.userId) {
        errors.push({ userId, error: "Cannot freeze your own admin account" });
        skipped++;
        continue;
      }

      let targetIsActiveAdmin = false;
      if (shouldFreeze) {
        try {
          targetIsActiveAdmin = await isActiveAdminTarget(service, userId);
        } catch (err) {
          console.error("[admin] bulk freeze admin check failed", err);
          errors.push({ userId, error: "Unable to verify user role" });
          continue;
        }
        if (targetIsActiveAdmin && activeAdminCount <= 1) {
          errors.push({ userId, error: "Cannot freeze the last remaining admin" });
          skipped++;
          continue;
        }
      }

      try {
        const updated = await authUsersModule.setUserFrozenState(
          userId,
          { frozen: shouldFreeze, reason },
        );
        if (updated) {
          if (shouldFreeze && targetIsActiveAdmin) {
            activeAdminCount = Math.max(0, activeAdminCount - 1);
          }
          succeeded++;
        } else {
          errors.push({ userId, error: "User not found or state unchanged" });
        }
      } catch (err) {
        errors.push({
          userId,
          error: err instanceof Error ? err.message : "Freeze update failed",
        });
      }
    }
  } else if (action === "reset-password") {
    const authServer = getAuthServer();
    const redirectTo = buildPasswordResetRedirect(req.headers.get("origin"));
    for (const userId of userIds) {
      try {
        const detail = await authUsersModule.getAdminUserDetail(userId);
        if (!detail || !detail.email) {
          errors.push({ userId, error: "User or email not found" });
          continue;
        }
        if (detail.status === "frozen" || detail.status === "tombstoned") {
          errors.push({
            userId,
            error: "Cannot reset password for a frozen or deleted account",
          });
          skipped++;
          continue;
        }
        const resetRes = await authServer.requestPasswordReset({
          email: detail.email,
          redirectTo,
        });
        if (resetRes?.error) {
          errors.push({ userId, error: "Password reset trigger failed" });
          continue;
        }
        succeeded++;
      } catch (err) {
        errors.push({
          userId,
          error: err instanceof Error ? err.message : "Password reset trigger failed",
        });
      }
    }
  } else if (action === "delete") {
    const mode = body.mode === "hard" ? "hard" : "soft";
    for (const userId of userIds) {
      if (userId === gate.userId) {
        errors.push({ userId, error: "Cannot delete your own admin account" });
        skipped++;
        continue;
      }

      let targetIsActiveAdmin = false;
      try {
        targetIsActiveAdmin = await isActiveAdminTarget(service, userId);
      } catch (err) {
        console.error("[admin] bulk delete admin check failed", err);
        errors.push({ userId, error: "Unable to verify user role" });
        continue;
      }

      if (targetIsActiveAdmin && activeAdminCount <= 1) {
        errors.push({ userId, error: "Cannot delete the last remaining admin" });
        skipped++;
        continue;
      }

      try {
        if (mode === "hard") {
          const res = await authUsersModule.hardDeleteAuthUser(userId);
          if (res) {
            if (targetIsActiveAdmin) {
              activeAdminCount = Math.max(0, activeAdminCount - 1);
            }
            succeeded++;
          } else {
            errors.push({ userId, error: "Hard delete failed" });
          }
        } else {
          const res = await authUsersModule.softDeleteAuthUser(userId);
          if (res) {
            if (targetIsActiveAdmin) {
              activeAdminCount = Math.max(0, activeAdminCount - 1);
            }
            succeeded++;
          } else {
            errors.push({ userId, error: "Soft delete failed" });
          }
        }
      } catch (err) {
        errors.push({
          userId,
          error: err instanceof Error ? err.message : "Delete failed",
        });
      }
    }
  } else if (action === "role") {
    const targetRole = body.role as UserRole;
    if (targetRole !== "admin" && targetRole !== "member") {
      return NextResponse.json(
        { error: "role must be 'admin' or 'member'" },
        { status: 400 },
      );
    }

    for (const userId of userIds) {
      if (userId === gate.userId && targetRole === "member") {
        errors.push({ userId, error: "Cannot demote your own admin account" });
        skipped++;
        continue;
      }

      let targetIsActiveAdmin = false;
      if (targetRole === "member") {
        try {
          targetIsActiveAdmin = await isActiveAdminTarget(service, userId);
        } catch (err) {
          console.error("[admin] bulk role admin check failed", err);
          errors.push({ userId, error: "Unable to verify user role" });
          continue;
        }
        if (targetIsActiveAdmin && activeAdminCount <= 1) {
          errors.push({ userId, error: "Cannot demote the last remaining admin" });
          skipped++;
          continue;
        }
      }

      try {
        const { error: upsertErr } = await service.from("user_roles").upsert(
          {
            user_id: userId,
            role: targetRole,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        );
        if (upsertErr) throw upsertErr;
        if (targetRole === "member" && targetIsActiveAdmin) {
          activeAdminCount = Math.max(0, activeAdminCount - 1);
        }
        succeeded++;
      } catch (err) {
        errors.push({
          userId,
          error: err instanceof Error ? err.message : "Role update failed",
        });
      }
    }
  } else if (action === "grant-course") {
    const { courseId } = body;
    if (!courseId) {
      return NextResponse.json({ error: "courseId required" }, { status: 400 });
    }
    const rawSource = body.source;
    if (
      rawSource !== undefined &&
      rawSource !== "granted" &&
      rawSource !== "one-time"
    ) {
      return NextResponse.json(
        { error: "Invalid entitlement source" },
        { status: 400 },
      );
    }
    const source: "granted" | "one-time" =
      rawSource === "one-time" ? "one-time" : "granted";

    // Verify course exists
    const { data: courseRow } = await service
      .from("courses")
      .select("id")
      .eq("id", courseId)
      .maybeSingle();
    if (!courseRow) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    const uniqueUserIds = [
      ...new Set(
        userIds.filter(
          (id): id is string => typeof id === "string" && id.trim().length > 0,
        ),
      ),
    ];

    let validUserIds = uniqueUserIds;
    if (typeof authUsersModule.authUserIdsExist === "function") {
      const knownIds = await authUsersModule.authUserIdsExist(uniqueUserIds);
      validUserIds = [];
      for (const id of uniqueUserIds) {
        if (knownIds.has(id)) {
          validUserIds.push(id);
        } else {
          errors.push({ userId: id, error: "User not found" });
          skipped++;
        }
      }
    }

    if (validUserIds.length > 0) {
      const now = new Date().toISOString();
      const payload = validUserIds.map((userId) => ({
        user_id: userId,
        course_id: courseId,
        source,
        grant_note: null,
        granted_by: gate.userId,
        granted_at: now,
        revoked_at: null,
      }));

      const { error: insertErr } = await service
        .from("user_entitlements")
        .upsert(payload, { onConflict: "user_id, course_id, source" });

      if (insertErr) {
        console.error("[admin] bulk grant-course", insertErr);
        return NextResponse.json(
          { error: "Bulk grant failed" },
          { status: 500 },
        );
      }
      succeeded = validUserIds.length;
    }
  } else if (action === "revoke-course") {
    const { courseId } = body;
    if (!courseId) {
      return NextResponse.json({ error: "courseId required" }, { status: 400 });
    }

    const uniqueUserIds = [
      ...new Set(
        userIds.filter(
          (id): id is string => typeof id === "string" && id.trim().length > 0,
        ),
      ),
    ];

    const { data: revokedRows, error: revokeErr } = await service
      .from("user_entitlements")
      .update({ revoked_at: new Date().toISOString() })
      .eq("course_id", courseId)
      .in("user_id", uniqueUserIds)
      .is("revoked_at", null)
      .is("order_id", null)
      .select("user_id");

    if (revokeErr) {
      console.error("[admin] bulk revoke-course", revokeErr);
      return NextResponse.json(
        { error: "Bulk revoke failed" },
        { status: 500 },
      );
    }
    succeeded = Array.isArray(revokedRows) ? revokedRows.length : 0;
  }

  // Record structured audit log
  await writeAuditLog({
    actorUserId: gate.userId,
    action: `user.bulk_${action}`,
    targetType: "user",
    targetId: null,
    details: {
      action,
      requestedCount: userIds.length,
      succeeded,
      failed: errors.length,
      skipped,
      courseId: body.courseId,
    },
  }).catch(() => {});

  const result: AdminBulkUsersResult = {
    ok: errors.length === 0,
    action,
    total: userIds.length,
    succeeded,
    failed: errors.length,
    skipped: skipped > 0 ? skipped : undefined,
    errors: errors.length > 0 ? errors : undefined,
  };

  return NextResponse.json(result);
}
