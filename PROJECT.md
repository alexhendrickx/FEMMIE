# Femmie

A private period and cycle tracker for iPhone and Android. Health data is encrypted on the phone before it leaves it.

Status: TestFlight · Owner: Officina Studios · Updated: 2026-11-30

## Parts

| Part | Where | ID / URL | Notes |
|---|---|---|---|
| App | `femmie/` | `com.femmie.app` | Expo / React Native, iOS and Android |
| API | none | | Supabase handles auth, Postgres and row-level security. No server of our own. |
| Database | Supabase `xftklvzkkbwwlbzbfysi` | eu-central-1 | Shared with the Hourbolt timer app (its `activities` and `sessions` tables). Free tier pauses when idle. |
| Site | `../site` (femmie-marketing) | https://femmie.vercel.app | Static Next.js site: landing, privacy, support |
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
- On-device insights (patterns and correlations, outlook): done. Recap, the clinical mood and pain screens, custom tags and the old export were removed on purpose by the daily-ritual simplification (`femmie/specs/simplify-to-daily-ritual.md`, #23). Their code is in git history (f3113b0, c25c45f, f182885, 85bc707). Data export comes back in `feat/lock-export` (D-023).
- Local encryption of the daily log: done
- Onboarding and sign-in: done
- Encrypted cloud backup (slice 2): on `main` since #31 (build 10). The follow-up decisions (D-005 to D-015, `femmie/specs/backup-finish.md`) are on `feat/backup-finish`, in build 11, waiting for the device test. Decisions: `docs/DECISIONS.md`. Not built: email features (launch gate, D-005).
- Expo SDK 57 upgrade: done, on `main` (#24, #31).
- Health integration (HealthKit / Health Connect): needs a real device, not verified
- Roadmap phases 3 to 5: not started
- Fastify backend: dropped. Supabase replaced it. `femmie/backend/` is untracked leftovers.

## Branches not pushed

Empty upstream means the branch exists only on this machine.

- `chore/use-global-pipeline`: not pushed, 1 commit ahead of `main`
- `docs/folder-names`: not pushed, 1 commit ahead of `main`
- `worktree-agent-a4e39c49cea4685db`: not pushed, no commits ahead of `main`
- `worktree-agent-a8a9af08ee0c3278d`: not pushed, no commits ahead of `main`

The other local branches belong to PRs that are merged or closed (#24 to #33).

## Run it

```bash
cd femmie && npm install && npx expo start
cd femmie && npm run type-check && npm test
```

## To-do

Open work lives in `TODO.md`. Company-wide items live in `business/ops/YOUR-TODO.md`.
