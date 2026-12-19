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
  (build 11, PR #35 open; it replaces #34, now closed).
- **Not tested on a phone:** build 10 backup, build 11 changes, HealthKit and Health Connect.
- **Not built:** any way to pay (no StoreKit or Play Billing, no paywall), email (password reset,
  confirmation), biometric lock, data export, review prompt. The business plan lists lock and
  export as free-tier promises, so they are launch work too.
- **Infra:** Supabase free tier, shared with Hourbolt, pauses when idle; keep-alive workflow
  exists but its repo secrets are missing.
- **Site:** in `femmie-site`, `origin/main` holds only a `.gitignore`. The whole site (12 commits:
  scaffold, privacy policy, endorsement) sits on feature branches, partly unpushed.

## Gate 0: unblock what is already built

Exit criteria:
- [x] `feat/backup-finish` pushed; PR #35 open against `main` (#34 closed, its commit is in #35).
- [ ] PR #35 merged.
- [ ] Build 11 confirmed in TestFlight (EAS built it; the upload is not confirmed).
- [ ] Owner test of build 11 passed (the four checks in `femmie/specs/backup-finish.md`, plus the
      build 10 reinstall test). Every screen that looked wrong is listed in one fix task.
- [ ] `femmie-site`: `feat/officina-studios-endorsement` (which contains the initial site and the
      privacy policy) pushed and merged into `main`; https://femmie-officina.vercel.app (Vercel team officina-studios) serves it from
      `main` and shows the endorsement line.
- [ ] Empty branches cleaned up: the two `worktree-agent-*` branches (`docs/backup-finish-spec` is gone).

Loopable: fixes from the device test (`/debug` per
issue), Maestro run of `femmie/.maestro/restore-onboarding.yaml` on the simulator.
Owner-only: every push and merge, the TestFlight upload, the phone test.

## Gate 1: backup is safe to give to strangers

Exit criteria:
- [ ] Repo secrets `SUPABASE_URL` and `SUPABASE_ANON_KEY` set (done); the keep-alive workflow has run green twice (once so far, 2026-12-04; next run 2026-12-07).
- [ ] Supabase "Max rows" is 500 or more.
- [ ] Hourbolt has moved out of `xftklvzkkbwwlbzbfysi` before the first sale (D-020). The Hourbolt side belongs to the Hourbolt session.
- [ ] Email launch gate closed (D-005): a domain, a mail sender (Resend free tier is the plan's
      default), Supabase "Confirm email" on, password reset by email (S3, S6) built and tested, and
      "Change password" rebuilt (removed in D-015).
- [x] Keychain-sync research done (D-006): partial, a convenience on top of the password, never a replacement (`femmie/specs/research-keychain-and-billing.md`, branch `docs/research-keychain-billing`).

Specs ready: `femmie/specs/email-launch-gate.md` (D-019, branch `docs/gate1-specs`). Waiting on the mail domain.

Loopable: the email feature (`/build-loop`, with an Opus review since it touches
auth), the keychain research, the migration to a Femmie-only project (spec first).
Owner-only: buying the domain, the Resend account, DNS records, Supabase settings and plan,
any secret.

## Gate 2: the app keeps its free-tier promises

Exit criteria:
- [ ] App lock with Face ID / Touch ID / device passcode, off by default. Uses
      `expo-local-authentication` (approved in D-016).
- [ ] Full export of the user's own data to a file through the system share sheet, decrypted
      on the phone only, never uploaded.
- [ ] `react-native-health` replaced by a maintained HealthKit library, or the owner accepts the
      patched one for launch. HealthKit and Health Connect tested on a real phone (F2-09, F5-27).
- [ ] Period days written to Apple Health and Health Connect, as the permission text promises (D-026): spec, handbook check, build, device test.
- [ ] Rating prompt through Apple's standard API (`expo-store-review`) after a value moment
      (third completed check-in or first restore), never on a timer.

Specs ready: `femmie/specs/app-lock.md` and `femmie/specs/data-export.md` (branch `docs/lock-export-specs`), mockups approved (D-023). The design handbook comes first (D-024).

Loopable: all four builds, each through `/plan` → mockup → `/build-loop` → Maestro run.
Owner-only: the mockups, the device test. The two Expo modules are approved (D-016).

## Product build order (D-029)

Runs alongside Gates 1 to 4: (1) the privacy claims fix (done in the app, branch
`fix/privacy-claims`; the site still to do), (2) predictions as a range, (3) the doctor report
PDF made on the phone. After that, the smart layer (D-030). Dutch and French copy is part of launch.

## Gate 3: money machinery

Decided (2026-12-05):
- Payment stack: StoreKit and Google Play Billing directly, no RevenueCat (D-017, studio D-015).
  The Expo billing library is still a new dependency to name and approve.
- Prices: EUR 3.99 a month or EUR 24.99 a year with a 14-day trial, rising to 4.99 / 34.99 once the
  doctor report and patterns are live (D-027). Lifetime only for the first 200 at EUR 59.99 (D-028).
  The site and the terms draft still show older prices and must follow.
- Plus at launch is "backup + support the app" (D-018).
- TestFlight users keep backup for free (grandfathered, as the plan advises).

Exit criteria:
- [ ] App Store Connect: Paid Apps agreement signed, bank and tax forms done, Small Business
      Program joined (15% instead of 30%).
- [ ] Products created in App Store Connect, matching the decided prices.
- [ ] Paywall under You → Settings, built from a mockup, with restore purchases and the
      subscription terms Apple requires (3.1.2(c)).
- [ ] Turning on backup needs an active Plus entitlement; grandfathered users pass the check;
      an expired subscription stops new uploads but never deletes the backup or local data.
- [ ] The server checks the store receipt before it accepts a backup upload. No email or health field goes to Apple or Google beyond the purchase itself. Tests assert it.
- [ ] A sandbox purchase, a restore and an expiry are driven end to end on the simulator.

Loopable: the paywall and entitlement code, tests, the sandbox e2e run. Opus review is mandatory
(money).
Owner-only: every Apple agreement and form, creating the products, the payment-stack decision.

## Gate 4: legal and store listing

Exit criteria:
- [ ] Privacy policy matches the code line by line (what the phone keeps, what the server sees:
      ciphertext, email, upload times, purchase status). A code-to-claim check runs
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

Prep done (branch `docs/legal-check`): `docs/legal/claims-check.md` (37 claims: 17 OK, 4 wrong, 8 missing, 8 vague), terms and medical disclaimer drafts, and `CODEMAP.md`. The wrong claims get fixed before any release: password never leaves the phone (legacy sign-in sends it), backup key locked with the recovery code (optional since D-006), Apple Health read-only (the app asks for write), and the support page's recovery-code promise.

Loopable: fixing the wrong claims in app and site, the claims check script, screenshots on the simulator with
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

1. Check that build 11 is in TestFlight, install it and run the owner test
   (`femmie/specs/backup-finish.md`). Then merge PR #35.
2. Say "push" for the docs branches: `docs/road-to-revenue`, `docs/gate1-specs`,
   `docs/lock-export-specs`, `docs/legal-check`, `docs/research-keychain-billing`, and the site branch.
3. Mail (D-022): buy `officinastudios.be`; create a Resend account; add Resend's DNS records
   for `mail.officinastudios.be` (company domain, so you or the coordinator in `officina-site`);
   then set Supabase custom SMTP to Resend and put `{{ .Token }}` in the confirm and reset templates.
4. Check "Max rows" in Supabase is 500 or more.
5. Sign the Paid Apps agreement and join the Small Business Program.
6. Site privacy policy and support page: the fixes from `docs/legal/claims-check.md`, including the legacy sign-in exception (D-025). Say "go" and I'll draft them on a site branch.
7. Later round: lawyer yes or no, Android at launch or later.

## Costs we know of

| Item | Cost | Needed for |
|---|---|---|
| Supabase Pro | about $25/month (plan price, check) | Gate 1, optional |
| Domain | about €10/year (check) | Gate 1, email |
| Resend | free tier | Gate 1, email |
| Apple | 15% of sales with the Small Business Program | Gate 3 |
| Privacy lawyer | unknown, get a quote | Gate 4, optional |
