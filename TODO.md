# To-do

In order. The road to the first paying customer: `docs/ROAD-TO-REVENUE.md`. Decisions: `docs/DECISIONS.md` (D-001 to D-031). "Owner" marks a step only the owner can do; the rest an agent loops through.

## 1. Now: test and merge what is built
- [ ] Owner: install build 13 from TestFlight. Log something, close the app, reopen, the log is still there. Then the backup test (backup on, delete the app, reinstall, sign in, history is back) and the four checks in `femmie/specs/backup-finish.md` ("Owner test"). Don't test 10 or 11: they had the Hermes `Buffer` bug and saved nothing in Release. Note every screen that looks wrong (D-011)
- [ ] Owner: merge PR #35 (`feat/backup-finish`) once build 13 passes
- [ ] Owner: say "push all". Already on GitHub: #39 (`fix/hermes-buffer`), #40 (`fix/local-today`), #41 (`docs/design-handboek`, the one handbook; it replaces `feat/design-handbook`). Then: force-push the rebased `feat/range-prediction` (#38) and set its base to `fix/local-today`; push and open PRs for `feat/lock-export` (handbook #41 merged in, 517 tests), `docs/road-to-revenue`, `docs/legal-check`, `docs/research-keychain-billing`, `docs/lock-export-specs`
- [ ] Owner: merge in this order: #35, #39, #40, #36 (gate 1 specs), #37 (privacy claims), #38 (range prediction), #41 (handbook), `docs/road-to-revenue`, `docs/lock-export-specs`, `feat/lock-export`, `docs/legal-check`, `docs/research-keychain-billing`
- [ ] Build 14 from `main` after those merges: lock, export and range prediction included. Owner test: lock on, close, reopen, Face ID, Today; export JSON to Files; the range on Today

## 2. Gate 1: backup safe for strangers
- [ ] Owner: check Supabase "Max rows" is 500 or more
- [ ] Owner: buy `officinastudios.be`; create a Resend account; add Resend's DNS records for `mail.officinastudios.be` (company domain: owner or the coordinator in `officina-site`); set Supabase custom SMTP to Resend and put `{{ .Token }}` in the confirm and reset templates (D-019, D-022)
- [ ] Build the email launch gate: confirm and reset with a 6-digit code, "Change password" rebuilt (`femmie/specs/email-launch-gate.md`, D-019). Starts once the SMTP works. Opus review (auth)
- [ ] Keep-alive: one more green run (Monday 2026-12-07), then this gate item is done
- [ ] Before the first sale: Hourbolt moves out of `xftklvzkkbwwlbzbfysi` (`femmie/specs/own-supabase-project.md`, D-020; the Hourbolt side belongs to the Hourbolt session), then Femmie drops `activities`/`sessions` and the `login_kept` path

## 3. Product build order (D-029) and Gate 2: free-tier promises
- [ ] Doctor report PDF made on the phone (D-029 step 3): spec (in progress, `docs/doctor-report-spec`) (rewrite F4-23, which assumed a server reading plaintext), mockup, handbook check, build. Describe, never diagnose
- [ ] Write period days to Apple Health and Health Connect, as the permission text promises (D-026): spec (in progress, `docs/health-write-spec`) (opt-in, privacy copy), mockup, build, device test
- [ ] Replace `react-native-health` (unmaintained, patched for RN 0.86) with a maintained HealthKit library, or the owner accepts the patched one for launch
- [ ] Owner: test HealthKit and Health Connect on a real device (F2-09, F5-27)
- [ ] Rating prompt with `expo-store-review` after a value moment (D-016): spec, build
- [ ] Dutch and French copy (D-029): one strings file, then translations, owner reads them

## 4. Gate 3: money
- [ ] Billing spike: `expo-iap` in a development build on SDK 57 (D-021); fallback `react-native-iap`
- [ ] Owner: sign the Paid Apps agreement, bank and tax forms, join the Small Business Program; create the products: EUR 3.99/month, 24.99/year with a 14-day trial, lifetime EUR 59.99 for the first 200 (D-027, D-028)
- [ ] Paywall and entitlement: StoreKit and Play Billing, server receipt check before a backup upload, TestFlight users grandfathered (D-017, `femmie/specs/research-keychain-and-billing.md`). Mockup first, Opus review (money)

## 5. Gate 4: legal and store listing
- [ ] Owner: say "go" for the site: fix the privacy policy and support page from `docs/legal/claims-check.md` (including the legacy sign-in exception, D-025) and set the prices to D-027/D-028 in `femmie-site/src/content/site.ts`
- [ ] Update `docs/legal/terms-draft.md` to the D-027/D-028 prices and the lifetime terms (180 days' notice, export stays free)
- [ ] Owner: lawyer yes or no (lifetime terms under Belgian consumer law, privacy policy)
- [ ] Privacy nutrition label, listing copy, six screenshots with demo data, review notes on the encrypted backup (5.1.3(ii))
- [ ] Owner: submit to App Review

## Later
- [ ] Log a past day (the Agenda only lists days that already have data), so a new user can enter earlier periods. Mockup first; pairs with D-010
- [ ] "Delete this day" button with its own mockup (D-010)
- [ ] A restore killed halfway leaves onboarding open with backup on; consider treating "backup on and logs present" as onboarding done
- [ ] Keychain sync as an optional convenience on top of the password (D-006, research: partial, `react-native-keychain` `cloudSync` or an own module)
- [ ] Smart layer on the phone (D-030): wrist temperature, "ask your own data", E2E partner sharing, on-device AI
- [ ] Handbook merges (each needs the owner's yes): Backup `Button` into `PrimaryButton`, the three back links into one, `sectionCard` into `InfoCard`
- [ ] Owner: decide on the `femmie/backend/` leftovers (untracked) and the two `worktree-agent-*` branches
- [ ] Owner: Android at launch or later

## Done
- [x] Backup, consent and SDK 57 (#31); backup decisions D-001 to D-015 built (`feat/backup-finish`)
- [x] `libsodium-wrappers-sumo` dev dependency approved (D-004)
- [x] Backup migration applied on Supabase (`encrypted_backup`)
- [x] Keep-alive repo secrets set (2026-11-29); first green run 2026-12-04
- [x] Hermes `Buffer` bug and local-day bug fixed and reviewed (`fix/local-today`, build 13)
- [x] App lock and export built and reviewed (`feat/lock-export`, 512 tests, 4 Maestro flows)
- [x] Range prediction built (#38, D-031)
- [x] Design handbook: one source in `designsysteem/` (#41, D-024)
- [x] Specs: email gate and own Supabase project (#36); privacy claims fixed in the app (#37)
- [x] Research: keychain sync and native billing; legal claims check, terms and disclaimer drafts, codemap

Repo stays at `alexhendrickx/FEMMIE` for now (Vercel free plan); move to `officina-studios` later if needed.
