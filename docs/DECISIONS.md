# Decisions

> 🟢 **Living.** Every product and engineering decision the owner made or confirmed, newest first. Read this before asking a question: what is decided here is not asked again. Change a decision by adding a new entry that supersedes the old one (mark the old one "Superseded by D-NNN"); never edit history.

## Format

```
### D-NNN · <short title> · YYYY-MM-DD
- **Decision:** <what was chosen, one or two lines>
- **Why:** <the reason, one or two lines>
- **Options considered:** <A (chosen), B, C — one line each with the trade-off>
- **Applies to:** <feature, screen, module, or "whole project">
- **Decided by:** <owner | owner via mockup comment | Claude, confirmed by owner>
- **Status:** Active | Superseded by D-NNN
```

## Log

<!-- newest first -->

D-001 to D-011 come from the backup decision round on 2026-12-04; D-012 to D-015 from the follow-up round for `femmie/specs/backup-finish.md`; D-016 to D-031 from the road-to-revenue rounds on 2026-12-05; D-032 to D-035 from the spec round on 2026-12-06; D-036 to D-039 from the iOS redesign round (`femmie/specs/ios-redesign.md`, branch `docs/screen-flows`). It resolved the open
questions in `femmie/specs/encrypted-backup.md` after PR #31 had already put the backup on `main`.

### D-053 · Privacy policy lives at femmie-officina.vercel.app, contact info@ambacto.be · 2026-12-19
- **Decision:** The policy and support pages are hosted free on the studio's Vercel team as project `femmie-officina` (https://femmie-officina.vercel.app). The contact email on both pages is info@ambacto.be. Legal name and address stay placeholders until the studio's KBO name and address are fixed.
- **Why:** femmie.vercel.app belongs to someone else. Femmie gets no store launch (2026-12-18); the page only has to serve the current tester.
- **Options considered:** femmie-officina.vercel.app (chosen, free); a subdomain of officinastudios.be (not bought yet); own gmail or wait for hello@officinastudios.be as contact (owner chose info@ambacto.be).
- **Applies to:** `PRIVACY_POLICY_URL`, femmie-marketing `site.ts`

### D-052 · Remove the old sign-in; the old account moves with a new password · 2026-12-11
- **Decision:** `legacySignIn` and "Sign in the old way" go, with their copy, tests and spec lines. The rule behind it: no backup key may depend on a password that ever reached the sign-in provider. The one old account therefore moves with a new password (signed-in phone: "Finish setup"; otherwise the empty login is deleted and backup is turned on again), and an account that already holds a backup under the old password starts fresh with a new key. Builds that still show the link are expired in TestFlight; the 90-day limit is the dated guarantee. How, step by step: `specs/remove-legacy-signin.md`. The removal is decided; the route for the old account, the build order around build 14 and the wording about the past are the spec's proposals until the owner approves it.
- **Why:** For an account that uses the old way, the provider receives the password once, and the key that wraps the backup key can be derived from it (the salt is a hash of the email). "We can't read your backup" then holds only because the password is not kept. The link also shows to every user after a mistyped password, and it would overwrite a Hourbolt login's password.
- **Options considered:** remove and move the account with a new password (chosen); remove the code and let the account keep its password (the exception stays for that account); keep the path with a note (D-025).
- **Applies to:** `backupAccount.ts`, `authService.ts`, `backupFlow.ts`, `backupStatus.ts`, `privacyCopy.ts`, `SignInStep.tsx`, `femmie/specs/encrypted-backup.md` E12, claims-check rows 11, 12, 17, 18, terms section 4, the site policy proposal
- **Decided by:** owner (2026-12-11, via the coordinator session; logged 2026-12-12)
- **Status:** Active. Supersedes the legacy part of D-025.

### D-051 · Merge round follow-ups from the 2026-12-11 review · 2026-12-11
- **Decision:** (1) The two false Privacy-screen claims are fixed on `main` before any build goes outside the team: the server line no longer says "Never your password" (the legacy sign-in sends it, D-025), and the key row names the Keychain and the Keystore. (2) On Android a shared file (export, doctor report, season card, recap) is deleted when she comes back to Femmie or after 60 seconds while Femmie stays open (otherwise at the next cold start), instead of at the next cold start (`services/shareCacheFile.ts`). (3) Build 14 is made from `main` right after #65 merges, and the iPhone checks in `docs/merge-order-2026-12-11.md` run on it.
- **Why:** An Opus review of #37, #42 and #66 found these. Femmie has no Android build out, so (2) exposes no user yet.
- **Options considered:** fix on `main` (chosen); fix inside the stacked PRs (would mean re-pushing every PR above them).
- **Applies to:** `femmie/src/lib/privacyCopy.ts`, `femmie/src/services/shareCacheFile.ts`, `docs/merge-order-2026-12-11.md`
- **Decided by:** owner
- **Status:** Active

### D-050 · The shared recap hides missing periods; #66 waits for a guard test · 2026-12-11
- **Decision:** On the shared yearly recap card only, "between" days (a late or missing period) count as no season, and every empty stretch then takes a neighbour's season: a gap in the middle or at the end takes the season before it, a gap at the start the season after it (`shareBand`). A year with no season stays empty. The in-app preview shows the same band; only the counts stay private. A year with no season at all cannot be shared. #66 merges only after this and a guard test that fails if `RecapCard` stops drawing from `shareBand`.
- **Why:** Even blurred to months, a run of "no period from May to December" on a shared image can hint at a pregnancy. The month blur (D-049) had no test on the card itself. An empty gap would still read as missed periods, so the owner chose to carry the neighbouring season over it (2026-12-11). Accepted limit: the blur is per month, so one off-colour month after a carried run can still show roughly when a gap ended.
- **Options considered:** carry the neighbouring season over the gap (chosen); leave the gap empty (still reveals it); keep drawing them; merge #66 now and fix on `main`.
- **Applies to:** `femmie/src/components/Season/RecapCard.tsx`, `femmie/src/lib/recap.ts` (`shareBand`), PR #66
- **Decided by:** owner
- **Status:** Active

### D-049 · The shared yearly recap band is blurred to months · 2026-12-11
- **Decision:** On the shared recap card, each month shows its most common season. The private in-app recap keeps the day-by-day band.
- **Why:** A band with one slot per day lets a viewer read when each season fell. Months keep the look and hide the timing.
- **Options considered:** per month (chosen); keep per day; four equal blocks with no timeline.
- **Applies to:** `femmie/src/lib/recap.ts` (`blurByMonth`), `RecapCard`
- **Decided by:** owner
- **Status:** Active

### D-048 · Season card rules · 2026-12-10
- **Decision:** Four seasons. She can switch the season name off in the preview. The shared yearly recap has no numbers. The entry point is a permanent row on Today with a dot when a new season starts, and no notifications. The image is made with react-native-svg and expo-sharing (no new dependency), after a spike.
- **Why:** Summer sits on the fertile window, so she controls whether that is readable. No numbers leave the phone in a share. No push nagging.
- **Options considered:** hide the name by default; merge into three seasons; counts on the recap; card only after a log; a local reminder.
- **Applies to:** `femmie/specs/season-card.md`
- **Decided by:** owner
- **Status:** Active

### D-047 · Femmie needs a twist, not another period tracker · 2026-12-10
- **Decision:** Before more polish, research a distinctive angle: a theme and product hook that people want to share, so Femmie does not enter a saturated market as one more tracker. Dark mode is built so a branded theme later is a value swap.
- **Why:** Owner: "I don't want just another platform ... something everyone is going to want and that will easily go viral." Period trackers are a crowded category.
- **Chosen:** the doctor report for perimenopause, PCOS and endometriosis, made on the phone (D-029, the substance), plus a shareable cycle season card and a yearly recap (the wrapper), with a look that changes per phase. The card is opt-in and she always sees a preview before sharing. Partner sharing comes later.
- **Options considered:** season card only; doctor report only; encrypted partner heads-up.
- **Applies to:** positioning, design tokens, the store listing and site
- **Decided by:** owner
- **Status:** Active

### D-046 · Dark mode follows the iPhone, colours switch natively · 2026-12-10
- **Decision:** Each colour token holds a light and a dark value that iOS switches (`DynamicColorIOS`). The app follows the system setting, with no in-app toggle. The pink button keeps #B8475F with white text; only pink text links get #EE7C93 in dark. Android stays light for now.
- **Why:** About 10 files change instead of about 40, and the native bar, tab bar, icons and sheets follow by themselves. Following the system is the iOS convention. The brand stays the same.
- **Options considered:** native dynamic colours (chosen); a theme hook in every screen (gives Android dark); remount on change (loses state).
- **Applies to:** `femmie/src/theme/colors.ts`, `femmie/specs/dark-mode.md`
- **Decided by:** owner
- **Status:** Active

### D-045 · Export and Wipe become native half-height sheets · 2026-12-10
- **Decision:** The Export and Wipe sheets use the native form sheet with detents (half height, drag to full), in the same PR as the native bar.
- **Why:** They are full screen with empty space now; the iOS sheet fits the content and is what people expect. One navigation change, one test round.
- **Options considered:** same PR (chosen); a separate PR later.
- **Applies to:** `You/ExportSheet.tsx`, the Wipe confirm, `common/Sheet.tsx`
- **Decided by:** owner
- **Status:** Active

### D-044 · All three tabs use the native iOS navigation bar · 2026-12-10
- **Decision:** Today, Calendar and You each sit in a native stack (`react-native-screens` `ScreenStack`, already installed, no React Navigation) with a large title that collapses on scroll and the system back button with swipe-back. Calendar's Today button moves into the bar. Back is hidden and swipe-back off while a backup step is busy.
- **Why:** Same look and scroll on every tab, like Apple Health; the spike (`spike/native-stack`, `femmie/specs/spike-native-stack.md`) proved it inside the native tab bar with the lock flow intact. No new dependency.
- **Options considered:** all three tabs (chosen); You only; `-navigation/native-stack` (new dependency, not needed).
- **Applies to:** `Shell/`, `You/YouScreen.tsx`, Today, Calendar, the Backup steps' own back links
- **Decided by:** owner
- **Status:** Active

### D-043 · The muted grey becomes #6B6B80 · 2026-12-10
- **Decision:** `textMuted` changes from #9A9AAF to #6B6B80 in one place; every section label, caption, chevron and disabled bit follows.
- **Why:** On the grey ground the old value was 2.47:1 while it still carried text. The new one is 4.66:1 on the ground and 5.20:1 on white, close to the iOS section-header grey, and stays lighter than `textSecondary`.
- **Options considered:** darken the token (chosen); move text uses to `textSecondary`; leave it.
- **Applies to:** `colors.textMuted` (`fix/muted-grey-contrast`)
- **Decided by:** owner
- **Status:** Active

### D-042 · Fertile-coloured text uses a darker blue · 2026-12-10
- **Decision:** Text in the fertile colour uses `fertileText` #356AAD; `fertile` #5B8FD4 stays for dots, fills and tints.
- **Why:** On the grey ground `fertile` is 2.98:1, below the 4.5:1 minimum for text. The darker shade keeps the colour family and passes on every background it sits on (4.57:1 or more).
- **Options considered:** darker shade for text (chosen); grey text with a coloured dot; leave as is.
- **Applies to:** DailyFlow insight label, Health screen, DataTypeRow badge (`fix/fertile-text-contrast`)
- **Decided by:** owner
- **Status:** Active

### D-041 · Hand-typed sizes snap to the token scale · 2026-12-10
- **Decision:** In redesign PR 9, literal spacing, radius and font sizes move to the nearest step in `theme/tokens.ts`, even when that shifts a value by 1 to 2 px. The ground becomes `#F2F2F7`.
- **Why:** One rhythm across screens, the way iOS apps are built; a 1 to 2 px move is not visible, extra steps would let the scale drift again.
- **Options considered:** snap to the scale (chosen); add steps to keep every pixel; only the ground swap now.
- **Applies to:** redesign PR 9, plan item 6
- **Decided by:** owner
- **Status:** Active

### D-040 · The Today ring keeps the countdown as its big number · 2026-12-07
- **Decision:** The big number in the ring stays the days to the next period; "Cycle day N" sits small above it. The mockup's "Cycle day N" big is not taken.
- **Why:** When the next period comes is what most people open the app for; it matches the earlier UX decisions #15 and #18.
- **Options considered:** countdown big (chosen); cycle day big as in the mockup.
- **Applies to:** `CycleRing`, `CycleSummary` (redesign PR 6, #54)
- **Decided by:** owner
- **Status:** Active

### D-039 · Redesign scope: the look plus haptics, no new features · 2026-12-06
- **Decision:** The redesign changes how the screens look, not what they do. A light haptic on tapping an answer comes with it (`expo-haptics`, approved). The daily log stays the step-by-step flow. Streak, extra symptoms, step skip, past-day edit and a cycle-length row stay out.
- **Why:** The owner wants it beautiful, not more features; the stepper is liked.
- **Options considered:** look plus haptics (chosen); plus the broken-promise fixes; everything from the mockup.
- **Applies to:** every redesign PR
- **Decided by:** owner
- **Status:** Active

### D-038 · Filled buttons use the darker pink `link` #B8475F · 2026-12-06
- **Decision:** Call-to-action fills move from `periodConfirmed` #D95F78 to the existing `link` colour #B8475F, so white text passes 4.5:1. The period pink stays for the ring and calendar.
- **Why:** White on #D95F78 is 3.6:1. #B8475F passes on white and on the grey ground; #C2415E fails as text on grey.
- **Options considered:** #B8475F (chosen); #C2415E from the mockup; keep #D95F78.
- **Applies to:** `theme/colors.ts`, button family, handbook colour rule
- **Decided by:** owner
- **Status:** Active

### D-037 · Icons: SF Symbols on iOS, line icons on Android, no emoji · 2026-12-06
- **Decision:** One icon block that draws SF Symbols on iOS (`expo-symbols`, approved) and a matching line SVG on Android. Emoji leave the UI.
- **Why:** The most native iOS look; the handbook already says no emoji as icons.
- **Options considered:** SF Symbols plus SVG (chosen); own SVG set everywhere; keep emoji.
- **Applies to:** every screen that shows an emoji today (see `designsysteem/sections/flows.md`, Mismatches 3)
- **Decided by:** owner
- **Status:** Active

### D-036 · A native iOS tab bar: Today, Calendar, You · 2026-12-06
- **Decision:** The shell gets the system tab bar through `react-native-bottom-tabs` (approved; a compatibility spike on Expo 57 / RN 0.86 comes first). Tabs: Today, Calendar, You. Replaces the round avatar button and the Calendar and You sheets.
- **Why:** The owner wants the iOS look; the real tab bar brings the system behaviour and the iOS 26 glass for free.
- **Options considered:** native tab bar (chosen); hand-built tab bar; no tabs.
- **Applies to:** `App.tsx` shell, handbook "Shell" rule (was "two tabs, Today and You", which the code never had)
- **Decided by:** owner
- **Status:** Active

### D-035 · Apple Health write: the details · 2026-12-06
- **Decision:** On first opt-in Femmie writes the whole history. When the toggle goes off, the app asks "Remove them / Keep them" for the days it wrote. Spotting days are not written. Spec: `femmie/specs/health-write.md` (branch `docs/health-write-spec`).
- **Why:** The recommended answers from the spec; the owner accepted all of them.
- **Options considered:** all history (chosen), last 12 months, new days only. Ask on off (chosen), always remove, always keep. Skip spotting (chosen), light flow, Apple's spotting type.
- **Applies to:** `src/health/`, `src/lib/` mapping, Settings
- **Decided by:** owner (recommended answers accepted)
- **Status:** Active

### D-034 · Doctor report: the details · 2026-12-06
- **Decision:** Default range 6 months (3, 12 and all time selectable). Symptoms appear as a summary per category, no day-by-day table. The report ships free and moves behind Plus once billing exists. Spec: `femmie/specs/doctor-report.md` (branch `docs/doctor-report-spec`).
- **Why:** The recommended answers from the spec; the owner accepted all of them.
- **Options considered:** 6 months (chosen), 3, 12, ask every time. Per-category summary (chosen), summary plus table, periods only, user picks. Free now and gate later (chosen), stub gate now, free for good, first PDF free.
- **Applies to:** doctor report screen, `src/lib/` report builder, paywall later
- **Decided by:** owner (recommended answers accepted)
- **Status:** Active

### D-033 · iOS health moves to @kingstinct/react-native-healthkit · 2026-12-06
- **Decision:** Replace the unmaintained, patched `react-native-health` on iOS with `@kingstinct/react-native-healthkit` 5.x (6.x needs RN 0.89). Android keeps `react-native-health-connect`. A device spike comes first.
- **Why:** It is maintained, has an Expo plugin, and can set sync identifiers and delete by filter, so a reinstall does not write duplicates into Apple Health.
- **Options considered:** switch (chosen); keep the patched library (duplicates); drop the write and change the copy.
- **Applies to:** `femmie/src/health/healthKit.ts`, package.json, app.json plugins
- **Decided by:** owner
- **Status:** Active

### D-032 · Doctor report mockup approved; expo-print allowed · 2026-12-06
- **Decision:** The mockup (Settings row under Export, confirm sheet with the unencrypted-file warning, PDF page 1) is approved. The PDF is made on the phone with `expo-print` (`printToFileAsync`), shared through the share sheet and wiped after, like export.
- **Why:** `expo-print` is Expo's own offline HTML-to-PDF route; nothing leaves the phone.
- **Options considered:** expo-print (chosen); pdf-lib by hand; share HTML or text instead; wait.
- **Applies to:** doctor report, package.json, `services/exportCleanup.ts`
- **Decided by:** owner (mockup https://claude.ai/artifact/EXFg8SBD34WF8kUZbbDvP1)
- **Status:** Active

### D-031 · How the predicted range is computed and shown · 2026-12-06
- **Decision:** (1) The range runs from the shortest to the longest of the last 12 cycles. (2) It is always shown, even when wide, with an honest note; the ring no longer hides it when cycles vary a lot. (3) Cycles longer than 1.8 times the median are left out of the prediction (likely a missed log) but stay in the history. (4) With 0 or 1 logged cycles, the estimate from the stated length gets plus or minus 4 days. Spec: `femmie/specs/range-prediction.md` (branch `feat/range-prediction`).
- **Why:** Built for irregular cycles (D-029): a range she can check against her own history beats a precise-looking single day.
- **Options considered:** shortest to longest (chosen); mean plus or minus the standard deviation; a statistical model. Always show (chosen); hide when wide. Outliers left out (chosen); ask "did you forget?" (later).
- **Applies to:** `src/lib/cycle.ts`, `PredictionLine`, `CycleSummary`
- **Decided by:** owner (via the parallel session)
- **Status:** Active

### D-030 · The smart layer runs on the phone, after D-029 · 2026-12-06
- **Decision:** After the D-029 build order: wrist temperature read-only from Apple Health to narrow the range, "ask your own data" (answers only from her own logs, never medical advice), end-to-end encrypted partner sharing, and quiet on-device AI (Apple Intelligence, Gemini Nano) with the normal app on older phones. Mirrors studio D-025.
- **Why:** Real value without showing off; nothing leaves the phone and on-device models cost nothing per use.
- **Options considered:** all four (chosen); AI only; none for launch.
- **Applies to:** Plus roadmap; each screen through mockups and the design handbook (D-024)
- **Decided by:** owner (studio D-025, PR #17)
- **Status:** Active

### D-029 · Position and build order: private, Dutch and French, irregular cycles · 2026-12-06
- **Decision:** Femmie sells understanding of your own cycle, computed on the phone, in Dutch and French, built for irregular and long cycles. Build order: (1) fix the wrong privacy claims, (2) predictions shown as a range ("between day 3 and 9"), (3) a doctor report PDF generated on the phone. Describe, never diagnose. Mirrors studio D-024.
- **Why:** Flo and Clue build their doctor reports on their servers; Clue's is English-only and drops cycles over 60 days. The combination is the edge.
- **Options considered:** this combination (chosen); privacy alone; a calm tone alone.
- **Applies to:** product, site copy, Plus content. The old F4-23 doctor-report spec assumed a server reading plaintext and must be rewritten.
- **Decided by:** owner (studio D-024, PR #17)
- **Status:** Active

### D-028 · Lifetime is a founding offer for the first 200 · 2026-12-06
- **Decision:** The first 200 buyers can buy lifetime for EUR 59.99; then it closes (the product is removed by hand). Lifetime means the lifetime of the product: at least 180 days' notice if Femmie stops, and export always stays free. Needs a legal check under Belgian consumer law. Mirrors studio D-023.
- **Why:** Lifetime buyers bring no recurring income; a small capped batch gives launch cash without that risk.
- **Options considered:** first 200 at EUR 59.99 (chosen); always on sale around EUR 79.99; no lifetime.
- **Applies to:** store products, terms of use
- **Decided by:** owner (studio D-023, PR #17)
- **Status:** Active. Supersedes the lifetime and founding prices in D-018.

### D-027 · Plus costs EUR 3.99 a month or 24.99 a year, rising later · 2026-12-06
- **Decision:** At launch Plus costs EUR 3.99/month or EUR 24.99/year with a 14-day trial. Once the doctor report and patterns are live, new subscribers pay EUR 4.99 / 34.99; existing subscribers keep their price. Mirrors studio D-022.
- **Why:** The owner wants Femmie to be the best, not the cheapest; Clue and Flo charge EUR 39.99 a year.
- **Options considered:** two steps (chosen); EUR 34.99 from the start; the D-018 prices ($1.99 / $14.99).
- **Applies to:** paywall, App Store products, site prices, terms draft
- **Decided by:** owner (studio D-022, PR #17)
- **Status:** Active. Supersedes the prices in D-018; "Plus at launch is backup plus support" stays.

### D-026 · Femmie writes period days to Apple Health and Health Connect · 2026-12-05
- **Decision:** Build what the permission text promises: period days go to Apple Health / Health Connect. Spec first (opt-in, what the privacy copy says once data lives in Apple Health), then the design handbook, then the build.
- **Why:** The owner wants everything the app promises to be true ("do everything we promise"). Today the app asks for write access and never writes.
- **Options considered:** build the write (chosen); drop the write permission and align the copy.
- **Applies to:** `femmie/src/health/`, app.json health permissions, privacy policy, claims-check #6
- **Decided by:** owner (via the parallel session)
- **Status:** Active

### D-025 · Keep the legacy sign-in, and say what it sends · 2026-12-05
- **Decision:** `legacySignIn` stays. Under "Sign in the old way" the app says it sends the password to the server once, as older versions did. The site policy gets the same exception.
- **Why:** "Don't break anything": one old account may still need it. The copy must match the code.
- **Options considered:** keep with a note (chosen); remove the legacy path.
- **Applies to:** `backupAccount.ts`, `SIGN_IN_COPY.legacyNote`, privacy policy, claims-check #11
- **Decided by:** owner (via the parallel session)
- **Status:** Superseded in part by D-052: the legacy sign-in goes. The rule that the copy must match the code stays.

### D-024 · Femmie gets a design handbook before new UI · 2026-12-05
- **Decision:** Before the lock and export screens are built, Femmie gets the studio's design handbook setup (as in Ambacto): `.claude/rules/ui.md`, a building-block guide (one component per job, its file, its guard test), guard tests against hand-rolled copies, and a Design System artifact. New UI reuses blocks first, adjusts one second, and builds new only with a written reason.
- **Why:** The owner wants every element reusable and documented in one place, the system already tried at Ambacto.
- **Options considered:** handbook first (chosen); build the screens first and document later.
- **Applies to:** all Femmie UI work, starting with app lock and export
- **Decided by:** owner
- **Status:** Active

### D-023 · App lock and export approved as mocked up · 2026-12-05
- **Decision:** The mockups for app lock and data export are approved, with the spec assumptions in `femmie/specs/app-lock.md` and `femmie/specs/data-export.md`. The lock comes back after 60 seconds in the background (fixed, no setting). `expo-file-system` and `expo-sharing` may be added for export. Both follow platform conventions: the OS Face ID/passcode prompt, an app switcher shield, and the system share sheet with JSON (machine-readable, GDPR art. 20) and CSV.
- **Why:** Free-tier promises from the business plan, built the way users know from other apps.
- **Options considered:** lock after 60 s (chosen); lock immediately; a user setting. Export packages: yes (chosen); iOS only first.
- **Applies to:** Gate 2, app lock, data export
- **Decided by:** owner
- **Status:** Active

### D-022 · Email comes from mail.officinastudios.be through Resend · 2026-12-05
- **Decision:** Confirmation and reset emails (D-019) are sent through Resend (free tier) from `mail.officinastudios.be`, with "Femmie" as the sender name. The studio domain still has to be bought (owner, `ops/YOUR-TODO.md`).
- **Why:** No extra cost on top of the studio domain, which is needed anyway. Resend is free up to 3,000 mails a month.
- **Options considered:** studio subdomain (chosen); own Femmie domain (about EUR 10-15/yr extra); wait.
- **Applies to:** Gate 1, email launch gate, Supabase custom SMTP
- **Decided by:** owner
- **Status:** Active

### D-021 · Approve `expo-iap` after a test build · 2026-12-05
- **Decision:** Store billing (D-017) uses `expo-iap` (MIT, StoreKit 2 and Play Billing 8). A development build on SDK 57 / RN 0.86 must work first; if it fails, the fallback is `react-native-iap`.
- **Why:** Official-style config plugin, maintained, and no vendor in between. Neither library is proven on our Expo version yet.
- **Options considered:** expo-iap after a test build (chosen); wait.
- **Applies to:** Gate 3, `femmie/specs/research-keychain-and-billing.md`
- **Decided by:** owner
- **Status:** Active

### D-020 · Supabase stays free and shared until the paywall · 2026-12-05
- **Decision:** Femmie stays on the free plan in project `xftklvzkkbwwlbzbfysi`, shared with Hourbolt. Before the first sale Hourbolt moves out and Femmie keeps the project (`femmie/specs/own-supabase-project.md`).
- **Why:** EUR 0 until there is revenue. The org already has two active free projects, so Hourbolt can't get its own free one now.
- **Options considered:** free and shared until the paywall (chosen); Pro now (about $25/month); pause the Factuurt mobile project.
- **Applies to:** Gate 1, D-003, studio D-g
- **Decided by:** owner
- **Status:** Active

### D-019 · New accounts confirm their email with a 6-digit code · 2026-12-05
- **Decision:** At launch, Supabase "Confirm email" goes on. Sign-up (S3) and password reset (S6) use a 6-digit code typed in the app, not a link (`femmie/specs/email-launch-gate.md`). Supersedes the "stays off" part of D-005 once the email gate ships.
- **Why:** No fake addresses, so a reset always reaches the owner of the account.
- **Options considered:** confirm with a code (chosen); no confirmation, reset only.
- **Applies to:** Gate 1, S3, S6, D-005
- **Decided by:** owner
- **Status:** Active

### D-018 · Femmie Plus at launch is backup plus support · 2026-12-05
- **Decision:** Plus launches with encrypted backup and restore as its only feature, sold as "backup and support the app". Prices follow `femmie/specs/business-plan.md`: $1.99 a month, $14.99 a year with a 14-day trial, $34.99 lifetime, and a Founding Member lifetime at $24.99 for the first 500. Depth features come later as updates.
- **Why:** Launch sooner. Backup is built; every extra Plus feature delays the first sale.
- **Options considered:** backup plus support (chosen); wait for the doctor PDF; other prices.
- **Applies to:** Gate 3, paywall, App Store products, site prices (the site still shows other prices)
- **Decided by:** owner
- **Status:** Prices superseded by D-027 and D-028; the Plus contents stay active

### D-017 · Payments use Apple and Google billing directly · 2026-12-05
- **Decision:** Femmie follows the studio decision D-015 (`officina-studios/docs/DECISIONS.md`): StoreKit and Google Play Billing, no RevenueCat. Backup checks the purchase on the server, so a modified app cannot get around the paywall.
- **Why:** No extra company sees purchase data, which fits the privacy promise. The cost is more code: two store paths and our own receipt check.
- **Options considered:** native billing (chosen, studio D-015); RevenueCat (least code, free under $2.5K a month, adds a vendor).
- **Applies to:** Gate 3, paywall, entitlement check
- **Decided by:** owner (studio D-015)
- **Status:** Active

### D-016 · Approve `expo-local-authentication` and `expo-store-review` · 2026-12-05
- **Decision:** Both first-party Expo modules may be added: Face ID / passcode app lock and Apple's rating prompt.
- **Why:** Both are free-tier promises in the business plan. Both run on the phone and send no data.
- **Options considered:** both (chosen); lock only; neither for now.
- **Applies to:** Gate 2, app lock, rating prompt
- **Decided by:** owner
- **Status:** Active

### D-016a · App lock and data export use three first-party Expo packages · 2026-12-05
- **Decision:** Add `expo-local-authentication` (app lock), `expo-file-system` and `expo-sharing` (data export). The lock timeout is fixed at 60 s (D-023).
- **Why:** There is no native biometric prompt, file write or share sheet without them. React Native's `Share` cannot send a file on Android.
- **Options considered:** the three Expo packages (chosen); no export; a third-party lock library.
- **Applies to:** `femmie/specs/app-lock.md`, `femmie/specs/data-export.md`
- **Decided by:** owner
- **Status:** Active

### D-015 · Remove `changePassword()` · 2026-12-04
- **Decision:** The `changePassword()` service and its test go. The re-wrap retry tests move to the recovery-code path, which still uses that mechanism.
- **Why:** No screen calls it (D-005). Dead code that touches keys is a liability.
- **Options considered:** remove (chosen); keep for the launch gate.
- **Applies to:** `services/backupAccount.ts`
- **Decided by:** owner
- **Status:** Active

### D-014 · The unreachable-delete dialog has three buttons · 2026-12-04
- **Decision:** "Nothing was deleted" offers "Try again", "Delete from this phone only" (red) and "Cancel". The phone-only wipe also removes the session and the backup key from the phone.
- **Why:** A retry is the first thing to try. The wipe must leave nothing behind on the phone.
- **Options considered:** three buttons (chosen); Cancel and wipe only.
- **Applies to:** `PrivacyScreen`, `accountDeletion.ts`, D-008
- **Decided by:** owner
- **Status:** Active

### D-013 · S8 during onboarding restore · 2026-12-04
- **Decision:** "Delete old backup and start over" stays, with the existing warning. "Not now" goes back to the welcome screen.
- **Why:** Same screen everywhere. The warning already says the old backup is deleted.
- **Options considered:** keep with warning (chosen); hide it in onboarding.
- **Applies to:** onboarding, S8, D-007
- **Decided by:** owner
- **Status:** Active

### D-012 · Where onboarding goes after a restore · 2026-12-04
- **Decision:** A restored backup with 1 or more days goes straight to Today. A backup with 0 days, or tapping Back, leads to the two cycle questions.
- **Why:** Restored history drives predictions. Without it the app still needs a starting point.
- **Options considered:** questions after an empty restore or Back (chosen); back to the welcome step.
- **Applies to:** onboarding, D-007
- **Decided by:** owner
- **Status:** Active

### D-011 · Backup screens are approved on build 10 · 2026-12-04
- **Decision:** The built screens (S1, S2 with the consent switch, S4, S5, S7, S8) are approved by the build 10 device test, not by separate mockups. Anything that looks wrong or unclear goes into one fix branch. Mockups N1 (phone-only wipe) and N2 (restore link) set the direction for D-008 and D-007; the build spec settles their exact copy.
- **Why:** The screens were built before the mockup step. A test on a real phone is better evidence than a drawing of code that already exists.
- **Options considered:** device test (chosen); approve from code-based reconstructions; change first.
- **Applies to:** backup screens
- **Decided by:** owner
- **Status:** Active

### D-010 · No "Delete this day" button yet · 2026-12-04
- **Decision:** `deleteLog` stays without a button for now. It becomes a separate small task with its own mockup.
- **Why:** Editing a day already works. This keeps the next build small.
- **Options considered:** later (chosen); build now in the day sheet.
- **Applies to:** daily log, open question 4
- **Decided by:** owner
- **Status:** Active

### D-009 · Remove the Sign in with Apple code · 2026-12-04
- **Decision:** Delete `signInWithApple` (`authService.ts`) and `loginWithApple` (`AuthContext.tsx`). The `expo-apple-authentication` package was already removed in #31.
- **Why:** It is dead code. Apple only requires Sign in with Apple when an app offers other social logins, and Femmie offers email only.
- **Options considered:** remove (chosen); keep for later.
- **Applies to:** auth, open question 9
- **Decided by:** owner
- **Status:** Active

### D-008 · Phone-only wipe when the server is unreachable · 2026-12-04
- **Decision:** When account deletion cannot reach the server, the "Nothing was deleted" dialog offers "Delete from this phone only". The encrypted backup stays on the server until the user signs in and deletes it.
- **Why:** With health data, erasing the phone must always be possible, also during an outage.
- **Options considered:** add the button (chosen); keep the current dead end.
- **Applies to:** `PrivacyScreen`, `accountDeletion.ts`, open question 5
- **Decided by:** owner
- **Status:** Active

### D-007 · "Restore from backup" on the first onboarding screen · 2026-12-04
- **Decision:** `Step1Privacy` gets a "Restore from backup" link that opens S5 and skips the two onboarding questions. An account stays optional.
- **Why:** It is the usual restore entry point in messaging apps, and it is the exact path of a reinstall.
- **Options considered:** add the link (chosen); restore only through Settings.
- **Applies to:** onboarding, open question 7
- **Decided by:** owner
- **Status:** Active

### D-006 · Recovery code becomes optional at setup · 2026-12-04
- **Decision:** Turning on backup ends after S2. S4 is no longer a forced step; the code is created from Settings, where the "Recovery code not saved" row already nudges. Research next: storing the backup key in the platform keychain sync (iCloud Keychain, Android Block Store) so a new phone needs only a sign-in.
- **Why:** Most users want the simplest setup. The code adds the most friction and today only helps on a phone that is still signed in. Encryption strength does not change.
- **Options considered:** optional code plus keychain research (chosen); optional code only; keep the forced step; passkey with Face ID (needs a domain and a new login, large).
- **Applies to:** S2, S4, S1 rows
- **Decided by:** owner
- **Status:** Active

### D-005 · Email features wait until before public launch · 2026-12-04
- **Decision:** No confirmation email, no password reset by email, no "Change password", no Resend domain for now. Supabase "Confirm email" stays off. The unused reset and change-password copy gets removed. This is a hard gate before public launch.
- **Why:** EUR 0 and only the owner uses backup on TestFlight. Known gap: on a new phone, a forgotten password means the backup is lost, because the recovery code needs a signed-in session to read `key_material`.
- **Options considered:** later with a launch gate (chosen); now (domain, Resend, build S3 and S6).
- **Applies to:** S3, S6, Supabase Auth settings, open questions 2 and 8
- **Decided by:** owner
- **Status:** Active

### D-004 · `libsodium-wrappers-sumo` as dev dependency · 2026-12-04
- **Decision:** Keep it. Tests need `crypto_pwhash`, which the plain build lacks. It already came in through `react-native-libsodium`.
- **Why:** Without it the tests cannot check password key derivation.
- **Options considered:** keep (chosen); drop and skip those tests.
- **Applies to:** tests
- **Decided by:** owner
- **Status:** Active

### D-003 · Account deletion leaves the other app's rows and the shared login · 2026-12-04
- **Decision:** `delete_femmie_account` deletes all Femmie rows. If the shared login still has rows in `activities` or `sessions` (Hourbolt), the login stays and the app says so.
- **Why:** Femmie must not delete another product's data. The real fix is giving Hourbolt its own Supabase project.
- **Options considered:** keep the login (chosen); also delete the other app's rows.
- **Applies to:** account deletion, open question 6
- **Decided by:** owner
- **Status:** Active

### D-002 · The server never sees which day a row belongs to · 2026-12-04
- **Decision:** Opaque row ids, the day inside the ciphertext, `logs.date` left null. The migration already blanked the old dates. The server still sees upload times, and the Privacy screen says so.
- **Why:** Days with a log are health data in themselves.
- **Options considered:** hidden dates (chosen); a plaintext `date` column, disclosed on the Privacy screen.
- **Applies to:** backup schema and sync, open question 3
- **Decided by:** owner
- **Status:** Active

### D-001 · A separate backup key · 2026-12-04
- **Decision:** The password-derived key wraps a dedicated backup key (BK). The device data key never leaves the Keychain and is never swapped.
- **Why:** The one-key version needs a two-slot Keychain swap that re-encrypts all local data and must survive a crash halfway.
- **Options considered:** separate backup key (chosen); one key wrapped by the password key.
- **Applies to:** backup key handling, open question 1
- **Decided by:** owner
- **Status:** Active
