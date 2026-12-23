# Screens and flows

Every screen of the app as it is today, read from the code on branch `feat/lock-export` (Expo 57, React Native 0.86). The to-be design is in `femmie/specs/ios-redesign.md`; this page is the as-is, so a redesign PR can say "this screen, this step" and so the flow tables double as the Maestro e2e script (flows live in `femmie/.maestro/`).

Paths are under `femmie/src/` unless they start with `App.tsx`. Block names are the handbook cards (see Building blocks). "Hand-built" means styled inside the screen file and not yet a shared block. Maestro matches the visible text or the `accessibilityLabel`; the tables quote both where they differ. Only `LockScreen` has `testID`s (`lock-screen`, `privacy-shield`).

Where the project docs and the code disagree, the code wins and the gap is listed under "Mismatches" at the end.

## 1. Shell and gates

Entry: `App.tsx`. Order of what wraps what: `GestureHandlerRootView` > `AuthProvider` > `AppLockGate` > `AppGate` > `AppShell` or `OnboardingScreen`.

| Gate | Shows | Leaves when |
|---|---|---|
| `AppLockGate` | blank background until the lock setting is read (3 s timeout, then it locks); `LockScreen` when locked; `LockScreen` without a button (the shield) when the app is inactive | OS prompt succeeds (section 9) |
| `AppGate` | empty splash (background colour) while auth loads or the encrypted log store hydrates | both done |
| `AppGate` | `OnboardingScreen` when `shouldShowOnboarding` (`lib/onboarding.ts`) | `finishOnboarding` stores the cycle length, seeds a placeholder period start (`seeded: true`) when a date was given, and marks onboarding done |
| `AppShell` (`components/Shell/`) | the system tab bar (`TabView` from `react-native-bottom-tabs`, D-036) with three scenes, Today, Calendar and You, and `DailyFlow` as a fullscreen modal over them | never leaves |

The tab bar is the native iOS one (icons are SF Symbols: `circle.circle`, `calendar`, `person.crop.circle`; tint `actionFill`); there is no React Navigation. Scenes stay mounted, so each tab keeps its state (Calendar month and day, the view open in You). The lock gate wraps the whole `AppShell`: nothing renders while locked. `AppEffects` (`components/Shell/AppEffects.tsx`, mounted once by `AppShell`) runs the backup watchers, deletes leftover export files on cold start, keeps the 21:30 reminder scheduled and opens `DailyFlow` when the reminder notification is tapped.

| Tab | Scene | Title |
|---|---|---|
| Today | `Shell/TodayScreen.tsx` | native large title "Today", collapses to a small centred title on scroll (section 3) |
| Calendar | `Calendar/CalendarScreen.tsx` | native large title "Calendar", "Today" as a bar button on the right (section 4) |
| You | `You/YouScreen.tsx` | native large title "You"; Health, Privacy and Settings push with the system slide and the system back, labelled "You" (section 6) |

Every tab is a `NativeStack` (`common/NativeStack.tsx`, D-044): a real `UINavigationController` from `react-native-screens`, so the bar is the system one (large title, collapse on scroll, back button, edge swipe). Scenes never import `react-native-screens`; the wrapper does.

Each scene sits in a view with the bar's measured height plus 5 pt (`tabBarClearance`, `lib/tabBar.ts`; 88 pt on an iPhone 16 and as the fallback) of bottom padding, because the native bar floats over the scene and adds nothing to its safe area; the last rows of a long page are reached by scrolling. Maestro counts a row behind the bar as visible, so flows `scroll` before tapping the last row of Settings.

Modals that stay modals: `DailyFlow` (fullscreen over the tabs) and the Backup flow when started from onboarding. Export and the wipe confirm are native form sheets of the stack (`Sheet`, D-045).

### Flow table: shell

| # | Step | Screen | User action | Result |
|---|---|---|---|---|
| 1 | Open the app | any tab | none | tab bar with Today, Calendar, You; Today selected |
| 2 | Switch tab | tab bar | tap `Calendar` or `You` | that scene; the others keep their state |
| 3 | Ring | Today | tap `Open calendar` | Calendar tab |
| 4 | Log | Today or Calendar | tap `Start today`, `Update today` or `Log today` | DailyFlow covers the tab bar |
| 5 | Reminder | notification | tap it | DailyFlow opens |

## 2. Onboarding

Host: `components/Onboarding/OnboardingScreen.tsx`. Three steps (`ONBOARDING_STEPS` in `lib/onboarding.ts`): `privacy`, `cycleDate`, `cycleLength`. Header on every step: the `Stepper` block ("Step N of 3", segmented bar, back chevron from step 2). Background `background`, no sheet.

### 2.1 Step 1, welcome (`Step1Privacy.tsx`)
- **Purpose:** state the privacy promise, then start.
- **Layout:** eyebrow "Welcome to", title "Femmie" (40/800), subtitle "Private by design."; three promise rows (`Icon` lock, block, trash at 24 pt + text); at the foot `Button` "Sounds good →" (shadow) and a `LinkButton` "Restore from backup".
- **Copy:** "Encrypted on your device. Only you can read it." / "No ads and no trackers. We never sell your data." / "You can delete your data, on your phone and in your backup."
- **Blocks:** `Stepper`, `Button`, `LinkButton`, `Icon`. Hand-built: promise rows.
- **Exit:** "Sounds good →" goes to 2.2. "Restore from backup" opens the Backup flow at sign-in (section 8, S5) inside onboarding with a hand-built "‹ Back" header (disabled while a call runs).
- **After restore (D-012):** backup on and at least one day restored: onboarding is done and the app opens on Today. Anything else (empty backup, S8 "start over", Back): step 2.2. S8 "Not now" returns to step 2.1 (D-013).
- **States:** none (static).

### 2.2 Step 2, last period (`Step3CycleDate.tsx`)
- **Purpose:** seed the first cycle so Today is alive on day one.
- **Layout:** title "When did your last period start?", body "Helps Femmie predict your next cycle. Skip if you're not sure."; `MonthGrid` in `pick` mode (white card: month name, previous and next as 44 pt icon buttons, weekday letters, 38 pt day circles); foot: `Button` "Next →" and a `LinkButton` "Skip for now".
- **Behaviour:** future days are disabled and the days of other months are blank (no cell, no label); the next-month button is disabled on the current month; tapping a day selects one (single select, filled with `actionFill`); today is bold in the link colour; "Next →" is disabled until a day is chosen.
- **Day cell accessibility label:** exactly the ISO date (`2026-12-01`), no suffix. Maestro uses the regex `\d{4}-\d{2}-01`. The nav buttons read "Previous month" and "Next month".
- **Exit:** "Next →" passes the date; "Skip for now" passes `null`; both go to 2.3. Back chevron goes to 2.1.
- **Blocks:** `MonthGrid` (pick), `Button`, `LinkButton`.

### 2.3 Step 3, cycle length (`Step4CycleLength.tsx`)
- **Layout:** title "How long is your cycle?", body "The number of days from one period to the next. Most are 24 to 32. You can change this later."; card with a big number (64/800 pink), "days", a decorative track, scale ends 21 and 35, and two round buttons "–" (label "Shorter cycle") and "+" ("Longer cycle"); foot `Button` "Done".
- **Behaviour:** starts at 28, range 21 to 35, buttons disable at the ends.
- **Exit:** "Done" completes onboarding (`finishOnboarding`) and the app shows Today.
- **Note:** "You can change this later" has no matching setting today (see Mismatches).

### Flow table: onboarding

| # | Step | Screen | User action | Result |
|---|---|---|---|---|
| 1 | Fresh install | 2.1 | none | Shows "Femmie", `Continue` button (accessibilityLabel of "Sounds good →") |
| 2 | Welcome | 2.1 | tap "Continue" | 2.2, Stepper "Step 2 of 3" |
| 3 | Pick a date | 2.2 | tap a day cell | Day gets the pink fill; "Next →" enabled |
| 3b | Skip | 2.2 | tap "Skip for now" | 2.3, no seeded log |
| 4 | Next | 2.2 | tap "Next →" | 2.3 |
| 5 | Length | 2.3 | tap "Longer cycle" twice | Big number reads 30 |
| 6 | Done | 2.3 | tap "Done" | Today with the tab bar visible; ring shows a countdown when a date was picked |
| 7 | Restore path | 2.1 | tap "Restore from backup" | S5 sign-in (section 8) |

## 3. Today

Host: `components/Shell/TodayScreen.tsx`, the Today tab. Purpose: one calm look at where she is in her cycle, and one action: log today. Restyled in redesign PR 6 (look only, no new feature).

**Layout, top to bottom** (one scrolling page)
1. The native large title "Today" in the bar, collapsing to a small centred "Today" on scroll (`NativeStack`, D-044). The first line of the content is the date ("Sunday 6 December", 13/600 secondary, `lib/weekStrip.longDate`). No avatar button: You is a tab.
2. `CycleSummary` (`components/CycleRing/CycleSummary.tsx`): `CycleRing` 260 pt (stroke 16, track `border`), then `PredictionLine`.
   - Segment arcs come from `lib/ringSegments.buildRing`: period (`periodConfirmed`, solid), fertile window (`fertile`, solid), expected next period (the prediction window, `periodPredicted` at 35% opacity, dashed). They follow the same phase model and the same prediction as the line under the ring. The circle stands for one cycle; it stretches when the expected window or today lies beyond the cycle length, so the arcs never overlap at 12 o'clock.
   - A white marker with a navy border sits on today.
   - Centre: a caption "Cycle day N" (15/600 secondary), the big number (64/800, `ui-rounded` on iOS, follows Dynamic Type up to 1.2 times), a label, and a chip with the phase name (a dot in the phase colour).
   - The ring is one element: `accessibilityLabel` "Open calendar", its `accessibilityValue` reads "Cycle day 14 of about 29, fertile window". Tapping it switches to the Calendar tab (section 4).
   - `PredictionLine`: first line 17/600, range and notes 15 secondary, basis 13 secondary. Copy unchanged (D-031).
3. `WeekStrip` (`components/common/WeekStrip.tsx`): a `Card` with this week, Monday first. Weekday letter, day number in a 34 pt circle (today filled with `actionFill`), a pink dot under every day that has a log. Display only.
4. `TodayOutlookCard` (`components/TodayOutlook/`) on `Card`: `chart` icon and the title "Today's outlook" (15/600), headline "Day N · Phase", dotted observations, suggestion, footer with the data basis. Hidden when "Mute phase content" is on.
5. `Button` primary at the foot of the content (not floating, scrolls with the page): "Start today", or "Update today" when today has a log (the label and the `accessibilityLabel` are the same).

**Ring text**
- Predictable: big number is days to the next period; label "days to period", "day to period" or "period due" (0 or less); caption "Cycle day N".
- Not predictable: big number is the cycle day, caption "Cycle day", the phase in the chip; with no data "—" and "No data yet", no chip, no arcs, no marker.
- Open decision: the redesign spec (conflict 9) wants "Cycle day N" as the big number with the countdown on the range line. Not decided by the owner, so the earlier decision (UX #15, #18) stands.

**PredictionLine states** (`components/CycleRing/PredictionLine.tsx`, range spec D-031)
| State | When | Text |
|---|---|---|
| empty | no cycle day | "Log your period to see predictions" |
| normal | a period start exists | "Next period ~ 12 Dec", range "10 Dec–15 Dec", the irregular note when cycles vary, the basis line |
| overdue | today is after the window end | "Period may be late" and the range |

A window is always shown once a period start exists, so there is no "low confidence" state any more.

**TodayOutlookCard states:** hidden (muted); placeholder "Once you have logged a few cycles, this shows what your own history tends to look like around this point." or "No clear pattern for this point in your cycle yet."; ready (observations and suggestion).

**Blocks:** `Button`, `Card`, `WeekStrip`; the ring is `CycleRing`. Hand-built: the header (until PR 8b).

**Entry:** after onboarding or app start, or the Today tab. **Exit:** the tab bar, ring (Calendar tab), button or reminder tap (DailyFlow).

### Flow table: Today

| # | Step | Screen | User action | Result |
|---|---|---|---|---|
| 1 | Open the app | Today | none | tab bar visible; `Start today` below the ring, scroll to it |
| 2 | Open the calendar | Today | tap `Open calendar` (the ring) or the `Calendar` tab | Calendar tab, title "Calendar" |
| 3 | Open You | Today | tap the `You` tab | You tab, title "You" |
| 4 | Start logging | Today | tap `Start today` | DailyFlow, first question |
| 5 | After saving | Today | DailyFlow "Done" | Button reads "Update today"; today's week dot is filled |

## 4. Calendar tab

`components/Calendar/CalendarScreen.tsx`, the Calendar tab (redesign PR 8a; it was a `pageSheet` modal). **Purpose:** look at the cycle month by month, past and expected. **Entry:** the `Calendar` tab or the Today ring. **Exit:** another tab.

**Layout:** the native large title "Calendar" with a native bar button "Today" on the right (jumps to the current month and selects today, `NativeStack` `action`). The content is a scroll view on `background`:
- `MonthGrid` in `display` mode: a white card with the month name, previous and next (44 pt), weekday letters and 38 pt day circles. Today is filled `actionFill`, period days `periodConfirmed`, fertile days `fertileAccent`, expected days get a dashed `link` ring, a dot under a logged day, the selected day a `text` ring. A legend sits under the card: Period, Expected, Fertile window.
- The selected day: a caption in `SectionLabel` ("SUNDAY 6 DECEMBER · CYCLE DAY 14", no cycle day when unknown) over an inset grouped `Card` with one row per logged entry ("Flow" "medium"), or the state ("Expected period", "Fertile window") when the day has no log of its own, or "Nothing logged". From `lib/dayDetail`.
- When the selected day is today: a `Button` "Log today" (nothing logged yet) or "Update today".
- A day reads "2026-12-06, Period, today, logged" (ISO date, state, today, logged).
- The fertile and expected windows come from `lib/calendar.buildCalendarDays`, which uses the cycle length from onboarding until history takes over, like the ring.

**Behaviour:** tapping a day selects it and shows its summary. "Log today" or "Update today" opens DailyFlow for today over the tabs. A past day cannot be edited (a later feature). The tab keeps its month and selected day while another tab is shown; "Today" brings it back.

**States:** empty (no logs: no dots or colours, today selected, "Nothing logged"); no loading or error state (all local).

**Blocks:** `MonthGrid`, `Card` (grouped), `SectionLabel`, `Button`, `LinkButton`. Hand-built: the header and the detail rows.

| # | Step | Screen | User action | Result |
|---|---|---|---|---|
| 1 | Open | Today | tap `Open calendar` or the `Calendar` tab | "Calendar" visible, today selected |
| 2 | Pick a day | Calendar | tap a day | caption and rows show that day; no "Log today" unless it is today |
| 3 | Other month | Calendar | tap `Previous month` | the month before; "Today" brings it back |
| 4 | Log | Calendar | tap "Log today" or "Update today" | DailyFlow opens on today, over the tab bar |
| 5 | Leave | Calendar | tap the `Today` tab | back on Today |

## 5. DailyFlow, the step-by-step log

`components/DailyFlow/DailyFlow.tsx`, full-screen modal (slide up, not a page sheet). Rules in `lib/dailyFlow.ts` (pure, tested). This is the Duolingo-like ritual the owner wants to keep.

**Frame (every step):** the `Stepper` block, variant `log`: a back chevron `Icon` (label "Back"), a segmented progress bar (one 6 pt segment per step including the done step, filled up to and including the current step, `actionFill` on `border`, role progress bar) and a close `Icon` (label "Close"). Below it, scrollable with 20 pt side padding: the eyebrow "Step N of M" (15/600, `link`; M is the real step count, 5 or 6 on a likely period day), the question (30/800, left-aligned) and a one-line hint ("Pick the one that fits best." for single choice, "Tap all that apply." for symptoms). The done step has no eyebrow.

**Step order** (`buildFlowSteps`): `mood, energy, sleep, symptoms, insight`; on a likely period day `flow` is added in front, so six steps. The progress bar counts the insight step.

**Behaviour:**
- Single-choice steps (flow, mood, energy, sleep) save the answer to local state and advance on tap. There is no skip and no "Next" button on them; the only ways forward are an answer or leaving.
- Back goes one step; on the first step Back closes. Answers stay when going back.
- Nothing is saved until "Done" on the last step. Close, Back on the first step or the system back discards everything.
- "Done" saves one `DailyLog` for today with `saveLog`, which replaces the whole day. A re-log ("Update today") starts with empty answers, so an update overwrites earlier entries of that day.
- A light selection haptic fires on every pick and on every chip toggle; a success haptic fires when the done step shows (also under Reduce Motion). A picked card stays on screen for 250 ms and then the step advances; taps during those 250 ms are ignored, and Back or Close during them cancels the advance. No animation between steps.

**Steps**

| Step | Question | Options | Look | Saved as |
|---|---|---|---|---|
| flow (period days only) | "Period flow today?" | Light, Medium, Heavy, No flow | four `OptionCard`s (drop icons with 0, 1, 2 levels and a slashed drop) | `menstrual_flow` = light/medium/heavy; "No flow" saves nothing |
| mood | "How's today?" | Great, Good, Okay, Low, Rough | five `OptionCard`s in a column (face icons) | `mood` = great, good, okay, low, bad |
| energy | "How's your energy?" | Empty, Low, Okay, Good, High | same cards, battery icons (five levels) | `energy` 1 to 5 |
| sleep | "How did you sleep?" | Poor, Meh, Okay, Good, Great | same cards, one moon icon (the label tells the levels apart) | `sleep_quality` 1 to 5 |
| symptoms | "Anything else?" | Cramps, Headache, Bloating, Fatigue, Spotting, Clots | wrapping text-only `OptionCard` chips, 44 pt; picked = tint fill and action border | each picked id saved (scales as 3, booleans as true) |
| insight | none | none | a check that draws itself inside a ring (600 ms, static under Reduce Motion), "Logged for today" (30/800), "Day N of your cycle." when the cycle day is known, card "Insight of the day" with the insight or "Keep logging and your personal patterns will start to appear here.", "See you tomorrow", `Button` "Done" | triggers the save |

The symptoms step has a `Button`: "All good" when nothing is picked, "Next" otherwise. It is the only way to skip a question, and it only skips this one.

**Blocks:** `Stepper` (log), `OptionCard` (card and chip), `Icon`, `Button` (symptoms, done). Hand-built: insight card (waits for `Card`, plan step 2) and the done check (`LoggedCheck`, React Native `Animated` on SVG, no reanimated). No emoji.

**Accessibility:** each option is a button with its label and a `selected` state; the question and the done title are headers; the progress bar is one element labelled "Progress". Cards and chips grow with Dynamic Type (minimum heights, no fixed text heights).

**States:** no empty, loading or error state. The insight comes from `insightOfTheDay` (today's outlook first, then the strongest correlation), computed before the save; null gives the default line.

### Flow table: daily log (non-period day)

| # | Step | Screen | User action | Result |
|---|---|---|---|---|
| 1 | Start | Today | tap `Start today` | Eyebrow "Step 1 of 5", question "How's today?", one of five segments filled |
| 2 | Mood | mood | tap `Good` | Advances to "How's your energy?" |
| 3 | Energy | energy | tap `Okay` | "How did you sleep?" |
| 4 | Sleep | sleep | tap `Great` | "Anything else?" |
| 5 | Symptoms | symptoms | tap `Cramps`, then "Next" (or "All good" with none) | "Logged for today" |
| 6 | Done | insight | tap "Done" | Modal closes; Today button reads "Update today" |
| 7 | Back | any | tap `Back` | previous step with the answer still marked |
| 8 | Leave | any | tap `Close` | modal closes, nothing saved |

On a likely period day insert "Period flow today?" before step 2 (tap `Medium`).

## 6. You tab and Settings

`components/You/YouScreen.tsx`, the You tab (redesign PR 8a; it was a `pageSheet` modal). The routes are `lib/youStack.ts`: the list, then Health, Privacy or Settings, then Backup steps on top of Settings. `common/NativeStack` renders them as a native stack: the list has the large title "You"; the other screens push with the system slide and the system back button, labelled with the title below ("You", "Settings", "Backup"). The edge swipe and the long-press back menu pop too, and the state follows (`lib/nativeStack.popRoutes`). While a Backup call runs the back button is hidden and the swipe does nothing. The tab keeps its stack while another tab is shown.

**You list:** one inset grouped `Card` of three `SettingsRow` links, each a coloured icon tile (heart on `tileRed`, lock on `tileBlue`, gear on `tileGrey`), the label and a chevron: Health, Privacy, Settings (labels "Health", "Privacy", "Settings"). The tab ground stays `background`; the rows are white with hairlines inset after the tile.

### 6.1 Settings (`components/You/SettingsScreen.tsx`)
Scrolling page of sections, each a `SectionLabel` (regular) over a grouped `Card`:
| Section | Content | Block |
|---|---|---|
| Backup | `BackupSection` card (section 8, S1) | hand-built card with `Button` |
| Privacy | "App lock", hint "Ask for Face ID when you open Femmie" (method varies), switch, lock icon on `tileBlue` | `SettingsRow` |
| Notifications | "Daily reminder", "A gentle nudge at 21:30 each evening", switch, moon icon on `tileIndigo` | `SettingsRow` |
| Home | "Mute phase content", "Hides the Today's outlook card and its cycle-phase notes", switch, no-entry icon on `tileOrange` | `SettingsRow` |
| Your data | "Export my data", "Save a copy of your logs", chart icon on `tileGreen`, chevron; then "Doctor report", "A PDF for your appointment", chart icon on `tileBlue`, chevron | `SettingsRow` (two rows in one grouped `Card`) |

- **App lock:** both on and off first run the OS prompt (Face ID, Touch ID or passcode); cancel leaves the switch where it was. The switch is disabled until the lock info loads, and when the device has no passcode and the lock is off (the hint then says why).
- **Daily reminder:** on asks for notification permission and schedules a daily 21:30 notification "How was your day?" / "Take a moment to log how you felt today."; off cancels it. A denied permission leaves the switch on without a schedule.
- **Switch accessibility:** the OS switch reports "0" or "1" as its value, which Maestro uses (`text: "0", rightOf: "App lock"`).

### 6.2 Export (`components/You/ExportSheet.tsx`)
A `Sheet` (native form sheet sized to its content, grabber, title "Export your data") over Settings; swipe down or Cancel closes it. Swipe down does nothing while a file is being made. Body: `Notice` "The file is not encrypted. Anyone who gets it can read your cycle data. Share it only with people and places you trust."; "It is created on this phone and never sent to Femmie."; "Included: your daily logs and your cycle length. Not included: your backup, your account and your keys."; `Button` "Export as JSON", `Button` secondary "Export as CSV", `LinkButton` "Cancel".
- **States:** empty ("Nothing to export yet.", both buttons disabled); busy (buttons disabled, CSV shows a spinner, Cancel disabled); error `ErrorLine` "Couldn't create the file. Try again."
- **Result:** the OS share sheet with `femmie-export-YYYY-MM-DD`; the file is deleted afterwards and on cold start.

### 6.2b Doctor report (`components/You/DoctorReportSheet.tsx`)
A `Sheet` over Settings, title "Doctor report", built like Export from existing blocks (no new block, so no handbook card). Body: "A PDF of your periods, cycle lengths, and what you logged. It is created on this phone and never sent to Femmie."; a wrapping row of four `OptionCard` chips (Last 3 months, Last 6 months selected by default, Last 12 months, All time); a preview line ("9 periods, 8 cycles", "1 period, no full cycle yet", "No periods in this range.", or "Nothing to report yet." on an empty store); `Notice` with the unencrypted-file warning; the "Included / Not included" line; `ErrorLine`; `Button` "Create PDF" (primary, "Creating..." while busy, disabled with no logs) and `LinkButton` "Cancel". The range is not remembered.
- **Result:** the OS share sheet with `femmie-report-YYYY-MM-DD.pdf` (A4, light colours always); the file is deleted afterwards and by the next cleanup. With app lock on, the OS prompt comes first.
- **PDF content:** header (title, range, date made), summary line (2 or more cycles), periods table (start, length, cycle length, long-cycle footnote, "estimated" mark), expected next period (D-031 range and basis), flow per period, symptom summary per logged category. Built in `lib/doctorReport` and `lib/doctorReportHtml`; printed by `services/doctorReport` with `expo-print`.
- **Blocks:** `Sheet`, `OptionCard` (chip), `Notice`, `ErrorLine`, `Button`, `LinkButton`.

### 6.3 Privacy (`components/PrivacyScreen/PrivacyScreen.tsx`)
Scrolling page: title "Your privacy" and an intro; sections "What Femmie stores" (info rows with an `Icon`), "Where it lives" (info rows and a pill with a lock `Icon` and "Encryption active", or a warning `Icon` and "Encryption key not loaded"), "What our server sees" (lines depend on backup state), "Legal access to your data", "Delete your data". All text comes from `lib/privacyCopy.ts`, per backup state (`none`, `on`, `paused`).
- **Delete:** `Button` variant danger "Delete all my data" (shows "Deleting…" while running) opens `WipeConfirmSheet`: a `Sheet` "Delete everything?", body from `wipeSheetBody` (three variants: signed in, signed out with a known backup, none), a solid red "Delete everything" and a secondary `Button` "Cancel". Failure paths are native alerts: "Nothing was deleted" (Try again, "Delete from this phone only" destructive, Cancel), "Not everything was deleted", "Account deleted", "Your data is deleted" (login kept, shared with another app).
- **Blocks:** `SectionLabel`, `Card`, `Sheet` (through `WipeConfirmSheet`). `Button` (delete). Hand-built: info rows, pill.

### 6.4 Health (`components/HealthIntegration/HealthIntegrationScreen.tsx`)
Title "Health & Fitness" with a platform badge ("Apple Health" or "Health Connect") and, once access is granted, a "Sync now" `Button` (compact, spinner while syncing). Under it a banner by permission state:
| State | Banner |
|---|---|
| not asked | "Connect Apple Health", "Allow Femmie to read health data and write cycle events to Apple Health.", `Button` (secondary) "Grant access" |
| denied | "Permission denied", the Settings path, `Button` (secondary) "Open Settings" |
| unavailable | "<platform> not available" and the reason, no button |
| granted | no banner |
Then sections "Reading from <platform>" and "Writing to <platform>", each a list of `DataTypeRow` (`Icon`, label, read or write tag, last sync, OS switch to pause), and "Sync activity" (audit log, "Clear" action). The audit log stores status only, never values.
**Blocks:** `SectionLabel`, `Card` (rows), `Button`. Hand-built: header, banner, `DataTypeRow`.

### Flow table: You and Settings

| # | Step | Screen | User action | Result |
|---|---|---|---|---|
| 1 | Open | any tab | tap the `You` tab | List with Health, Privacy, Settings |
| 2 | Settings | You list | tap `Settings` | Settings, title "Settings", system back "You" |
| 3 | Lock on | Settings | tap the "App lock" switch (value "0") | OS prompt; after success the value reads "1" |
| 4 | Reminder | Settings | tap the "Daily reminder" switch | permission prompt once; value "1" |
| 5 | Mute outlook | Settings | tap "Mute phase content" | Today's outlook card disappears on Today |
| 6 | Export | Settings | tap "Export my data" | "Export your data" with the unencrypted warning |
| 7 | Export JSON | Export | tap "Export as JSON" | OS share sheet "femmie-export-..." |
| 7b | Doctor report | Settings | tap "Doctor report" | Sheet "Doctor report", "Last 6 months" selected, warning, "Create PDF" |
| 7c | Range | Doctor report | tap "Last 12 months" | chip selected, preview "9 periods, 8 cycles" (demo data) |
| 7d | Create | Doctor report | tap "Create PDF" | OS share sheet "femmie-report-..." |
| 8 | Privacy | You list | tap `Privacy` | "Your privacy" |
| 9 | Delete | Privacy | tap `Delete all my data`, then "Delete everything" | wipe runs, app returns to onboarding |
| 10 | Health | You list | tap `Health` | "Health & Fitness" |
| 11 | Back | Settings | tap back "You", or swipe from the left edge | the You list; state in step |
| 12 | Leave | any view | tap the `Today` tab | back on Today |

Test caution: the delete flow wipes the device; run it on a simulator with test data only.

## 7. Where logs enter and leave

Logs enter from DailyFlow (today only), from onboarding (one seeded placeholder) and from backup restore (merged, newest wins per day). They leave through Export, backup upload and the wipe. Nothing leaves in plaintext (Export is an explicit, warned exception).

## 8. Backup flow

`components/Backup/`. Started from the Settings card (S1) or from onboarding (S5). In You, each step is pushed on the native stack (`lib/youStack`, rendered with `BackupStepView`): the system back goes one step back, a finished flow replaces the steps, and while a call runs the back button is hidden and the swipe is off. Onboarding hosts the same steps in `BackupFlow.tsx`, which keeps its own stack and shows the in-screen `BackLink`. The page parts are the `ui.tsx` blocks: `Screen`, `Title`, `Lead`, `InfoCard`, `Notice`, `ErrorLine`, `Field`, `ReadOnlyField`, `BackLink`, `ConsentRow`, plus `Button` and `LinkButton` from `components/common/`. All strings are in `lib/backupStatus.ts`; the spec is `femmie/specs/encrypted-backup.md`.

| Spec | Step kind | File | Purpose |
|---|---|---|---|
| S1 | none (card in Settings) | `BackupSection.tsx` | status and the next action |
| S2 | `enable` (and `finish`, `replace`) | `EnableBackupStep.tsx` | turn on backup |
| S3 | not built | none | confirm email (the project does not require it) |
| S4 | `recoveryCode` | `RecoveryCodeStep.tsx` | show a new recovery code |
| S5 | `signIn`, then `restored` | `SignInStep.tsx` | restore on a new phone |
| S6 | not built | none | reset password by email (no mail domain) |
| S7 | `recoveryEntry` | `RecoveryCodeEntryStep.tsx` | type the recovery code |
| S8 | `cantUnlock` | `CantUnlockStep.tsx` | cannot unlock |

### S1 card (inside Settings)
White card: icon (cloud with a check or a slash, or a spinner), title, body, up to two buttons. State comes from `deriveCardState`:
| State | Title | Buttons |
|---|---|---|
| off | "Backup is off" | "Turn on backup" (primary), "I already have a backup" (link) |
| signedOut | "Signed out of backup" | "Sign in", "Turn on backup" |
| noKey | "Finish setting up backup" | "Finish setup" |
| syncing | "Backing up…" and "n of m days" | none |
| upToDate | "Backup is on", "Last backed up today at 21:34." | "Back up now" |
| pending | "Backup is on" and "n days waiting to back up." | "Back up now" |
| offline | "Waiting for a connection" | "Try again" |
| unavailable | "Backup is unavailable right now" | "Try again" |
| needsSignIn | "Sign in again to keep backing up" | "Sign in" |
| locked | "Unlock your backup" | "Enter recovery code" |
Under the card when backup is on: "Signed in as <email>"; a warning row "Recovery code not saved" with a link "Create recovery code"; "<n> entries in your backup couldn't be read and were skipped."; a "New recovery code" row (alert "Create a new recovery code?", "Your old code will stop working.", Cancel or Create); a "Sign out" row (alert "Sign out of backup?", destructive "Sign out"). A notice "Your backup was deleted from another device. The logs on this phone are untouched." shows when relevant.

### S2 Turn on backup (`enable`)
`BackLink` only when reached from another step. Title "Turn on backup", lead, an `InfoCard` with three points, `Field` Email, `Field` Password (helper "At least 10 characters. Your phone turns it into a sign-in code, and we never get the password itself, unless you choose "Sign in the old way"."), `Field` "Repeat password", a `Notice` about recovery, a `ConsentRow` "Back up my cycle logs", an `ErrorLine`, `Button` "Turn on backup" (disabled until fields are valid and consent is on; "Securing your backup…" while busy), a `ConsentHint`, and a `LinkButton` "I already have a backup" (goes to S5). Variant `finish`: title "Finish setting up backup", email read-only, one password field, button "Finish setup". Variant `replace`: has Back and the label "Replace backup..." (confirm alert "Replace your backup?").
Errors (`ErrorLine`): invalid email, "Use at least 10 characters.", "The passwords don't match.", "This email already has a backup. Sign in instead.", "You're offline. Connect to the internet and try again.", "Too many attempts. Wait a few minutes and try again.", "Backup is unavailable right now. Nothing was changed. Try again later."

### S4 Save your recovery code
Reached from Settings ("Create recovery code", "New recovery code"), not from setup (D-006). Title "Save your recovery code", lead, a code box of six 4-character groups (selectable), `Button` secondary "Share or save…" (OS share sheet), hint, a checkbox row "I've saved my recovery code", `Button` "Done" (disabled until checked). The hand-built checkbox is not the OS control.

### S5 Restore your backup
Title "Restore your backup", lead "Sign in to bring your logs back to this phone.", `InfoCard` notes (logs on this phone are kept; the seeded date is replaced), Email, Password, `ConsentRow`, `ErrorLine`, `Button` "Sign in" (progress label "Unlocking your backup…", then "Restoring n of m days…"), `ConsentHint`, and after a wrong password a "Made your account before backup existed?" link "Sign in the old way". Success view (`restored`): title "Your logs are back", "n days restored to this phone." (or "Backup is on", "There was nothing to restore yet."), `Button` "Done". A sign-in that cannot unwrap the key goes to S7 when a recovery wrap exists, otherwise to S8.

### S7 Enter your recovery code
`BackLink` (onboarding only; in You the system back), title "Enter your recovery code", lead "Type the 24-character recovery code you saved.", `Field` (monospace, auto-capital, groups inserted as you type, max 29), `ErrorLine` "That code doesn't unlock this backup. Check for typos.", `Button` "Unlock backup", `LinkButton` "I don't have my recovery code" (goes to S8).

### S8 We can't unlock this backup
`BackLink` (onboarding only; in You the system back), title "We can't unlock this backup", lead "Without your old password or your recovery code, nobody can read this backup. That includes us.", then either "The n days on this phone are safe. You can start a new backup from them." with a danger `Button` "Replace backup with this phone's logs" (confirm alert), or "There are no logs on this phone. Starting over deletes the old backup." with "Delete old backup and start over"; and a `LinkButton` "Not now".

### Flow table: backup

| # | Step | Screen | User action | Result |
|---|---|---|---|---|
| 1 | Open | Settings | scroll to the Backup card | "Backup is off" |
| 2 | Start | S1 | tap "Turn on backup" | S2 pushed, system back "Settings" |
| 3 | Fill | S2 | type email, password twice | Button still disabled |
| 4 | Consent | S2 | tap "Back up my cycle logs" | Button enabled |
| 5 | Submit | S2 | tap "Turn on backup" | "Securing your backup…", then Settings with "Backup is on" |
| 6 | Code | S1 | tap "Create recovery code" (warning row) | S4 with six groups |
| 7 | Save | S4 | tap the checkbox, then "Done" | back to Settings; the warning row is gone |
| 8 | Restore | onboarding 2.1 | tap "Restore from backup" | S5 |
| 9 | Sign in | S5 | email, password, consent, "Sign in" | "Your logs are back" or S7 or S8 |
| 10 | Not now | S8 | tap "Not now" | onboarding 2.1 (or Settings) |

Backup calls hit the real Supabase project. Run these against the test backend (`src/testing/fakeBackend.ts` for unit tests, a disposable account for e2e); never against a real user's backup.

## 9. Lock screen and privacy shield

`components/AppLock/LockScreen.tsx`, gated by `AppLockGate.tsx`; rules in `lib/appLock.ts`. The block reads no store, so it can never show a date, a cycle day or a count.

**Layout:** background colour, the wordmark "Femmie" (header role). With `onUnlock` (the lock): title "Femmie is locked", `Button` ("Unlock with Face ID", "Unlock with Touch ID", "Unlock with passcode" or plain "Unlock" when the device has no usable secret), and an alert line "Couldn't unlock. Try again." after a failed attempt. Without `onUnlock` (the shield): wordmark only.

**Behaviour:**
- Cold start with the lock on: locked before any screen renders, and the OS prompt "Unlock Femmie" opens by itself.
- Backgrounded for 60 s or more: locked on return. Under 60 s: no lock.
- The shield shows while the app is inactive (app switcher, Control Centre) and while the OS prompt is up.
- While locked or shielded the main tree is unmounted, so no health data sits behind the overlay.
- Cancelled prompt: stays locked, button available. No passcode left on the device: the lock switches itself off so she is never stranded; any other failure stays locked with the error line.

| # | Step | Screen | User action | Result |
|---|---|---|---|---|
| 1 | Turn on | Settings | switch "App lock" on | OS prompt, switch value "1" |
| 2 | Relaunch | cold start | `launchApp` | `lock-screen` visible, "Femmie is locked" |
| 3 | Unlock | lock | pass Face ID (outside Maestro, see `.maestro/scripts/run-app-lock.sh`) | Today |
| 4 | Switcher | any | send the app to the background | `privacy-shield` shows the wordmark only |

## 10. Building blocks per screen (summary)

| Block (card) | Used by |
|---|---|
| `Button` (primary) | Onboarding 1 to 3, Today, DailyFlow (symptoms, done), Export, Doctor report, LockScreen |
| `Stepper` | Onboarding (variant onboarding), DailyFlow header (variant log) |
| `OptionCard` | DailyFlow (cards and chips) |
| `Icon` | Onboarding 1, MonthGrid nav, You list, Privacy, Health, Backup S1, DailyFlow (every answer icon) |
| `SectionLabel` | Settings, Privacy, Health |
| `SettingsRow` | Settings (App lock, Daily reminder, Mute phase content, Export my data, Doctor report), the You list |
| `LockScreen` | AppLockGate (lock and shield) |
| `Button` (secondary, danger, busy), `LinkButton` | Backup S2 to S8, Export (CSV, Cancel), Onboarding 1 and 2 (Restore from backup, Skip for now), Health (Sync now, Grant access), Privacy (Delete all my data) |
| `Field`, `ReadOnlyField`, `ConsentRow`, `Notice`, `ErrorLine`, `InfoCard` | Backup S2 to S8, Export |
| `BackLink` | onboarding restore and the Backup steps inside onboarding (You uses the system back) |
| `NativeStack` | Today, Calendar, You and its pushed views, Backup steps in You, `Sheet` host |
| `Sheet` | Export, Doctor report, `WipeConfirmSheet` |
| `Card` | Privacy (plain), Health (rows), Settings and the You list (grouped), the Calendar day rows (grouped) |
| `MonthGrid` | Onboarding 2 (pick), Calendar (display) |
| `WipeConfirmSheet` | Privacy |
| none yet (hand-built) | Today ring and outlook card, Health rows, Backup S1 card |

## 11. Dark mode (live, redesign PR 10, D-046)

Built. `userInterfaceStyle` is `automatic` (Android stays `light`). The app follows the iPhone's Light/Dark setting, no in-app toggle; every colour token has a dark value (page `dark-mode.md`, spec `femmie/specs/dark-mode.md`). No screen or flow changes, so the flow tables above stay valid. Each flow gets driven once more in dark. Screens with the most colour logic to check: Today ring, Calendar grid tints, the daily log chips and `LoggedCheck`, the lock screen and privacy shield (app switcher snapshot), the Export and Wipe sheets, Settings tiles and switches.

## 12. Season card (live, D-047, D-048)

Spec `femmie/specs/season-card.md`, mockup `femmie/specs/mockups/season-card.html`. Built; the table doubles as the Maestro script (`.maestro/season-card.yaml`, and `.maestro/yearly-recap.yaml` for the recap in step 7). The card is drawn on the phone with `react-native-svg`, shared with `expo-sharing`, and shows a season name and a mood line, never a date or a number.

| # | Step | Expected |
|---|---|---|
| 1 | Today, tap the row "Your season: Winter" under the ring | Half-height `Sheet` "Share your season" with a live preview of the card |
| 2 | Switch "Show season name" or "Show mood line" off | The preview redraws; with both off "Share..." is disabled |
| 3 | Switch "Dark card" on | The preview redraws in the dark colour set |
| 4 | Tap "Share..." | The image is rendered, saved to a temp file, the iOS share sheet opens |
| 5 | Choose an app or dismiss | The temp file is deleted either way |
| 6 | Tap "Cancel" | Nothing is rendered or written |
| 7 | You, "Your year in seasons" (20 Dec to 31 Jan, a year with 60 logged days), or Settings, "Your data", for any year with 60 logged days | The recap pushes on the stack (`RecapScreen`, `components/Season/RecapScreen.tsx`): the card preview, "Share...", and below it her own counts (days logged, periods, days per season) |
| 8 | Recap, tap "Share..." | The card (year, season band, "A year of listening in.", no counts) is drawn at full size, saved to a temp file, the iOS share sheet opens; the file is deleted on every exit |
| 9 | Recap, tap "Make a doctor report" | The existing `DoctorReportSheet` opens; nothing else crosses over |
| 10 | Under 60 logged days, or outside the window | No row in You; no row in Settings for that year |

New blocks: `SeasonCard` (svg), `SeasonSheet` (on `Sheet`), the Today season row (on `Card`), `RecapCard` (svg) with `RecapScreen` (on `NativeStack`, `Button`, `Card`). Colour values live in `src/theme/seasons.ts`, light and dark, contrast tested.

## Mismatches found while reading the code

1. The README and the project CLAUDE.md say "two tabs, Today and You". The code has no tabs: Today plus a You sheet. CLAUDE.md also names React Native 0.79 and Expo 53; `package.json` has 0.86 and Expo 57.
2. "Light only" holds: no screen reads the colour scheme.
3. "No icon set yet, no emoji as icons" was broken by the code. Redesign PR 3 added `Icon` (D-037) and moved onboarding, the Today avatar, Agenda chips, You list, Privacy and Health onto it, and `BackupSection`'s inline cloud into it. DailyFlow followed in redesign PR 4; the emoji ratchet in `designGuard.test.ts` is at 0.
4. Fixed in redesign PR 6: the ring's label said "Open today's log" but opens the Calendar; it now reads "Open calendar".
5. Redesign PR 7: the Calendar no longer opens today's log for any tapped date. A tap selects the day and shows its summary; only today offers "Log today" or "Update today". Editing a past day is still a later feature.
6. "Update today" starts with empty answers and replaces the whole day.
7. Onboarding promises "You can change this later" for the cycle length; Settings has no such row.
8. Single-choice steps cannot be skipped; only "Anything else?" can be passed with "All good".
9. Gone in redesign PR 7: `Agenda` (and its comment about a You > History view) was removed with `lib/agenda.ts`.
10. Existing Maestro flows (`app-lock`, `data-export`, `persistence`, `restore-onboarding`) rely on the labels `Continue`, the `You` tab, `Settings`, `Done`; a redesign that renames them must update the flows in the same PR.
