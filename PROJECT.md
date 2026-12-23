# Femmie

A private period and cycle tracker for iPhone and Android. Health data is encrypted on the phone before it leaves it.

Status: TestFlight (build 13 on `main`, build 14 in #67) · Owner: Officina Studios · Updated: 2026-12-11

## Parts

| Part | Where | ID / URL | Notes |
|---|---|---|---|
| App | `femmie/` | `com.femmie.app` | Expo / React Native, iOS and Android |
| API | none | | Supabase handles auth, Postgres and row-level security. No server of our own. |
| Database | Supabase `xftklvzkkbwwlbzbfysi` | eu-central-1 | Shared with the Hourbolt timer app (its `activities` and `sessions` tables). Free tier pauses when idle. |
| Site | `../site` (femmie-marketing) | https://femmie-officina.vercel.app (Vercel team officina-studios) | Static Next.js site: landing, privacy, support |
| Other repos | GitHub org `officina-studios` for new repos | | This repo is still at `alexhendrickx/FEMMIE` |

## How the code is split

```
femmie/App.tsx          app shell (Today / You tabs)
femmie/src/components/  screens and UI
femmie/src/store/       Zustand stores
femmie/src/services/    encryption, encrypted storage, Supabase, auth, account deletion
femmie/src/lib/         pure cycle logic (prediction, correlation, outlook, daily flow)
femmie/src/health/      HealthKit / Health Connect bridges
femmie/supabase/        schema.sql and migrations (run by hand in the SQL editor)
femmie/specs/           specs for UX and the backup slice
femmie/roadmap/         phased feature backlog (F1 to F5) and BUILD-STATUS.md
specs/                  specs for the app shell and cycle ring
docs/                   design notes (Supabase-only backend)
.claude/                agent pipeline (/plan, /build-loop, /goal)
```

## What's built

- Cycle tracking, daily log, calendar and history: done
- On-device insights (patterns and correlations, outlook): done. The daily-ritual simplification (#23) removed the clinical mood and pain screens and custom tags on purpose (code in git history: f3113b0, c25c45f, f182885, 85bc707).
- Local encryption of the daily log, onboarding without an account, sign-in, account deletion: done
- Encrypted cloud backup with decisions D-005 to D-015: on `main` (#31, #35). Not built: email features (launch gate, D-005, `femmie/specs/email-launch-gate.md`).
- Expo SDK 57 upgrade: done (#24, #31)
- Range prediction (#38), app lock with Face ID and data export (#42), local-day fix (#40), Hermes buffer fix (#39), privacy claims fix (#37): on `main`
- iOS redesign (D-036 to D-046): tokens, Button family, icons, daily log, You and Settings, Today, Calendar, native tab bar, native stack and sheets, grey ground, dark mode: all on `main` (#50 to #62)
- Season card (#64), doctor report PDF (#65), yearly recap (#66): on `main`
- Design handbook: one source in `designsysteem/` (#41)
- Health integration (HealthKit / Health Connect): the write path is specced (`docs/health-write-spec`, #48), not built; needs a real device
- Paywall and billing: not started (Gate 3). Dutch and French copy: not started
- Open: PR #67 (build number 14). Review findings of 2026-12-11 are fixed on `fix/review-2026-12-11`, not yet a PR
- Fastify backend: dropped. Supabase replaced it. `femmie/backend/` is untracked leftovers.
- Decisions: `docs/DECISIONS.md` (D-001 to D-049). Open work: `TODO.md`.

## Branches

All app PRs #35 to #66 are merged. Local branches of merged or closed PRs can go; list them with `git branch --merged main`. Unmerged and unpushed: `worktree-agent-*` (no commits ahead) and `chore/use-global-pipeline`, `docs/folder-names` if still present.

## Run it

```bash
cd femmie && npm install && npx expo start
cd femmie && npm run type-check && npm test
```

## To-do

Open work lives in `TODO.md`. Company-wide items live in `business/ops/YOUR-TODO.md`.
