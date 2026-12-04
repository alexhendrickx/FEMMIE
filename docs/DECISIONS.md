# Decisions

> 🟢 **Living.** Every product and engineering decision the owner made or confirmed, newest first. Read this before asking a question: what is decided here is not asked again. Change a decision by adding a new entry that supersedes the old one (mark the old one "Superseded by D-NNN"); never edit history.

## Format

```
### D-NNN · <short title> · YYYY-MM-DD
- **Decision:** <what was chosen, one or two lines>
- **Why:** <the reason, one or two lines>
- **Options considered:** <A (chosen), B, C — one line each with the trade-off>
- **Applies to:** <feature, screen, module, or "whole project">
- **Decided by:** <owner | owner via mockup comment | Claude, confirmed by owner>
- **Status:** Active | Superseded by D-NNN
```

## Log

<!-- newest first -->

D-001 to D-011 come from the backup decision round on 2026-12-04. It resolved the open
questions in `femmie/specs/encrypted-backup.md` after PR #31 had already put the backup on `main`.

### D-011 · Backup screens are approved on build 10 · 2026-12-04
- **Decision:** The built screens (S1, S2 with the consent switch, S4, S5, S7, S8) are approved by the build 10 device test, not by separate mockups. Anything that looks wrong or unclear goes into one fix branch. Mockups N1 (phone-only wipe) and N2 (restore link) set the direction for D-008 and D-007; the build spec settles their exact copy.
- **Why:** The screens were built before the mockup step. A test on a real phone is better evidence than a drawing of code that already exists.
- **Options considered:** device test (chosen); approve from code-based reconstructions; change first.
- **Applies to:** backup screens
- **Decided by:** owner
- **Status:** Active

### D-010 · No "Delete this day" button yet · 2026-12-04
- **Decision:** `deleteLog` stays without a button for now. It becomes a separate small task with its own mockup.
- **Why:** Editing a day already works. This keeps the next build small.
- **Options considered:** later (chosen); build now in the day sheet.
- **Applies to:** daily log, open question 4
- **Decided by:** owner
- **Status:** Active

### D-009 · Remove the Sign in with Apple code · 2026-12-04
- **Decision:** Delete `signInWithApple` (`authService.ts`) and `loginWithApple` (`AuthContext.tsx`). The `expo-apple-authentication` package was already removed in #31.
- **Why:** It is dead code. Apple only requires Sign in with Apple when an app offers other social logins, and Femmie offers email only.
- **Options considered:** remove (chosen); keep for later.
- **Applies to:** auth, open question 9
- **Decided by:** owner
- **Status:** Active

### D-008 · Phone-only wipe when the server is unreachable · 2026-12-04
- **Decision:** When account deletion cannot reach the server, the "Nothing was deleted" dialog offers "Delete from this phone only". The encrypted backup stays on the server until the user signs in and deletes it.
- **Why:** With health data, erasing the phone must always be possible, also during an outage.
- **Options considered:** add the button (chosen); keep the current dead end.
- **Applies to:** `PrivacyScreen`, `accountDeletion.ts`, open question 5
- **Decided by:** owner
- **Status:** Active

### D-007 · "Restore from backup" on the first onboarding screen · 2026-12-04
- **Decision:** `Step1Privacy` gets a "Restore from backup" link that opens S5 and skips the two onboarding questions. An account stays optional.
- **Why:** It is the usual restore entry point in messaging apps, and it is the exact path of a reinstall.
- **Options considered:** add the link (chosen); restore only through Settings.
- **Applies to:** onboarding, open question 7
- **Decided by:** owner
- **Status:** Active

### D-006 · Recovery code becomes optional at setup · 2026-12-04
- **Decision:** Turning on backup ends after S2. S4 is no longer a forced step; the code is created from Settings, where the "Recovery code not saved" row already nudges. Research next: storing the backup key in the platform keychain sync (iCloud Keychain, Android Block Store) so a new phone needs only a sign-in.
- **Why:** Most users want the simplest setup. The code adds the most friction and today only helps on a phone that is still signed in. Encryption strength does not change.
- **Options considered:** optional code plus keychain research (chosen); optional code only; keep the forced step; passkey with Face ID (needs a domain and a new login, large).
- **Applies to:** S2, S4, S1 rows
- **Decided by:** owner
- **Status:** Active

### D-005 · Email features wait until before public launch · 2026-12-04
- **Decision:** No confirmation email, no password reset by email, no "Change password", no Resend domain for now. Supabase "Confirm email" stays off. The unused reset and change-password copy gets removed. This is a hard gate before public launch.
- **Why:** EUR 0 and only the owner uses backup on TestFlight. Known gap: on a new phone, a forgotten password means the backup is lost, because the recovery code needs a signed-in session to read `key_material`.
- **Options considered:** later with a launch gate (chosen); now (domain, Resend, build S3 and S6).
- **Applies to:** S3, S6, Supabase Auth settings, open questions 2 and 8
- **Decided by:** owner
- **Status:** Active

### D-004 · `libsodium-wrappers-sumo` as dev dependency · 2026-12-04
- **Decision:** Keep it. Tests need `crypto_pwhash`, which the plain build lacks. It already came in through `react-native-libsodium`.
- **Why:** Without it the tests cannot check password key derivation.
- **Options considered:** keep (chosen); drop and skip those tests.
- **Applies to:** tests
- **Decided by:** owner
- **Status:** Active

### D-003 · Account deletion leaves the other app's rows and the shared login · 2026-12-04
- **Decision:** `delete_femmie_account` deletes all Femmie rows. If the shared login still has rows in `activities` or `sessions` (Hourbolt), the login stays and the app says so.
- **Why:** Femmie must not delete another product's data. The real fix is giving Hourbolt its own Supabase project.
- **Options considered:** keep the login (chosen); also delete the other app's rows.
- **Applies to:** account deletion, open question 6
- **Decided by:** owner
- **Status:** Active

### D-002 · The server never sees which day a row belongs to · 2026-12-04
- **Decision:** Opaque row ids, the day inside the ciphertext, `logs.date` left null. The migration already blanked the old dates. The server still sees upload times, and the Privacy screen says so.
- **Why:** Days with a log are health data in themselves.
- **Options considered:** hidden dates (chosen); a plaintext `date` column, disclosed on the Privacy screen.
- **Applies to:** backup schema and sync, open question 3
- **Decided by:** owner
- **Status:** Active

### D-001 · A separate backup key · 2026-12-04
- **Decision:** The password-derived key wraps a dedicated backup key (BK). The device data key never leaves the Keychain and is never swapped.
- **Why:** The one-key version needs a two-slot Keychain swap that re-encrypts all local data and must survive a crash halfway.
- **Options considered:** separate backup key (chosen); one key wrapped by the password key.
- **Applies to:** backup key handling, open question 1
- **Decided by:** owner
- **Status:** Active
