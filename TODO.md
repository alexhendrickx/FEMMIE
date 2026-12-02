# To-do

- [ ] Test build 10 on the iPhone: backup on, delete the app, reinstall, sign in, history is back
- [x] Backup, consent and SDK 57 fixes merged (#31). If the device test fails, fix on a new branch
- [ ] Answer the 9 open questions in `femmie/specs/encrypted-backup.md` (confirm email, separate backup key, row ids, Resend domain, and others)
- [ ] Approve mockups S1 to S8 for the backup screens
- [ ] Approve the `libsodium-wrappers-sumo` dev dependency
- [x] Backup migration is applied on Supabase (`encrypted_backup`)
- [ ] Set Supabase Auth: `{{ .Token }}` in the reset and signup email templates, "Secure password change" off
- [ ] Set up custom SMTP (Resend) with a verified domain before anyone else uses backup
- [ ] Add repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the keep-alive workflow (free tier pauses when idle)
- [ ] Check Supabase "Max rows" is 500 or more
- [x] SDK 57 merged (#24); first SDK 57 build is build 10
- [ ] Replace `react-native-health` (unmaintained, patched with patch-package for RN 0.86) with a maintained HealthKit library
- [x] Up-to-date `CLAUDE.md`, `PROJECT.md` and `docs/HISTORY.md` merged (#28, #32)
- [ ] Decide what to do with `femmie/backend/` leftovers (untracked) and the two `worktree-agent-*` branches
- [ ] Test HealthKit and Health Connect on a real device (F2-09, F5-27)
- Repo stays at `alexhendrickx/FEMMIE` for now (Vercel free plan); move to `officina-studios` later if needed
