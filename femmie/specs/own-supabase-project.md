# Femmie on its own Supabase project
_Status: spec - 2026-12-05 · Gate 1 of `docs/ROAD-TO-REVENUE.md` · plan only, nothing is executed_

## Goal
Femmie's health data lives in a Supabase project with no other product in it, before the first
paying customer. Today Femmie shares project `xftklvzkkbwwlbzbfysi` with Hourbolt (D-003, studio
D-g). Sharing forces the `login_kept` path in account deletion and puts another app's code and
admins next to health data.

## What the project looks like today (checked 2026-12-05)
- Project `xftklvzkkbwwlbzbfysi`, name "femmie", eu-central-1, Postgres 17, status healthy.
- Tables: `logs`, `key_material` (Femmie), `activities`, `sessions` (Hourbolt). All four have RLS
  on and a row estimate of 0. Check with `select count(*)` before acting; estimates can lag.
- The organization has 2 active projects: femmie and "Factuurt mobile app". The Supabase free
  plan allows 2 active free projects, so a third project cannot be free.
- Keep-alive: secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set (2026-11-29). The scheduled
  run of 2026-12-04 passed. The next runs are Mondays and Thursdays at 05:17 UTC. The TODO item
  "Add repo secrets" is done.

## The plan: Femmie stays, Hourbolt moves out
The project is already named "femmie" and holds Femmie's migrations, so Hourbolt leaves, not
Femmie. That keeps the app's URL and keys unchanged and needs no new Femmie build.

1. **Hourbolt side (Hourbolt session, not this repo; project lock):** a new project for
   Hourbolt, its tables and auth users moved, its app pointed at the new URL.
2. **Femmie side, after Hourbolt confirms it no longer uses this project:**
   - A migration drops `public.activities` and `public.sessions` (only after a count shows 0 rows,
     or the owner says the rows can go).
   - `delete_femmie_account` no longer returns `login_kept`: with no foreign tables, deleting
     `auth.users` always works. Keep the `login_kept` branch in the app until the migration has
     run, then remove it, its dialog copy and its tests (zero dead code).
   - Update `CLAUDE.md`, `PROJECT.md` and `femmie/supabase/schema.sql`: no more "shared with
     Hourbolt".
3. **Plan and cost (owner):** see the open question below. Moving Hourbolt needs a third project,
   which the free plan does not allow while Factuurt is active.

## Behavior and edge cases
- Hourbolt users share a login with Femmie users (same email). After the move, the Femmie login
  and the Hourbolt login are separate accounts with separate passwords. Hourbolt has to tell its
  users; Femmie users notice nothing.
- The drop migration is destructive. It runs only by hand in the SQL editor after an explicit
  owner instruction (CLAUDE.md never-do list), after the row count check.
- Rollback: before the drop, take a `pg_dump` of the two tables (schema and data). The free plan
  has no automatic backups.

## Out of scope
- Moving Femmie to another region or project.
- Creating the Hourbolt project or changing Hourbolt code (Hourbolt session).
- Upgrading the plan (owner decision).

## Acceptance criteria
- [ ] `select count(*)` on `activities` and `sessions` is recorded in the PR before the drop.
- [ ] The migration file drops only those two tables and their policies, nothing in `auth` or
      in Femmie's tables. A SQL test (or a review checklist item) checks it.
- [ ] After the migration, `delete_femmie_account` returns `deleted` for a test account and the
      `auth.users` row is gone.
- [ ] The app no longer contains `login_kept`, `loginKeptTitle` or `loginKeptBody`; type-check and
      tests pass.
- [ ] `PROJECT.md`, `CLAUDE.md` and `schema.sql` no longer mention Hourbolt's tables.

## Decisions (to log by the femmie-app-36 session)
- Femmie keeps `xftklvzkkbwwlbzbfysi`; Hourbolt moves out (recommendation, needs the owner's yes).

## Ready check
- [x] Every acceptance criterion is testable
- [x] Edge cases listed (shared logins, destructive drop, rollback)
- [ ] Open questions: 1 for the owner (plan and when). Assumption until answered: stay shared and
      free until the paywall is ready, then move Hourbolt before the first sale (studio D-g).
