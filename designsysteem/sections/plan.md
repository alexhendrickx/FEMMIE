# Plan

Order, each step its own PR with the owner's yes. Lower the matching ratchet in `designGuard.test.ts` with every step.

1. **One button family.** `PrimaryButton` (padding 18, radius 16) and the Backup `Button` (height 50, radius 12, with secondary, danger, link, compact and busy) do the same job with two looks. Owner picks the look; the brief's proposal is radius 12, height 50, 44 compact. Then: move `Button` and `LinkButton` to `components/common/`, fold `PrimaryButton` into it or the other way round, and move the hand-built copies onto it one screen at a time (the "hand-built buttons" ratchet: Health `syncBtn` and `grantBtn`, Privacy `wipeBtn`, WipeConfirmSheet confirm and cancel, Step3 `skipBtn`, Step1 restore). Visible on Today, Health, Privacy and Onboarding.
2. **One Card.** `sectionCard` exists in PrivacyScreen and HealthIntegrationScreen with the same shadow and radius and different padding; `InfoCard`, the consent card and DailyFlow `insightCard` are cousins. Merge into `Card` in `common/`.
3. **One back link.** `BackLink` (Backup), the onboarding back (`OnboardingScreen.tsx`) and the YouSheet header actions are three back links with three styles.
4. **One Sheet, and the delete confirmation.** Four Modal-based sheets (YouSheet, WipeConfirmSheet, CalendarModal, DailyFlow) each style their own overlay and handle; extract `Sheet` with the handle and top radius 22. Decide with the owner whether the wipe confirmation stays a custom sheet or becomes a native alert with a destructive button.
5. **Move the rest of `Backup/ui.tsx` to `common/`.** `Field`, `Notice`, `ErrorLine`, `InfoCard`, `ConsentRow`, so lock, export and later screens import from one place. Put `DataTypeRow` and `ConsentRow` on `SettingsToggleRow` where they fit.
6. **Token adoption.** 14 radius values, 17 font sizes and about 180 spacing values are still literal. Replace them screen by screen with `theme/tokens.ts`. Owner question: may the scale move some values by 1 to 2 px?
7. **Colour leftovers.** Name the three `AuditLog` status colours and the Privacy badge tint in `colors.ts` (the "hardcoded colours" ratchet). `periodConfirmed` and `periodPredicted` are the same value. Contrast to decide: white on `periodConfirmed` is 3.6:1 and `textMuted` on `background` is 2.6:1, both under 4.5:1.
8. **SectionLabel leftovers.** The letter-spacing 0.5 labels in `Agenda.tsx` and `TodayOutlookCard.tsx`.
9. **In-app catalog** (a dev-only screen showing each block) and golden screenshots, once steps 1 to 4 are done.
