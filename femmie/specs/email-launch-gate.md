# Email launch gate: confirm, reset and change password
_Status: spec - 2026-12-05 · Gate 1 of `docs/ROAD-TO-REVENUE.md` · closes the D-005 gate_

## Goal
Before public launch, a user who forgets their backup password can get back into their account
by email, and can change the password from Settings. New accounts confirm their email first. This
closes the known gap in D-005: on a new phone a forgotten password no longer means a lost backup
when the user has a recovery code, because an email reset gives the session the code needs to
read `key_material`.

## Interface
Screen copy comes from `femmie/specs/encrypted-backup.md` S3 and S6 (written earlier, never built).
Reuse `EnableBackupStep`'s field, error and button primitives in `components/Backup/ui.tsx`, following
the design handbook order (reuse, then adjust, then new). Mockup of S3, S6 and Change password
before building.
- **S3 Check your email:** after "Turn on backup" when Supabase requires confirmation. A 6-digit
  code, not a link, so there is no deep-link or universal-link setup.
- **S6 Reset your password:** "Forgot password?" on S5 opens it. Step 1 asks for the email, step 2
  asks for the code and the new password twice.
- **Change password:** a row in `BackupSection` under "New recovery code". It asks for the current
  password and the new one twice. It replaces the code removed in D-015 (`git show 0e519bc` has the
  old `changePassword()` and its tests).
- States: working ("Securing your backup…"), every error line from S2, plus "That code isn't
  right or has expired." Success on S6 goes back to Settings if this phone holds BK. Otherwise it
  goes to "Enter your recovery code", then S8 if there is no code.

## Data and API
- Supabase Auth only: `signUp`, `verifyOtp({ type: 'signup' | 'recovery' })`,
  `resetPasswordForEmail`, `updateUser({ password })`, `resend`. No new table or column, no migration.
- The auth password stays the derived login secret (`deriveCredentials(email, password)`), never
  the raw password. A reset sets the new login secret and re-wraps BK under the new KEK in
  `key_material.wrapped_dek`, with the same `key_id`. The recovery wrap stays as it is.
- Offline: block with the S2 offline line. Nothing is queued; every step can be safely retried.
- Supabase settings (owner): "Confirm email" on, email templates for signup and recovery use
  `{{ .Token }}` (6-digit code), custom SMTP through the chosen sender, OTP expiry 1 hour.

## Behavior and edge cases
- The app is killed after `signUp` but before the code → the next "Turn on backup" with the same
  email resends the code and shows S3 again; no second account.
- The code is wrong or expired → "That code isn't right or has expired."; "Send a new code" respects
  Supabase's resend limit, and hitting the limit shows the rate-limit line.
- The reset email is unknown → the same "If {email} has a backup, a code is on its way" line
  (no account enumeration).
- Reset on a phone that holds BK → BK is re-wrapped under the new password; backup continues
  without a recovery code.
- Reset on a new phone without BK → the new password signs in, BK is unlocked with the recovery
  code, then re-wrapped under the new password. Without a code → S8 (D-013 applies in onboarding).
- The app is killed between `updateUser` and the re-wrap → the old `wrapped_dek` still opens with
  the old password only. The next sign-in with the new password finds a wrap it cannot open and
  goes the `needsRecoveryCode` / S8 path. Write the re-wrap with `pendingRewrap` (the existing
  crash-safe path) so it completes on next launch while BK is on the phone.
- Change password with a wrong current password → "That email and password don't match."; nothing
  changes on the server.
- Expired session during Change password → the E10 "Sign in again" path.
- Rate limited by Supabase → "Too many attempts. Wait a few minutes and try again."
- Privacy: the email and codes are never logged. Only the email and the derived login secret go
  to Supabase, as today.

## Out of scope
- Magic-link sign-in, social logins (D-009), passkeys.
- Keychain sync of BK (D-006 research: partial, separate task).
- Buying the domain, the sender account, DNS and Supabase dashboard settings: owner steps.

## Acceptance criteria (these become tests)
- [ ] With confirmation required, `enableBackup` returns a `needsEmailCode` result instead of
      throwing `emailNotConfirmed`, and no `key_material` row is written yet.
- [ ] `confirmEmailCode(email, code)` with a valid code finishes setup: one `key_material` row,
      backup enabled, first sync run.
- [ ] A wrong or expired code returns the `badEmailCode` error, and the S3 error line matches the
      copy above.
- [ ] `enableBackup` after an unconfirmed `signUp` for the same email resends the code and creates
      no second user.
- [ ] `requestPasswordReset(email)` calls `resetPasswordForEmail` and resolves the same way for a
      known and an unknown email.
- [ ] `resetPassword({ email, code, newPassword })` on a phone holding BK sets the auth password to
      the new derived login secret, and after it the old password no longer unwraps
      `wrapped_dek` while the new one does; `key_id` is unchanged.
- [ ] The same call on a phone without BK returns `needsRecoveryCode`; after a valid code, BK is
      re-wrapped under the new password.
- [ ] A kill between `updateUser` and the re-wrap leaves a `pendingRewrap` that the next launch
      completes.
- [ ] `changePassword` with the wrong current password throws `wrongPassword` and calls no
      `updateUser`.
- [ ] `changePassword` with the right password re-wraps BK and the next sign-in with the new
      password restores the backup.
- [ ] `BACKUP_ROWS.changePassword` and `SIGN_IN_COPY.forgot` exist again and are rendered:
      "Change password" row in `BackupSection`, "Forgot password?" link on S5.
- [ ] No log line, error message or thrown error contains the email, a code or a password (test
      over the new service functions with a spy on `console`).
- [ ] Maestro flow: S5 → Forgot password → code (from Supabase local or a test inbox, never a real
      user) → new password → logs restored.

## Decisions (to log in docs/DECISIONS.md by the femmie-app-36 session)
- 6-digit code instead of a link for confirm and reset (existing S3/S6 design, cited).
- Confirm email with a 6-digit code (owner, 2026-12-05; logged as D-019).
- Mail comes from a subdomain of officinastudios.be (e.g. `mail.officinastudios.be`), sent through
  Resend's free tier as Supabase custom SMTP (owner, 2026-12-05; to be logged).

## Ready check
- [x] Every acceptance criterion is testable
- [x] Edge cases listed (offline, wrong code, expired, killed mid-flow, rate limit, unknown email)
- [x] Open questions: 0. Owner steps left before the Maestro criterion can run against real mail:
      Resend account, DNS records on officinastudios.be, Supabase SMTP and template settings.
