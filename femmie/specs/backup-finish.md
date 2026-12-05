# Backup finish: the decided changes

Builds the five decisions from the 2026-12-04 round (`docs/DECISIONS.md`, PR #34): D-005,
D-006, D-007, D-008 and D-009. Ships in build 11, which the owner tests on the iPhone
together with the build 10 screens (D-011).

## Changes

### D-006 · Recovery code optional at setup
- Turning on backup, signing in, finishing setup and replacing a backup no longer create a
  recovery code. `key_material.recovery_wrapped_dek` stays null until the user taps
  "Create recovery code" in Settings. No KDF run for a code nobody sees.
- `recoveryConfirmed` means "a code exists for this backup and the user has it":
  - new key material: false (the Settings row "Recovery code not saved" nudges);
  - an existing row with a recovery wrap: true (made and saved on another phone);
  - an existing row without one: false.
- A sign-in that cannot unwrap the key goes to S7 when the row has a recovery wrap, and
  straight to S8 when it has none (S7 could never succeed).
- `BackupFlowResult` loses `recoveryCode`; `needsRecoveryCode` gains `hasRecoveryCode`.
- Copy:
  - S2 notice: "If you forget your password, a recovery code unlocks the backup on a phone that is still signed in. You can create one in Settings once backup is on. On a new phone, the backup can't be opened without your password. You can then start a new backup from that phone's logs."
  - S7 body: "Type the 24-character recovery code you saved."

### D-007 · "Restore from backup" in onboarding
- `Step1Privacy` shows a text link "Restore from backup" under "Sounds good →".
- It opens the existing `BackupFlow` at S5 inside onboarding, with a "‹ Back" header
  instead of the stepper. Back is disabled while a call runs.
- When the flow exits, a pure rule (`lib/onboarding.ts`, `afterRestore`) decides (D-012):
  - backup on and at least one day restored: onboarding is done, the app opens on Today;
  - anything else (a backup with 0 days, S8 "start over", or Back): the two cycle questions.
- S8 keeps "Delete old backup and start over" with its warning. Its "Not now" returns to
  the welcome step (D-013, `BackupFlow.onNotNow`).
- An account stays optional.

### D-008 · Delete from this phone only
- When account deletion cannot reach the server, the native alert reads:
  - title "Nothing was deleted";
  - body "We couldn't reach the server to delete your account. You can still delete your data from this phone. Your encrypted backup stays on our server until you sign in and delete it.";
  - buttons "Try again", "Delete from this phone only" (destructive) and "Cancel" (D-014).
- `deleteFromPhoneOnly()` (`services/accountDeletion.ts`): switches backup off, waits for
  sync to stop, runs the same device wipe as a full delete (reminder, stores, legacy keys,
  data key and backup key), and drops the local session. It never calls the server.
- A failed device step shows the existing "Not everything was deleted" alert.

### D-009 · Remove the Sign in with Apple code
- Delete `signInWithApple` (`authService.ts`) and `loginWithApple` (`AuthContext.tsx`).

### D-005 · Remove unused email copy
- Delete `BACKUP_ROWS.changePassword` and `SIGN_IN_COPY.forgot`. Neither has a screen.
- `changePassword()` and its test go too (D-015). The re-wrap retry tests move to
  `unlockWithRecoveryCode(code, { newPassword })`, which still uses that mechanism.

## Acceptance criteria (tests)
- [ ] `enableBackup` returns `{ kind: 'ready' }` without a code; the key row has a null
  `recovery_wrapped_dek`; `recoveryConfirmed` is false.
- [ ] `createRecoveryCode()` after setup writes a wrap that `unlockWithRecoveryCode` accepts.
- [ ] Signing in to a row with a recovery wrap sets `recoveryConfirmed` true; without one, false.
- [ ] A sign-in that cannot unwrap returns `hasRecoveryCode` matching the row;
  `stepAfterFlow` sends false to `cantUnlock` and true to `recoveryEntry`.
- [ ] `stepAfterFlow` never returns a `recoveryCode` step.
- [ ] `afterRestore` returns `done` for backup on with days, else `questions`.
- [ ] A code created on this phone but never confirmed stays "not saved" after signing in again.
- [ ] `deleteFromPhoneOnly()` with a server that would fail: no RPC call, logs, stores and
  keys wiped, local sign-out called, backup off and no sync running.
- [ ] `deleteFromPhoneOnly()` with a failing device step throws `LocalWipeError` and still
  runs every other step.
- [ ] No source file mentions `signInWithApple`, `loginWithApple`, `changePassword` or
  `forgot:` copy.
- [ ] `tsc --noEmit` clean, full jest suite green, iOS export bundles.

## Assumptions (no open questions)
- Restore in onboarding skips the cycle-length question; the restored history drives
  predictions, and the default length stays until the user changes it in Settings.
- The Delete alert keeps "Cancel" as the safe default; iOS shows the destructive button in red.
- Existing accounts keep their recovery wrap and code. Nothing on the server changes.

## Driven on the simulator
`maestro test femmie/.maestro/restore-onboarding.yaml` (Release build, iPhone 16, iOS 18.4):
welcome → "Restore from backup" → S5 without "Forgot password?" → Back → the cycle
question. Passed on 2026-12-05. Sign-in, restore and the delete dialog need the production
backend or a dropped connection, so the owner test below covers them.

## Owner test (build 11)
1. Fresh install: welcome → "Restore from backup" → sign in → logs are back, Today opens.
2. Turn on backup on a phone with logs: no recovery code screen; Settings shows
   "Recovery code not saved" → "Create recovery code" → S4.
3. Airplane mode → Privacy → Delete everything → the dialog shows "Try again", "Delete
   from this phone only" and "Cancel" → delete from this phone → the welcome screen.
   Back online, "Restore from backup" brings the logs back.
4. Restore with a wrong password, then Back: the cycle questions follow.
