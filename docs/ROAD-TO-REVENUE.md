# Femmie: road to the first paying customer

_Status: living plan · written 2026-12-05 · owner: Officina Studios_

The finish line is one sale: Femmie is live in the App Store, and a stranger buys Femmie Plus.
Everything below is the work between today and that sale, cut into gates. Each gate has exit
criteria a script or a person can check, and each step is marked as loopable by agents or
owner-only. Agents run the loopable steps with `/goal` until the gate's criteria pass. The
owner does the owner-only steps from the queue at the end.

Sources: `TODO.md`, `PROJECT.md`, `docs/DECISIONS.md` (D-001 to D-015), `femmie/specs/backup-finish.md`,
`femmie/specs/business-plan.md` (pricing, launch plan, legal), the code on 2026-12-05.

## Where it stands (2026-12-05)

- **Built:** logging, predictions, calendar, on-device insights, local encryption, onboarding,
  encrypted backup (build 10 on `main` via #31) and the backup follow-ups D-005 to D-015
  (build 11, branch `feat/backup-finish`, not pushed, no PR yet).
- **Open PR:** #34 (`docs/backup-decision-round`, the decision log).
- **Not tested on a phone:** build 10 backup, build 11 changes, HealthKit and Health Connect.
- **Not built:** any way to pay (no StoreKit, no RevenueCat, no paywall), email (password reset,
  confirmation), biometric lock, data export, review prompt. The business plan lists lock and
  export as free-tier promises, so they are launch work too.
- **Infra:** Supabase free tier, shared with Hourbolt, pauses when idle; keep-alive workflow
  exists but its repo secrets are missing.
- **Site:** in `femmie-site`, `origin/main` holds only a `.gitignore`. The whole site (12 commits:
  scaffold, privacy policy, endorsement) sits on feature branches, partly unpushed.

## Gate 0: unblock what is already built

Exit criteria:
- [ ] PR #34 merged.
- [ ] `feat/backup-finish` pushed, PR open against `main`, CI green.
- [ ] Owner test of build 11 passed (the four checks in `femmie/specs/backup-finish.md`, plus the
      build 10 reinstall test). Every screen that looked wrong is listed in one fix task.
- [ ] `femmie-site`: `feat/officina-studios-endorsement` (which contains the initial site and the
      privacy policy) pushed and merged into `main`; https://femmie.vercel.app serves it from
      `main` and shows the endorsement line.
- [ ] Empty branches cleaned up: `docs/backup-finish-spec`, the two `worktree-agent-*` branches.

Loopable: rebasing `feat/backup-finish` once #34 lands, fixes from the device test (`/debug` per
issue), Maestro run of `femmie/.maestro/restore-onboarding.yaml` on the simulator.
Owner-only: every push and merge, the TestFlight upload, the phone test.

## Gate 1: backup is safe to give to strangers

Exit criteria:
- [ ] Repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` set; the keep-alive workflow has run green twice.
- [ ] Supabase "Max rows" is 500 or more.
- [ ] Femmie runs on its own Supabase project, or the owner has accepted sharing with Hourbolt in
      writing (D-003 names a split as the real fix). The Hourbolt side belongs to the Hourbolt
      session, not this repo.
- [ ] Supabase plan decided: Pro (about $25/month, daily backups, no pausing) or free with the
      keep-alive. Needs the owner's yes, because it costs money.
- [ ] Email launch gate closed (D-005): a domain, a mail sender (Resend free tier is the plan's
      default), Supabase "Confirm email" on, password reset by email (S3, S6) built and tested, and
      "Change password" rebuilt (removed in D-015).
- [ ] Keychain-sync research done (D-006): a yes/no on iCloud Keychain and Android Block Store
      from Expo, written up with sources.

Loopable: the email feature (`/plan` then `/build-loop`, with an Opus review since it touches
auth), the keychain research, the migration to a Femmie-only project (spec first).
Owner-only: buying the domain, the Resend account, DNS records, Supabase settings and plan,
any secret.

## Gate 2: the app keeps its free-tier promises

Exit criteria:
- [ ] App lock with Face ID / Touch ID / device passcode, off by default. Uses
      `expo-local-authentication` (first-party Expo module; still a new dependency to approve).
- [ ] Full export of the user's own data to a file through the system share sheet, decrypted
      on the phone only, never uploaded.
- [ ] `react-native-health` replaced by a maintained HealthKit library, or the owner accepts the
      patched one for launch. HealthKit and Health Connect tested on a real phone (F2-09, F5-27).
- [ ] Rating prompt through Apple's standard API (`expo-store-review`) after a value moment
      (third completed check-in or first restore), never on a timer.

Loopable: all four builds, each through `/plan` → mockup → `/build-loop` → Maestro run.
Owner-only: approving the two Expo modules, the mockups, the device test.

## Gate 3: money machinery

Decide first (owner, one round, see the queue):
- Payment stack: RevenueCat (recommended in the plan: free up to $2.5K monthly revenue, handles
  receipts, paywall tests) or StoreKit 2 with our own receipt check (no third party, more code).
- Prices: $1.99 monthly, $14.99 yearly with a 14-day trial, $34.99 lifetime, Founding Member
  lifetime at $24.99 for the first 500.
- What Plus contains at launch: the plan says backup and restore, longer insights, doctor PDF,
  widgets. At launch only backup exists, so either Plus starts as "backup + support the app" or
  launch waits for one more Plus feature.
- TestFlight users keep backup for free (grandfathered, as the plan advises).

Exit criteria:
- [ ] App Store Connect: Paid Apps agreement signed, bank and tax forms done, Small Business
      Program joined (15% instead of 30%).
- [ ] Products created in App Store Connect, matching the decided prices.
- [ ] Paywall under You → Settings, built from a mockup, with restore purchases and the
      subscription terms Apple requires (3.1.2(c)).
- [ ] Turning on backup needs an active Plus entitlement; grandfathered users pass the check;
      an expired subscription stops new uploads but never deletes the backup or local data.
- [ ] The purchase SDK only sees a random app user ID: no email, no health field. Tests assert it.
- [ ] A sandbox purchase, a restore and an expiry are driven end to end on the simulator.

Loopable: the paywall and entitlement code, tests, the sandbox e2e run. Opus review is mandatory
(money).
Owner-only: every Apple agreement and form, creating the products, the payment-stack decision.

## Gate 4: legal and store listing

Exit criteria:
- [ ] Privacy policy matches the code line by line (what the phone keeps, what the server sees:
      ciphertext, email, upload times; the purchase SDK if chosen). A code-to-claim check runs
      before each release.
- [ ] Terms of use with subscription terms, and the medical disclaimer, live on the site and
      linked in the app.
- [ ] Privacy nutrition label filled in to match (backup and purchases change it from "Data Not
      Collected").
- [ ] One to two hours with a privacy lawyer (price unknown; get a quote) or a written owner
      decision to launch without.
- [ ] Listing ready: name, subtitle, keywords, six screenshots with demo data, review notes that
      explain the encrypted backup (5.1.3(ii): no health data in iCloud).
- [ ] Submitted to App Review and approved.

Loopable: policy and terms drafts, the claims check script, screenshots on the simulator with
demo data, listing copy, review notes.
Owner-only: lawyer, final approval of every legal text, the App Store Connect submission.

## Gate 5: the first sale, then the loops

Exit criteria:
- [ ] Public release in at least one country.
- [ ] First paid transaction shows in App Store Connect (or RevenueCat).

After the first sale the plan's loops take over (business plan section 7): content three times a
week, a reply to every review within 48 hours, a referral link, a weekly metrics note. `/markt
femmie` keeps the market log fresh. Content drafting can loop; posting needs an approved
scheduler (Buffer has an MCP server) and the owner's yes.

## How the loop runs

- One gate at a time; inside a gate, independent tasks run in parallel worktrees under
  `products/femmie/.worktrees/`.
- Per task: `/plan` writes the spec and logs decisions → `/build-loop` builds it →
  Maestro drives the flow → Opus reviews when it touches auth, money, schema or privacy.
- `/goal` wraps a whole gate: its criteria are the checkboxes above, and the goal-checker
  decides MET or NOT_MET.
- Scheduled autopilot runs (`ops/autopilot/`) may push `auto/*` branches and open PRs. The owner's
  merge is the approval. Nothing else is pushed without a yes in that turn.
- Every loop stops at the first owner-only step and adds it to the queue below instead of guessing.

## Owner queue (in order)

1. Merge #34; say "push" for `feat/backup-finish` and the site branch.
2. Install build 11 from TestFlight and run the owner test.
3. Set the two keep-alive secrets; check "Max rows".
4. Decide in one round: payment stack, prices, what Plus contains, Supabase plan, the email
   domain, lawyer yes/no, the two Expo modules, Android at launch or later.
5. Sign the Paid Apps agreement and join the Small Business Program.
6. Buy the domain and set up the mail sender (after decision 4).

## Costs we know of

| Item | Cost | Needed for |
|---|---|---|
| Supabase Pro | about $25/month (plan price, check) | Gate 1, optional |
| Domain | about €10/year (check) | Gate 1, email |
| Resend | free tier | Gate 1, email |
| RevenueCat | free under $2.5K monthly revenue, then 1% | Gate 3, if chosen |
| Apple | 15% of sales with the Small Business Program | Gate 3 |
| Privacy lawyer | unknown, get a quote | Gate 4, optional |
