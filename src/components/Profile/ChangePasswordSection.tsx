/**
 * ChangePasswordSection — collapsible inline password-change control on /profile.
 *
 * Calls POST /api/auth/change-password with client-side validation first,
 * keeps fields cleared on completion, and provides a discreet link to
 * /forgot-password if the user does not remember their current password.
 */

"use client";

import { useState, useTransition, type FormEvent } from "react";
import Link from "next/link";

const INPUT_CLASS =
  "w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[var(--border-default)] bg-[var(--surface-card)] text-[14px] text-[var(--ink-body)] focus:border-[var(--accent)] focus:ring-[3px] focus:ring-[var(--accent)]/[0.25] focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] disabled:opacity-50 placeholder:text-[var(--ink-faint)]";

export default function ChangePasswordSection() {
  const [open, setOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeOtherSessions, setRevokeOtherSessions] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  function resetFields() {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setError(null);
  }

  function handleToggle() {
    if (open) {
      resetFields();
      setOpen(false);
    } else {
      setSaved(false);
      setError(null);
      setOpen(true);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSaved(false);

    if (!currentPassword) {
      setError("Enter your current password.");
      return;
    }
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword.length > 128) {
      setError("New password must be 128 characters or fewer.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from your current password.");
      return;
    }

    startTransition(async () => {
      try {
        const res = await fetch("/api/auth/change-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            currentPassword,
            newPassword,
            revokeOtherSessions,
          }),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          setError(data.error ?? "Could not update your password. Please try again.");
          return;
        }
        resetFields();
        setOpen(false);
        setSaved(true);
      } catch {
        setError("Network error — could not update your password.");
      }
    });
  }

  return (
    <div className="mb-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <span className="text-[14px] font-semibold text-[var(--ink-body)]">
            Password
          </span>
          {saved && !open ? (
            <div
              role="status"
              className="text-[12px] font-medium text-[var(--signal-done)] mt-0.5"
            >
              Password updated.
            </div>
          ) : null}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="change-password-form"
          onClick={handleToggle}
          disabled={isPending}
          className="text-[13px] font-semibold text-[var(--accent)] hover:underline cursor-pointer bg-none border-none p-0 disabled:opacity-50"
        >
          {open ? "Cancel" : "Change password"}
        </button>
      </div>

      {open ? (
        <form
          id="change-password-form"
          onSubmit={handleSubmit}
          className="mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card-soft)] p-4 space-y-4"
        >
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="currentPassword"
                className="block text-[12px] font-semibold text-[var(--ink-muted)]"
              >
                Current password
              </label>
              <Link
                href="/forgot-password"
                className="text-[11.5px] font-medium text-[var(--accent)] no-underline hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="currentPassword"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              disabled={isPending}
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label
              htmlFor="newPassword"
              className="block text-[12px] font-semibold text-[var(--ink-muted)] mb-1.5"
            >
              New password
            </label>
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              aria-describedby="newPasswordHint"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              disabled={isPending}
              className={INPUT_CLASS}
            />
            <div
              id="newPasswordHint"
              className="text-[11.5px] text-[var(--ink-faint)] mt-1"
            >
              At least 6 characters.
            </div>
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="block text-[12px] font-semibold text-[var(--ink-muted)] mb-1.5"
            >
              Confirm new password
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isPending}
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-center gap-2 text-[12.5px] text-[var(--ink-muted)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={revokeOtherSessions}
              onChange={(e) => setRevokeOtherSessions(e.target.checked)}
              disabled={isPending}
              className="h-4 w-4 rounded border-[var(--border-default)] accent-[var(--accent)]"
            />
            Sign out other devices
          </label>

          {error ? (
            <div
              role="alert"
              className="text-[12.5px] font-medium text-[var(--accent-red)]"
            >
              {error}
            </div>
          ) : null}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={isPending}
              className="px-4 py-2 min-h-[40px] rounded-lg bg-[var(--accent)] text-white text-[13px] font-semibold hover:opacity-90 transition-opacity duration-150 cursor-pointer disabled:opacity-50"
            >
              {isPending ? "Updating…" : "Update password"}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
