# To-do

In order. The road to the first paying customer: `docs/ROAD-TO-REVENUE.md`. Decisions: `docs/DECISIONS.md` (D-001 to D-031). "Owner" marks a step only the owner can do; the rest an agent loops through.

## 1. Now: test and merge what is built
- [ ] Owner: install build 13 from TestFlight. Log something, close the app, reopen, the log is still there. Then the backup test (backup on, delete the app, reinstall, sign in, history is back) and the four checks in `femmie/specs/backup-finish.md` ("Owner test"). Don't test 10 or 11: they had the Hermes `Buffer` bug and saved nothing in Release. Note every screen that looks wrong (D-011)
- [ ] Owner: merge PR #35 (`feat/backup-finish`) once build 13 passes
- [ ] Owner: merge in this order (after each merge, the next PR's base must point at `main`; an agent moves it if GitHub does not): #35 backup finish, #39 Buffer fix, #40 local day, #36 gate 1 specs, #37 privacy claims, #38 range prediction, #41 handbook, #42 lock and export, #46 lock and export specs, #43 road to revenue, #44 legal check, #45 billing research, #47 doctor report spec, #48 Apple Health spec, then the redesign: #49 screens and flows doc, #50 tokens and Button, #51 icons, #52 daily log, #53 You, #54 Today, #55 Calendar, #56 tab bar, #57 shell polish, #58 grey ground and tokens, #59 fertile text, #60 muted grey, #61 native bar and sheets, #62 dark mode, #63 season card spec, #64 season card, #65 doctor report, #66 yearly recap
- [ ] Owner check, #61 (D-044, D-045): on the iPhone, large titles on all three tabs collapse on scroll; Settings and Backup steps push and swipe back; Export and delete open as native sheets
- [ ] Build 14 from `main` after those merges: lock, export and range prediction included. Owner test: lock on, close, reopen, Face ID, Today; export JSON to Files; the range on Today

## 2. Gate 1: backup safe for strangers
- [ ] Owner: check Supabase "Max rows" is 500 or more
- [ ] Owner: buy `officinastudios.be`; create a Resend account; add Resend's DNS records for `mail.officinastudios.be` (company domain: owner or the coordinator in `officina-site`); set Supabase custom SMTP to Resend and put `{{ .Token }}` in the confirm and reset templates (D-019, D-022)
- [ ] Build the email launch gate: confirm and reset with a 6-digit code, "Change password" rebuilt (`femmie/specs/email-launch-gate.md`, D-019). Starts once the SMTP works. Opus review (auth)
- [ ] Keep-alive: one more green run (Monday 2026-12-07), then this gate item is done
- [ ] Before the first sale: Hourbolt moves out of `xftklvzkkbwwlbzbfysi` (`femmie/specs/own-supabase-project.md`, D-020; the Hourbolt side belongs to the Hourbolt session), then Femmie drops `activities`/`sessions` and the `login_kept` path

## 3. Product build order (D-029) and Gate 2: free-tier promises
- [ ] Doctor report PDF made on the phone (D-029 step 3): spec and mockup approved (`docs/doctor-report-spec`, D-032, D-034); next: handbook check, build. Describe, never diagnose
- [ ] Write period days to Apple Health and Health Connect, as the permission text promises (D-026): spec done (`docs/health-write-spec`, D-033, D-035); next: device spike with the new library, mockup, build, device test
- [ ] Replace `react-native-health` with `@kingstinct/react-native-healthkit` 5.x (D-033); part of the Apple Health write build
- [ ] Owner: test HealthKit and Health Connect on a real device (F2-09, F5-27)
- [ ] Rating prompt with `expo-store-review` after a value moment (D-016): spec, build
- [ ] Dutch and French copy (D-029): one strings file, then translations, owner reads them

## 3b. iOS redesign (owner, 2026-12-06: more iOS look, beautiful, no extra features)
- [x] Owner answered the redesign questions (D-036 to D-039). Mockups: https://claude.ai/artifact/Xrbw2FMYKBjKAj3nzsMtGB; every screen as-is: `designsysteem/sections/flows.md`
- [x] Native tab bar spike: `react-native-bottom-tabs` 1.5.1 works on Expo 57 / RN 0.86 with the iOS 26 glass and SF Symbols (`spike/native-tabs`, `femmie/specs/spike-native-tabs.md`). PR 8 must pin the version, set the tint to `actionFill`, move the backup and reminder effects to app level, and test the sheets, Android and small phones
- [x] PR 1-2 tokens, contrast and one Button (`feat/redesign-foundation`, 521 tests, 3 Maestro flows)
- [x] PR 3 Icon block, SF Symbols on iOS, emoji gone (`feat/redesign-icons`); PR 4 daily log restyle with OptionCard, haptics and a drawn check (`feat/redesign-daily-log`, 531 tests, Maestro daily-log, persistence, restore-onboarding green). Handbook page v7
- [x] PR 5 Card + SettingsRow, You and Settings (#53); PR 6 Today with ring segments, week strip, range line (#54, includes #38); PR 7 MonthGrid, Calendar and onboarding date (`feat/redesign-calendar`, 584 tests, Sunday-column bug fixed and driven)
- [x] PR 8a native tab bar shell (`feat/redesign-shell`, 591 tests, 6 Maestro flows, Opus review PASS)
- [x] PR 8b shell polish (#57): Sheet and BackLink, reminder tap on a killed app opens the log once, tab kept through the lock shield, bar clearance from the real height, locked-gate render test, onboarding step 2 scrolls on iPhone SE (all Maestro flows green on SE). Handbook page v11
- [ ] Open from 8b: Android tab icons; Export and Wipe sheets are full height with empty space (try detents); Calendar "today" goes stale after midnight
- [x] PR 9 grey ground #F2F2F7 and token pass (`feat/redesign-ground-tokens`, 624 tests, 7 Maestro flows incl. app lock green, D-041)
- [x] Fertile text uses `fertileText` #356AAD (D-042, `fix/fertile-text-contrast`, 628 tests)
- [x] `textMuted` is #6B6B80, 4.66:1 on the grey (D-043, `fix/muted-grey-contrast`, 629 tests)
- [x] Native iOS bar on Today, Calendar and You, native half sheets for Export and Wipe (D-044, D-045, #61, 648 tests). Owner device checks are in the #61 TODO.md
- [ ] UX: on an iPhone SE the "Start today" button on Today sits below the fold (you scroll to it); consider moving it up
- [x] Dark mode (D-046, #62, 686 tests)
- [x] Season card (D-047, D-048, #63 spec, #64 build, 840 tests)
- [x] Doctor report PDF (D-029, D-032, D-034, #65, 899 tests)
- [x] Yearly recap (D-049, #66, 950 tests)
- [ ] Doctor report follow-ups: 10-page cap, many-cycle PDF check on a phone, Android
- [ ] Build in this order, one PR each, through the handbook: 1 tokens and contrast, 2 button family, 3 icon set, 4 daily log (stepper stays), 5 Card + SettingsRow + You, 6 Today, 7 Calendar, 8 shell (tabs, Sheet, back link), 9 ground and token adoption, 10 dark mode (own spec)
- [ ] Fix the code mismatches from `flows.md`: ring label says "Open today's log" but opens the Calendar; a Calendar row ignores the tapped date; "update" wipes the day's earlier answers

## 4. Gate 3: money
- [ ] Billing spike: `expo-iap` in a development build on SDK 57 (D-021); fallback `react-native-iap`
- [ ] Owner: sign the Paid Apps agreement, bank and tax forms, join the Small Business Program; create the products: EUR 3.99/month, 24.99/year with a 14-day trial, lifetime EUR 59.99 for the first 200 (D-027, D-028)
- [ ] Paywall and entitlement: StoreKit and Play Billing, server receipt check before a backup upload, TestFlight users grandfathered (D-017, `femmie/specs/research-keychain-and-billing.md`). Mockup first, Opus review (money)

## 5. Gate 4: legal and store listing
- [ ] Owner: say "go" for the site: fix the privacy policy and support page from `docs/legal/claims-check.md` (including the legacy sign-in exception, D-025) and set the prices to D-027/D-028 in `femmie-site/src/content/site.ts`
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
- [x] Terms draft on the D-027/D-028 prices and lifetime terms (#44)
- [x] Specs: doctor report (#47) and Apple Health write (#48)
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

## Engineering baseline (chore/engineering-baseline)
- [x] CODEMAP with Building blocks, CI on ubuntu-24.04, ESLint strict with a baseline, hooks in `.githooks/` (run `cd femmie && npm run hooks` once), PR template with the ship checklist
- [x] Fix the lint findings in `femmie/eslint-suppressions.json`: 178 down to 9 (PR `chore/lint-fix`). The 9 left need a behaviour change: 5 lazy native `require`s, 1 test `require` that runs after the env is set, 3 React Compiler findings (health screen sync, You screen busy reset). Fix them with the feature work on those files.
- [x] Formatter: Prettier in PR `chore/prettier` (config, format commit, check in hook and CI). Merge it last: the format commit touches 138 files. `npm run format` in `femmie/` fixes a failing check.
