# To-do

- [ ] Review and merge `docs/encrypted-backup-spec` (spec for slice 2)
- [ ] Answer the 9 open questions in `femmie/specs/encrypted-backup.md` (confirm email, separate backup key, row ids, Resend domain, and others)
- [ ] Approve mockups S1 to S8 for the backup screens
- [ ] Push `feat/backup-consent` (not pushed yet) and merge it with `feat/encrypted-backup`
- [ ] Approve the `libsodium-wrappers-sumo` dev dependency
- [ ] Run the backup migration in the Supabase SQL editor
- [ ] Set Supabase Auth: `{{ .Token }}` in the reset and signup email templates, "Secure password change" off
- [ ] Set up custom SMTP (Resend) with a verified domain before anyone else uses backup
- [ ] Add repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the keep-alive workflow (free tier pauses when idle)
- [ ] Check Supabase "Max rows" is 500 or more
- [ ] Merge `chore/expo-sdk-upgrade` (SDK 53 to 57) and test on a device
- [ ] Update `CLAUDE.md`: git repo exists, backend is Supabase, `npm test` and `npm run type-check` exist
- [ ] Decide what to do with `femmie/backend/` leftovers (untracked) and the two `worktree-agent-*` branches
- [ ] Test HealthKit and Health Connect on a real device (F2-09, F5-27)
- [ ] Move the repo from `alexhendrickx/FEMMIE` to the `mevit-hq` org
