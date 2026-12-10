# Femmie

Femmie is a period tracker that can't read your data: private, end-to-end encrypted, for iOS and Android (Expo, React Native), made by Officina Studios in Belgium. The interface is calm, light and plain: one pink action per screen, white cards on a soft grey ground, native iOS and Android controls wherever the platform has one.

This page is generated from `designsysteem/` in the femmie-app repo (decision D-024). Values come from the app code (`femmie/src/theme/colors.ts`, `femmie/src/theme/tokens.ts`); when the page and the code differ, the code wins and the page is rebuilt.

## How new UI is built
1. **Reuse** a block from the table below as it is.
2. **Adjust** a block with a new flag, after listing every call site it touches.
3. **Build new** only with a one-line reason, and in the same PR add its card (`designsysteem/components.mjs` and a preview), its row in `docs/BUILDING-BLOCKS.md` and its guard in `femmie/src/__tests__/designGuard.test.ts`.

## Content
- English, short, plain. Say what happens: "Export my data", "Unlock with Face ID".
- Privacy copy states facts the code backs. Never "military-grade", never a promise the code can't keep.
- No health words in notifications, alerts or logs.

## Visual foundations
- **Colour:** `actionFill` (`#B8475F`, same value as `link`) is the only call-to-action fill; white on it is 5.12:1. `periodConfirmed` is the brand pink for the ring, the calendar and the period marks, never a button fill. `fertile` blue is information, never an action. `danger` only for deletes and errors. Text is `text` on `background` or `surface`; secondary copy `textSecondary`.
- **Shape:** soft radii; `radius-control` (14) for buttons, `radius-card` (14) for cards and grouped lists, `radius-button` for rows, `radius-tile` (7) for icon tiles.
- **Spacing:** `space-xl` screen padding, `space-lg` inside cards, `space-xxl` between sections.
- **Type:** the system font (SF Pro on iOS, Roboto on Android), so Dynamic Type works, plus a monospace for the recovery code. Sizes from the Text group.
- **Touch:** every tap target is at least `tap-target-min` (44 pt).
- **Theme:** follows the iPhone's Light or Dark setting, no toggle (D-046, page `dark-mode.md`). Every token has a light and a dark value in `colors.ts`; use `withAlpha(name, alpha)` to tint one. Android stays light.
- **Shell:** three tabs, Today, Calendar and You, in the system tab bar (`react-native-bottom-tabs`, pinned, D-036). Never hand-build a tab bar. DailyFlow, Export and the wipe confirm are modals over the tabs.

The token scale is new: new and extracted components use it, older screens still carry literal values (see Inventaris and Plan).

## Platform conventions
- Confirmations use the native alert, with the destructive style for deletes.
- Face ID, passcode and sharing use the OS sheets, never a copy.
- Switches are the OS switch.

## Building blocks
{{BLOCKS}}

Status "Samenvoegen" means a merge is planned and waits for the owner: see Plan.

## Iconography
One `Icon` block with a closed list of 46 names (decision D-037). On iOS it draws the SF Symbol, so it matches the system; on Android, and on iOS where SF Symbols has no matching glyph (the mood faces, the flow drops), it draws a line icon on a 24 x 24 grid with round caps and a 1.9 stroke. Icons take their colour from the theme and are decorative: the control around them carries the accessibility label. Emoji are never icons, because they change with the OS version, ignore the theme colour and do not scale with the text. A test fails on an emoji in component source.

## Screens and flows
Every screen and step of the app, which blocks it uses and the e2e flow tables: see the page `flows.md`. The redesign direction lives in `femmie/specs/ios-redesign.md` in the repo.
