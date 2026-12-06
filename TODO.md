# To-do

Road to the first paying customer, gate by gate: `docs/ROAD-TO-REVENUE.md`. Run it with `/goal` one gate at a time.

- [ ] Test build 10 on the iPhone: backup on, delete the app, reinstall, sign in, history is back. This test also approves the backup screens (D-011); note every screen that looks wrong or unclear
- [x] Backup, consent and SDK 57 fixes merged (#31). If the device test fails, fix on a new branch
- [x] Answer the 9 open questions in `femmie/specs/encrypted-backup.md`: see `docs/DECISIONS.md` D-001 to D-011
- [x] Approve the `libsodium-wrappers-sumo` dev dependency (D-004)
- [x] Build the decided backup changes (D-005 to D-009, D-012 to D-015): `femmie/specs/backup-finish.md`, branch `feat/backup-finish`
- [ ] Test build 13 on the iPhone (not 11: builds 10 and 11 had the Hermes `Buffer` bug, so nothing persisted in Release). Build 13 = `fix/local-today`: backup finish + Buffer fix + local-day fix. Owner test: log, close, reopen, the log is there; then: the build 10 backup test plus the four checks in `femmie/specs/backup-finish.md` ("Owner test")
- [ ] Later: a restore killed halfway leaves onboarding open with backup on; consider treating "backup on and logs present" as onboarding done
- [ ] Research: can the backup key sit in iCloud Keychain sync and Android Block Store from Expo, end-to-end encrypted, so a new phone only needs a sign-in? (D-006)
- [ ] Launch gate: decide email (confirmation, password reset, Resend domain) before public launch. Until then a forgotten password on a new phone loses the backup (D-005)
- [ ] Later: "Delete this day" button with its own mockup (D-010)
- [ ] Later: log a past day (the Agenda only lists days that already have data), so a new user can enter earlier periods and the irregular-cycle note can show. Needs a mockup; pairs with D-010
- [ ] Range prediction built on `feat/range-prediction` (D-031): rebase onto `fix/hermes-buffer` once that lands
- [x] Backup migration is applied on Supabase (`encrypted_backup`)
- [ ] Keep Supabase Auth "Confirm email" off (D-005). Email templates and SMTP wait for the launch gate
- [x] Repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` set (2026-11-29); keep-alive ran green on 2026-12-04
- [ ] Check Supabase "Max rows" is 500 or more
- [x] SDK 57 merged (#24); first SDK 57 build is build 10
- [ ] Replace `react-native-health` (unmaintained, patched with patch-package for RN 0.86) with a maintained HealthKit library
- [x] Up-to-date `CLAUDE.md`, `PROJECT.md` and `docs/HISTORY.md` merged (#28, #32)
- [ ] Decide what to do with `femmie/backend/` leftovers (untracked) and the two `worktree-agent-*` branches
- [ ] Test HealthKit and Health Connect on a real device (F2-09, F5-27)
- Repo stays at `alexhendrickx/FEMMIE` for now (Vercel free plan); move to `officina-studios` later if needed
