# Femmie codemap

Read this first, then open only the files it points to. Paths are under `femmie/` unless noted. Update it in any PR that adds, moves or renames a feature.
Run tests from `femmie/`: `npx jest <path>`. Full suite: `npm test`. Types: `npm run type-check`.

## Owners of the core rules

| Rule | The one owner |
|------|---------------|
| Local encryption (DEK, secretbox, fail closed) | `src/services/encryption.ts` `encrypt`/`decrypt`/`initLocalDEK`. Release builds set `allowPlaintextFallback: false` in `index.ts:8`. |
| Encrypted persistence of every store | `src/services/secureStorage.ts` `encryptedStorage` (used by log, health, backup stores) |
| Backup key (BK) handling | `src/services/backupCrypto.ts`: `deriveCredentials` (Argon2id), `wrapKey`/`unwrapKey`, `storeBackupKey`/`loadBackupKey`/`forgetBackupKey` (Keychain item `femmie_backup_key_v1`) |
| Key material on the server | `src/services/backupAccount.ts`: `createKeyMaterial`, `ensureKeyMaterial`, `createRecoveryCode`, `unlockWithRecoveryCode` |
| Sync upload | `src/services/backupSync.ts` `push` (encrypt via `encryptRecord`, upsert to `logs`); `pull` for restore |
| Row ids hide the day | `backupCrypto.ts` `rowId` (keyed hash of the date) |
| Account deletion | `src/services/accountDeletion.ts` `deleteAccountAndData` (RPC `delete_femmie_account`), `deleteFromPhoneOnly`, `wipeDevice` |
| Onboarding routing | `src/lib/onboarding.ts` `shouldShowOnboarding`, `afterRestore`; consumed in `App.tsx:167` and `components/Onboarding/OnboardingScreen.tsx:29` |
| Backup consent record (on phone only) | `src/lib/backupConsent.ts`, `store/backupStore.ts` `recordBackupConsent` |
| Privacy screen copy per backup state | `src/lib/privacyCopy.ts` |
| Backup UI copy and error classes | `src/lib/backupStatus.ts` |
| Cycle prediction, calendar, correlation | `src/lib/` (framework-free: `cycle.ts`, `calendar.ts`, `correlation.ts`, `outlook.ts`) |
| Fresh-install key cleanup | `src/services/freshInstall.ts` |

## Features to files

| Feature | Files |
|---------|-------|
| Shell (Today, You) | `App.tsx`, `components/You/YouSheet.tsx`, `components/You/SettingsScreen.tsx` |
| Daily logging | `components/DailyFlow/`, `store/logStore.ts`, `lib/dailyFlow.ts`, `data/categories.ts`, `types/logging.ts` |
| Cycle ring, Today | `components/CycleRing/`, `components/TodayOutlook/`, `lib/outlook*.ts` |
| Calendar, agenda | `components/Calendar/`, `components/CycleCalendar/`, `components/Agenda/`, `lib/calendar.ts`, `lib/agenda.ts` |
| Onboarding | `components/Onboarding/` (3 steps), `lib/onboarding.ts` |
| Backup UI | `components/Backup/` (`BackupFlow.tsx`, `EnableBackupStep.tsx`, `SignInStep.tsx`, `RecoveryCode*Step.tsx`, `CantUnlockStep.tsx`) |
| Backup state, merge | `store/backupStore.ts`, `lib/backupMerge.ts`, `lib/backupFlow.ts`, `types/backup.ts` |
| Privacy and delete UI | `components/PrivacyScreen/` (`PrivacyScreen.tsx`, `WipeConfirmSheet.tsx`) |
| Health (HealthKit, Health Connect) | `health/`, `components/HealthIntegration/`, `store/healthStore.ts` (status and audit log only, no values) |
| Reminders (local only) | `utils/notifications.ts` (called from `SettingsScreen.tsx`) |
| Supabase client, outage handling | `src/services/supabase.ts`, `services/authService.ts` |
| Test doubles | `src/testing/fakeBackend.ts` |

## Supabase (run by hand in the SQL editor)

| Object | Defined in |
|--------|-----------|
| `public.logs`, `public.key_material` + RLS "own rows"/"own key" | `supabase/schema.sql`; changed by `supabase/migrations/20261129120000_encrypted_backup.sql` |
| `delete_femmie_account()` | `20261129120000_encrypted_backup.sql` |
| `delete_my_account()` (old name, calls the one above) | `20261122120000_delete_my_account.sql`, redefined in `20261129120000_encrypted_backup.sql` |
| `keepalive()` | `20261129120000_encrypted_backup.sql` |
| `touch_updated_at()` triggers | `20261129120000_encrypted_backup.sql` |
| Auth (email + derived login secret) | Supabase Auth, called from `services/authService.ts` |

The project is shared with another app (`public.activities`, `public.sessions`). Never touch those tables.

## Targeted tests

| Area | Command |
|------|---------|
| Local encryption | `npx jest src/services/__tests__/encryption src/services/__tests__/secureStorage.test.ts` |
| Backup crypto | `npx jest src/services/__tests__/backupCrypto` |
| Backup account, keys | `npx jest src/services/__tests__/backupAccount.test.ts` |
| Sync | `npx jest src/services/__tests__/backupSync.test.ts src/lib/__tests__/backupMerge.test.ts` |
| Account deletion, fresh install | `npx jest src/services/__tests__/accountDeletion.test.ts src/services/__tests__/freshInstall.test.ts` |
| Privacy copy, consent | `npx jest src/lib/__tests__/privacyCopy.test.ts src/lib/__tests__/backupConsent.test.ts` |
| Backup copy and flow | `npx jest src/lib/__tests__/backupStatus.test.ts src/lib/__tests__/backupFlow.test.ts` |
| Onboarding | `npx jest src/lib/__tests__/onboarding.test.ts` |
| Stores | `npx jest src/store` |
| Cycle logic | `npx jest src/lib/__tests__/cycle.test.ts src/lib/__tests__/calendar.test.ts` |

Decisions: `docs/DECISIONS.md`. Specs: `specs/`, `femmie/specs/`. Project facts: `PROJECT.md`.
