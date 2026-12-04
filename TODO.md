# To-do

- [ ] Test build 10 on the iPhone: backup on, delete the app, reinstall, sign in, history is back. This test also approves the backup screens (D-011); note every screen that looks wrong or unclear
- [x] Backup, consent and SDK 57 fixes merged (#31). If the device test fails, fix on a new branch
- [x] Answer the 9 open questions in `femmie/specs/encrypted-backup.md`: see `docs/DECISIONS.md` D-001 to D-011
- [x] Approve the `libsodium-wrappers-sumo` dev dependency (D-004)
- [ ] `/plan` and build the decided backup changes as one spec: recovery code optional at setup (D-006), phone-only wipe during an outage (D-008), "Restore from backup" in onboarding (D-007), remove the Sign in with Apple code (D-009), remove the unused reset and change-password copy (D-005)
- [ ] Research: can the backup key sit in iCloud Keychain sync and Android Block Store from Expo, end-to-end encrypted, so a new phone only needs a sign-in? (D-006)
- [ ] Launch gate: decide email (confirmation, password reset, Resend domain) before public launch. Until then a forgotten password on a new phone loses the backup (D-005)
- [ ] Later: "Delete this day" button with its own mockup (D-010)
- [x] Backup migration is applied on Supabase (`encrypted_backup`)
- [ ] Keep Supabase Auth "Confirm email" off (D-005). Email templates and SMTP wait for the launch gate
- [ ] Add repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the keep-alive workflow (free tier pauses when idle)
- [ ] Check Supabase "Max rows" is 500 or more
- [x] SDK 57 merged (#24); first SDK 57 build is build 10
- [ ] Replace `react-native-health` (unmaintained, patched with patch-package for RN 0.86) with a maintained HealthKit library
- [x] Up-to-date `CLAUDE.md`, `PROJECT.md` and `docs/HISTORY.md` merged (#28, #32)
- [ ] Decide what to do with `femmie/backend/` leftovers (untracked) and the two `worktree-agent-*` branches
- [ ] Test HealthKit and Health Connect on a real device (F2-09, F5-27)
- Repo stays at `alexhendrickx/FEMMIE` for now (Vercel free plan); move to `officina-studios` later if needed
