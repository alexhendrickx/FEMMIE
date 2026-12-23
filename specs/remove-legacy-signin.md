# Remove the old sign-in ("Sign in the old way")
_Status: spec - 2026-12-12 · plan only, nothing is built · decision D-052 · waits for owner approval_

## Goal
No backup key may depend on a password that ever reached the sign-in provider. Today one path breaks
that rule: `legacySignIn` sends the typed password to Supabase Auth, and the key that wraps the backup
key is derived from that same password with a salt made from the email (`backupCrypto.ts:105-122`).
The owner decided on 2026-12-11 to remove the path (D-052, supersedes the legacy part of D-025).

Removing the code is one of three things the rule needs:
1. **The code goes** (this spec, one build).
2. **The one old account moves with a new password**, or is deleted and made again. If it keeps its
   old password, the exception stays for that account, also when it moves through "Finish setup"
   without sending anything: old builds already sent that password at sign-up and sign-in.
3. **Builds that still show the link stop being used.** The removal is in the app only. Supabase
   cannot tell a typed password from a sign-in code, so a build with the link can still send one.

## What the code shows
| Fact | Evidence |
|------|----------|
| `legacySignIn` is the only function that passes the typed password to an auth call | `femmie/src/services/backupAccount.ts:301-310`; guard test `__tests__/backupAccount.test.ts:384-389` |
| It then sets the derived sign-in code and creates key material under a key derived from the same password | `backupAccount.ts:305-308`, `finishWithKeys` `:232-239`, `createKeyMaterial` `:184-204` |
| The salt is a hash of the email, so password + email give the wrapping key | `backupCrypto.ts:107` |
| The link shows on S5 after any refused password, for every user, not only old accounts | `lib/backupFlow.ts:157-159`, `components/Backup/SignInStep.tsx:97-109` |
| A signed-in phone without a key row can set a password without sending it | `finishSetup` no-row branch, `backupAccount.ts:288`; test `backupAccount.test.ts:359-371` |
| The server has no marker for "old account" | `auth.users` holds a bcrypt hash either way; `supabase/schema.sql` has no column for it |
| `auth.users` is shared with Hourbolt, which signs in with the typed password by design | `schema.sql:7-8`; Hourbolt `app/lib/feature/sync/service/auth_service.dart:154` (read only) |
| Builds before build 10 sent the password at sign-up and sign-in | commit `00875cf` (2026-11-24) `authService.ts:20,28` |
| Those builds uploaded nothing and wrote no key row: `syncToCloud` and `wrapDekWithPassphrase` had no caller | `git grep` at `00875cf`: only `pullFromCloud` is called (`context/AuthContext.tsx:37,66,73,80`) |
| Those builds told the user "We never see your password or your data." | `00875cf` `components/Onboarding/Step2Auth.tsx:168` |
| Build 10 (first with the derived sign-in and the link) | commit `685d86c`, 2026-12-02 |
| No change-password screen exists | D-015; `unlockWithRecoveryCode`'s `newPassword` option has no caller in `components/` |
| No minimum-version or forced-update check exists | no match for a version gate in `femmie/src` or `App.tsx` |

**What "legacy" means on the server.** An old account is an `auth.users` row made between 2026-11-24
and the first install of build 10, whose stored hash is of the typed password, with no `key_material`
row and no `logs` rows. Nothing in the row says so: the read-only check below finds it by creation
date, missing key row and missing Hourbolt rows. `encrypted-backup.md:56` recorded one such account
on 2026-11-29.

## Interface
Existing screens only. No new screen, no new component.
- **S5 "Restore your backup"** (`SignInStep.tsx`): after a refused password the screen shows the
  error line and nothing else. The prompt "Made your account before backup existed?", the link
  "Sign in the old way" and the note under it are gone, with their three style entries.
- **S2 password helper** (`ENABLE_COPY.passwordHelper`): "At least 10 characters. Your phone turns it
  into a sign-in code, and we never get the password itself."
- **Privacy screen, server row** (`privacyCopy.ts` `SERVER_NEVER_SEES`): "Never your recovery code or
  a key it can use. It gets a sign-in code your phone makes from your password, not the password
  itself."
- **Finish setup helper** (`FINISH_COPY.helper`): "Use your backup password. If backup never finished
  setting up, choose a new one now (at least 10 characters)." The word "new" is the nudge an old
  account needs; an account killed halfway through "Turn on backup" reads it the same way.
- States: loading, error and success on S5 do not change. An old account that is signed out sees the
  normal wrong-password line.
- Design handbook: `designsysteem/sections/flows.md:309,316` and `designsysteem/previews/Field.html:21`
  quote the old copy. They change in the same PR, and the published Design System artifact with them.

## Data and API
- No schema change, no migration, no new endpoint.
- Auth calls after the build: `signUp`, `signInWithPassword` and `updateUser` receive only
  `creds.loginSecret`.
- `finishSetup`'s no-row branch stays. An account whose "Turn on backup" died between `signUp` and
  the `key_material` insert needs it, and it is the route for a signed-in old account.
- Offline or retry: not applicable to the removal. The move of the old account is covered below.
- `BACKUP_POLICY_VERSION` (`lib/backupConsent.ts:8`) does not change here. The site policy lines 69,
  207 and 208 never got the legacy exception (`policy-legacy-signin-proposal.md` says "Not applied"),
  so their text stays as it is and becomes true again.

## Moving the one old account
Never use "Sign in the old way" for it: that sends the password and ties the new backup key to it.
The account holder picks a password that was never typed into Femmie before build 10 and is not used
in Hourbolt. The app cannot check this, so the runbook says it.

**Step 0, for every branch.** The owner runs check 1 below and reads off the branch. On the phone:
update to the newest TestFlight build, then You → Export → save the JSON on the phone itself. The
export is a readable copy of health data and cannot be imported again; it is a last-resort record and
gets deleted at the end.

| Branch | Check 1 shows | Route |
|--------|---------------|-------|
| 0 | no old account | Nothing to move. Go to the build. |
| A1 | no key row, 0 Femmie rows, 0 Hourbolt rows; phone still signed in (card "Finish setting up backup") | On the phone: Finish setup with a new password. |
| A2 | same, but signed out everywhere or the phone is gone | Owner deletes the empty login in the dashboard. Phone: "Turn on backup", same email, new password. |
| B | a key row (`kdf_version` 2) and backup rows, account made before 2026-12-03 | Fresh start with a new key, steps below. |
| C | a key row without `kdf_version` 2, or rows with a plain date | Same as B. The code says these cannot exist; the branch is here so the check has no gap. |
| H | Hourbolt rows on the same login | Stop. Changing or deleting the login changes Hourbolt's sign-in. The owner decides with the Hourbolt session (project lock). |

**Branch A1, step by step** (`finishSetup`, `backupAccount.ts:282-294`):
1. `updateUser` sets the derived sign-in code (`:288`).
2. A new backup key is made and its wrap is inserted in `key_material` (`:187-193`).
3. The key goes into the Keychain (`:199`).
4. Backup turns on and the first sync uploads every day on the phone (`activate`, `:210-230`).
5. The holder creates a recovery code in Settings.

| Fails at | State after | What the holder does | Data |
|----------|-------------|----------------------|------|
| 1, refused or offline | nothing changed. If the answer got lost the password may already be the new code | Finish setup again, any password: with no key row, step 1 runs again and overwrites | phone untouched, server holds nothing |
| 2 | password changed, no key row, card still "Finish setting up backup" | Finish setup again, same or another password | same |
| 3, or the app is killed between 2 and 3 | key row exists, phone has no key | Finish setup with the **same** password: the row unwraps (`adoptExisting`, `:169-175`). Another password gives "That password doesn't match this backup." If she lost it within those seconds: sign out of backup, sign in, "We can't unlock this backup" → "Replace backup with this phone's logs" (S8, existing) | phone untouched, the server backup is empty |
| 4 | backup on, card shows the error or "waiting" | nothing: the next sync resumes per day (`backupSync.ts`, `synced` map) | phone untouched |

**Branch A2.** The login protects nothing (no key row, no rows), so deleting it loses nothing. If the
delete fails, nothing changed. After it, "Turn on backup" is the normal new-account flow.

**Branch B, step by step.** The backup exists, and its key is wrapped under a password the provider
received. A new password alone is not enough: whoever kept the old password and an old copy of the
wrapped key would still hold the backup key. So the key is replaced too.
1. On the phone that holds every day: the backup card reads "Backed up" with nothing waiting. A new
   phone first signs in the normal way (the sign-in code works for this account) and waits for the
   restore.
2. Export (step 0).
3. Settings → Backup → Sign out. Logs stay on the phone (`signOutOfBackup`, `:317-339`).
4. Owner: dashboard → Authentication → Users → the account → Delete user. The key row and the rows
   go with it (`on delete cascade`, `schema.sql:15,28`).
5. Phone: "Turn on backup" on the card, same email, new password. A new key is made and every day
   uploads under it.
6. Owner re-runs check 1: one account made today, key row version 2. The holder creates a recovery
   code and deletes the export file.

| Fails at | State after | Way back |
|----------|-------------|----------|
| 3 | still signed in | repeat |
| 4, refused (Hourbolt rows) | nothing deleted | sign in again with the old password; go to branch H |
| between 4 and 5 | the only copies are the phone and the export file | finish step 5; do 3 to 5 in one sitting on Wi-Fi |
| 5, offline or refused | no account yet, or an account without rows | repeat step 5; an "email taken" answer means the account exists: sign in |
| 5, upload stops halfway | backup on, some days waiting | the sync resumes by itself |

Step 4 cannot be undone: the free plan keeps no database backups (`own-supabase-project.md`). The
guard is step 1 (the phone holds everything) plus the export. For a few minutes the data lives only on
the phone, which is how every Femmie user without backup lives all the time.

## Read-only checks for the owner
Run in the Supabase SQL editor of project `xftklvzkkbwwlbzbfysi`. Both are `select` only. They return
no email and no password hash. Do not type the password into any query or log search: the search
itself would be stored.

**Check 1: which logins are old accounts.**
```sql
select
  u.id,
  u.created_at,
  u.last_sign_in_at,
  (k.user_id is not null)              as has_key_row,
  k.kdf_params->>'v'                   as kdf_version,
  (k.recovery_wrapped_dek is not null) as has_recovery_wrap,
  k.updated_at                         as key_row_updated,
  (select count(*) from public.logs l where l.user_id = u.id)                        as femmie_rows,
  (select count(*) from public.logs l where l.user_id = u.id and l.date is not null) as rows_with_plain_date,
  (select count(*) from public.activities a where a.user_id = u.id)                  as hourbolt_activities,
  (select count(*) from public.sessions s where s.user_id = u.id)                    as hourbolt_sessions
from auth.users u
left join public.key_material k on k.user_id = u.id
order by u.created_at;
```
Read it like this: a row made before 2026-12-03 with `has_key_row` false and both Hourbolt counts 0
is an unmoved old account (branch A). The same age with a key row is branch B. Any Hourbolt count
above 0 is branch H. A row without a key row and with Hourbolt rows is a Hourbolt user and not
Femmie's business. To see whose login an `id` is, look it up under Authentication → Users.

**Check 2: how passwords travelled, and what the audit log keeps.**
```sql
select distinct jsonb_object_keys(payload::jsonb) as audit_field from auth.audit_log_entries;

select created_at, payload->>'action' as action, payload->>'actor_id' as actor_id
from auth.audit_log_entries
where payload->>'action' in ('user_signedup', 'login', 'user_updated_password', 'user_deleted')
  and created_at >= '2026-11-24'
order by created_at;
```
Expected from the first query: field names such as `action`, `actor_id`, `log_type`, `traits`, and
none that holds a password. The column names are how Supabase Auth has stored this table; if the
query errors or returns nothing, the project keeps audit logs outside the database (Authentication →
Audit Logs) and the same events are under Logs → Auth. In the second result, a `login` followed
within a minute by `user_updated_password` for an old `actor_id` means the old way was used on build
10 or later. A `user_updated_password` with no `login` before it means "Finish setup". Either way the
account is branch B. The result only changes what we say about the past.

**Check 3: dashboard settings, look only.**
1. Authentication → Sign In / Providers → Email: "Confirm email" off (D-005), "Secure password
   change" off, "Require current password when changing password" off. If either of the last two is
   on, `updateUser` on an old session is refused and branch A1 fails at step 1.
2. Same page: "Prevent use of leaked passwords" off. It needs the Pro plan; when on, the provider
   sends part of a hash of each password to HaveIBeenPwned.
3. Authentication → Hooks: none on. Project Settings → Log Drains: none.
4. Organization → Billing: Free plan. Database → Backups: none listed.

## The password in the past
- **Documented:** Supabase Auth stores a bcrypt hash of the password in `auth.users` and nothing
  else of it (docs, "Password security"). Its audit entries hold an action, a user id, an IP address
  and a user agent (docs, "Auth Audit Logs").
- **So the hash of the typed password was stored**, and for an unmoved old account it still is. A
  hash of a typed password can be guessed offline more cheaply than our sign-in code, which costs an
  Argon2id run of 64 MiB per guess.
- **Not established from here:** whether the provider's edge or the auth server ever wrote a request
  body to a log, and whether an old hash sits in a provider-side copy. Check 3 covers what a project
  owner can see.
- **What it unlocked then:** nothing. Before build 10 the app uploaded no logs and no key, so the
  password guarded an empty login. The risk starts when that password is used again as the backup
  password, which is why the account moves with a new one.
- **What the policy may say:** "Test versions of Femmie before December 2026 sent the password to our
  sign-in provider when you signed in. The provider stores a one-way hash of a password. Those
  versions stored no backup." It may not say the password "was never logged" or "was never stored".
  The sign-up screen of those builds said "We never see your password", which was wrong for the
  password; the claims check records it.

## What is removed
| Kind | Where |
|------|-------|
| Code | `backupAccount.ts:296-310` (`legacySignIn`) and the header lines `:4-6`; `authService.ts:6-8` (the exception sentence); `backupFlow.ts:156-159` (`showLegacyLink`); `SignInStep.tsx:3,10,97-109,131-133`; `privacyCopy.ts:85-91` (comment and the "unless" clause) |
| Copy | `backupStatus.ts:275-276` (`LEGACY_LINK`), `:288` ("unless you choose"), `:333-336` (`legacyPrompt`, `legacyLink`, `legacyNote`) |
| Tests replaced | `backupAccount.test.ts:345-357,384-389`; `backupFlow.test.ts:132-136`; `backupStatus.test.ts:174-176`; `privacyCopy.test.ts:85-98` |
| Spec lines | `femmie/specs/encrypted-backup.md:56-59` (E12 rewritten to "moved or deleted, D-052"), `:111`, `:149`, `:191`, `:200`, `:216`, `:336`, `:378`, `:523-524`, `:586` |
| Docs | `docs/legal/terms-draft.md:24` (the exception sentence), `docs/legal/claims-check.md` rows 11, 12, 17, 18 and the counts, `docs/legal/policy-legacy-signin-proposal.md` P1 to P3 withdrawn, `designsysteem/sections/flows.md:309,316`, `designsysteem/previews/Field.html:21`, `CODEMAP.md` (pointer to this spec) |
| Not in this PR | `TODO.md:55` and `docs/ROAD-TO-REVENUE.md:169` still name the legacy exception. PR #69 owns `TODO.md`; the owner or that PR drops the clause. |

## Old app versions
- **Builds 10 to 13 (and 14 if it is built before this merges)** keep the link. A tap still sends the
  typed password. Once the old account has moved, no Femmie account accepts it, so the user sees the
  wrong-password line. A Hourbolt login would accept it and get its password replaced, which is one
  more reason to retire these builds.
- **Builds before 10** send the password on every sign-in and show the old sign-up screen.
- **No forced update is built.** Femmie has no public release, so every such build is a TestFlight
  build, and TestFlight stops a build 90 days after upload (Apple, TestFlight overview). The owner
  reads the last expiry date in App Store Connect. That date is when "no version in use can send a
  password" becomes true. Until then the claim is true for the current version.
- **Owner step, sooner:** App Store Connect → TestFlight → each build up to the last one with the
  link → Expire Build. This blocks new installs. Apple's page does not say that an installed copy
  stops opening, and reports differ, so the 90 days stay the only dated guarantee. Testers get one
  line: update Femmie.
- **Not chosen:** turning off the project's API key to cut old builds off. It would also cut off
  Hourbolt and the current Femmie build.
- **Launch gate:** no App Store release may contain the link. Merging this before the first public
  build meets it.

## Claims afterwards
Three conditions: (a) this build is merged, (b) check 1 shows no old account left, (c) the last
build with the link has expired. The proposed row texts are in `docs/legal/claims-check.md` under
"After D-052 ships".

| Claim | Now | After (a) and (b) | After (c) |
|-------|-----|-------------------|-----------|
| "we never get the password itself" (S2 helper, Privacy screen, policy lines 69 and 207, terms section 4) | true with an exception | true for the current version and for every account | true for every version in use |
| Supabase "cannot read your health data either" (row 17) | rests on the old password not being kept, for one account | rests only on the standing condition for everyone: a password that cannot be guessed offline | same |
| The backup key leaves the phone only wrapped under the password, and under the recovery code if one exists (row 18) | true; the wrap of the old account is weaker | true without the weaker case | same |
| "We cannot read them" (policy line 208) | one account excepted | no exception | same |

## Behavior and edge cases
- Signed-out old account on the new build → wrong-password line, no link. Route: branch A2.
- Signed-in old account on the new build → "Finish setting up backup", as today.
- Old account's phone lost → no backup existed (branch A): the data is gone with the phone, as for
  any user without backup. The login is deleted (A2).
- Holder reuses the old password in Finish setup → the app cannot see it. The claims stay excepted
  for that account. Guard: the runbook line and the "new" in the helper.
- Offline during Finish setup → table under branch A1.
- Expired session on the old phone → card "Sign in again"; sign-in fails; route A2.
- App killed mid-flow → rows 2 and 3 of the A1 table.
- New-scheme user mistypes on an old build and taps the link → her real password is sent once. Only
  retiring the old builds prevents it.
- "Confirm email" switched on before branch B step 5 → sign-up returns no session and this build has
  no code step (`backupAccount.ts:259-260`). Check 3 guards it; the data stays on the phone.
- A second old account turns up in check 1 → same branches, one account at a time.

## Risks, guards, rollback
| Risk | Guard | Rollback |
|------|-------|----------|
| Old account locked out after the build | Check 1 and the move happen before the merge. `finishSetup` stays for a signed-in phone. An unmoved account has no backup to be locked out of | Branch A2 |
| Data lost in branch B | The phone must show "Backed up" first; export; steps 3 to 5 in one sitting | None after step 4. Before step 4: sign in again |
| Wrong login deleted | Check 1 gives the `id`; the owner confirms the email under Users before deleting; Hourbolt counts must be 0 | None. Hence the confirmation |
| Hourbolt sign-in broken by a password change | Branch H stops the work | Not started, so nothing to undo |
| Removal breaks a normal sign-in | Wire test over every exported flow; full suite; simulator pass of S2 and S5 | Revert the PR. No data or schema changed |
| A link build stays in use | Expire builds; 90-day limit; tester message | n/a |
| The past is overstated in the policy | Proposed sentence says only what the docs and the code show | Text change |

## Flow table (also the test script)
Jest runs F1 to F8 against `src/testing/fakeBackend.ts`. F9 and F10 run on the simulator with a
throwaway account that is deleted in the app afterwards. The real old account is never used for a test.

| # | Start | Action | Expected |
|---|-------|--------|----------|
| F1 | old account (typed-password hash), signed out | `signInToBackup` with the old password | `wrongPassword`; one `signInWithPassword`; no `updateUser`; the old password appears in no auth call |
| F2 | old account, session, no key row | `finishSetup` with a new password | `updateUser` gets the derived code; no `signInWithPassword`; one key row; result `ready` |
| F3 | after F2, new phone | `signInToBackup` with the new password, then with the old one | first `ready`, second `wrongPassword` |
| F4 | F2 where `updateUser` succeeds and the insert fails | `finishSetup` again with another password | `ready`; the key row unwraps with the second password only |
| F5 | F2 where the insert succeeds and the Keychain write fails | `finishSetup` with the same password, then on a clean run with another | first `ready` with one row; second `wrongPassword`, no second row, no `updateUser` |
| F6 | new account | every exported flow of `backupAccount` with a typed password | no auth or table call contains the typed password |
| F7 | source | scan `femmie/src` outside `__tests__` | no `legacySignIn`, `showLegacyLink`, `legacyNote`, "old way"; every `signIn(`, `signUp(` and `setPassword(` in `backupAccount.ts` passes `creds.loginSecret` |
| F8 | copy | read `ENABLE_COPY`, `SIGN_IN_COPY`, `FINISH_COPY`, `privacyCopyText` for each state | the three strings under Interface match exactly; no "unless you"; `SIGN_IN_COPY` has no legacy key |
| F9 | simulator, S5 | wrong password | error line only; no prompt, no link, no note |
| F10 | simulator, S2 then Privacy screen | open both | helper and server row show the new text |

## Out of scope
- Password reset and change-password by email code (`femmie/specs/email-launch-gate.md`).
- Moving Hourbolt out of the project (`femmie/specs/own-supabase-project.md`).
- Any change to the site repo, `TODO.md`, `PROJECT.md`, PR #67.
- A forced-update mechanism.
- An import for the export file.

## Acceptance criteria (these become tests)
- [ ] `backupAccount.ts` exports no `legacySignIn`, and no file under `femmie/src` outside `__tests__` contains `legacySignIn`, `showLegacyLink`, `legacyPrompt`, `legacyLink`, `legacyNote` or "old way" (any case). [F7]
- [ ] In `backupAccount.ts` every call to `signIn(`, `signUp(` and `setPassword(` passes `creds.loginSecret`, and no other file under `src/` outside `__tests__` imports those three from `authService`. [F7]
- [ ] For `enableBackup`, `signInToBackup`, `finishSetup` (with and without a key row), `unlockWithRecoveryCode` with a new password and `replaceBackup`, no recorded auth or table call contains the typed password. [F6]
- [ ] `signInToBackup` on an account whose stored secret is the typed password rejects with `wrongPassword`, makes one `signInWithPassword` call and no `updateUser` call. [F1]
- [ ] `finishSetup` on a session without a key row calls `updateUser` with the derived code, never `signInWithPassword`, writes one key row and returns `ready`. [F2]
- [ ] After that, a new phone signs in with the new password and is refused with the old one. [F3]
- [ ] When `updateUser` succeeded and the insert failed, a second `finishSetup` with a different password returns `ready`, and only the second password unwraps the row. [F4]
- [ ] When the insert succeeded and the Keychain write failed, `finishSetup` with the same password returns `ready` with one row, and with a different password rejects with `wrongPassword`, writes no row and calls no `updateUser`. [F5]
- [ ] `ENABLE_COPY.passwordHelper`, the server row of `privacyCopyText('on')` and `('paused')`, and `FINISH_COPY.helper` equal the strings under Interface. [F8]
- [ ] No string in `backupStatus.ts` or `privacyCopy.ts` contains "unless you", and `SIGN_IN_COPY` has no key that starts with `legacy`. [F8]
- [ ] `SignInStep.tsx` has no `legacy` style entry and imports only `signInToBackup` from `backupAccount`. [F7]
- [ ] `femmie/specs/encrypted-backup.md`, `docs/legal/terms-draft.md`, `designsysteem/sections/flows.md` and `designsysteem/previews/Field.html` contain no "old way". [F7, as a repo scan in the test]
- [ ] `npm run type-check` is clean and `npm test` is green.
- [ ] Simulator: S5 after a wrong password shows the error line and no link; S2 and the Privacy screen show the new text. [F9, F10]

Owner gates, not build tests:
- [ ] Before the merge: check 1 shows no row of branch A, B, C or H.
- [ ] After the merge: builds with the link are expired, and the last expiry date is written in `docs/legal/claims-check.md`.

## Decisions (logged in docs/DECISIONS.md)
- D-052 Remove the old sign-in; the old account moves with a new password (new). Supersedes the legacy part of D-025.
- D-025 (existing, superseded in part): its rule that the copy must match the code stays.
- D-005, D-015 (existing, cited): no email reset and no change-password screen yet.
- D-003 (existing, cited): the login is shared with Hourbolt.

## Ready check
- [x] Every acceptance criterion is testable
- [x] Edge cases listed (offline, refused, expired session, killed mid-flow, reused password, old builds)
- [x] Open questions: 0
  - Assumption: the old account moves by a fresh start with a new password and, in branch B, a new key (owner choice 1; the other option is to keep the backup and state the exception).
  - Assumption: this build is the next TestFlight build, before build 14 (owner choice 2; otherwise the 90 days count from build 14).
  - Assumption: the public policy gets no sentence about the past when the old account is the owner's own; if it is someone else's, that person gets a personal note and the policy gets the sentence under "The password in the past".
  - Assumption: "Confirm email" is off and the plan is Free, as D-005 and `own-supabase-project.md` state. Check 3 confirms it.
  - Assumption: the audit table has a JSON `payload` with `action` and `actor_id`. Check 2 says what to do when it differs.
