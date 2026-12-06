# Femmie history

How the app got to where it is, phase by phase, so a new session doesn't have to dig through
git. Read `PROJECT.md` for how the code is split today. Each phase links its pull requests.

## 1. Prototype and pipeline (Oct 29 – Nov 1)

- v1.0.0: a 3-tab Expo prototype with a Fastify backend sketch, SQLite and PASETO.
- #1 added the multi-agent build pipeline (`.claude/`) and the first spec.
- #2–#4: CycleRing, dev builds, libsodium installed, passkeys limited to a dev fallback.
- #5 wrote down the UX decisions (rounds 1–6) and the full app vision:
  `femmie/specs/ux-decisions.md`, `femmie/specs/app-vision.md`.

## 2. Today/You app and phase-2 features (Nov 2 – Nov 5)

- #6 replaced the 3 tabs with the Today/You shell.
- #7–#13: quick-symptom picker, patterns and recap, Today's Outlook, pain episodes, opt-in DRSP
  mood tracking, custom tags. Insights run on the phone only.
- #9 encrypted the daily log at rest. Before that it sat in plain AsyncStorage.
- #14: the onboarding stepper.

## 3. Supabase and TestFlight (Nov 13 – Nov 24)

- #15 moved the backend to Supabase (project shared with Hourbolt's tables) and real libsodium.
- #16 expanded daily logging and set up the TestFlight environment. #17 routed agents by model.
- On Nov 22 we found that cloud sync had never been wired: `syncToCloud` had no caller and the
  data key was device-only. A reinstall lost everything. Decision: two slices.
- #18 simplified the app to the daily ritual. #19 prepared the iOS build.
- #20 account deletion removes the account, not only its rows.
- #21 slice 1: start without an account, local-only, every privacy claim true
  (`femmie/specs/local-first-start.md`).
- #22 pinned Xcode 26.6 so the app launches on iOS 27. #23 landed the stack on `main`.

## 4. Encrypted backup, slice 2 (Nov 29 – now)

- #24 upgraded to Expo SDK 57 with the iOS scene lifecycle.
- #26 the spec: `femmie/specs/encrypted-backup.md`. One password, split on the phone into a login
  secret and a key that wraps the data key; plus a one-time recovery code. No email reset.
- #27 the build: backup crypto, sync, account flows and the Backup screens.
- Dec 1: the first SDK 57 builds failed twice (an unused Sign in with Apple package, and `react-native-health` calling an API React Native 0.86 removed). Build 10 fixed both and went to TestFlight. Everything in it is PR #31.
- `feat/backup-consent` (stacked on #27): asks for explicit GDPR art. 9 consent
  before backup turns on.
- #25 business and growth plan. Open.
- Dec 4: a decision round settled the backup's open questions (D-001 to D-015). `feat/backup-finish` built them: no recovery code at setup, restore from the welcome screen, a phone-only wipe when the server is down, and the Sign in with Apple and change-password code removed. Build 11 went to TestFlight.

## What's next

1. Test build 11 on a device: the backup round trip plus the owner test in `femmie/specs/backup-finish.md`.
2. Before public launch: decide email (password reset, Resend domain), see D-005.
3. Move Hourbolt's tables to its own Supabase project, so Femmie's health data sits alone.
