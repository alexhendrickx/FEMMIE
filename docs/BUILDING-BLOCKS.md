# Building blocks

The one place that says which UI piece to reuse (decision D-024). Check this page before you build any screen. Reuse first, adjust second, build new last, and add a row here when you build new.

Paths are under `femmie/src/`. Run the guard with `cd femmie && npx jest src/__tests__/designGuard`.

## Components

| Job | Component | File | Flags | Use when | Guard test |
|-----|-----------|------|-------|----------|------------|
| Main action at the foot of a screen | `PrimaryButton` | `components/common/PrimaryButton.tsx` | `label`, `onPress`, `disabled`, `shadow`, `accessibilityLabel`, `style` (layout only) | One per screen: welcome, onboarding, daily flow, Today | `PrimaryButton` |
| Heading above a card or group of rows | `SectionLabel` | `components/common/SectionLabel.tsx` | `size`: `small` (11 pt) or `regular` (13 pt), `style` (margins) | Any grouped list or card | `SectionLabel` |
| Settings card with an on/off switch | `SettingsToggleRow` | `components/common/SettingsToggleRow.tsx` | `label`, `hint`, `value`, `onValueChange`, `disabled` | A boolean setting (reminders, app lock). `disabled` when the device cannot do it (the hint says why) | `SettingsToggleRow` |
| Settings card that opens a screen or sheet | `SettingsLinkRow` | `components/common/SettingsLinkRow.tsx` | `label`, `hint`, `onPress` | A navigation row in Settings (Export my data). New because `SettingsToggleRow` has a switch and the You list rows are a different list style | `SettingsLinkRow` |
| Lock screen and privacy shield | `LockScreen` | `components/AppLock/LockScreen.tsx` | `onUnlock` (without it: the shield), `buttonLabel`, `error` | Only the app lock gate. Reads no store, so it can never show health data | `LockScreen` |
| Onboarding step bar with back | `Stepper` | `components/common/Stepper.tsx` | `total`, `current`, `onBack` | Multi-step onboarding | none yet |
| Backup flow page parts | `Screen`, `Title`, `Lead`, `InfoCard`, `Notice`, `ErrorLine`, `Field`, `ReadOnlyField`, `Button`, `LinkButton`, `BackLink`, `ConsentRow`, `ConsentHint` | `components/Backup/ui.tsx` | see the file | Backup screens today. Lock and export screens: reuse these for forms, notices and buttons until they move to `common/` | none yet |

## Token rules

- Colours come from `theme/colors.ts` only. No hex or `rgba()` in components. Add a named colour first.
- Spacing, radius and type sizes come from `theme/tokens.ts` (`spacing`, `radius`, `fontSize`, `MIN_TAP_TARGET`). New and extracted components use them. Older screens migrate when you touch them.
- Never repeat a number a token already names. If a value is missing, add it to `tokens.ts`, not to the screen.
- Shadows use `colors.shadow`.

## Platform conventions

- Confirmations use native `Alert.alert`. Deletes and sign-outs use `style: 'destructive'` on the confirming button.
- Prefer the OS sheet over a custom one: share sheet (`Share`), Face ID / Touch ID, date pickers, `pageSheet` modals.
- Every tap target is at least 44 pt (`MIN_TAP_TARGET`). Pad small icons with `hitSlop` or `minHeight`.
- Icon-only buttons get an `accessibilityLabel`. Buttons get `accessibilityRole="button"`.
- Do not break Dynamic Type: no fixed heights on text containers, use `minHeight`, let text wrap, do not set `allowFontScaling={false}`.
- All UI copy is English, short and plain.
- Health data never appears in an alert, label or log.

## Later candidates

Not done yet. Each needs its own change.

| Candidate | Where | Note |
|-----------|-------|------|
| Merge `Backup/ui.tsx` `Button` with `PrimaryButton` | `components/Backup/ui.tsx`, `common/PrimaryButton.tsx` | Same job, two looks (50 pt, radius 12 vs 18 pad, radius 16). Pick one family, move `Backup/ui.tsx` to `common/`. |
| Merge `BackLink`, onboarding back, YouSheet header actions | `Backup/ui.tsx`, `OnboardingScreen.tsx:45`, `YouSheet.tsx:88` | Three back links with three styles. |
| Card (`sectionCard`) | `PrivacyScreen.tsx`, `HealthIntegrationScreen.tsx` | Same shadow and radius, different padding. Also `infoCard` in `Backup/ui.tsx`. |
| `SectionLabel` letter-spacing 0.5 variant | `Agenda.tsx:130`, `TodayOutlookCard.tsx:62` | Allowlisted in the guard. |
| Delete confirmation | `WipeConfirmSheet.tsx` | A custom sheet where the convention is `Alert.alert` with `destructive`. Decide with the owner. |
| `DataTypeRow`, `ConsentRow` on `SettingsToggleRow` | `HealthIntegration/DataTypeRow.tsx`, `Backup/ui.tsx` | Allowlisted in the guard. |
| Secondary and text buttons | `Step1Privacy.tsx` restore, `Step3CycleDate.tsx` skip, `WipeConfirmSheet.tsx` cancel | One `SecondaryButton`. |
| Audit status colours | `HealthIntegration/AuditLog.tsx:12`, `PrivacyScreen.tsx:246` | Four hex values. Add named colours. |
| Token adoption | all screens | 14 radius values, 17 font sizes, about 180 spacing values are still literal. |
