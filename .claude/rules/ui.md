---
paths:
  - "femmie/src/components/**"
---

# UI rules (screens and components)

- The guide is `docs/BUILDING-BLOCKS.md`. Read it before building UI. Check `femmie/src/components/common/` before you build a new primitive, and extend what exists.
- Never hardcode colours. Use `colors` from `femmie/src/theme/colors.ts`. Add a named colour if one is missing.
- Spacing, radius and font sizes come from `femmie/src/theme/tokens.ts` in new code.
- Main action: `PrimaryButton`. One per screen. Pass `disabled` instead of hiding it.
- Section headings: `SectionLabel`. Boolean settings: `SettingsToggleRow`.
- Confirmations use native `Alert.alert`. Use `style: 'destructive'` for deletes and sign-outs.
- Prefer OS sheets (share, Face ID, date pickers) over custom ones.
- Every tap target is at least 44 pt. Icon-only buttons need an `accessibilityLabel`.
- Do not break Dynamic Type: no fixed text heights, no `allowFontScaling={false}`.
- All copy is English and short. No health data in alerts, labels or logs.
- A new shared component gets a row in `docs/BUILDING-BLOCKS.md`, an entry in `docs/design-system.json` and a guard in `femmie/src/__tests__/designGuard.test.ts`.
