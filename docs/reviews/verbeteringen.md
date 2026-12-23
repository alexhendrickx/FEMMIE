# Femmie: improvements review, 2026-12-20

Read-only review of `origin/main` at `64cd0ce`. No code changed. Paths are under `femmie/` unless noted.
Checked: `npm run type-check` clean, `npx jest` 64 suites and 952 tests green. Supabase: project status and advisors only (no rows read, no writes).

Ranked by impact in this order: security and isolation, data loss and sync, money, store and release, performance, UX, tests. Effort: S under a day, M a few days, L a week or more. "Opus" is the verdict of a separate Opus reviewer that opened each file:line itself.

## Security and data isolation

| # | Improvement | Where | Impact | Effort | Who | Opus |
|---|---|---|---|---|---|---|
| 1 | Ship the removal of the old sign-in. Build 15 still has it; the owner's order of 2026-12-17 was "remove it first". The fix exists on the local, unpushed branch `fix/remove-legacy-signin` (`d76dcd1`, `a949911`), stacked on #70 → #71 → #72. | `src/services/backupAccount.ts:302` (also on `origin/chore/testflight-build-15`) | The typed password reaches Supabase Auth; the same password derives the key that opens her backup, so anyone who sees it can read the backup. | S | Owner merges the stack; push by the session that owns the branch | agree · `legacySignIn` sends the typed password; build 15 has it; the branch is on no remote and sits on #72's head. |
| 2 | Cap rows per user with a trigger, add size checks on the `key_material` text columns, and (for speed) write both policies as `(select auth.uid())`. A per-user cap does not stop many sign-ups: the email gate (D-019) covers that. | `supabase/schema.sql:13-24`, `:22-23`, `:37-38` | Any account made with the public key can fill the free 500 MB database, which stops backup for every Femmie and Hourbolt user. | S | Claude writes the migration; owner runs it in the SQL editor | agree · unlimited 16 KB rows per user; a per-user cap does not stop many sign-ups, and `key_material` text columns (`:29-31`) need a size check too. |
| 3 | Hide the Health screen (or drop its read types) until a feature uses the data. | `src/components/HealthIntegration/HealthIntegrationScreen.tsx:39`, `:60`; `src/health/healthBridge.ts:47`; `app.json:41` | The app asks for and reads 7 days of sleep, HRV, heart rate, weight and workouts, then throws the result away, while the permission text promises to "show how they relate to your cycle". Reading health data without a purpose (GDPR art. 5(1)(c)) and an Apple 5.1.1 review risk. The write text at `app.json:42` is already known (review 2026-12-17, D-026). | S | Owner picks hide or build; Claude does it | agree · the read result only feeds the audit status; the Health row (`You/YouScreen.tsx:30`) reaches the screen. |
| 4 | Cover the app switcher with a neutral overlay even when the lock is off (an overlay, not the unmounting shield, so open flows survive). | `src/lib/appLock.ts:84`, `:90`; `src/components/AppLock/AppLockGate.tsx:97` | With the lock off, the app switcher shows her cycle screen to anyone holding the phone. | S | Owner yes (UX); Claude builds | disagree on the fix · true, but the logic is at `appLock.ts:84`, `:90`; shielding by unmounting (`AppLockGate.tsx:97`) would drop open flows, so use an overlay. |

## Data loss and sync

| # | Improvement | Where | Impact | Effort | Who | Opus |
|---|---|---|---|---|---|---|
| 5 | Restore the Supabase project and find out why it paused. Status `INACTIVE` on 2026-12-20; the last keep-alive run succeeded on 2026-12-17 11:45 UTC, 3 days earlier, under the 7-day idle rule. No pause is recorded in the company log. | `.github/workflows/supabase-keepalive.yml:8` at the repo root (next run Mon 2026-12-21 05:17 UTC) | Backup, restore and backup sign-in fail now for build 15 testers, and the owner's backup device test (the gate for the paywall) cannot run. | S | Owner only | agree · the 2026-12-17 run is confirmed and runs land hours late; the project status is not checkable from the repo. |
| 6 | Never treat an unreadable store as empty. When a blob exists but cannot be decrypted, `getItem` should throw, block writes to that key, keep the blob, and show a "can't open your data" screen with restore. Add the guard test (none exists in `src/services/__tests__/secureStorage.test.ts`). | `src/services/secureStorage.ts:53`, `src/services/encryption.ts:120-126`, `src/store/logStore.ts:164` | One Keychain or Keystore error at launch makes every store hydrate empty: onboarding shows, backup reads as off, and the first tap writes the empty state over her whole history (the next write loads the key fine). Zustand does not write at hydration, so the loss comes with her first action. | M | Claude | agree · zustand 5.1.0 writes on every `set` (`middleware.mjs:533-542`), so blocking writes is the part that matters; an unparsable blob (`secureStorage.ts:44-46`) takes the same path. |
| 7 | Start the daily flow from the day's saved answers. | `src/components/DailyFlow/DailyFlow.tsx:89`, `:145` | Updating a day starts from empty answers and replaces the whole day, so answers she does not pick again are lost, and the loss syncs to the backup. Known in `TODO.md` 3b, not fixed. | S | Claude | agree · in practice symptoms not re-toggled are lost, and flow when the flow step no longer shows. |

## Money

None to fix: there is no payment code (`CODEMAP.md`, "Money"). The paywall waits on the owner's backup device test (known). When it is built, the entitlement check belongs in the insert policy on `public.logs` (`supabase/schema.sql:22-23`), not only in the app (D-017).

## Store and release readiness

| # | Improvement | Where | Impact | Effort | Who | Opus |
|---|---|---|---|---|---|---|
| 8 | Let EAS own the build number (`appVersionSource: "remote"`, counter set to 15 when switching). | `eas.json:4`, `app.json:15` | `main` says 13 while TestFlight has 15 and #78 is open; with a local source a build from the wrong branch reuses a number and App Store Connect rejects it. | S | Claude; owner merges | agree · a production build from `main` would reuse 14; set the remote counter to 15 when switching. |
| 9 | Check the export-compliance answer against Apple's "Complying with Encryption Export Regulations". | `app.json:13` (`usesNonExemptEncryption: false`) | The app ships its own encryption (libsodium, Argon2id), not only the OS's; the answer is a legal statement to Apple and the US export rules. | S | Owner only | agree · libsodium for its own data encryption; whether the mass-market exemption applies is a legal check for the owner. |
| 10 | Add one top-level error boundary with a restart and an "export my data" way out. | `App.tsx` (no boundary anywhere in `src/`) | One render error (for example a restored day with an unexpected shape) closes the app at every start with no way out, and with no crash reporting (by design) nobody learns of it. | S | Claude | agree · no boundary in `src/` or `App.tsx`; `parseEnvelope` only checks that `entries` is an array. |

## Performance

| # | Improvement | Where | Impact | Effort | Who | Opus |
|---|---|---|---|---|---|---|
| 11 | Measure the size of the `femmie-logs` value per year of logs; split it per month if it nears 1 MB. | `src/store/logStore.ts:162`, `src/services/secureStorage.ts:56-60` | The whole history is one encrypted value, rewritten on every save. At a few hundred KB a year this is not urgent, but on Android, AsyncStorage cannot read back a value above about 2 MB (CursorWindow), which ends in the same empty-store path as #6. Not measured. | S to measure, M to split | Claude | agree, urgency lower · at a few hundred KB a year, 1 MB is years away. |

## UX

Items 4 and 7 above are the UX findings; the rest of the UX list in `TODO.md` 3b stands.

## Tests

| # | Improvement | Where | Impact | Effort | Who | Opus |
|---|---|---|---|---|---|---|
| 12 | Test the RLS policies and `delete_femmie_account()` against a real Postgres (`supabase test db` with pgTAP, local stack). | `supabase/schema.sql:22-23`, `:37-38`, `:52-65`; today only `src/testing/fakeBackend.ts` | A policy slip (a dropped `with check`, a wrong column) passes all 952 tests; isolation is the product's core promise. | M | Claude | agree · migrations assume the tables exist, so a local test must seed from `schema.sql`; it then tests the repo's SQL, not the live policies. |

Opus found no missed high-impact issue. It checked that an empty local store does not wipe the server backup (`src/lib/backupMerge.ts:141` pushes no day that is missing locally without a tombstone) and that every health or cycle store uses `encryptedStorage`.

## Known, not counted

- Shared Supabase project and the kept login after deletion: decided (D-003, D-020), with routes waiting on the owner in the team review of 2026-12-17, proposal 2.
- Apple Health write text without a write feature (`app.json:42`, D-026, D-033): known from the same review.
- Privacy link: fixed on `main` (#77); `https://femmie-officina.vercel.app/privacy` answered 200 on 2026-12-20.
- 178 suppressed lint findings: PR #75 open. Calendar "today" goes stale after midnight: in `TODO.md` 3b.

## Not checked

- Supabase advisors returned no findings, but the database was unreachable (project paused), so that is not a clean result. Row counts: none read.
- No device or simulator run; the findings come from reading code on `main`.

## Waiting on owner

1. Supabase paused (#5). Advice: check first whether someone paused it on purpose; if not, restore it (dashboard, project `femmie`, Restore). Free: the org then has 2 active projects, within the free limit.
2. The sign-in removal (#1). Advice: merge #70, #71 and #72 in that order, then the removal branch, before any build goes to outside testers.
3. Health screen (#3). Advice: hide it until a feature uses the data.
4. Export compliance (#9). Advice: read Apple's page once and confirm the answer in App Store Connect.
5. App switcher shield (#4). Advice: always on.
