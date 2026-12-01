# Femmie

A private period and cycle tracker for iPhone and Android. Health data is encrypted on the phone before it leaves it.

Status: TestFlight · Owner: Officina Studios · Updated: 2026-11-30

## Parts

| Part | Where | ID / URL | Notes |
|---|---|---|---|
| App | `femmie/` | `com.femmie.app` | Expo / React Native, iOS and Android |
| API | none | | Supabase handles auth, Postgres and row-level security. No server of our own. |
| Database | Supabase `xftklvzkkbwwlbzbfysi` | eu-central-1 | Shared with the Hourbolt timer app (its `activities` and `sessions` tables). Free tier pauses when idle. |
| Site | `femmie-marketing` (`/Users/alex/Development/business/femmie-marketing`) | https://femmie.vercel.app | Static Next.js site: landing, privacy, support |
| Other repos | GitHub org `officina-studios` for new repos | | This repo is still at `alexhendrickx/FEMMIE` |

## How the code is split

```
femmie/App.tsx          app shell (Today / You tabs)
femmie/src/components/  screens and UI
femmie/src/store/       Zustand stores
femmie/src/services/    SQLite, encryption, Supabase sync, auth
femmie/src/lib/         pure cycle logic (prediction, correlation, recap, mood)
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
- On-device insights (patterns, recap, outlook, pain, mood, custom tags): done
- Local encryption of the daily log: done
- Onboarding and sign-in: done
- Encrypted cloud backup (slice 2): partly. Spec is on `docs/encrypted-backup-spec`. Code and screens are on `feat/encrypted-backup`, consent screen on `feat/backup-consent`. Not on `main`.
- Expo SDK 57 upgrade: partly, on `chore/expo-sdk-upgrade`. `main` is on SDK 53.
- Health integration (HealthKit / Health Connect): needs a real device, not verified
- Roadmap phases 3 to 5: not started
- Fastify backend: dropped. Supabase replaced it. `femmie/backend/` is untracked leftovers.

## Branches not pushed

Empty upstream means the branch exists only on this machine.

- `feat/backup-consent`: not pushed
- `worktree-agent-a4e39c49cea4685db`: not pushed, no commits ahead of `main`
- `worktree-agent-a8a9af08ee0c3278d`: not pushed, no commits ahead of `main`

Pushed but not merged: `docs/encrypted-backup-spec`, `feat/encrypted-backup`, `chore/expo-sdk-upgrade`, `docs/business-plan`.

## Run it

```bash
cd femmie && npm install && npx expo start
cd femmie && npm run type-check && npm test
```

## To-do

Open work lives in `TODO.md`. Company-wide items live in `business/ops/YOUR-TODO.md`.
