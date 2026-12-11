# iOS redesign: the to-be

Direction from the owner (2026-12-06): more iOS look, more intriguing and beautiful, industry standard, not more features. The step-by-step daily log (the DailyFlow stepper) stays. This spec restyles what exists. The owner answered the questions at the end on 2026-12-06 (D-036 to D-039).

The as-is of every screen and its flow table is `designsysteem/sections/flows.md` (published as the `flows.md` page of the Design System). Section numbers below ("flows 5") point there. Mockups: four artboards, Today (`Main.dc.html`), logging (`Log.dc.html`), Calendar and You, approved for discussion only. Mockup copy is a draft; the copy in the code and in `lib/*Copy.ts` wins unless this spec says otherwise.

Every design change follows the handbook order: reuse a block, else adjust one with every call site checked, only then build new with card, preview, guard and `docs/BUILDING-BLOCKS.md` row in the same PR.

## Conflicts with the current handbook

Listed, not changed. Each needs the owner's yes before the PR that touches it.

| # | Handbook says | Mockup or this spec needs | Where it bites |
|---|---|---|---|
| 1 | "Shell: two tabs, Today and You" (README, CLAUDE.md). The code has no tabs at all (flows 1). | Three tabs: Today, Calendar, You. | PR 8 |
| 2 | "Light only for now." | The mockups show a dark Today. | Out of scope here; new blocks are built theme-ready, dark mode is its own spec (PR 10) |
| 3 | "No icon set yet, no emoji as icons." The code uses emoji in DailyFlow, Agenda, You, Privacy, Health, onboarding (flows, Mismatches 3). | Line icons everywhere. | PR 3 onward |
| 4 | "`periodConfirmed` is the brand pink and the only call-to-action fill." White on it is 3.58:1, under 4.5:1 (plan step 7). | A deeper pink for filled buttons; the soft pink stays on the ring and dots. | PR 1, PR 2, Q2 |
| 5 | "`fertile` blue is information." Token `fertile` is `#5B8FD4`. | Indigo `#7D7AFF` with tint `#ECEBFF` and text `#3F3CB8`. | PR 6, PR 7; new colours or keep blue |
| 6 | Ground `background` `#F7F7FA`. | iOS grouped ground `#F2F2F7` (and `#000` plus `#1C1C1E` in dark). | PR 9 swaps the value once |
| 7 | Type scale tops out at `heading` 26. | Large title 34, rows 17, ring number 64, option label 18. | PR 1 adds tokens |
| 8 | "`radius-button` for rows", `radius-cta` 16 for the main button. | Inset grouped lists (group radius 14 with hairline separators), buttons 14, option cards 16, icon tile 7. | PR 1, PR 2 |
| 9 | Ring leads with the countdown (UX decisions #15, #18). | "Cycle day N" big, the countdown moves to the range line below. | PR 6 |
| 10 | Privacy copy states facts the code backs. | Mockup You header "Your logs are encrypted and stay on this phone" is false once backup is on. | Use `lib/privacyCopy.ts` by backup state |
| 11 | Native first (global rule 5): OS pickers for dates. | A hand-built month grid is used for the last-period date and the Calendar. | Stays; the grid is display plus a single pick. An OS inline picker would need a new dependency |

Contrast measured for this spec (WCAG ratios): white on `periodConfirmed` `#D95F78` 3.58; white on mockup pink `#C2415E` 4.99; white on existing `link` `#B8475F` 5.12; `#C2415E` text on `#F2F2F7` 4.47 (fails by 0.03); `link` text on `#F2F2F7` 4.58; `textMuted` `#9A9AAF` on white 2.76. So pink text on the grey ground must use `link`, and `textMuted` must not carry information.

## Mockup content that is new (not adopted unless the owner says so)

The owner said "not more features", so these stay out under the recommended answer to Q4:

- Logging: a "Skip this step" link on every step; the flow step always shown with the hint "Spotting counts as light" (the code saves spotting as a separate symptom, so the hint is wrong); five extra symptoms (Tender breasts, Acne, Back pain, Cravings, Nausea); a streak line "6 days logged in a row"; a done summary list that replaces the insight card; "Change something".
- You: rows "Period length" and "Cycle length" (the onboarding copy promises a way to change the length, so a Cycle length row is the one worth adding), "Doctor report" (its own spec, D-032), "Private by design" header card. Missing from the mockup but in the app: Mute phase content, Privacy and the delete action, Health detail.
- Calendar: "Edit this day" needs editing a past day (`DailyFlow` already takes a `date`; the app only ever passes today).
- Today: the outlook card is titled "Around this day" in the mockup; the app says "Today's outlook" and keeps it.

## Screens, as-is to to-be

Common to all: system font; type and spacing from `theme/tokens.ts`; every target 44 pt; no fixed text heights; text wraps; colours only from `colors.ts`; OS switches; native alerts for confirmations. Android gets the same layout with platform-correct system controls.

### Today (flows 3)
- **As-is:** floating avatar, 180 pt ring with a countdown, prediction text, outlook card, floating pink button.
- **To-be:**
  1. Large title "Today" with the date above it ("Sunday 6 December", 13/600, secondary).
  2. Ring 260 pt, stroke 16, soft track. Segments: period (solid), fertile (fertile colour), expected (dashed, 35% opacity) and a marker for today. Centre: "Cycle day" (15/600 secondary), the number (64/800, `ui-rounded` on iOS), a phase chip. Segment arcs come from a new pure function in `src/lib/` (tested), built on `calendar.buildCalendarDays` and the prediction.
  3. Range line (17/600) "Next period in 9 to 14 days" and a basis line (15, secondary). The wording comes from the range spec (`feat/range-prediction`, D-031), not from the mockup. States: no data "Log your period to see predictions"; overdue "Period may be late"; low confidence follows D-031.
  4. Week strip card: seven days (Monday first), weekday letter, 34 pt day circle (today filled), a pink dot when the day has a log. Taps go to the Calendar tab on that day.
  5. Outlook card on the shared `Card`, title "Today's outlook", with a line icon; same states as today (hidden, placeholder, ready).
  6. One primary `Button` at the foot of the content, "Log today" or "Update today" (no "＋" or "✓" glyphs). Not floating over the tab bar.
- **Handbook step:** ring, week strip, tab bar: new. Outlook card and button: reuse `Card` and the merged button.
- **Accessibility:** the ring is one element, label "Cycle day 14 of about 29, in the fertile window"; tapping it opens Calendar. Ring numbers keep Dynamic Type up to a cap with `maxFontSizeMultiplier` (flag: the rule bans `allowFontScaling={false}`, not this prop; confirm at build). Week strip circles use `minHeight` so large text grows them.

### Daily log (flows 5)
- **As-is:** modal with back, segmented bar, close; one question per step; emoji cards in a row; pills; chips; insight card.
- **To-be (same steps, same order, same saves):**
  1. Header: back chevron (44 pt), segmented progress (6 pt, one segment per step including the done step), close "✕" as a line icon.
  2. Under it: eyebrow "Step 2 of 5" (15/600, action colour), the question (30/800, left-aligned, replaces the centred 26/700) and an optional one-line hint ("Pick the one that fits best." for single choice, "Tap all that apply." for symptoms).
  3. Single-choice steps (flow on period days, mood, energy, sleep): a column of large option cards, at least 64 pt, 16 radius. Each card has a 40 pt round icon tile (line icon), the label (18/600) and a 24 pt check circle. Picked: action-colour border, filled tile, filled check.
  4. Tap selects, a light haptic fires, the card shows its selected state for 250 ms, then the step advances. This is the behaviour today minus the delay and the haptic. No Continue and no Skip on these steps.
  5. Symptoms step: wrapping 44 pt chips, text only, picked = tint fill and action border; the foot button keeps today's labels "All good" and "Next".
  6. Done step: a check that draws itself inside a ring (about 600 ms; static under Reduce Motion), a success haptic, "Logged for today", "Day N of your cycle." when known, the insight in a `Card` titled "Insight of the day", "See you tomorrow", primary `Button` "Done". No streak.
  7. Back, close and discard behave as today. Nothing saves until Done.
  8. Icons needed: five mood faces, four flow drops, five energy battery levels, a moon for sleep (the mockup draws the same moon for four of five levels, so the label alone tells them apart; consider a fill level), plus the check and close.
- **Handbook step:** `OptionCard`: new. Progress segments: adjust `Stepper` (see Blocks). Chips: new variant of `OptionCard` or a `Chip` (decide in PR 4, one block if it fits). Insight card: `Card`.
- **If the owner picks Q4 B:** add "Skip this step" (44 pt text button under the cards) to every step, and let a Calendar day open this flow with its date.

### Calendar (flows 4)
- **As-is:** a page-sheet modal from the ring with a scrolling agenda list.
- **To-be:** the Calendar tab. Large title "Calendar" and a text button "Today" (jumps to the current month). A white month card: month name (20/700), prev and next (44 pt), weekday letters, a 38 pt day circle with a dot for logged days; today filled; fertile days tinted; expected period days a dashed ring; a legend under the card (Period, Expected, Fertile window). Below it the selected day: an upper-case caption "Sunday 6 December · Cycle day 14" over an inset grouped list (Period, Mood, Symptoms, from `lib/history.summarizeDay`). When the selected day is today, a primary `Button`-style link "Log today" or "Update today" opens the flow.
- **Removed:** `Agenda` and `CalendarModal` (zero dead code). The long chronological list goes away; flag this in the PR.
- **Handbook step:** `MonthGrid`: new, shared with onboarding step 2 (`Step3CycleDate` has its own copy today). Day state colours come from tokens, not literals.

### You and Settings (flows 6)
- **As-is:** an avatar-opened sheet with a three-row list, then Settings, Privacy and Health as sub-views.
- **To-be:** the You tab with a large title and inset grouped lists. Each row: a 29 pt coloured icon tile (radius 7, white line glyph), the label (17), and a switch, a value with a chevron, or a chevron. Groups (all from today's content):
  | Group | Rows |
  |---|---|
  | (header card) | Privacy statement from `lib/privacyCopy.ts`, true for the backup state |
  | Privacy | App lock (switch), Backup (value "Off", "On", "Waiting...", chevron), Your privacy (chevron) |
  | Reminders and health | Daily reminder (switch, hint "21:30"), Apple Health or Health Connect (value, chevron) |
  | Home | Mute phase content (switch) |
  | Your data | Export my data (chevron) |
  Backup opens a pushed screen holding today's S1 card, rows and the S2 to S8 flow (flows 8, unchanged apart from the button colour). Privacy opens "Your privacy" with the delete action as today. Health opens the Health screen.
- **Hints:** the grouped rows show the existing hint under the label in 13 pt secondary when there is one (App lock, Daily reminder, Mute phase content).
- **Navigation:** pushed screens have the iOS back chevron with the previous title and an inline title.
- **Handbook step:** `SettingsRow` (new, replaces `SettingsToggleRow` and `SettingsLinkRow`, with every call site moved), `Card` (grouped variant), icon tiles (new colour tokens, see Blocks).

### Onboarding, lock, backup, export, privacy, health
Not in the mockups. They get the new button colour, ground, type tokens and line icons only; their structure and copy stay (flows 2, 6, 8, 9). Onboarding step 2 gets `MonthGrid`; the promise rows get line icons. The lock screen and shield stay wordmark-only (they read no store).

## New and changed blocks

| Block | Handbook step | Call sites | Plan merges it triggers |
|---|---|---|---|
| Tokens: `actionFill` (or reuse `link`, Q2), grouped ground, tile colours, large title, row, ring and option type sizes, radius 7 and 14 for rows and groups | adjust `colors.ts`, `tokens.ts` | none directly | plan 7 (contrast), plan 6 |
| `PrimaryButton` + Backup `Button` family (done in PR 1-2: one `Button` in `common/`) | adjust (merge) | all, see flows 10 | plan step 1: one family, new colour, radius 14, height 50; moves `Button` and `LinkButton` to `common/` |
| `Icon` (line icon set on `react-native-svg`, one file, one `name` prop) | new | DailyFlow, Today, You, Privacy, Health, onboarding | none; replaces emoji. `BackupSection`'s `CloudIcon` moves into it |
| `OptionCard` (and chip variant) | new | DailyFlow | none |
| Progress segments | adjust `Stepper` to take `variant` and drop its label | DailyFlow header, onboarding | merges the DailyFlow hand-built bar into `Stepper` |
| `Card` (plain and grouped) | new (plan step 2) | Privacy, Health, outlook, insight, Backup `InfoCard`, grouped lists | plan step 2: replaces `sectionCard` (two copies), cousins `InfoCard`, consent card, `insightCard` |
| `SettingsRow` | adjust: merge `SettingsToggleRow`, `SettingsLinkRow` and the You list rows into one with `icon`, `value`, `switch` | Settings (4 rows), You list (3), Export row | merges 3 row styles into 1 |
| `ScreenHeader` (large title, eyebrow, trailing action) and the pushed-screen header | new | the three tabs and pushed screens | plan step 3: one back link (replaces `BackLink`, onboarding back and the YouSheet header actions) |
| `TabBar` | new (built per Q1) | App shell | none |
| `Sheet` | new (plan step 4) | Export, Wipe confirm; You and Calendar sheets disappear | plan step 4: the four Modal sheets become two |
| `CycleRing` restyle, `WeekStrip`, `MonthGrid` | ring: adjust; the others new | Today, Calendar, onboarding step 2 | `MonthGrid` merges two grids |

Each new block ships card, preview, guard and BUILDING-BLOCKS row in its PR; each merge lowers its ratchet in `designGuard.test.ts`. The `designsysteem/` card for each block uses the states from flows.md (default, selected, disabled).

## Dependencies (each needs the owner's yes)

| Package | For | Verdict |
|---|---|---|
| `expo-haptics` | the light select haptic and the success haptic | recommended; verify the SDK 57 API at build |
| `expo-blur` | blurred tab bar | optional; without it the bar is the translucent colour from the mockup (`rgba(249,249,249,0.94)`), which needs a named colour |
| `expo-symbols` | SF Symbols | not recommended: iOS only, so Android needs a second icon path; the SVG `Icon` block needs no dependency |
| `@react-navigation/native`, `bottom-tabs`, `native-stack` | native tabs, large titles, swipe-back | only under Q1 B; `react-native-screens` and `react-native-safe-area-context` are already installed |

Animations (check draw, selection) use React Native's built-in `Animated`; no `reanimated` is needed. Reduce Motion is respected.

## PR order

Smallest risk first. One block or screen per PR. Each PR updates the matching Maestro flow, the cards and `flows.md`.

| # | PR | Touches | Risk |
|---|---|---|---|
| 1 | Tokens and contrast: new colours and sizes, additive only; `link` text on grey | `colors.ts`, `tokens.ts`, `tokens.mjs`, plan 7 | low |
| 2 | One button family with the new fill (plan 1) | all screens, mostly style | low-medium |
| 3 | `Icon` set; replace emoji in onboarding, Privacy, Health, avatar | static screens | low |
| 4 | Daily log restyle: `OptionCard`, progress segments, haptic, completion; `lib/dailyFlow.ts` untouched | `components/DailyFlow/` | medium (the heart of the app; add `daily-log.yaml`) |
| 5 | `Card` (plan 2) and `SettingsRow`; You and Settings restyled inside the current sheet | You, Settings, Privacy, Health | medium |
| 6 | Today: ring segments, week strip, range line, outlook on `Card` | `CycleRing/`, `lib/` ring and week functions | medium |
| 7 | `MonthGrid`; Calendar content (still the modal); onboarding step 2 | `Calendar/`, `Onboarding/`, removes `Agenda` | medium |
| 8 | Shell: tabs, large titles, pushed screens, `Sheet` and back link (plan 3 and 4) | `App.tsx`, `You/` | high (rewires navigation; every Maestro flow that taps `Open profile`) |
| 9 | Ground swap to `#F2F2F7`, type and spacing adoption (plan 6), lock, backup, export colour pass | repo-wide values | medium |
| 10 | Dark mode, own spec | all `colors` imports | high; not started here |

Order logic: screens are restyled where they live (PR 4 to 7), then PR 8 moves the finished screens under the tabs, so the navigation change carries no visual change.

## Acceptance criteria

Global
- [ ] `cd femmie && npm run type-check` and `npm test` are green; `npx jest src/__tests__/designGuard` is green with every new block's card, row and guard in the same PR.
- [ ] No hex literal in a component; no new emoji used as an icon after PR 3.
- [ ] Every text/background pair used by the new blocks measures at least 4.5:1 (3:1 for large text and icon glyphs); the numbers are in the PR description.
- [ ] Dynamic Type: at the largest non-accessibility size and at accessibility XXXL nothing is cut off or overlaps, on Today, the daily log, Calendar and You. Checked with `xcrun simctl ui <udid> content_size accessibility-extra-extra-extra-large`.
- [ ] Dark mode: new blocks use tokens only (no literal colours), so PR 10 is a value change. No dark theme ships in this spec.
- [ ] Reduce Motion: no animation runs; the haptic still fires.
- [ ] Each tap target is at least 44 pt; icon-only buttons have an `accessibilityLabel`.

Daily log (PR 4)
- [ ] Step order, answers and saved entries are identical to `assembleEntries` output today (`lib/dailyFlow` tests unchanged and green).
- [ ] Tapping an option selects it, fires a light haptic, advances after 250 ms. No Continue button on single-choice steps.
- [ ] Back keeps answers; close discards; Done saves exactly one log for today.
- [ ] Progress shows one segment per step including the done step; the eyebrow reads "Step n of N" with the real N (5, or 6 on a likely period day).

Today (PR 6)
- [ ] Ring segments are produced by a tested pure function; with no data the ring shows the empty state and the line "Log your period to see predictions".
- [ ] The range line uses the D-031 wording and covers empty, low, normal and overdue.
- [ ] Week strip shows the current Monday-first week with a dot per logged day.

Calendar (PR 7)
- [ ] Day colours match the legend; tapping a day shows its summary; "Today" returns to the current month.
- [ ] `Agenda`, `CalendarModal` and their guard references are gone; `designsysteem/inventaris` counts are refreshed.

You (PR 5, PR 8)
- [ ] Every setting reachable today is reachable in the new grouping; the App lock prompt, reminder permission and Export behave as in flows 6.
- [ ] The You header never claims "stays on this phone" while backup is on.

Shell (PR 8)
- [ ] Three tabs keep their state when switched; the lock screen and shield still cover the whole app.
- [ ] The reminder notification still opens the daily log.

## Maestro flows

One file per screen in `femmie/.maestro/`, using the flow tables in flows.md as the script. Run against a simulator with `clearState`; never against a real backup or production.

| File | Covers | Source table |
|---|---|---|
| `daily-log.yaml` (new) | Today > log today > five answers > done > Today shows "Update today"; back and close | flows 5 |
| `today.yaml` (new) | after onboarding with a date: ring shows "Cycle day", range line, week strip | flows 3 |
| `calendar.yaml` (new) | open the Calendar tab, pick a day, "Today" button | flows 4 |
| `you-settings.yaml` (new) | each setting row, switch values "0" and "1" | flows 6 |
| `tabs.yaml` (new, PR 8) | the three tabs and state kept | flows 1 |
| `app-lock.yaml`, `data-export.yaml`, `persistence.yaml`, `restore-onboarding.yaml` | updated in PR 8 where they tap `Open profile` and `Settings` | existing |

Screenshots in each flow are named by PR for the visual check. Dark mode and the large-text sizes are manual checks with `simctl ui` until PR 10.

## Owner questions (answered 2026-12-06)

Answers, logged as D-036 to D-039 in `docs/DECISIONS.md`: 1 a native iOS tab bar through `react-native-bottom-tabs` (Today, Calendar, You), a compatibility spike first (D-036); 2 A, `link` #B8475F fills buttons (D-038); 3 SF Symbols on iOS via `expo-symbols`, line SVG on Android (D-037); 4 A, only the look plus a light haptic via `expo-haptics` (D-039). The options below are kept for the record.


1. **How is the tab bar built?**
   - A (recommended): Hand-built `TabBar` plus view state in `App.tsx`. No dependency, smallest change, you can see it working in one PR; no swipe-back and no collapsing large titles.
   - B: React Navigation (native-stack and bottom-tabs). The industry standard, real large titles and swipe-back; new dependencies and every screen is touched. Check whether SDK 57 offers native tabs first.
   - C: Keep one screen with sheets, no tab bar. No change, but the Calendar stays hidden behind the ring.
2. **Which pink fills buttons?**
   - A (recommended): reuse the existing `link` colour `#B8475F` as the fill. No new token, white on it is 5.12:1, and `link` is already the pink text colour that passes on the grey ground.
   - B: a new `actionFill` `#C2415E` from the mockup (4.99:1). Matches the mockup exactly; one more colour and a changed handbook rule.
   - C: keep `#D95F78` (3.58:1) and accept the failing contrast. Not advised.
3. **Which icons?**
   - A (recommended): own line-icon set on `react-native-svg`. No dependency, identical on iOS and Android; about 25 icons to draw.
   - B: SF Symbols through `expo-symbols`. The most native on iOS; iOS only, so Android needs a fallback set anyway.
   - C: SF Symbols on iOS and the SVG set on Android. Best look, two code paths to keep in step.
4. **How much of the mockups' extras do we take?**
   - A (recommended): the layout only. No streak, no new symptoms, no per-step skip, no past-day edit, no Period or Cycle length rows. Matches "not more features".
   - B: the layout plus "Skip this step", editing a past day from Calendar and a Cycle length row. Each is small and fixes a gap in flows.md (a partial log cannot be saved today; the onboarding promises a way to change the length).
   - C: everything in the mockups, including the streak and five new symptoms. Needs a spec each; the streak needs a rule for what counts as a day.
