# Policy text for the old sign-in: proposal for the owner

For `femmie-site/src/content/legal.ts` (privacy policy and support page). Not applied: that repo is not touched in this branch. Each line shows the old sentence and the proposed one. Not legal advice.

| # | Where (legal.ts) | Old | New |
|---|------------------|-----|-----|
| P1 | line 69, what we store | Sign-in data. Your phone turns your password into a login secret and an encryption key (using Argon2id). Your password itself is not sent to us. | Sign-in data. Your phone turns your password into a login secret and an encryption key (using Argon2id) and sends us only the login secret. The exception is "Sign in the old way", for accounts made before backup existed. It sends your password to our sign-in provider once, then replaces it with the login secret. |
| P2 | line 207, security | Your password is stretched on your phone with Argon2id. It is not sent to us. | Your password is stretched on your phone with Argon2id, and we get only the login secret. Exception: "Sign in the old way" sends the password once (see above). |
| P3 | line 208 and 126, "we cannot read them" | Backups are encrypted on your phone before upload. We cannot read them. | Backups are encrypted on your phone before upload. We cannot read them. If you used "Sign in the old way", your password reached our sign-in provider once, and your backup key can be unlocked with it. We do not keep it. (Owner: confirm "we do not keep it" with Supabase before this goes live, or remove the legacy path.) |
| P4 | line 243, support | If you still have your recovery code, you can open the backup with it. | If you are still signed in on a phone, your recovery code can open the backup there. On a new phone you need your password first, then the code if the backup key is not on that phone. (Matches `backupStatus.ts` and claims-check row 31.) |
| P5 | line 210 | If you forget your password, we cannot reset it or decrypt your backup for you. That is by design. | No change. True against the code. |
| P6 | line 34 and elsewhere "encrypted logs that we cannot read" | (same) | No change, see P3. |

Also bump the consent version string in `lib/backupConsent.ts:8` when the policy changes (claims-check row 28).

## After D-052 (the old sign-in is removed): proposal

Written 2026-12-12. Replaces P1 to P3 above once the removal build is merged and the old account has moved (`specs/remove-legacy-signin.md`). P4 to P6 do not depend on it. Not legal advice.

| # | Where (legal.ts) | Proposed |
|---|------------------|----------|
| P1 | line 69 | No change. P1 above is withdrawn: "Your password itself is not sent to us." is true again. |
| P2 | line 207 | No change. P2 above is withdrawn. |
| P3 | lines 208 and 126 | No change. P3 above is withdrawn: no account's backup key can be unlocked with a password we received. |
| P7 (new, optional) | security section, after line 207 | "Test versions of Femmie before December 2026 sent the password to our sign-in provider when you signed in. The provider stores a one-way hash of a password. Those versions stored no backup." Add it only if the old account belongs to someone other than the owner. That person also gets a personal note. If the account is the owner's own, leave it out. |
| Terms | `terms-draft.md` section 4 | Drop the sentence that starts "The one exception is the "Sign in the old way" option". The paragraph then reads: "We cannot reset your password and we cannot open your backup. Your phone turns your password into a sign-in code, and we only get that code. If you lose your password and your recovery code, nobody can recover your backup. Keep them safe. This is by design, and we cannot make exceptions." |

What the policy may not say about the past: that the password "was never stored" or "was never logged". The provider stored a bcrypt hash of it (Supabase docs, "Password security"), and we cannot see every log the provider keeps.

Consent version: lines 69, 207 and 208 do not change, so `BACKUP_POLICY_VERSION` does not change for D-052. It changes when P4 or P7 goes live.

Until the last TestFlight build with the link has expired, a tester on such a build can still send a typed password by tapping the link. The policy describes the current version. The expiry date goes into `claims-check.md`.
