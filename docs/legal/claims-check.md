# Claims check: privacy policy and in-app copy against the code

Checked 2026-12-05 on branch `docs/legal-check` (from `feat/backup-finish`, build 11).
Policy source: `femmie-site` branch `feat/officina-studios-endorsement`, `src/content/legal.ts` (`privacyPolicy`, `supportPage`). Cited as "Policy, <section>".
In-app copy: `femmie/src/lib/privacyCopy.ts` (PrivacyScreen), `femmie/src/lib/backupStatus.ts`, `femmie/src/components/Onboarding/Step1Privacy.tsx`, `femmie/app.json`.
Code paths are under `femmie/src/` unless noted. Verdicts: OK, WRONG (code contradicts), MISSING (code does something the copy omits), VAGUE (true but incomplete or unprovable from code).
Not legal advice. Needs owner review, ideally a lawyer.

## 1. What stays on the phone

| # | Claim | Stated in | Code | Verdict |
|---|-------|-----------|------|---------|
| 1 | Without an account, logs stay on the phone and we receive nothing | Policy, short version; privacyCopy.ts:83 | `supabase.*` is called only from authService, backupAccount, backupSync, accountDeletion. `supabase.ts:82-91` has no call without a session. No analytics or crash SDK in `package.json`. No `console.*` calls in `src/`. | OK |
| 2 | Logs are encrypted with libsodium, key in the iOS Keychain | Policy, app without account; security | `services/encryption.ts:113-116` (secretbox key, `WHEN_UNLOCKED_THIS_DEVICE_ONLY`); `services/secureStorage.ts:59` encrypts every store write; `index.ts:8` turns the plaintext fallback off outside `__DEV__` | OK |
| 3 | Phone stores "cycle logs, symptoms and notes" | Policy, app without account | `types/logging.ts:19-24`: an entry is a flag, scale, mood, hours or flow value. There is no free-text note field. | WRONG (minor, claims data we do not hold) |
| 4 | Key is in the iOS Keychain (no Android mention) | Policy, security; privacyCopy.ts:49 | `app.json` ships `com.femmie.app` for Android; `expo-secure-store` uses Android Keystore there. The copy says "iOS Keychain" on every platform. | FIXED in the app, 2026-12-11 (D-051) |
| 5 | Apple Health data is read on the phone only, never uploaded | Policy, app without account; app.json `healthSharePermission` | Reads: `health/healthKit.ts:44`. Backup carries `DailyLog` only (`types/backup.ts:3-9`). `store/healthStore.ts` keeps status and audit events, no values. | OK |
| 6 | (Not stated) the app also asks to WRITE period days to Apple Health | app.json `healthUpdatePermission` | `health/dataTypes.ts:52-55` has a `write` type; `healthKit.ts:32` requests write permission. `writeData` is exported (`HealthIntegration/index.ts:3`) but nothing calls it yet. The policy says "read ... on your phone only". Once wired, period data lands in Apple Health, which Apple may sync to iCloud. | MISSING |
| 7 | Reminders are local notifications | Policy, app without account | `utils/notifications.ts:8-28` only calls `scheduleNotificationAsync`. No push token call anywhere. Body text has no health data. | OK |
| 8 | Backup is off until you create an account | Policy, optional backup; privacyCopy.ts:66 | `EnableBackupStep.tsx:60` and `SignInStep.tsx:38` gate on the consent switch; nothing syncs without `backup.enabled` (`backupSync.ts:160`) | OK |
| 9 | Apple Health data and app settings are not backed up | privacyCopy.ts:73 | `types/backup.ts:3-9`, `backupSync.ts:311-325` | OK |

## 2. What the server sees

| # | Claim | Stated in | Code | Verdict |
|---|-------|-----------|------|---------|
| 10 | Email address is stored | Policy, optional backup; privacyCopy.ts:85 | `authService.ts:31` `signUp(email, ...)` | OK |
| 11 | Password is turned into a login secret and key with Argon2id and "is not sent to us" | Policy, optional backup and security; backupStatus.ts `ENABLE_COPY.passwordHelper` (names "Sign in the old way") | `services/backupCrypto.ts:115-131` (Argon2id, 3 passes, 64 MiB) sends only `loginSecret`. But `backupAccount.ts:302-309` `legacySignIn` sends the typed password to Supabase Auth for accounts made before backup existed. | App copy FIXED (`fix/review-2026-12-11`). Terms FIXED 2026-12-11 (`terms-draft.md` section 4). Site policy lines 69 and 207 still WRONG for legacy accounts: replacement text in `policy-legacy-signin-proposal.md`, owner decides |
| 12 | "Never your password, your recovery code or your keys" | privacyCopy.ts `SERVER_NEVER_SEES` | The login secret is a password equivalent and is sent. The legacy path sends the password (row 11). Wrapped keys are sent (row 14). The "keys" claim holds only for unwrapped keys. | FIXED in the app, 2026-12-11 (D-051) |
| 13 | Logs are encrypted on the phone before upload; server cannot read them | Policy, security; privacyCopy.ts:73 | `backupSync.ts:317-324` calls `encryptRecord` (`backupCrypto.ts:199`), which throws without a BK and has no plaintext fallback | OK |
| 14 | "Wrapped keys" are stored | Policy, optional backup | `supabase/schema.sql:27-35`: `wrapped_dek`, `recovery_wrapped_dek`, plus `salt`, `kdf_params`, `key_id` (a keyed hash that names the BK). The policy lists only "wrapped keys". | VAGUE |
| 15 | "Timestamps" | Policy, optional backup | `logs.updated_at` (`schema.sql:17`) set by trigger on each upload; `key_material.updated_at`. The server also holds row count, payload size and a keyed-hash row id. The app copy discloses count, size and time (privacyCopy.ts:86); the policy does not. | VAGUE |
| 16 | Server cannot tell which day a row belongs to | Not stated (decision D-002) | `backupCrypto.ts:182-188` `rowId`; `20261129120000_encrypted_backup.sql:14-16` blanks `logs.date`. Upload time still hints at the day. | OK |
| 17 | Supabase "cannot read your health data either" | Policy, processors | Holds if the password is not guessable offline: `wrapped_dek` + `salt` + `kdf_params` are on the server. Argon2id 64 MiB (`backupCrypto.ts:26-27`), 10-character minimum (`backupStatus.ts:285`). Recovery code is 120 random bits (`lib/recoveryCode.ts:6`). | OK for new-scheme accounts. For an account that used "Sign in the old way", the password reached Supabase Auth in one request and the KEK is derivable from it (salt = hash of the email), so "cannot read" rests on the password not being kept, not on a technical limit. OPEN POINT for the owner and the lawyer review: state the caveat, or drop the legacy path (D-025) |
| 18 | BK leaves the phone only after it is locked with the password AND the recovery code | privacyCopy.ts:54 | `backupAccount.ts:185-195` inserts `key_material` with `wrapped_dek` only. The recovery code is optional (D-006); `recovery_wrapped_dek` is written later in `createRecoveryCode` (`:367`). | FIXED in the app (`privacyCopy.ts:57`: "with your password, and with your recovery code if you create one"). Spec line 191 FIXED 2026-12-11. Row stays true against the code |
| 19 | Supabase Auth also records IP address and user agent for sign-ins and sessions | Not stated. Policy names IP logging for Vercel only. | Supabase platform behaviour (auth audit log and sessions). Not in our code. Confirm in the dashboard. | MISSING |
| 20 | Supabase sends the confirmation email | Not stated | `authService.ts:30` handles "no session until confirmed"; `backupStatus.ts:50` handles `email_not_confirmed`. Whether confirmation is on is a dashboard setting. If on, Supabase's mail sender is a further recipient of the email address. D-005 says email features wait. | MISSING (verify setting) |
| 21 | Legal request: nothing to hand over without backup; with backup only email and unreadable entries | privacyCopy.ts:108 | Without backup there is no account, so the first half holds. The second half omits timestamps, sizes, key_material and auth IP logs. `femmie/specs/business-plan.md:78` says never use "nothing to subpoena" wording. | VAGUE |

## 3. Third parties and where data lives

| # | Claim | Stated in | Code | Verdict |
|---|-------|-----------|------|---------|
| 22 | Backup stored in Frankfurt (eu-central-1) | Policy, processors and transfers | Not checkable in code. Project id and region come from `CLAUDE.md` only. Check the Supabase dashboard before launch. | VAGUE |
| 23 | Only Vercel causes a transfer outside the EU | Policy, transfers | Supabase is a US company (Supabase Inc.) with an EU-hosted database. Support access from the US is a transfer. The policy says nothing about a Supabase DPA or SCCs. | MISSING |
| 24 | Two processors: Supabase and Vercel | Policy, processors | Matches `package.json`: Supabase is the only network SDK. No Expo push, updates or analytics. Google is absent; see row 4. | OK |
| 25 | Apple runs TestFlight, App Store and in-app purchases under its own policy | Policy, Apple | No Apple SDK beyond HealthKit. Consistent. | OK |
| 26 | No ads, no tracking SDKs, no analytics, no sale of data | Policy; Step1Privacy.tsx:13 | `package.json` dependencies: no analytics, ads or crash tools. No `console.*` logging. | OK |
| 27 | Shared Supabase project with another app | Policy, retention ("same login for another app") | `20261129120000_encrypted_backup.sql:10` and `delete_femmie_account` return `login_kept` on a foreign-key block | OK |

## 4. Consent, age, forgot password

| # | Claim | Stated in | Code | Verdict |
|---|-------|-----------|------|---------|
| 28 | Explicit consent (art. 9(2)(a)) is given when you turn on backup; withdraw by deleting backup | Policy, legal basis | Consent switch starts off every time (`useConsentSwitch.ts`); recorded with date and policy version `'2026-11-29'` (`lib/backupConsent.ts:8`). The record stays on the phone only (`backupConsent.ts:2-3`). We cannot show consent later. Bump the version string when the policy changes. | VAGUE |
| 29 | App is for people aged 16 and over | Policy, children | No age check in `components/` or `lib/`. | MISSING (set the App Store age rating; consider a checkbox) |
| 30 | If you forget your password we cannot reset it or open your backup | Policy, security; backupStatus.ts:280 | `backupAccount.ts` has no reset path (`changePassword` removed, D-015) | OK |
| 31 | Support (site, `legal.ts:243`): "forgot password ... if you still have your recovery code, you can open the backup with it" | Policy support page | `backupAccount.ts:392-399`: the code needs a signed-in session. Signing in needs the password. `backupStatus.ts:288` says that on a new phone the backup cannot be opened without the password. | WRONG |

## 5. Deletion and retention

| # | Claim | Stated in | Code | Verdict |
|---|-------|-----------|------|---------|
| 32 | Deleting in the app removes logs from phone and server | Policy, retention and support | `accountDeletion.ts:59-90` calls RPC `delete_femmie_account`, which deletes `logs` and `key_material` then the login (`20261129120000_encrypted_backup.sql:45-58`). `wipeDevice` (`:102`) clears stores, key and session. | OK |
| 33 | Login kept if another app uses it; "email us" to remove | Policy, retention | `migration:52-56` returns `login_kept`. App text (`backupStatus.ts:244-246`) explains it but gives no contact. The email then stays in `auth.users` with no end date. | VAGUE |
| 34 | Offline delete wipes the phone; backup stays until you delete it | privacyCopy.ts:110; backupStatus.ts:235 | `accountDeletion.ts:93-96`. Policy says "until you delete it in the app", with no limit for an abandoned backup. | VAGUE |
| 35 | Delete removes your data from our server | Policy, retention | Rows go at once. Supabase Pro keeps database backups for a set period (business plan risk 3 plans Pro at launch). Deleted rows can sit in those backups. | MISSING |
| 36 | Account deletion inside the app (App Store 5.1.1(v)) | Policy, rights | `PrivacyScreen.tsx` + `WipeConfirmSheet.tsx` -> `deleteAccountAndData` | OK |

## 6. Payments (upcoming)

| # | Claim | Stated in | Code | Verdict |
|---|-------|-----------|------|---------|
| 37 | "Paid plans are not available yet. Apple handles in-app purchases. We get no card data." | Policy, payments | True today: no billing dependency in `package.json`. D-017 (`docs/DECISIONS.md` on branch `docs/road-to-revenue`) adds StoreKit and Play Billing with a server receipt check. The server will then store purchase status linked to the account. | MISSING (once built) |

## Changes the policy needs for D-017

- Replace the payments paragraph. Say Apple and Google process payment and we get no card data.
- Add a "purchase status" line under what we store: the receipt or transaction id, product, plan, expiry and trial state, linked to the account. Name the table when it exists.
- Add the legal basis: contract (art. 6(1)(b)) to unlock paid features. Add retention: until the account is deleted. Check tax record rules with the lawyer.
- Add Google as a third party for Android.
- Decide whether purchase status is sent without an account. D-017 says backup checks the purchase on the server, so a purchase and an account are linked.
- Prices on the site differ from D-018. See `terms-draft.md`.

## Not checked here (website, not app code)

Policy statements about the website: no cookies, no forms, fonts served locally, Vercel IP logs, TestFlight link. They need a check in the `femmie-site` repo.

## Counts

37 rows after the 2026-12-11 doc pass: rows 4, 12 and 18 FIXED, row 11 fixed in app and terms and pending in the site policy, row 17 an open point (legacy caveat), row 31 pending in the site repo. Original count: OK 17, WRONG 4, MISSING 8, VAGUE 8.

## After D-052 ships: proposed rows (not true yet)

Written 2026-12-12 on branch `docs/spec-remove-legacy-signin`. The code still ships `legacySignIn`, so the rows above stay as they are. These texts replace them when three things are done (`specs/remove-legacy-signin.md`): (a) the removal build is merged, (b) the owner's read-only check shows no old account left, (c) the last TestFlight build with the link has expired. The build PR applies them and fills in the dates.

| # | Claim | Code after the removal | Proposed verdict |
|---|-------|------------------------|------------------|
| 11 | Password is turned into a login secret and key with Argon2id and "is not sent to us" | `backupAccount.ts`: every `signIn`, `signUp` and `setPassword` call passes `creds.loginSecret`; a source guard and a wire test over every exported flow pin it. No `legacySignIn`. | OK from (a) and (b) for the current version and every account. OK for every version in use from (c), dated. Site policy lines 69 and 207 are true as written: no change. Terms section 4 loses its exception sentence. |
| 12 | The server gets a sign-in code, "not the password itself" | `privacyCopy.ts` `SERVER_NEVER_SEES` without the "unless you chose" clause | OK from (a) and (b) |
| 17 | Supabase "cannot read your health data either" | Unchanged standing condition: holds if the password cannot be guessed offline (Argon2id 64 MiB, 10-character minimum). No account's wrapping key comes from a password the provider received. | OK from (b). The OPEN POINT closes. |
| 18 | The backup key leaves the phone only wrapped under the password, and under the recovery code if one exists | Unchanged code. The weaker case (a wrap under a password that was sent) no longer exists. | OK from (b) |
| 38 (new) | Builds before build 10 said "We never see your password or your data." on the sign-up screen | Commit `00875cf` `Step2Auth.tsx:168` showed it while `authService.ts:20,28` sent the typed password to Supabase Auth. Those builds uploaded no logs and no key (`syncToCloud` had no caller). The screen is gone since build 10. | WRONG in the past, for the password only. Test builds, 2026-11-24 to 2026-12-02. No text to fix. Tell the holder of the old account if it is not the owner. |

What stays open after D-052: row 19 (the provider records IP address and user agent per sign-in) and the standing condition of row 17. Neither depends on the old sign-in.

Proposed line for "Counts" once done: rows 11, 12, 17 and 18 OK without a legacy exception since <date of (b)>; no build with the old sign-in can run after <date of (c)>.
