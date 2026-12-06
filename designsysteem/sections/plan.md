# Plan

Order, each step its own PR with the owner's yes. Bootstrap changed no UI.

1. **One Button.** Move `Button`, `LinkButton`, `Field`, `Notice`, `InfoCard` out of `Backup/ui.tsx` into `components/common/`. Move the 11 hand-built buttons (see the ratchet in `handBuiltButtons.test.ts`) onto it, one screen at a time, lowering the ratchet each time. Decision needed: the copies use radius 10, 12, 14 and 16. Pick one (proposal: the shared Button, 12 / 50 / 44 compact). That is a visible change on Today, Health, Privacy and Onboarding.
2. **One Card.** `sectionCard` exists in PrivacyScreen and HealthIntegrationScreen with the same values; InfoCard, the consent card and DailyFlow `insightCard` are cousins. Merge into `Card`.
3. **One Sheet.** Four Modal-based sheets (YouSheet, WipeConfirmSheet, CalendarModal, DailyFlow) each style their own overlay and handle. Extract `Sheet` with the handle and radius 22.
4. **Tokens for spacing, radius, type.** Observed today: 17 font sizes (13 and 15 most used) and 13 border radii (14, 16, 20 most used). Propose a short scale, then replace values screen by screen. Owner question: accept a scale that moves some values by 1 to 2 px?
5. **Colour leftovers.** Move the three `AuditLog` status colours and the `#000` shadows into `colors.ts`. Note `periodConfirmed` and `periodPredicted` are the same value.
6. **In-app catalog** (a dev-only screen showing each block) and golden screenshots, once steps 1 to 3 are done.
