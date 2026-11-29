# Spec: End-to-end encrypted cloud backup (slice 2)
_Status: spec - 2026-11-29_

## Goal
A user turns on backup in You → Settings, deletes the app, reinstalls, signs in, and her history is back. The server holds ciphertext only, and every sentence the app says about that is true with backup on and with backup off.

Terms used below:
- **Device key:** the existing DEK in the Keychain (`femmie_dek_v1`). It encrypts the local blobs. It never leaves the phone, wrapped or not.
- **Backup key (BK):** a new random 32-byte key that encrypts what is uploaded. It is the key that gets wrapped into `key_material`.
- **Login secret** and **KEK:** two keys derived on the phone from the password with Argon2id. The login secret is sent to Supabase Auth as the account password. The KEK wraps BK and stays on the phone.
- **Recovery code:** 24 characters shown once. It wraps a second copy of BK.

## Behavior and edge cases
The design follows from these cases, so they come first. Each has an id that the acceptance criteria cite.

- **E1 Offline.**
  - Turning on backup, signing in, resetting a password and deleting the account need a connection. Each fails with its own message and changes nothing on the phone or the server.
  - Logging works as before. Changed days wait in a pending count and upload on the next sync.
  - The Backup card shows "Waiting for a connection". There is no banner on Today.
- **E2 Supabase paused or unreachable** (free tier pauses after about 7 idle days; also any 5xx or a request that hangs).
  - Requests time out after 30 seconds.
  - The card shows "Backup is unavailable right now" and the last successful backup time.
  - The user stays signed in. auth-js drops the session when a token refresh gets a status it does not know as an outage (`@supabase/auth-js/src/lib/fetch.ts:75` lists 500-504 and 520-530 only), so the client maps every other 5xx to 503 before auth-js sees it.
  - The next foreground or "Back up now" retries. Nothing local is deleted or blocked.
- **E3 Wrong password at sign-in.** Supabase answers the same way for a wrong password and an unknown email. The app shows "That email and password don't match." No key is stored, nothing local changes, and the typed password is never sent in any form other than the derived login secret.
- **E4 Lost recovery code.**
  - Backup still on, on this phone: "New recovery code" makes a new one from the BK in the Keychain. The old code stops working.
  - Password also forgotten, phone still holds BK: the email reset re-wraps BK under the new password. No code needed.
  - Password forgotten and no phone holds BK: nobody can read the backup. The app says so and offers to replace it (E17).
- **E5 Killed mid-upload or mid-restore.**
  - Upload goes in chunks of 100 days. A day counts as backed up only after the server confirmed its chunk. After a kill, the next sync uploads the rest. Upserts are idempotent.
  - Restore merges page by page (500 rows). The pull cursor moves only after a full pull, so an interrupted restore repeats pages and ends in the same state.
- **E6 Killed mid-setup or mid-reset.**
  - After sign-up, before the key upload: the account exists with no `key_material` row. Signing in (or "Turn on backup" again with the same email and password) creates the key and shows a recovery code.
  - After the key upload, before BK reached the Keychain: signing in unwraps it with the password.
  - Recovery code shown but not confirmed: the code is never stored. The card shows "Recovery code not saved" with "Create recovery code".
  - After the password changed, before the re-wrap: sign-in works, the unwrap fails, and the app re-wraps from the Keychain BK or asks for the recovery code.
- **E7 Two phones edit the same day.**
  - The version with the newer `savedAt` (set by the phone at save time, stored inside the ciphertext) wins on both phones, whatever the upload order.
  - Every sync pulls before it pushes. A phone that finds the server holding an older version than its own uploads its version again.
  - Delete against edit follows the same rule: the newer of `savedAt` and the deletion time wins.
  - Equal timestamps: the server copy wins.
- **E8 Sign out.**
  - Local logs stay. BK is removed from the Keychain, sync state is cleared, the email is kept to prefill sign-in.
  - If days are pending, the confirm dialog says how many will not be in the backup.
  - Signing in later, to the same or another account, runs a full pull and merge. This phone's logs are then backed up to that account.
- **E9 Delete account.**
  - Signed in: the server goes first (existing rule). On success the phone is wiped, including BK and the backup store. On failure nothing is deleted anywhere.
  - Signed out with a known backup: the sheet says this only erases the phone and that she must sign in first to delete the backup.
  - Shared login: the project's `auth.users` is shared with another app whose tables reference it with `NO ACTION`. The function deletes the Femmie rows first, then tries the user row. If the other app's rows block it, the Femmie data is still gone, the login stays, and the app says so.
  - Another phone on the same account: when `key_material` is gone but the session is valid, backup turns off there with "Your backup was deleted from another device. The logs on this phone are untouched."
- **E10 Expired or revoked session.** Backup pauses with "Sign in again to keep backing up". Logs and BK stay on the phone. Signing in resumes with a full reconcile.
- **E11 Huge history** (10 years is 3,653 days).
  - The API returns at most 1,000 rows per request by default, so a single select would cut a long history short without an error. Pull uses keyset pages of 500, push uses chunks of 100.
  - The card shows progress ("1,200 of 3,653 days").
- **E12 Old-scheme account** (password was sent raw; one account exists, no `key_material`, no logs).
  - Phone still signed in: the card shows "Finish setting up backup". The password typed there is derived and set with `updateUser`. The raw password is not sent.
  - Signed out: the derived sign-in fails. The app never retries with the raw password by itself, because that would send every new-scheme user's typos to the server. After a failed attempt a link "Sign in the old way" appears. Tapping it sends the raw password once (as the old build always did), then replaces it with the derived login secret and creates the key.
  - "Forgot password?" also migrates the account without a raw password.
- **E13 Reinstall on the same phone.** iOS keeps Keychain items after an app is deleted. This is recalled from Expo's SecureStore docs and not re-checked here; step 3 of the device test shows which way the phone behaves. Without a guard, the reinstalled app would find the old session and keys, and the device test would pass without unwrapping anything. On the first launch of a fresh install the app removes the device key, BK and session from the Keychain.
- **E14 Onboarding seed on a restored phone.** Reinstalling forces onboarding, which saves a medium-flow log for the stated last period with a fresh `savedAt` (`App.tsx:140`). Under last-write-wins it would overwrite the real log for that day or add a false period start. The seed is marked `seeded`.
  - A seeded log loses to any server record for its day.
  - Seed rule: it runs once, when the first full pull after a sign-in has finished. A log is removed only if it is still `seeded`, the server has no record for its day, and the backup holds at least one log dated on or after it. The backup then already covers that stretch of time, so its history replaces the placeholder.
  - The rule never runs on later pulls or after an interrupted upload. A phone that turns on backup for a new account pulls an empty backup first, so its seed stays and is uploaded.
- **E15 Phone with its own logs signs in to a backup.** The two histories are merged per day (E7). Days only on the phone are uploaded. Its onboarding seed is kept when every log in the backup is older than the seed, and removed by the seed rule otherwise (E14). The sign-in screen says so. The device key does not change, so no local data is re-encrypted and there is no half-done state to recover from.
- **E16 Unreadable, tampered or swapped rows.** A row that fails authentication, fails to parse, or whose inner date does not hash to its row id is skipped and counted. It never crashes the sync, never changes local data, and the card shows the count.
- **E17 Forgot password.**
  - A reset needs access to the email (to get a session) and BK (from this phone's Keychain or the recovery code). The copy says both.
  - The reset runs in the app with a 6-digit emailed code, so the new password goes through Argon2id on the phone. No deep link.
  - No recovery code and no BK on the phone: "We can't unlock this backup". She can replace the backup with this phone's logs, or delete it and start over. "Not now" leaves the old backup untouched.
- **E18 Email problems.**
  - Email already has a backup: turning on backup with the right password signs in. With a different password: "This email already has a backup. Sign in instead."
  - If the project requires email confirmation, sign-up continues on "Check your email" with a 6-digit code.
- **E19 Wrong clock.** Last-write-wins uses phone clocks. A phone whose clock runs ahead wins conflicts it should lose. An unparseable timestamp counts as oldest. This is a documented limit.
- **E20 Encryption unavailable.** If libsodium or BK is missing, sync makes no request. The upload path has no plaintext fallback, in dev builds too.
- **E21 Abuse and quota.** Payload and id sizes are capped by check constraints. A full database or a rejected write shows as "unavailable" and loses nothing local.
- **E22 No server-side backups.** Supabase's free tier has no automatic database backups. The phone is the primary copy and the server is the backup. The app never tells the user the server copy is safe from loss.

## Interface
Entry point: You → Settings → **Backup** section (replaces "Account"). The flows open as a `backup` view inside `YouSheet`; Back returns to Settings. All copy below is exact. Mockups are made from this section before the screens are built.

### S1 Backup section in Settings
| State | Title | Body | Buttons |
|---|---|---|---|
| Off | Backup is off | Your logs are only on this phone. If you lose it or delete the app, they are gone. | "Turn on backup", "I already have a backup" |
| Signed out | Signed out of backup | Your backup for {email} is still on our server. This phone no longer adds to it. | "Sign in", "Turn on backup" |
| Signed in, no key on this phone | Finish setting up backup | You're signed in as {email}, but this phone isn't backing up yet. Enter your password to finish. | "Finish setup" |
| Syncing | Backing up… | {done} of {total} days | none |
| Up to date | Backup is on | Last backed up {when}. | "Back up now" |
| Pending | Backup is on | {n} days waiting to back up. Last backed up {when}. | "Back up now" |
| Offline | Waiting for a connection | Your logs are safe on this phone. Backup continues when you are back online. | "Try again" |
| Unavailable | Backup is unavailable right now | The backup service is not responding. Your logs are safe on this phone and will back up when it returns. Last backed up {when}. | "Try again" |
| Needs sign-in | Sign in again to keep backing up | You were signed out. Your logs are safe on this phone. | "Sign in" |
| Locked | Unlock your backup | This phone can't open your backup. Enter your recovery code. | "Enter recovery code" |

- `{when}`: "today at 21:34", "yesterday at 21:34", "on 26 Nov", or "Not backed up yet." in place of the whole sentence.
- Rows under the card while backup is on:
  - "Signed in as {email}"
  - Warning row, only if no code was confirmed: "Recovery code not saved" with button "Create recovery code"
  - Only if rows were skipped: "{n} entries in your backup couldn't be read and were skipped."
  - "New recovery code", "Change password", "Sign out"
- One-time notice after E9: "Your backup was deleted from another device. The logs on this phone are untouched."

### S2 Turn on backup
- Title: "Turn on backup"
- Intro: "Keep an encrypted copy of your daily logs so you can get them back on a new phone."
- Three lines:
  - "Your logs are encrypted on this phone before they are sent."
  - "We can't read your backup. Resetting your password by email does not unlock it."
  - "Apple Health data and app settings stay on this phone."
- Fields: "Email", "Password" (helper: "At least 10 characters. Your password never leaves this phone."), "Repeat password"
- Notice above the button: "If you forget your password, only your recovery code can unlock your backup. You get it on the next screen."
- Button: "Turn on backup". While working: "Securing your backup…"
- Link: "I already have a backup"
- Errors:
  - "Enter a valid email address."
  - "Use at least 10 characters."
  - "The passwords don't match."
  - "Your password can't be your email address."
  - "This email already has a backup. Sign in instead."
  - "You're offline. Connect to the internet and try again."
  - "Backup is unavailable right now. Nothing was changed. Try again later."
  - "Too many attempts. Wait a few minutes and try again."
  - "Something went wrong. Nothing was changed. Try again."
- "Finish setup" variant (S1 row 3): title "Finish setting up backup", email shown read-only, one field "Password" with helper "Use your backup password. If you never set one, choose one now (at least 10 characters).", button "Finish setup". Extra error: "That password doesn't match this backup."

### S3 Check your email (only when the project requires confirmation)
- Title: "Check your email"
- Body: "We sent a 6-digit code to {email}."
- Field: "6-digit code". Button: "Confirm". Link: "Send a new code"
- Hint: "No code after a few minutes? This email may already have a backup." with link "Sign in instead"
- Error: "That code isn't right or has expired."

### S4 Save your recovery code
- Title: "Save your recovery code"
- Body: "If you forget your password, this code is the only way to unlock your backup. We can't see it and we can't send it again."
- Code, monospace and selectable, in six groups: `K7QM-2XTP-9HVC-4RWD-B3NF-8YJS`
- Button: "Share or save…" (opens the iOS share sheet)
- Hint: "Write it down or keep it in your password manager. Don't keep it only on this phone."
- Checkbox row: "I've saved my recovery code"
- Button: "Done" (disabled until the box is ticked)

### S5 Restore your backup (sign in on a new phone)
- Title: "Restore your backup"
- Body: "Sign in to bring your logs back to this phone."
- Shown only if this phone already has logs: "Logs on this phone are kept. If both have the same day, the most recent version is used." If one of them is the onboarding seed, a second line: "The last-period date you entered during setup is replaced by your backup's history when the backup covers that time."
- Fields: "Email", "Password". Button: "Sign in". While working: "Unlocking your backup…", then "Restoring {done} of {total} days…"
- Link: "Forgot password?"
- Shown only after a failed attempt: "Made your account before backup existed?" with link "Sign in the old way"
- Errors: "That email and password don't match.", plus the offline, unavailable, too-many-attempts and generic lines from S2
- Success: title "Your logs are back", body "{n} days restored to this phone.", button "Done". With an empty backup: title "Backup is on", body "There was nothing to restore yet."

### S6 Reset your password (also opened by "Change password")
- Step 1
  - Title: "Reset your password"
  - Body: "We'll email you a 6-digit code. A new password alone does not unlock your backup. If you signed out of backup on this phone, or this is a new phone, you also need your recovery code."
  - Field: "Email". Button: "Email me a code"
  - After sending: "If {email} has a backup, a code is on its way. It can take a minute."
- Step 2
  - Fields: "6-digit code", "New password" (helper: "At least 10 characters."), "Repeat new password"
  - Button: "Set new password". While working: "Securing your backup…"
  - Errors: "That code isn't right or has expired.", plus the password errors from S2
- Result: back to Settings if this phone holds BK, otherwise S7.

### S7 Enter your recovery code
- Title: "Enter your recovery code"
- Body: "Type the 24-character code you saved when you turned on backup."
- Field, monospace, capitals, dashes added while typing. Placeholder: "XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
- Button: "Unlock backup"
- Error: "That code doesn't unlock this backup. Check for typos."
- Link: "I don't have my recovery code"

### S8 We can't unlock this backup
- Title: "We can't unlock this backup"
- Body: "Without your old password or your recovery code, nobody can read this backup. That includes us."
- This phone has logs: "The {n} days on this phone are safe. You can start a new backup from them." Button: "Replace backup with this phone's logs"
- This phone has no logs: "There are no logs on this phone. Starting over deletes the old backup." Button: "Delete old backup and start over"
- Link: "Not now" (signs out, leaves the old backup as it is)

### Dialogs (native `Alert`)
- Sign out, nothing pending: "Sign out of backup?" / "Your logs stay on this phone. They stop backing up until you sign in again." / "Cancel", "Sign out"
- Sign out, {n} pending: same title / "{n} days haven't been backed up yet. They stay on this phone but won't be in your backup." / "Cancel", "Sign out"
- New recovery code: "Create a new recovery code?" / "Your old code will stop working." / "Cancel", "Create"
- Replace backup: "Replace your backup?" / "The old backup will be deleted. This can't be undone." / "Cancel", "Replace"
- Delete, server unreachable (existing): "Nothing was deleted" / "We couldn't reach the server to delete your account. Check your connection and try again."
- Delete, login kept: "Your data is deleted" / "Your logs and your backup are gone from this phone and from our server. Your sign-in is shared with another app, so that login still exists."

### Privacy screen
Rendered from a pure `privacyCopy(state)` so tests can check every variant. `state` is `'none'` (no session and no known backup), `'on'` (backup enabled on this phone) or `'paused'` (a session or a known backup exists, but this phone is not backing up).
- "What Femmie stores": the four rows stay. "Encryption key" stays "Your personal data key, kept in the iOS Keychain on this phone. We never receive it." (true: the device key is never uploaded).
- New row there: "Backup key" / "Only if you turn on backup. A second key that locks your backup. It leaves this phone only after it is locked with your password and with your recovery code, so we can't use it."
- "Where it lives":
  - "On this phone, encrypted" / "Everything you log is stored on this phone, encrypted with your key."
  - `none`: "Backup: off" / "Nothing is uploaded. If you turn on backup in Settings, your logs are encrypted on this phone first and only the encrypted copy is sent."
  - `on`: "Backup: on" / "An encrypted copy of your daily logs is stored on our server. We can't read it. Apple Health data and app settings are not backed up."
  - `paused`: "Backup: not active on this phone" / "This phone is not backing up. An encrypted copy from earlier may still be on our server until you sign in and delete it."
  - Pill: "🔒 Encryption active" when `isEncryptionReady()` is true, else "⚠️ Encryption key not loaded". Today the pill reads `keyReady`, which nothing ever sets, so it is always wrong.
- New section "What our server can see":
  - `none`: "Nothing. Without backup, this phone sends our server nothing."
  - `on` and `paused`, three rows: "Your email address." / "Encrypted entries it can't read: how many, how big, and when your phone sent them." / "Never your password, your recovery code or your keys."
  - In every state: "If you lose both your password and your recovery code, nobody can recover your backup."
- "Legal access to your data": "If we receive a legal request (subpoena, court order): if you have never turned on backup, there is nothing on our servers to hand over. If you have, we could only hand over your email address and encrypted entries we can't read."
- "Delete your data": "You can remove everything: your cycle history, health logs and settings on this phone and, if backup is on, your backup. Deleting a backup needs a connection. Your account is deleted with it, unless another of our apps uses the same sign-in."

### Other copy
- `WipeConfirmSheet` body, from `wipeSheetBody(state)`:
  - Signed in: "This erases your cycle history, health data and settings from this phone, and deletes your backup from our server. There is no undo." It makes no promise about the account, because a shared login is kept (E9).
  - No backup: "This erases your cycle history, health data and settings from this phone. There is no undo."
  - Signed out with a known backup: "You're signed out, so this only erases this phone. To delete your backup too, sign in first. There is no undo."
- `Step1Privacy` third promise becomes "You can delete your data, on your phone and in your backup." ("everywhere, in one tap" is false while signed out or offline.)
- `ReconnectBanner` and `AuthState.isOffline` are removed. Backup state lives in Settings only.

## Data and API

### Keys and derivation
Why split derivation: the server needs something to check at login, and the phone needs a key the server never sees. Deriving both from one Argon2id pass gives one password to remember while the server only learns the login half. Bitwarden derives its login hash and its vault key from one master password in the same way.

```
email'      = email.trim().toLowerCase()
salt        = BLAKE2b-16("femmie-kdf-salt-v2:" + email')            crypto_generichash
master      = Argon2id(password.normalize('NFC'), salt,             crypto_pwhash, 32 bytes
                       opslimit 3, memlimit 67108864)
loginSecret = base64url(KDF(master, id 1, ctx "fem-auth"))          crypto_kdf_derive_from_key, 43 chars
KEK         = KDF(master, id 2, ctx "fem-wrap")
wrapped_dek          = base64(nonce || secretbox(BK, nonce, KEK))
recoveryKey          = BLAKE2b-32("femmie-recovery-v1:" || codeBytes)
recovery_wrapped_dek = base64(nonce || secretbox(BK, nonce, recoveryKey))
key_id               = base64url(BLAKE2b-16("femmie-key-id-v1", key = BK))
```
- **Argon2id parameters:** explicit numbers, opslimit 3 and memlimit 64 MiB. react-native-libsodium exports only the INTERACTIVE constants (`lib.native.ts:227-230`) and passes numeric limits straight to `crypto_pwhash` (`cpp/react-native-libsodium.cpp:1169`), so explicit numbers work. MODERATE's 256 MiB risks an out-of-memory kill on older phones. Measured 112 ms in the WASM build on a Mac.
- **Salt from the email:** the phone needs the salt before it can log in, and `key_material` is behind RLS. Bitwarden does the same. Consequence: changing the email is not supported.
- **Parameters are versioned constants** (`KDF_VERSION = 2`; version 1 is the old raw-password scheme). They are also written to `kdf_params` for the record.
- **Login secret length:** 43 characters, under bcrypt's 72-byte limit in Supabase Auth.
- **Recovery code:** 15 random bytes (120 bits), Crockford base32, 24 characters in six groups. High entropy, so one hash is enough. Input accepts lower case, spaces and dashes, and reads O as 0 and I or L as 1.
- **Known-answer vector** (computed with libsodium-wrappers-sumo 0.8.4, pinned in a test): email `" Test@Example.com "`, password `correct horse battery staple` gives salt `hdU-QuwyInc5r8Q7P6hbUA`, login secret `KW78YpD2hbUA_dzlhmc5yeI8Z31mL-Mju82Ez6RHlxA`, KEK `I0ebhJ_oL0ZvXpN0-qmscD1_VyKLF3wS64faBZ-5SPE`. Code bytes `00..0e` give `000G-40R4-0M30-E209-185G-R38E`. BK of 32 bytes `0x07`: row id for `2026-11-03` is `TI9e3VdrXgrLyT6jUGGO_A`, key id `ar5TwNLwhzt5UkmaUIdXPg`.
- **BK on the phone:** Keychain item `femmie_backup_key_v1`, `WHEN_UNLOCKED_THIS_DEVICE_ONLY`, so sync runs without the password.
- **Why a separate backup key instead of wrapping the device key:** `unwrapDekWithPassphrase` (`encryption.ts:204-207`) replaces the device key on sign-in. A new phone already has `femmie-logs` and `femmie-health` blobs under its own key after onboarding, and they would become unreadable. A second key removes that problem instead of managing it.

### Schema: one additive migration
`supabase/migrations/20261129120000_encrypted_backup.sql`. Nothing is dropped, renamed or retyped. RLS stays on both tables with the existing `auth.uid() = user_id` policies.
- `logs`:
  - `alter column date drop not null`. The date moves inside the ciphertext. This relaxes a constraint and old clients keep working.
  - `id` is now `base64url(BLAKE2b-16(date, key = KDF(BK, id 1, ctx "fem-rows")))`, so the server cannot read the day from it.
  - `before insert or update` trigger sets `updated_at = now()`. Today the column only has a default (`schema.sql:12`), so an upsert would not move it and an incremental pull would miss changes.
  - Index `(user_id, updated_at)`.
  - Checks: `char_length(id) <= 64`, `octet_length(payload) <= 16384`.
- `key_material`: add `recovery_wrapped_dek text`, `key_id text`, the same `updated_at` trigger.
- `delete_femmie_account() returns text` (`security definer`, `search_path = ''`, `authenticated` only):
  - deletes the caller's `logs` and `key_material` rows;
  - then deletes `auth.users` inside a sub-block that catches `foreign_key_violation`;
  - returns `'deleted'` or `'login_kept'`.
  - It never touches `public.activities` or `public.sessions`.
- `delete_my_account()` (void, called by the current TestFlight build) is re-pointed to call the new function, so old builds get the same behaviour.
- `keepalive() returns timestamptz`, granted to `anon`, for the scheduled ping.
- `schema.sql` is updated to describe the end state.

### What is uploaded
- One row per day: `{ user_id, id, payload }`.
- `payload` is a JSON `EncryptedPayload` (secretbox under BK).
- The plaintext is `{"v":1,"date":"YYYY-MM-DD","savedAt":ISO,"log":DailyLog|null}`, padded with spaces to a multiple of 512 bytes so the length does not show how much was logged.
- `log: null` is a tombstone and `savedAt` is then the deletion time.
- Backed up: daily logs and tombstones. Not backed up: Apple Health data, reminder and home settings, cycle length preference (re-entered in onboarding).
- The server can see: email address, user id, opaque row ids, row count, padded size, server timestamps, and auth metadata (IP address, sign-in times).

### Sync (`services/backupSync.ts`, pure rules in `lib/backupMerge.ts`)
- **Triggers:** after setup or sign-in, app comes to the foreground, 3 seconds after a log changes, "Back up now". No background tasks.
- **One run at a time.** A second call joins the run in flight.
- **Steps:**
  1. Stop unless backup is enabled, a session exists, libsodium is loaded and BK is in memory or the Keychain.
  2. Pull. `select id,payload,updated_at` ordered by `id`, `id > lastId`, limit 500, and after the first full pull also `updated_at >= cursor - 5 minutes`.
  3. Decrypt and validate each row (E16), then merge into `logStore` in one synchronous read-merge-set. If `restorePending` is set and the full pull has finished, apply the seed rule once and clear the flag.
  4. Push. `selectDirty` gives every day whose local `savedAt` differs from `synced[date]`, newest first. Encrypt, upsert in chunks of 100 on `(user_id, id)`, and record `synced[date]` after each confirmed chunk.
  5. Set the cursor to the largest `updated_at` seen. Set `lastBackupAt` only if nothing is pending.
- **Merge rule per day:**
  - no local version: take the server record;
  - local log is `seeded`: take the server record;
  - otherwise the newer timestamp wins and a tie goes to the server.
  - In every case `synced[date]` becomes the server record's `savedAt`. A local winner therefore differs from `synced` and is pushed.
- **Seed rule** (`applySeedRule`, E14): `restorePending` is set whenever backup becomes enabled on this phone. When the first full pull after that has finished, remove, without a tombstone, each local log that is `seeded`, has no `synced` entry, and is dated on or before the newest log the pull returned. Then clear `restorePending`. An interrupted pull leaves the flag set and starts over.
- **Sign-in and "Replace backup"** clear `synced` and the cursor, which forces a full reconcile.

### Local state
- `logStore` v2:
  - adds `tombstones: Record<date, deletedAtISO>`, kept out of `logs` because `App.tsx:56` reads `Object.values(logs)`;
  - adds `deleteLog(date)` and `applyBackupMerge({ logs, tombstones })`;
  - `saveLog` clears the day's tombstone;
  - `DailyLog` gains optional `seeded?: true`, set only by the onboarding seed.
- New `backupStore` (`femmie-backup`, through `encryptedStorage` because it holds the email and dates):
  - persisted: `enabled`, `email`, `recoveryConfirmed`, `restorePending`, `lastBackupAt`, `cursor`, `synced`;
  - runtime only: `status`, `progress`, `unreadable`.
- `encryptionStore` is deleted. `keyMaterial` is never set and `keyReady` has no caller. Its AsyncStorage key `femmie-encryption` is purged in the v2 migration.
- `wrapDekWithPassphrase`, `unwrapDekWithPassphrase` and `RecoveryKeyMaterial` are deleted and replaced by `services/backupCrypto.ts`.
- **Fresh-install check** (`services/freshInstall.ts`), awaited by `initLocalDEK` and by the Supabase storage adapter before either reads the Keychain:
  - If AsyncStorage has no `femmie-installed` marker and no key starting with `femmie-`, delete `femmie_dek_v1`, `femmie_backup_key_v1` and the Supabase session item, then set the marker.
  - If any `femmie-` key exists (an upgrade), only set the marker.
  - If AsyncStorage throws, do nothing.

### Supabase client and auth
- `createClient` gets an explicit `auth.storageKey` (same value supabase-js computes today, so the existing session survives) and `global.fetch = outageSafeFetch`. That wrapper adds the 30-second timeout and the 5xx → 503 mapping from E2.
- `authService`: `signUp` and `signIn` receive the login secret. New thin wrappers for `verifyOtp` (types `signup` and `recovery`), `resend`, `resetPasswordForEmail`, `updateUser({ password })`.
- `AuthContext` keeps session state only. `register`, `login`, `logout` and `isOffline` go.
- Only these files may import `services/supabase`: `authService`, `backupAccount`, `backupSync`, `accountDeletion`, `AuthContext`.
- **Errors** are mapped by a pure `classifyBackupError` to: `offline`, `unavailable`, `rateLimited`, `wrongPassword`, `emailTaken`, `emailNotConfirmed`, `badCode`, `needsSignIn`, `unknown`.
- Offline is inferred from failed requests. NetInfo is not installed and is not added.

### Free tier and operations
- **Pause:** a free project pauses after about 7 days without activity. A paused project keeps its data, and the owner restores it from the dashboard. Supabase's docs describe a 90-day restore window. That number was not re-checked against the live docs while writing this, so confirm it in the dashboard.
- **Keep-alive at $0:** `.github/workflows/supabase-keepalive.yml` in the repo root. Monday and Thursday it calls `rpc/keepalive`, a real database query, with the publishable key. A failed run emails the repo owner, which doubles as a free outage alarm. GitHub turns off scheduled workflows in public repos after 60 days without repo activity and emails first.
- **Database backups:** the free tier has none (daily backups and point-in-time recovery are paid). This is also from memory of the docs; confirm under Database → Backups. If the project is lost, every phone still holds its own logs, and "Replace backup" re-uploads them.
- **Capacity:** about 1 to 2 KB per logged day, so 10 years is roughly 7 MB per user against a 500 MB database shared with the other app.
- **Email:** Supabase's built-in SMTP has a low hourly limit and may deliver only to project team addresses. Password reset for anyone else needs custom SMTP (Resend free tier, which needs a domain you own).

## Out of scope
- A "delete this day" button. The store action and the wire format exist; no screen calls `deleteLog` yet.
- A "Restore from backup" link inside onboarding. Restore starts in Settings; the seed rule (E14) covers the detour.
- Backing up Apple Health data, settings or the cycle length preference.
- Changing the email address. Sign in with Apple (no password, so no KEK); `signInWithApple` and `loginWithApple` stay as they are.
- Background sync, realtime sync, a conflict screen, more than one account per phone.
- Rotating BK, and protection against a server that replays an old version of a row.
- Wiping only the phone while the server is unreachable (see open questions).
- Dropping, altering or deleting from the other app's tables.
- Password reset by email (S3, S6 and the 6-digit code wrappers). The project has no mail domain or SMTP. Password reset without the old password needs email: the recovery code restores data on this phone and lets you start a new backup (S8). It only works while a session exists, because `key_material` sits behind RLS. A signed-in "Change password" needs the current password. Confirm-email sign-up is also unsupported: `enableBackup` throws `emailNotConfirmed` if the project ever requires it.
- A scheduled database dump. Android backup rules for the Keystore.
- Compare-and-set on upload. Pushes are blind upserts: two phones that edit the same day within one sync interval resolve by the newer `savedAt`, and a lost update is possible in a narrow window. Accepted for now.

## Acceptance criteria (these become tests)
Crypto and keys
- [ ] `deriveCredentials(" Test@Example.com ", "correct horse battery staple")` returns the pinned login secret and KEK; the login secret is 43 characters; the KEK bytes never equal the login secret bytes. [E3]
- [ ] `services/backupCrypto.ts` and `encryption.ts` contain no `OPSLIMIT_MODERATE`, `MEMLIMIT_MODERATE`, `wrapDekWithPassphrase` or `unwrapDekWithPassphrase`.
- [ ] A BK wrapped with the KEK unwraps with the same password, returns null with another password, and returns null after one flipped byte. The same holds for the recovery wrap. [E3, E4]
- [ ] `encodeRecoveryCode(bytes 00..0e)` is `000G-40R4-0M30-E209-185G-R38E`; `decodeRecoveryCode` round-trips it in lower case, without dashes, and with O, I, L typed for 0, 1, 1; a 23-character input returns null. [E4]
- [ ] `encryptRecord` throws when libsodium is unavailable, with `allowPlaintextFallback` true and false, and never returns a `PLAINTEXT_FALLBACK` nonce. [E20]
- [ ] Row id for `2026-11-03` under the test BK is `TI9e3VdrXgrLyT6jUGGO_A`, and differs for another date and for another BK.

Plaintext never leaves
- [ ] During turn on, sign in, reset and finish-setup, no argument passed to any `supabase.auth.*` call contains the typed password. `legacySignIn` is the only function that passes it, and no other function calls `legacySignIn`. [E3, E12]
- [ ] Every row passed to `from('logs').upsert` has exactly the keys `user_id`, `id`, `payload`; the serialized request contains none of: the log's date, a `categoryId`, a flow or mood value, `savedAt`; the padded plaintext length is a multiple of 512. [E20]
- [ ] With BK missing or libsodium missing, `syncNow()` makes no call on the Supabase mock. [E20]
- [ ] `femmie-backup` in AsyncStorage is an `EncryptedPayload` with no readable email or date.
- [ ] Source-text guards: only the five listed files import `services/supabase`; `fetch(` appears in `src/` only in `services/supabase.ts`; no `backup*.ts` file contains `console.`.

Sync
- [ ] Two simulated phones edit the same day at 10:00 and 11:00. After both sync twice, in either upload order, both hold the 11:00 version and so does the server. [E7]
- [ ] A tombstone at 12:00 removes a log saved at 11:00 on the other phone; a log saved at 13:00 survives it and clears the tombstone; equal timestamps keep the server copy. [E7]
- [ ] `Object.values(useLogStore.getState().logs)` never contains a tombstone. [E7]
- [ ] An upsert that fails on chunk 2 of 3 leaves `synced` holding only chunk 1's days. The next `syncNow()` uploads only the other days, and local logs are unchanged in between. [E5]
- [ ] A restore interrupted after page 1 and run again ends with the same logs as an uninterrupted restore. [E5]
- [ ] A fake server that returns at most 1,000 rows per request holds 4,000 days: the restore returns all 4,000, no select asks for more than 500 rows, no upsert carries more than 100. [E11]
- [ ] A row with a flipped ciphertext byte, a row with invalid JSON, and a row whose payload was copied from another day are skipped; `unreadable` is 3; the other rows merge. [E16]
- [ ] Two concurrent `syncNow()` calls produce one pull. Every run pulls before it pushes.
- [ ] `mergeRemote` treats an unparseable `savedAt` as oldest. [E19]
- [ ] A local `seeded` log for a day the server also has is replaced by the server's record. [E14]
- [ ] When the first full pull after a sign-in finishes, a `seeded` log whose day the server lacks is removed, with no tombstone, if the backup holds a log dated on or after it. It is kept and pushed if every backup log is dated before it, or the backup is empty. [E14, E15]
- [ ] The seed rule runs once per sign-in: `restorePending` is false after that pull, and a later pull that returns logs removes nothing. A pull interrupted before its last page leaves `restorePending` true and removes nothing. [E14]
- [ ] A phone with 150 local days whose oldest day is the seed turns on backup for a new account, the first chunk of 100 lands, and the run fails. After the next two syncs the seed is still on the phone and its row is on the server. [E5, E14]
- [ ] A log saved through `DailyFlow` has no `seeded` flag. [E14]
- [ ] Signing in on a phone with local logs: the device key in the Keychain is byte-identical before and after, local-only days are uploaded, and `femmie-logs` still decrypts. [E15]

States and errors
- [ ] `classifyBackupError`: a `TypeError('Network request failed')` and an abort give `offline`; status 500, 503 and 540 give `unavailable`; 429 gives `rateLimited`; `invalid_credentials` gives `wrongPassword`; 401 and `refresh_token_not_found` give `needsSignIn`; anything else, such as a 400 from a check constraint, gives `unknown`, which the card shows with the unavailable copy. [E1, E2, E3, E10, E21]
- [ ] `outageSafeFetch` turns a 540 response into 503, leaves 401 and 200 alone, and rejects after 30 seconds. [E2]
- [ ] When sync fails as `offline` or `unavailable`: status is set, `lastBackupAt` and `synced` are unchanged, logs are unchanged, and the next `syncNow()` on a working mock succeeds. [E1, E2]
- [ ] `backupCardCopy` returns the S1 strings for every state; the offline and unavailable bodies contain "safe on this phone". [E1, E2]
- [ ] `backupCardCopy` for the signed-out state contains "still on our server" and does not contain "only on this phone". For the finish-setup state it does not contain "nothing is backed up". [E6, E8]
- [ ] Sign-in with a wrong password throws `wrongPassword`, stores no Keychain item and leaves `backupStore.enabled` false. [E3]
- [ ] A `SIGNED_OUT` event that the user did not start sets `needsSignIn`, keeps BK in the Keychain and keeps logs. [E10]
- [ ] `signOutOfBackup()` removes BK, clears `synced` and the cursor, keeps `email` and all logs, and returns the pending count. [E8]

Setup, recovery and migration
- [ ] Sign-up succeeds and the `key_material` insert fails: calling `enableBackup` again with the same input ends with one `key_material` row and a recovery code. [E6]
- [ ] Setup on phone A, then `signInToBackup` on phone B (separate Keychain mock) yields the same BK bytes, and B decrypts A's rows. [gate]
- [ ] `createRecoveryCode()` returns a new code; the old code no longer unwraps `recovery_wrapped_dek`; `recoveryConfirmed` is false until S4 is confirmed. [E4, E6]
- [ ] Password reset on a phone holding BK re-wraps without asking for a code. Without BK it returns `needsRecoveryCode`; the right code restores BK and re-wraps under the new KEK; a wrong code changes nothing. [E4, E17]
- [ ] Sign-in where the row is still wrapped under an older KEK re-wraps from a Keychain BK with a matching `key_id`, else returns `needsRecoveryCode`. [E6]
- [ ] `replaceBackup` deletes the account's `logs` rows before it writes new key material, and the next sync uploads every local day. [E17]
- [ ] `enableBackup` with an email that already has a backup: the right password signs in and restores; another password throws `emailTaken`. [E18]
- [ ] Sign-up that returns no session yields `confirmEmail`; `confirmEmail` with the code continues to key creation. [E18]
- [ ] `signInToBackup` never calls `signInWithPassword` with the typed password. `legacySignIn` calls it once, then `updateUser({ password: loginSecret })`, then creates key material. `finishSetup` on a session without a row calls `updateUser` and never `signInWithPassword`. [E12]
- [ ] Fresh-install check: empty AsyncStorage with Keychain items deletes all three and sets the marker; a `femmie-logs` key with no marker deletes nothing and sets the marker; an AsyncStorage error deletes nothing; with the marker set, `deleteItemAsync` is never called. [E13]

Deletion
- [ ] `deleteAccountAndData(true)` calls `delete_femmie_account` first; on an RPC error nothing local is touched; on `'deleted'` or `'login_kept'` the wipe removes logs, tombstones, health, backup store, device key and BK; `'login_kept'` is reported to the caller, which shows the "Your data is deleted" dialog. [E9]
- [ ] `key_material` missing with a valid session while enabled: backup turns off, logs stay, the notice is set. [E9]
- [ ] `wipeSheetBody` returns the three strings for the three states. The signed-in string does not contain "account". [E9]

Honest copy
- [ ] `privacyCopy('on')` and `privacyCopy('paused')` contain neither "Nothing is uploaded" nor "only on this phone". `privacyCopy('none')` and `privacyCopy('paused')` do not contain "Backup: on" or "is stored on our server". In every state the only "nothing on our servers" follows "never turned on backup, there is", and the text contains "nobody can recover your backup" and "unless another of our apps uses the same sign-in".
- [ ] `PrivacyScreen.tsx`, `SettingsScreen.tsx` and `components/Backup/*` contain none of: "coming soon", "transparency report", "secure enclave", "SQLite", "Cloud backup", "we can reset", "can't reset your password", "everywhere, in one tap", "at any time". The same list holds for every string exported by `lib/backupStatus.ts` and `lib/privacyCopy.ts`.
- [ ] S2 copy contains "only your recovery code can unlock your backup" and "does not unlock it"; S6 copy contains "does not unlock your backup"; S8 copy contains "your old password". [E17]
- [ ] No string exported by `lib/backupStatus.ts` or `lib/privacyCopy.ts` contains "never lose", "can't be lost" or "always available". [E22]
- [ ] `encryptRecord` for a log with 40 entries returns a payload under 16,384 bytes and an id under 64 characters. [E21]
- [ ] `localFirst.test.ts` still fails if anything imports `services/cloudSync`, `services/sqlite`, `Step2Auth` or `expo-sqlite`.
- [ ] The Privacy pill reads `isEncryptionReady()`, and `encryptionStore` no longer exists.
- [ ] `logStore` v1 → v2 adds empty `tombstones`, keeps every log, and removes `femmie-encryption`.

Gate
- [ ] `tsc --noEmit` clean, full jest green, `npx expo export -p ios` bundles.
- [ ] Device test below passes. [gate, E13, E14]

## Verification
- `cd femmie && npx tsc --noEmit && npx jest`
- `npx expo export -p ios --output-dir .export-check`, then delete the folder.
- SQL, run by hand in the Supabase SQL editor after the migration:
  - `select conrelid::regclass, conname, confdeltype, condeferrable from pg_constraint where confrelid = 'auth.users'::regclass and contype = 'f';` The other app's two constraints must show `confdeltype = 'a'` and `condeferrable = false`. A deferred constraint would fail at commit, where the function cannot catch it.
  - As a second test user: `select count(*) from logs` and `from key_material` return only that user's rows.
  - As the developer account (which has rows in the other app): `select delete_femmie_account();` returns `login_kept` and the other app's row counts are unchanged.
  - As a test user: inserting a `logs` row with a 17,000-byte `payload` is rejected. [E21]
- Dashboard → Database → Backups: note what the free tier offers, and correct the "Free tier and operations" section if it differs. [E22]
- Device test on TestFlight (the gate):
  1. Fresh install. Onboard, log today, turn on backup, save the recovery code.
  2. Settings shows "Backup is on" and a time. In the dashboard, `logs` has two rows (today and the onboarding seed), `date` is empty, and `id` and `payload` are unreadable.
  3. Delete the app. Reinstall. Settings must show "Backup is off". If it shows a signed-in state, E13 failed.
  4. Go through onboarding with a different last-period date. Settings → "I already have a backup" → sign in.
  5. Today's log and the original period start are back, the false seed from step 4 is gone, and the cycle ring matches step 1.
  6. Repeat step 4 with a wrong password: "That email and password don't match."
- Outage drill:
  - Airplane mode: log a day, see "Waiting for a connection". Turn it off and see the day upload.
  - Pause the project in the dashboard and wait over an hour so the access token expires. Open the app: "Backup is unavailable right now" and still signed in. Restore the project: backup resumes without signing in.
- Reset drill: "Forgot password?", emailed code, new password, recovery code, logs restored. Needs the SMTP action below.

## Actions only the project owner can take
1. Approve one dev dependency: `libsodium-wrappers-sumo`. The `libsodium-wrappers` build that tests use today has no `crypto_pwhash`. The sumo build is already installed as a dependency of react-native-libsodium.
2. Run the migration in the Supabase SQL editor. The build pipeline does not run migrations.
3. Supabase Auth settings:
   - put `{{ .Token }}` in the "Reset password" and "Confirm signup" email templates so they carry a 6-digit code;
   - keep "Secure password change" off, or `updateUser` will ask for re-authentication;
   - decide "Confirm email" (open question 2).
4. Custom SMTP through Resend, with a verified domain, before anyone other than the developer uses backup.
5. Add repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the keep-alive workflow.
6. Check Project Settings → API → "Max rows" is 500 or more.
7. Approve mockups of S1 to S8 before the screens are built.

## Open questions
1. **Separate backup key.** The decision said the KEK wraps the DEK. This spec wraps a dedicated backup key and leaves the device key alone, for the reason under "Keys and derivation". The alternative keeps one key and needs a two-slot Keychain swap that re-encrypts local blobs and must survive a kill halfway. Confirm, or ask for the one-key version.
2. **Confirm email on or off?** Off: no email needed to start, but a mistyped address makes password reset impossible, and sign-up reveals whether an address has an account. On: both fixed, but SMTP must work first. The code handles both.
3. **Row ids and dates.** The spec hides the day from the server (opaque id, date inside the ciphertext, `date` column left null). The server still sees upload times. Simpler alternative: keep the plaintext `date` column and say so on the Privacy screen.
4. **Delete-day UI.** Tombstones exist in the data layer only. Should this slice add a "Delete this day" action, and where?
5. **Phone-only wipe during an outage.** Today a signed-in user cannot erase her phone while the server is unreachable. Add "Delete from this phone only" to that dialog?
6. **Other app's rows.** May account deletion also delete the user's rows in `activities` and `sessions`? This spec says no and keeps the login.
7. **Restore link in onboarding.** A "Restore from backup" link on the first onboarding screen would let a returning user skip the two questions. Onboarding would still need no account.
8. **Resend needs a domain.** Is there one to verify?
9. **Sign in with Apple code.** Remove `signInWithApple`, `loginWithApple` and `expo-apple-authentication`, or keep them for later?

## Implementation plan
Complexity: hard (key handling, auth, sync, schema, about 40 files). Risk: standard. Three phases; each ends with `tsc` and jest green. Phase A alone reaches the device gate.

### Phase 0: before code
- Mockups of S1 to S8 from the Interface section, approved by the owner.
- Owner actions 1 to 3.

### Phase A: keys, sync, turn on, restore
1. **`package.json`**: add devDependency `libsodium-wrappers-sumo` `^0.8.4`.
2. **`supabase/migrations/20261129120000_encrypted_backup.sql`** (new) and **`supabase/schema.sql`** (end state):
   ```sql
   alter table public.logs alter column date drop not null;
   alter table public.logs add constraint logs_id_len check (char_length(id) <= 64);
   alter table public.logs add constraint logs_payload_len check (octet_length(payload) <= 16384);
   create index if not exists logs_user_updated_idx on public.logs (user_id, updated_at);
   alter table public.key_material add column if not exists recovery_wrapped_dek text;
   alter table public.key_material add column if not exists key_id text;

   create or replace function public.touch_updated_at() returns trigger
   language plpgsql set search_path = '' as $$
   begin new.updated_at := now(); return new; end; $$;
   create trigger logs_touch_updated_at before insert or update on public.logs
     for each row execute function public.touch_updated_at();
   create trigger key_material_touch_updated_at before insert or update on public.key_material
     for each row execute function public.touch_updated_at();

   create or replace function public.delete_femmie_account() returns text
   language plpgsql security definer set search_path = '' as $$
   declare uid uuid := auth.uid();
   begin
     if uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
     delete from public.logs where user_id = uid;
     delete from public.key_material where user_id = uid;
     begin
       delete from auth.users where id = uid;
     exception when foreign_key_violation then
       return 'login_kept';
     end;
     return 'deleted';
   end; $$;
   revoke all on function public.delete_femmie_account() from public, anon;
   grant execute on function public.delete_femmie_account() to authenticated;

   create or replace function public.delete_my_account() returns void
   language plpgsql security definer set search_path = '' as $$
   begin perform public.delete_femmie_account(); end; $$;

   create or replace function public.keepalive() returns timestamptz
   language sql stable set search_path = '' as $$ select now() $$;
   grant execute on function public.keepalive() to anon, authenticated;
   ```
3. **`src/types/backup.ts`** (new): `BackupRecord { date; savedAt; log: DailyLog | null }`, `BackupKeyMaterial`, `BackupStatus`, `BackupErrorKind`, `BackupFlowResult = { kind: 'ready'; recoveryCode?: string } | { kind: 'confirmEmail' } | { kind: 'needsRecoveryCode' }`. **`src/types/logging.ts`**: `seeded?: true` on `DailyLog`. **`src/types/auth.ts`**: remove `isOffline` and `RecoveryKeyMaterial`.
4. **Pure modules in `src/lib/`** (no react-native, expo or libsodium imports):
   - `backupInput.ts`: `normalizeEmail`, `validateBackupCredentials({ email, password, repeat })` returning an S2 error key or null.
   - `recoveryCode.ts`: `RECOVERY_CODE_BYTES = 15`, `encodeRecoveryCode`, `decodeRecoveryCode`.
   - `backupMerge.ts`: `PAD_BLOCK = 512`, `PUSH_CHUNK = 100`, `PULL_PAGE = 500`, `buildEnvelope`, `parseEnvelope`, `mergeRemote(local, remote, synced)`, `applySeedRule(local, synced, newestServerLogDate)`, `selectDirty(local, synced)`, `chunk`.
   - `backupStatus.ts`: `classifyBackupError`, `backupCardCopy`, `formatLastBackup`, and the S2 to S8 strings as constants.
   - `privacyCopy.ts`: `privacyCopy(state: 'none' | 'on' | 'paused')`, `wipeSheetBody({ signedIn, backupKnown })`.
5. **`src/services/freshInstall.ts`** (new): `ensureFreshInstallChecked(): Promise<void>`, memoized; exports the three Keychain names. No import of `encryption` or `supabase`.
6. **`src/services/backupCrypto.ts`** (new, uses the same lazy `getSodium()` as `encryption.ts`): `KDF_VERSION`, `KDF_OPSLIMIT`, `KDF_MEMLIMIT`, `deriveCredentials`, `generateBackupKey`, `wrapKey`, `unwrapKey`, `recoveryKeyFromCode`, `keyId`, `rowId`, `encryptRecord`, `decryptRow`, `loadBackupKey`, `storeBackupKey`, `forgetBackupKey`. Derived keys are zeroed after use. No fallback path.
7. **`src/services/encryption.ts`**: delete the two wrap functions; `_initLocalDEKOnce` awaits `ensureFreshInstallChecked()` before reading the Keychain; `wipeLocal` also calls `forgetBackupKey`; fix the header comment (no KMS).
8. **`src/services/supabase.ts`**: export `AUTH_STORAGE_KEY` and `outageSafeFetch`; pass `auth.storageKey` and `global.fetch`; the adapter's `getItem` awaits `ensureFreshInstallChecked()`.
9. **`src/services/authService.ts`**: parameter renamed to `secret` on `signUp` and `signIn`; `signUp` returns `AuthSession | null`; add `verifyEmailCode`, `resendSignupCode`, `requestPasswordReset`, `setPassword`; `signOut` uses `{ scope: 'local' }`.
10. **`src/store/logStore.ts`**: version 2 as described; add `'femmie-encryption'` to `LEGACY_STORE_KEYS` and purge when `version < 2`. **`src/store/backupStore.ts`** (new). **`src/store/encryptionStore.ts`** and its test: delete.
11. **`src/services/backupAccount.ts`** (new): `enableBackup`, `confirmEmail`, `signInToBackup`, `finishSetup`, `signOutOfBackup`, `startBackupWatch`, and the internal `ensureKeyMaterial(uid, kek)`:
    - row exists and unwraps: store BK, ready;
    - row exists and does not unwrap: re-wrap from a Keychain BK with matching `key_id`, else `needsRecoveryCode`;
    - row missing: new BK and code, `insert` (on a unique violation, read the row again), store BK, ready with the code.
12. **`src/services/backupSync.ts`** (new): `syncNow(reason)`, `startAutoBackup()` (AppState and `useLogStore.subscribe`, 3-second debounce).
13. **`src/context/AuthContext.tsx`**: session state only. **`App.tsx`**: remove `ReconnectBanner` and `isOffline`; `seeded: true` on the onboarding log; start `startBackupWatch` and `startAutoBackup` in `MainApp`. **`src/components/Onboarding/ReconnectBanner.tsx`**: delete, and its export.
14. **`src/components/Backup/`** (new): `BackupSection` (S1), `BackupFlow` (step host), `EnableBackupStep` (S2 and the finish variant), `ConfirmEmailStep` (S3), `RecoveryCodeStep` (S4, `Share` from react-native, selectable text, no clipboard dependency), `SignInStep` (S5), `index.ts`. Inputs use `textContentType` `username`, `newPassword` and `password` so iOS Passwords can save them. Colours from `theme/colors.ts`. **`SettingsScreen.tsx`**: Backup section replaces Account and the log-out block. **`YouSheet.tsx`**: add the `backup` view; Back from it goes to `settings`.
15. **`src/components/PrivacyScreen/PrivacyScreen.tsx`**, **`WipeConfirmSheet.tsx`**, **`Onboarding/Step1Privacy.tsx`**: copy from `privacyCopy` and `wipeSheetBody`; pill from `isEncryptionReady()`; `PrivacyScreen` shows the "Your data is deleted" dialog when deletion returns `login_kept`.
16. **`src/services/accountDeletion.ts`**: call `delete_femmie_account`, return `'deleted' | 'login_kept' | 'local_only'`, add the BK and backup store steps.
17. **`src/__tests__/localFirst.test.ts`**: rewritten guards.

### Phase B: recovery and reset
18. **`backupAccount.ts`**: `requestPasswordReset`, `completePasswordReset(email, code, newPassword)` (verify code, `setPassword`, then `ensureKeyMaterial`), `unlockWithRecoveryCode(code, password)`, `createRecoveryCode`, `replaceBackup(password)` (delete rows, then new key material, then clear `synced`), `legacySignIn`.
19. **`components/Backup/`**: `ForgotPasswordStep` (S6), `RecoveryEntryStep` (S7), `CannotUnlockStep` (S8); the legacy link in `SignInStep`; "New recovery code" and "Change password" rows in `BackupSection`.

### Phase C: operations
20. **`.github/workflows/supabase-keepalive.yml`** (repo root, new):
    ```yaml
    name: Supabase keep-alive
    on:
      schedule:
        - cron: '17 5 * * 1,4'
      workflow_dispatch:
    jobs:
      ping:
        runs-on: ubuntu-latest
        timeout-minutes: 2
        steps:
          - name: Query the database through the API
            env:
              SUPABASE_URL: ${{ secrets.SUPABASE_URL }}
              SUPABASE_ANON_KEY: ${{ secrets.SUPABASE_ANON_KEY }}
            run: |
              curl --fail --silent --show-error --max-time 30 \
                -X POST "$SUPABASE_URL/rest/v1/rpc/keepalive" \
                -H "apikey: $SUPABASE_ANON_KEY" \
                -H "Content-Type: application/json" -d '{}'
    ```
21. Outage and reset drills from Verification, run by the owner.

### Tests
| File | Covers | Harness to copy |
|---|---|---|
| `src/lib/__tests__/backupMerge.test.ts` | E5, E7, E14, E19, envelope and padding | `src/lib/__tests__/cycle.test.ts` |
| `src/lib/__tests__/recoveryCode.test.ts` | E4 codec | same |
| `src/lib/__tests__/backupStatus.test.ts` | E1, E2, E3, E10 classification and S1 copy | same |
| `src/lib/__tests__/privacyCopy.test.ts` | honest copy, wipe sheet | same |
| `src/lib/__tests__/backupInput.test.ts` | S2 validation | same |
| `src/services/__tests__/backupCrypto.test.ts` | known-answer vector, wraps, row id | `encryption.realcrypto.test.ts`, mocking with `libsodium-wrappers-sumo` |
| `src/services/__tests__/backupCrypto.failclosed.test.ts` | E20 | `encryption.test.ts` (no libsodium) |
| `src/services/__tests__/backupSync.test.ts` | E1, E2, E5, E11, E16, E20, ciphertext-only requests, two-phone convergence | `accountDeletion.test.ts` mocks plus an in-memory fake `logs` table with a 1,000-row cap |
| `src/services/__tests__/backupAccount.test.ts` | E3, E4, E6, E8, E10, E12, E15, E17, E18, two-phone key equality | `accountDeletion.test.ts` and the Keychain map from `encryption.initOnce.test.ts` |
| `src/services/__tests__/freshInstall.test.ts` | E13 | `encryption.initOnce.test.ts` |
| `src/services/__tests__/supabase.test.ts` (extend) | `outageSafeFetch`, storage key | existing |
| `src/services/__tests__/accountDeletion.test.ts` (update) | E9 | existing |
| `src/services/__tests__/encryption.test.ts` (update) | remove the wrap block | existing |
| `src/store/__tests__/logStore.test.ts` (extend) | v2 migration, tombstones | existing |
| `src/store/__tests__/backupStore.test.ts` | encrypted persistence | `healthStore.test.ts` |
| `src/__tests__/localFirst.test.ts` (rewrite) | import allowlist, forbidden claims | existing |

HUMAN-VERIFY (cannot run in jest): the device gate, the outage drill, the reset drill, the SQL checks, Argon2id time on the oldest supported iPhone (target under 1 second), and that `Buffer` and `TextEncoder` behave in the new module as they do in `encryption.ts` today.

### Build order
types (3) → pure lib and its tests (4) → dev dependency (1) → `freshInstall` (5) → `backupCrypto` (6) → `encryption` and `supabase` edits (7, 8) → `authService` (9) → stores (10) → `backupAccount` phase A (11) → `backupSync` (12) → `AuthContext`, `App.tsx` (13) → `accountDeletion` (16) → UI (14, 15) → guards (17) → migration file (2) → phase B (18, 19) → phase C (20, 21). The migration must be applied to the project before the device gate.

### Risks
- **Fresh-install check deletes keys.** A false positive on a phone with data destroys that data. The check deletes only when AsyncStorage answered and holds no `femmie-` key. Review this function first.
- **Paused-project status code.** The mapping covers every 5xx, so the exact code does not matter, but the outage drill is the only proof the session survives.
- **auth-js internals.** The session-drop behaviour was read from version 2.119.0. Pin the minor version or re-read `fetch.ts` on upgrade.
- **`drop not null` on `logs.date`** is the one statement that is not a pure addition. It removes nothing.
- **Trigger timing.** `now()` is the transaction start, so a slow transaction can commit a row with an earlier `updated_at` than the cursor. The 5-minute overlap and the full reconcile on sign-in cover it.
- **Blocking KDF.** `crypto_pwhash` runs on the JS thread. Show the working label, then yield one frame before calling it.
- **Nearby, leave alone:** `signInWithApple` and `expo-apple-authentication`; `usesNonExemptEncryption: false` in `app.json` (check before a public release); "iOS Keychain" wording on Android; the unused `femmie/backend` tree.

### Claims
1. No request to Supabase ever contains a log date, a logged value or the typed password, except `legacySignIn`, which runs only after an explicit tap.
2. Nothing the sync or sign-in code does can make a log on the phone unreadable or delete it, with two exceptions: applying a newer server record for the same day, and the seed rule, which can remove only an unedited onboarding seed, once, when the first full pull after a sign-in has finished.
3. A row uploaded by one phone is readable on another phone only with the password or the recovery code, and never by the server.
4. An offline phone, a paused project or an expired session never signs the user out of her local data and never loses a pending day.
