# Building blocks

Which UI piece to reuse for which job (decision D-024). Check this page before you build any screen. Reuse first, adjust second, build new last, and add a row here when you build new.

This guide is part of the one design handbook in `designsysteem/` (see its README): the cards with previews and status live in `designsysteem/components.mjs`, the merge plan in `designsysteem/sections/plan.md`, the rules in `.claude/rules/ui.md`. Every component named in a card has a row here; the guard checks it.

Paths are under `femmie/src/`. Run the guard with `cd femmie && npx jest src/__tests__/designGuard`.

## Components

| Job | Component | File | Flags | Use when | Guard test |
|-----|-----------|------|-------|----------|------------|
| Any button: the main action, a secondary or destructive action, a text link | `Button` (and `LinkButton`) | `components/common/Button.tsx` | `label`, `onPress`, `variant` (`primary`, `secondary`, `danger`, `link`), `disabled`, `busy`, `compact`, `shadow`, `accessibilityLabel`, `style` (layout only) | `primary` is the main action, one per screen (its fill is `actionFill`, the only call-to-action fill); pass `disabled` instead of hiding it. `LinkButton` is a compact text link | `Button` |
| Any icon (rows, tiles, chips, cards, status) | `Icon` | `components/common/Icon.tsx` | `name` (one of `ICON_NAMES` in `types/icons.ts`), `size` (default 24), `color` (a colour from `colors`) | Every symbol the app draws. SF Symbol on iOS, line SVG on Android (D-037). Never an emoji. A new symbol: add the name to `types/icons.ts` and to `SF_SYMBOLS` and `SVG_PATHS` in `theme/iconGlyphs.ts` | `Icon` |
| Heading above a card or group of rows | `SectionLabel` | `components/common/SectionLabel.tsx` | `size`: `small` (11 pt) or `regular` (13 pt), `style` (margins) | Any grouped list or card | `SectionLabel` |
| One row of a settings or You list: icon tile, label, hint, then a switch or a chevron with an optional value | `SettingsRow` | `components/common/SettingsRow.tsx` | `label`, `hint`, `icon` (an `IconName`), `tile` (`tileRed`, `tileBlue`, `tileGrey`, `tileIndigo`, `tileGreen`, `tileOrange`), `tileFill` (another tile colour, 3:1 with white; the season row), `dot` (link rows: something new), then either `onPress` and `value` (text) for a chevron row, or `value` (boolean), `onValueChange` and `disabled` for a switch row | A boolean setting (reminders, app lock) or a row that opens a screen or sheet (Export my data, Doctor report, the You list). Always inside `<Card variant="grouped">`. `disabled` when the device cannot do it (the hint says why). Replaced `SettingsToggleRow` and `SettingsLinkRow` | `SettingsRow` |
| Lock screen and privacy shield | `LockScreen` | `components/AppLock/LockScreen.tsx` | `onUnlock` (without it: the shield), `buttonLabel`, `error` | Only the app lock gate. Reads no store, so it can never show health data | `LockScreen` |
| Segmented progress with back: onboarding and the daily log header | `Stepper` | `components/common/Stepper.tsx` | `total`, `current`, `onBack`, `variant` (`onboarding` default, `log`), `onClose` (`log` only) | Any multi-step flow. `log` is the full-screen header with a close button and no label | `Stepper` |
| One answer of the daily log: a large single-choice card or a wrapping toggle chip | `OptionCard` | `components/common/OptionCard.tsx` | `label`, `selected`, `onPress`, `variant` (`card` default, `chip`), `icon` (`card` only), `accessibilityLabel` | Choosing one of a few answers with a tap (`card`) or several (`chip`); `chip` also serves as a one-of-four range picker (the doctor report sheet, only one selected). The screen owns the haptic and the advance | `OptionCard` |
| White card in a screen, or an inset grouped list | `Card` | `components/common/Card.tsx` | `variant` (`plain` default, `grouped`), `rows` (plain: side padding only), `style` (margins) | `plain` for a block of content (Privacy sections), `plain rows` when the rows bring their own vertical padding (Health), `grouped` for a list of `SettingsRow`. Replaced the two `sectionCard` copies. `InfoCard`, the consent card and `insightCard` are still hand-built cousins; the Today outlook card is on `Card` | `Card` |
| This week on Today: seven days, today filled, a dot per logged day | `WeekStrip` | `components/common/WeekStrip.tsx` | `today` (YYYY-MM-DD), `loggedDates`, `style` (margins) | Today only for now; the Calendar tab can reuse it. Display only. The week itself comes from `lib/weekStrip.buildWeek` | `WeekStrip` |
| A month of days: the Calendar, or picking one past day | `MonthGrid` | `components/common/MonthGrid.tsx` | `mode` (`display` or `pick`), `month` and `onMonthChange` (the screen owns the month), `today`, `selected`, `onSelect`, display only: `days` (from `lib/calendar.buildCalendarDays`) and `loggedDates`, `style` (margins) | `display` for the Calendar: cycle colours, a dot per logged day, a legend. `pick` for a date that cannot be in the future (onboarding step 2). Day labels and cells come from `lib/monthGrid`. Replaced the hand-built grid and `Agenda` | `MonthGrid` |
| The cycle ring on Today: segment arcs (period, fertile, expected, dashed) and a today marker | `CycleRing` | `components/CycleRing/CycleRing.tsx` | `model` (`buildRing` in `lib/ringSegments`), `description`, `cycleDay`, `phase`, `daysUntil`, `onPress` | Today only, through `CycleSummary`. Its label is "Open calendar" because it opens the Calendar | none |
| A sheet: the native form sheet sized to its content, with a grabber and a title | `Sheet` | `components/common/Sheet.tsx` | `visible`, `onClose` (swipe down, Android back), `title`, `locked`, `children` (the buttons go in the body) | Export, the doctor report and the delete confirmation. It is an item of the nearest `NativeStack`; never open a `<Modal>` for a sheet yourself. DailyFlow is a full-screen modal, not a sheet | `Sheet` |
| The shareable season card, its Today row and its share sheet | `SeasonCard` (with `SeasonRow`, `SeasonSheet`) | `components/Season/SeasonCard.tsx` | `season`, `scheme` (`light`, `dark`), `showName`, `showMood`, `width`, `idPrefix` | Only for the season card. Colours come from `theme/seasons.ts`; the season from `lib/season.seasonFor`. The card shows no number and no date | `SeasonCard` |
| Confirm deleting all data | `WipeConfirmSheet` | `components/PrivacyScreen/WipeConfirmSheet.tsx` | `visible`, `body`, `onConfirm`, `onCancel` | Only the wipe, on `Sheet`. The solid red confirm is the one hand-built button left. New confirmations use `Alert.alert` | `hand-built buttons` |
| A screen with the system bar: large title, collapse on scroll, system back, edge swipe, a bar button | `NativeStack` | `components/common/NativeStack.tsx` | `routes` (`key`, `title`, `render`, `largeTitle`, `action`, `locked`), `onPopped` | Today, Calendar, You and its pushed views, the Backup steps in You. Screens never import `react-native-screens`. First child of each screen: a ScrollView with `contentInsetAdjustmentBehavior="automatic"` | `NativeStack` |
| Back inside a flow that is not on the native stack | `BackLink` | `components/common/BackLink.tsx` | `onPress`, `label` (default "Back"), `disabled`, `style` (margins) | Onboarding only: the restore and the Backup steps it hosts. In You use the system back of `NativeStack`. `Stepper` has its own icon back for the stepped flows | `BackLink` |
| The tab bar: Today, Calendar, You | `TabView` from `react-native-bottom-tabs` (the system tab bar, D-036) | `components/Shell/AppShell.tsx` | `navigationState` (three routes with an SF Symbol each), `onIndexChange`, `tabBarActiveTintColor` (`actionFill`) | The one app shell, inside the lock gate. Never hand-build a tab bar. Scenes stay mounted, so effects that must run once live in `components/Shell/AppEffects.tsx`, not in a tab. Each scene keeps the bar's measured height plus 5 pt as bottom padding (`tabBarClearance` in `lib/tabBar.ts`; the bar floats over the scene, and 88 pt is the fallback until it is measured). The library is pinned to an exact version (no caret). No card: the OS draws it | `TabBar` |
| Backup flow page parts | `Screen`, `Title`, `Lead`, `InfoCard`, `Notice`, `ErrorLine`, `Field`, `ReadOnlyField`, `ConsentRow`, `ConsentHint` | `components/Backup/ui.tsx` | see the file | Backup screens today. Lock and export screens: reuse these for forms and notices until they move to `common/` (buttons already live in `Button`) | none yet |

## Token rules

- Colours come from `theme/colors.ts` only. No hex or `rgba()` in components. Add a named colour first, with both a light and a dark value (D-046). Tint a token with `withAlpha(name, alpha)`, never `colors.x + '20'`. A prop that needs a string gets a `ColorValue`; the tokens are `DynamicColorIOS` objects on iOS.
- Spacing, radius and type sizes come from `theme/tokens.ts` (`spacing`, `radius`, `fontSize`, `MIN_TAP_TARGET`). New and extracted components use them. Older screens migrate when you touch them.
- Never repeat a number a token already names. If a value is missing, add it to `tokens.ts`, not to the screen.
- Shadows use `colors.shadow`.

## Platform conventions

- Confirmations use native `Alert.alert`. Deletes and sign-outs use `style: 'destructive'` on the confirming button.
- Prefer the OS sheet over a custom one: share sheet (`Share`), Face ID / Touch ID, date pickers, `pageSheet` modals, the system tab bar.
- Every tap target is at least 44 pt (`MIN_TAP_TARGET`). Pad small icons with `hitSlop` or `minHeight`.
- Icon-only buttons get an `accessibilityLabel`. Buttons get `accessibilityRole="button"`.
- Do not break Dynamic Type: no fixed heights on text containers, use `minHeight`, let text wrap, do not set `allowFontScaling={false}`.
- All UI copy is English, short and plain.
- Health data never appears in an alert, label or log.

## What merges next

The ordered list is `designsysteem/sections/plan.md`. Each step needs the owner's yes.
