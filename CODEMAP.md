# Femmie app codemap

Read this first, then open only the files it points to. Paths are under `femmie/` unless noted. Update it in any PR that adds, moves or renames a feature.
Run from `femmie/`: targeted `npx jest <path>`, full `npm test`, types `npm run type-check`.
Facts: `PROJECT.md`. Decisions: `docs/DECISIONS.md`. Specs: `femmie/specs/`, `specs/`. Design system: `designsysteem/` (components, tokens, previews).

## Entry points

| What | File |
|------|------|
| Root, fail-closed encryption switch (`allowPlaintextFallback: __DEV__`) | `index.ts` |
| Gate order: lock, then onboarding, then shell | `App.tsx` (`AppLockGate`, `shouldShowOnboarding`, `OnboardingScreen`, `AppShell`) |
| Tabs, Today and You screens | `src/components/Shell/` (`AppShell.tsx`, `TodayScreen.tsx`, `AppEffects.tsx`) |

## Core rules and the one owner of each

| Rule | Owner |
|------|-------|
| Local encryption of stored data (DEK, secretbox, fail closed) | `src/services/encryption.ts`: `configureEncryption`, `initLocalDEK`, `encrypt`, `decrypt`, `wipeLocal` |
| Every persisted store is encrypted | `src/services/secureStorage.ts` `encryptedStorage` (log, health, backup, season, app-lock stores) |
| Backup key (BK): Argon2id login secret, wrap, Keychain copy | `src/services/backupCrypto.ts`: `deriveCredentials`, `generateBackupKey`, `wrapKey`/`unwrapKey`, `storeBackupKey`/`loadBackupKey`/`forgetBackupKey`, `encryptRecord`/`decryptRow` |
| Server rows do not reveal the day | `backupCrypto.ts` `rowId` (keyed hash of the date) |
| Backup account, recovery code, key material on server | `src/services/backupAccount.ts`: `enableBackup`, `signInToBackup`, `createRecoveryCode`, `unlockWithRecoveryCode`, `signOutOfBackup`, `replaceBackup`; code format in `src/lib/recoveryCode.ts` |
| Sync (upload, restore, merge, dirty set) | `src/services/backupSync.ts` `syncNow`, `startAutoBackup`; pure rules in `src/lib/backupMerge.ts` (`mergeRemote`, `selectDirty`, `buildEnvelope`) |
| Consent (backup consent record, kept on the phone only) | `src/lib/backupConsent.ts` (`createBackupConsent`, `canSubmitWithConsent`); written by `src/store/backupStore.ts` `recordBackupConsent`; asked in `src/components/Backup/EnableBackupStep.tsx` + `useConsentSwitch.ts` |
| Health permissions (user grants per data type) | `src/health/healthBridge.ts` `requestPermissions`, `syncReadType`, `writeData`; store keeps status and audit log, no values: `src/store/healthStore.ts` |
| Tenant isolation (a user sees only own rows) | `supabase/schema.sql`: RLS on `public.logs` ("own rows") and `public.key_material` ("own key"), both `auth.uid() = user_id`. Client session: `src/services/authService.ts` `requireSession` |
| Account and data deletion (server and phone) | `src/services/accountDeletion.ts`: `deleteAccountAndData` (RPC `delete_femmie_account`), `deleteFromPhoneOnly`; UI `components/PrivacyScreen/WipeConfirmSheet.tsx` |
| Fresh install clears old keys and sessions | `src/services/freshInstall.ts` `ensureFreshInstallChecked` |
| App lock (biometric or passcode) | State rules `src/lib/appLock.ts` (`reduceLock`, `shouldLockOnResume`); OS auth `src/services/appLockAuth.ts` `authenticate`; store `src/store/appLockStore.ts`; UI `components/AppLock/` |
| Offline and outage safety (local first, no network needed to log) | `src/services/supabase.ts` `outageSafeFetch`; logging only touches `src/store/logStore.ts`; guard `src/__tests__/localFirst.test.ts` |
| Leaving the phone: export, doctor report, share cards | `src/lib/exportData.ts` + `src/services/dataExport.ts`; `src/lib/doctorReport.ts` + `services/doctorReport.ts`; `src/services/seasonShare.ts`, `shareCacheFile.ts`; temp files removed by `exportCleanup.ts`; image metadata check `src/lib/pngMetadata.ts` |
| Privacy copy states only what is true per backup state | `src/lib/privacyCopy.ts` `privacyState`, `privacyCopy` |
| Onboarding routing | `src/lib/onboarding.ts` `shouldShowOnboarding`, `afterRestore` |
| Money | none: no payments in the app yet (see `docs/ROAD-TO-REVENUE.md`) |

## Features to files

| Feature | Files |
|---------|-------|
| Daily log | `components/DailyFlow/`, `store/logStore.ts`, `lib/dailyFlow.ts`, `data/categories.ts`, `types/logging.ts` |
| Cycle ring, prediction | `components/CycleRing/`, `lib/cycle.ts`, `lib/ringSegments.ts`, `lib/outlook.ts`, `components/TodayOutlook/` |
| Calendar, day detail | `components/Calendar/`, `components/common/MonthGrid.tsx`, `lib/calendar.ts`, `lib/monthGrid.ts`, `lib/dayDetail.ts`, `lib/weekStrip.ts`, `lib/history.ts` |
| Patterns | `lib/correlation.ts`, `lib/youStack.ts`, `components/You/YouScreen.tsx` |
| Season card, yearly recap | `components/Season/`, `store/seasonStore.ts`, `lib/season.ts`, `lib/seasonCard.ts`, `lib/recap.ts`, `lib/recapCard.ts`, `theme/seasons.ts` |
| Settings, export, doctor report | `components/You/SettingsScreen.tsx`, `ExportSheet.tsx`, `DoctorReportSheet.tsx` |
| Onboarding | `components/Onboarding/` |
| Backup UI | `components/Backup/` (`BackupFlow.tsx`, `SignInStep.tsx`, `RecoveryCode*Step.tsx`, `CantUnlockStep.tsx`), `lib/backupFlow.ts`, `lib/backupStatus.ts`, `types/backup.ts` |
| Privacy screen | `components/PrivacyScreen/` |
| Health integration | `health/` (`healthKit.ts`, `healthConnect.ts`), `components/HealthIntegration/` |
| Reminders (local only) | `utils/notifications.ts`, `lib/notificationTap.ts` |
| Navigation (native stack, tab bar) | `components/common/NativeStack.tsx`, `lib/nativeStack.ts`, `lib/tabBar.ts`, `store/tabStore.ts` |
| Theme, tokens, icons | `theme/`, `components/common/`; guards `src/__tests__/designGuard.test.ts`, `colorContrast.test.ts` |
| Test doubles | `src/testing/fakeBackend.ts` |

## Supabase (run by hand in the SQL editor; no server of our own)

| Object | Defined in |
|--------|-----------|
| `public.logs`, `public.key_material` + RLS | `supabase/schema.sql` |
| `delete_femmie_account()`, `keepalive()`, `touch_updated_at()` triggers, backup changes | `supabase/migrations/20261129120000_encrypted_backup.sql` |
| `delete_my_account()` (old name) | `supabase/migrations/20261122120000_delete_my_account.sql` |
| Auth (email + derived login secret) | Supabase Auth via `src/services/authService.ts` |

The project is shared with Hourbolt (`public.activities`, `public.sessions`). Never touch those tables.

## Building blocks

Reuse before you write. Nothing fits: extend a block (grep every caller first). Still nothing: build a reusable one and add it here in the same PR. UI pieces with their flags and guard tests: `docs/BUILDING-BLOCKS.md` (D-024). Paths under `femmie/src/`.

| Block | File | Use it when |
|-------|------|-------------|
| `Button`, `LinkButton` | `components/common/Button.tsx` | any tap action; primary, secondary and text link |
| `Card` (`plain`, grouped `rows`) | `components/common/Card.tsx` | grouped content or settings rows |
| `SettingsRow`, `TileColor` | `components/common/SettingsRow.tsx` | a row in You and Settings with icon tile |
| `OptionCard` | `components/common/OptionCard.tsx` | pick one option on a card (onboarding, backup) |
| `Sheet` | `components/common/Sheet.tsx` | any bottom sheet; `locked` blocks dismiss |
| `Stepper` | `components/common/Stepper.tsx` | step progress in a flow |
| `BackLink`, `SectionLabel` | `components/common/` | back control, small section heading |
| `NativeStack` | `components/common/NativeStack.tsx` | native navigation stack; never add a second navigation library |
| `MonthGrid`, `WeekStrip` | `components/common/` | month and week day grids |
| `Icon` + glyph map | `components/common/Icon.tsx`, `theme/iconGlyphs.ts` | every icon (SF Symbols) |
| Tokens: `spacing`, `radius`, `fontSize`, `MIN_TAP_TARGET` | `theme/tokens.ts` | every size; no hard-coded numbers |
| Colors, season palettes | `theme/colors.ts`, `theme/seasons.ts` | every color; no hard-coded hex |
| Encrypt / decrypt stored data | `services/encryption.ts` (`encrypt`, `decrypt`) | any value that is persisted or leaves the phone |
| Encrypted persisted store | `services/secureStorage.ts` `encryptedStorage` | any new zustand `persist` store |
| Base64, UTF-8, byte concat | `lib/bytes.ts` | encoding for crypto; do not re-implement |
| Local day math (timezone safe) | `lib/timezone.ts` (`localDayISO`, `localTodayISO`, `localDaysBetween`) | any "which day is it" logic; never `toISOString().slice(0, 10)` |
| Email and password input rules | `lib/backupInput.ts` (`normalizeEmail`, `validateBackupCredentials`) | any sign-in or backup form |
| Cycle prediction | `lib/cycle.ts`, `lib/outlook.ts` | any cycle date or phase |
| Privacy copy per state | `lib/privacyCopy.ts` | any text that claims what happens to data |
| Supabase client (outage safe) | `services/supabase.ts` | the only way to reach the backend |
| Session guard | `services/authService.ts` `requireSession` | before any backend call |
| Local reminders | `utils/notifications.ts` | any scheduled notification |
| In-memory backend for tests | `testing/fakeBackend.ts` | tests that touch sync or backup; no live Supabase |
| Design guards | `__tests__/designGuard.test.ts`, `colorContrast.test.ts` | fail on hard-coded colors, small tap targets, low contrast |

## Enforcement (repo root, `.githooks/`, `.github/`)

| What | Where |
|------|-------|
| CI: type-check, format check, lint, tests on `ubuntu-24.04` | `.github/workflows/ci.yml` |
| Format config (code files only, no md or json) | `femmie/.prettierrc.json`, `femmie/.prettierignore`; `npm run format` / `npm run format:check` in `femmie/` |
| Lint config; the 9 findings still suppressed, with counts | `femmie/eslint.config.mjs`, `femmie/eslint-suppressions.json`; run `npm run lint` in `femmie/`. New code gets no suppression: fix it |
| Hooks: pre-commit, commit-msg, pre-push | `.githooks/`; enable once with `npm run hooks` in `femmie/` |
| PR checklist | `.github/pull_request_template.md` |

## Targeted tests (run from `femmie/`)

| Area | Command |
|------|---------|
| Local encryption | `npx jest src/services/__tests__/encryption src/services/__tests__/secureStorage.test.ts` |
| Backup crypto, keys | `npx jest src/services/__tests__/backupCrypto src/services/__tests__/backupAccount.test.ts` |
| Sync and merge | `npx jest src/services/__tests__/backupSync.test.ts src/lib/__tests__/backupMerge.test.ts` |
| Deletion, fresh install | `npx jest src/services/__tests__/accountDeletion.test.ts src/services/__tests__/freshInstall.test.ts` |
| Consent, privacy copy | `npx jest src/lib/__tests__/backupConsent.test.ts src/lib/__tests__/privacyCopy.test.ts` |
| App lock | `npx jest src/lib/__tests__/appLock.test.ts src/services/__tests__/appLockAuth.test.ts src/store/__tests__/appLockStore.test.ts src/__tests__/lockGate.test.tsx src/__tests__/lockPrivacy.test.ts` |
| Export, doctor report privacy | `npx jest src/lib/__tests__/exportData.test.ts src/services/__tests__/dataExport.test.ts src/__tests__/doctorReportPrivacy.test.ts` |
| Season, recap | `npx jest src/lib/__tests__/season.test.ts src/lib/__tests__/recap.test.ts src/__tests__/seasonPrivacy.test.ts` |
| Local-first guard | `npx jest src/__tests__/localFirst.test.ts` |
| Stores | `npx jest src/store` |
| Cycle logic | `npx jest src/lib/__tests__/cycle.test.ts src/lib/__tests__/calendar.test.ts` |
| Design guards | `npx jest src/__tests__/designGuard.test.ts src/__tests__/colorContrast.test.ts` |
