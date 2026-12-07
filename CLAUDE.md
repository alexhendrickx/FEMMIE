# Femmie / period_app — project instructions for Claude

## What this is

**Femmie** is a privacy-first, **end-to-end-encrypted** period & cycle tracker, made by Officina Studios. It is a
native mobile app: React Native + Expo, iOS and Android from one codebase. Supabase handles sign-in
and stores ciphertext only. The data is menstrual, sexual and reproductive health, the most sensitive
category there is. The product promise is that **no readable health data ever leaves the user's
device**. Treat a plaintext leak as a product-ending bug, not a normal defect.

**Start with `PROJECT.md`**: parts (app, database, site), IDs, what's built, open work in `TODO.md`.

## Repository layout

- `femmie/` is the Expo app.
  - `App.tsx` is the shell: a native iOS tab bar with Today, Calendar and You (`react-native-bottom-tabs`, D-036).
  - `src/components/` holds the screens (Today, Calendar, DailyFlow, You, Onboarding, PrivacyScreen, ...).
  - `src/store/`: Zustand stores (`logStore`, `healthStore`, `encryptionStore`), persisted encrypted through `services/secureStorage.ts`.
  - `src/services/`: `encryption`, `secureStorage`, `supabase`, `authService`, `accountDeletion`.
  - `src/lib/`: **framework-free, unit-testable** cycle logic (prediction, correlation, calendar, outlook).
  - `src/health/`: HealthKit / Health Connect bridges.
  - `supabase/`: schema and migrations, run by hand in the SQL editor.
  - `specs/`, `roadmap/`: feature specs and the phased backlog.
- `specs/`: specs for the app shell and cycle ring. `.claude/`: the project's build pipeline.
- The marketing site is a separate repo: `../site` (femmie-marketing).

## Stack

- **Mobile:** React Native 0.86 + Expo SDK 57, React 19, TypeScript **strict**. Path alias `@/*` → `femmie/src/*`.
- **Local store:** Zustand + AsyncStorage, encrypted blobs. The phone is the source of truth.
- **Encryption:** libsodium (`react-native-libsodium`) via `src/services/encryption.ts`. Sensitive data is ciphertext **before** it touches storage or the network. The key lives in the iOS Keychain / Android Keystore.
- **Backend:** Supabase project `xftklvzkkbwwlbzbfysi` (eu-central-1), shared with the Hourbolt app. Auth + Postgres with row-level security. No server of our own.
- **Health:** Apple HealthKit / Android Health Connect (`src/health/`).
- **Notifications:** `expo-notifications`, local scheduled reminders only.

## Commands

| Goal | Command |
|------|---------|
| Install | `cd femmie && npm install` |
| Run the app | `cd femmie && npx expo start` (then `i` iOS / `a` Android) |
| Type-check | `cd femmie && npm run type-check` |
| Tests | `cd femmie && npm test` (jest-expo) |
| Bundle check | `cd femmie && npx expo export -p ios --output-dir .export-check` (delete the folder after) |

## Agent pipeline (`/plan` → `/build-loop` → `/goal`)

A multi-agent pipeline lives in `.claude/` (roles, gates, stop rules in
`.claude/README.md`): `/plan <idea>` interviews you and writes `specs/<feature>.md`;
`/build-loop <task|spec|roadmap file>` drives planner→executor→checker→reviewer to green
+ senior review; `/goal <criteria>` runs that unattended until an independent judge
confirms the criteria. Plans land in `.claude/state/plans/` (git-ignored); specs in
`specs/` (committed).

## Work rules

1. **Privacy is the first question, every time.** Before adding any field or call, ask:
   is this health/PII, and is it encrypted (`services/encryption.ts`) before it hits
   storage, the network, or a log? If you can't cite where, it's not done.
2. **No plaintext health/PII egress — ever.** Not to the backend, not to a log, not to
   analytics. The backend stores ciphertext only.
3. **Pure logic in the framework-free layer.** Cycle math, prediction, correlations →
   `src/lib/`, no `react-native`/`expo` imports, so it's testable
   and survives the iOS/Android/backend split.
4. **DRY & zero dead code** — check for an existing store/service/component before adding
   one; remove what your change makes obsolete.
5. **Design tokens** from `src/theme/colors.ts`; no hardcoded hex. **English** UI copy. Reuse a block from `docs/BUILDING-BLOCKS.md` before building UI (rules: `.claude/rules/ui.md`).
6. **Mobile-first**; touch targets comfortable; respect the Today / Calendar / You shell.
7. **Definition of done:** `tsc --noEmit` clean, tests green, and the four senior questions — is it private/secure, is it
   efficient, does it break existing behaviour, are there tests?

### Never do

- Never persist, send, or log unencrypted health/cycle/PII data.
- Never weaken auth or row-level security, or commit keys, `.env` files or DB URLs.
- Never add a dependency without flagging and motivating it first.
- Never build a new primitive if an existing component/store/service can be extended.
- Never run destructive db/migration commands (`--force`, `--accept-data-loss`) without
  an explicit instruction.

## Git

Remote `alexhendrickx/FEMMIE` (moves to the `officina-studios` org later). Follow the global rule:
branch per ask, verify, and ask before pushing.
