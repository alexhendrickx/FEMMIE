# Dark mode (redesign PR 10)

Status: plan, waiting for the owner's answers (4 questions at the end). Not built. Earlier mention: `specs/ios-redesign.md` rows 2, 6, 10 ("dark mode is its own spec"). Mockup: `specs/mockups/dark-mode.html` (light and dark side by side). Handbook page: `dark-mode.md` in the Design System artifact.

## What changes for the user

The app follows the iPhone's Light or Dark setting, live. Dark uses the iOS ground: `#000000` for the screen, `#1C1C1E` for cards, sheets and inputs. Brand pink and fertile blue stay the same colours; text, links, tints and lines get dark values. Nothing else moves: layout, copy and flows are unchanged.

## What the code has today

- `src/theme/colors.ts` is one flat object of 30 colour strings, light only. 37 files import it; nearly all build styles once, at load, with `StyleSheet.create`.
- `app.json` sets `userInterfaceStyle: "light"`. `App.tsx` sets `<StatusBar style="dark" />`.
- Colour reaches native code in four places: the nav bar (`common/NativeStack.tsx` `headerConfig`: `color`, `titleColor`, `largeTitleColor`), the tab bar tint (`Shell/AppShell.tsx`), SF Symbols (`common/Icon.tsx`, `tintColor`) and `react-native-svg` icons, the ring and the logged check.
- Five places add an alpha suffix to a hex token (`colors.fertile + '20'`): `HealthIntegration/DataTypeRow.tsx` (3, one is the switch track) and `HealthIntegration/HealthIntegrationScreen.tsx` (2). A string trick like that breaks on a dynamic colour object. `PrivacyScreen` and `AuditLog` hold 4 literal hex values (design-guard allowlist).
- Checked in `node_modules`: `react-native-svg` 15.15.4 `extractBrush` accepts `DynamicColorIOS`/`PlatformColor` objects (it passes them to native as a platform colour). `react-native-screens` 4.26 header colours are typed `ColorValue`, so they accept them too. `light-dark()` does not exist in React Native 0.86.3 (searched `Libraries/`).

## Options for the mechanism

| | A. `DynamicColorIOS` in the tokens (recommended) | B. Theme context and `useStyles` hook | C. Read the scheme once at load, remount on change |
|---|---|---|---|
| Idea | Each token becomes `DynamicColorIOS({ light, dark })` on iOS, plain light hex elsewhere. `StyleSheet.create` stays. iOS resolves the colour natively, so a switch repaints with no React render. | `useTheme()` returns the palette for the current scheme; every file builds styles in the component with `useStyles(makeStyles)`. | A `colors` getter reads `Appearance.getColorScheme()`; the root re-keys when the scheme changes. |
| Files touched | `colors.ts`, 5 alpha sites, `App.tsx`, `app.json`, tests, handbook. About 10 files. | All 37 files plus every `StyleSheet.create`. About 40 files, large diff. | `colors.ts`, `App.tsx`. 2 files. |
| Native parts (nav bar, tab bar, SVG, Switch) | Work as they are: they take the colour object. | Each needs the resolved hex passed in by hand. | Same as B, plus a remount. |
| Runtime switch | Instant, no re-render, no state loss. | Re-render of every screen, fine. | Remount throws away screen state (tabs keep state today, D-036). Rejected. |
| Android | No `DynamicColorIOS`. Tokens fall back to the light value, so Android stays light. A later hook-based pass can add it. | Dark on Android comes free. | Possible, with the same remount. |
| Contrast tests | Keep two hex palettes (`palette.light`, `palette.dark`) in `colors.ts`; `colors` is derived from them; the test runs on both. | Same. | Same. |
| Risk | Medium-low. Any code that does maths on a token breaks: the 5 alpha sites (fix with a `withAlpha(token, a)` helper that builds the dynamic pair). | Low per file, high in volume. Many conflicts with open PRs #58 to #61. | High: state loss, flash. |
| Test impact | `colorContrast.test.ts` loops over two palettes; new test that every token has both values; jest needs a `DynamicColorIOS` mock or a plain-object stand-in. | Every screen test needs a theme provider. | Low. |
| Why not | Android dark is deferred. | Cost out of proportion for an iOS-first app. | Loses state. |

Recommendation: A. It is the iOS convention (this is how system colours work), the smallest diff, and it keeps the native bar, tab bar, SVG and sheets right with no extra wiring. Android keeps light until it is a real target; the palette is already split, so adding B or a hook later is additive.

Implementation shape, for the build step: `palette = { light: {...}, dark: {...} }` as hex strings; `colors` built from it with a `token(name)` helper; `withAlpha`; remove the 4 literal hex values (as new tokens) or keep them on the allowlist and give them dark values; `app.json` `ios.userInterfaceStyle: "automatic"` and `android.userInterfaceStyle: "light"`; `<StatusBar style="auto" />`.

## Follow the system or a toggle

Follow the system, as iOS apps do. A Light, Dark or System switch in Settings adds a stored setting, a row, a test matrix and copy, and most health apps (Apple Health, Clue, Flo) simply follow the system. `Appearance.setColorScheme` makes a toggle cheap to add later if asked. Recommended: follow the system, no toggle.

## Dark palette (proposed)

Ground `#000000`, surface `#1C1C1E`. Ratios are WCAG 2.x. Text needs 4.5:1, large text and icons 3:1. "Notice" is the notice box fill.

| Token | Light | Dark | Ratio on ground | on surface | Note |
|---|---|---|---|---|---|
| `background` | `#F2F2F7` | `#000000` | | | iOS systemGroupedBackground |
| `surface` | `#FFFFFF` | `#1C1C1E` | | | iOS secondarySystemGroupedBackground; form sheets use it too |
| `text` | `#1A1A2E` | `#FFFFFF` | 21.00 | 17.01 | label |
| `textSecondary` | `#5A5A72` | `#B4B4C0` | 10.23 | 8.29 | secondaryLabel |
| `textMuted` | `#6B6B80` | `#8E8E9C` | 6.50 | 5.27 | tertiary tier; stays under secondary |
| `textDisabled` | `#9A9AAF` | `#5E5E6C` | 3.29 | 2.67 | exempt (WCAG 1.4.3), never information |
| `textLight` | `#FFFFFF` | `#FFFFFF` | | | on button fills |
| `link` | `#B8475F` | `#EE7C93` | 7.94 | 6.43 | 6.18 on notice |
| `actionFill` | `#B8475F` | `#B8475F` | 4.10 (shape) | 3.33 (shape) | white on it 5.12; see question 3 |
| `periodConfirmed`, `periodPredicted` | `#D95F78` | `#D95F78` | 5.86 | 4.75 | brand pink unchanged, passes as is |
| `fertile` | `#5B8FD4` | `#5B8FD4` | 6.32 | 5.12 | unchanged |
| `fertileText` | `#356AAD` | `#8AB4F0` | 9.87 | 7.99 | 6.60 on the 0x20 tint over surface, 9.15 on the 0x15 tint over ground |
| `fertileAccent` | `#B8D0F5` | `#243B5E` | 1.86 | 1.51 | soft tint fill, as in light it carries no information alone; `fertileText` on it 5.30 |
| `today` | `#1A1A2E` | `#F2F2F7` | 18.82 | 15.25 | ring marker, follicular arc |
| `danger` | `#C62828` | `#FF6B6B` | 7.57 | 6.13 | 5.89 on notice |
| `success` | `#2C7A57` | `#4CC38A` | 9.48 | 7.68 | |
| `noticeBackground` | `#FDEEF1` | `#2E1A20` | | | `link` on it 6.18, `danger` 5.89 |
| `tileRed` | `#E0294F` | `#E0294F` | | 3.73 | unchanged; white glyph 4.57 |
| `tileBlue` | `#0071E3` | `#0071E3` | | 3.62 | white glyph 4.70 |
| `tileGrey` | `#6C6C70` | `#6C6C70` | | 3.25 | white glyph 5.23 |
| `tileIndigo` | `#5E5CE6` | `#5E5CE6` | | 3.36 | white glyph 5.06 |
| `tileGreen` | `#248A3D` | `#248A3D` | | 3.87 | white glyph 4.40 |
| `tileOrange` | `#C93400` | `#C93400` | | 3.22 | white glyph 5.28 |
| `switchTrackOn` | `#34C759` | `#30D158` | 10.39 | 8.42 | iOS systemGreen dark |
| `switchTrackOff` | `#E3E3EA` | `#39393D` | 1.83 | 1.48 | decorative, as in light (1.2:1 today) |
| `border` | `#EBEBF2` | `#38383A` | 1.79 | 1.45 | iOS separator, decorative |
| `sheetHandle` | `#D0D0DC` | `#48484A` | 2.30 | 1.86 | decorative |
| `overlay` | `rgba(0,0,0,0.35)` | `rgba(0,0,0,0.55)` | | | needs more weight on black |
| `shadow` | `#000` | `#000` | | | invisible on black; cards rely on the surface step and `border` |

Result: every text and icon token reaches its target on both grounds. Only `textDisabled` is below 4.5:1 (3.29 / 2.67), and it is exempt in light too (placeholders, disabled days, never information). Separator-type tokens (`border`, `switchTrackOff`, `sheetHandle`) sit at 1.4 to 2.3, the same class as in light.

Two judgement calls: (1) the six tile fills stay as they are, like iOS Settings icon tiles; each stays at 3:1 or more against the surface and keeps its white glyph at 4.40 or more. (2) The brand pink and blue need no change; only the pink used as text (`link`) is lightened.

## Acceptance criteria

- [ ] Switching Light/Dark in iOS Settings or Control Center repaints the open app at once, on every tab and sheet, with no relaunch and no lost state (log in progress, Calendar month, You view).
- [ ] Every `colors` token has a light and a dark value; a test fails when one is missing or when the two key sets differ.
- [ ] `colorContrast.test.ts` runs every existing assertion on both palettes, using the ground and surface of that palette. The two "documents why" assertions (period pink under 4.5 against white, muted lighter than secondary) hold in dark too, or are rewritten with the reason.
- [ ] No hardcoded hex or `rgba` is left in components (the guard allowlist drops to 0), and no `colors.x + 'NN'` alpha trick remains.
- [ ] Nav bar title and large title, back chevron, tab bar, SF Symbols, SVG icons, `Switch` tracks, sheets and the status bar are all legible in dark (screenshots on iPhone 16 and SE).
- [ ] Android keeps the current light look (`userInterfaceStyle: "light"`).
- [ ] `tsc --noEmit` clean, full test suite green, handbook regenerated, `docs/DECISIONS.md` has the entry, flows driven with Maestro in dark and in light.

## Edge cases

- **Lock screen and privacy shield:** both use tokens, so both go dark. The shield is drawn when the app goes inactive: the app-switcher snapshot must show the shield in the scheme that is active, with no light flash. Drive: lock, background the app, open the switcher, in both schemes. Wordmark pink on black is 5.86 (needs 3).
- **Cold start:** the splash and `AppLockGate`'s blank screen use `background`; first paint must be `#000` in dark. Check the Expo splash and `app.json` splash background (it is a fixed colour today); add a dark splash variant or confirm the system hides it fast.
- **Share sheet (export):** the iOS share sheet and the file preview are system UI and follow the system. The Export sheet is ours and uses `surface`. The exported file is not themed.
- **Daily log colours:** `OptionCard` chips, the selected chip (`actionFill` border on `noticeBackground`, 3.19), the stepper, `LoggedCheck` (ring stroke on `noticeBackground`) all need a dark screenshot pass.
- **Ring and calendar tints:** ring arcs use `today` (follicular), `periodConfirmed`, `fertile`, `textSecondary` (luteal); `MonthGrid` uses `fertileAccent` fills and `periodConfirmed`. `fertileAccent` is the weakest tint (1.5 against surface); the fertile border (`fertile`, 5.12) carries the shape, as in light. The legend swatches must still tell the states apart.
- **Switching at runtime:** `DynamicColorIOS` objects are resolved by iOS, so no re-render is needed, but anything that reads the JS value (a worklet or an `Animated` interpolation on a token) will not update. Grep for `interpolateColor` and `Animated` colour use during the build; none are known today.
- **Photos and the app icon:** unchanged. The iOS 18 tinted and dark icon variants are a separate asset task.
- **Increase Contrast and Reduce Transparency:** native bars follow the system. Not themed further.
- **Dynamic Type and the SE:** unchanged by this work, rechecked in the screenshot pass.

## Out of scope

- An in-app theme toggle (question 2).
- Dark mode on Android (question 4).
- The marketing site (`../site`).
- A new dark icon, splash artwork, or new brand colours.
- Any layout, copy or flow change.

## Open questions for the owner

1. **Mechanism.** A) `DynamicColorIOS` in the tokens, about 10 files (recommended: smallest diff, native parts work, instant switch). B) theme hook, about 40 files, gives Android dark.
2. **System or toggle.** A) follow the system only (recommended, iOS convention). B) add a Light / Dark / System row in Settings.
3. **Button in dark.** A) keep `actionFill` `#B8475F` with white text (5.12) and give `link` its own lighter dark value `#EE7C93` (recommended: buttons look the same as light, the test "actionFill equals link" is relaxed for dark). B) lighter fill `#EE7C93` with dark text `#1A1A2E` (6.45:1 measured; how iOS tints a button, but a visible brand change).
4. **Android.** A) stays light for now (recommended: no Android dark target yet). B) include Android dark, which forces mechanism B.

Decision log: after the answers, add D-046 in `docs/DECISIONS.md`.
