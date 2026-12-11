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
