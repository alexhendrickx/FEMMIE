---
paths:
  - "femmie/src/components/**"
---

# UI rules (screens and components)

- Every design change follows the design-handboek skill: reuse a block, else adjust one (check every call site), only then build new. The handbook is `designsysteem/` (cards, tokens, plan); the block-per-job guide is `docs/BUILDING-BLOCKS.md`. Read the guide before building UI.
- Check `femmie/src/components/common/` before you build a new primitive, and extend what exists.
- Never hardcode colours. Use `colors` from `femmie/src/theme/colors.ts`. Add a named colour if one is missing.
- Spacing, radius and font sizes come from `femmie/src/theme/tokens.ts` in new code.
- Main action: `PrimaryButton`. One per screen. Pass `disabled` instead of hiding it. Forms in the backup flow use `Button` from `components/Backup/ui.tsx`. The two merge once the owner picks the look (plan step 1); until then add no new `*Btn` style.
- Section headings: `SectionLabel`. Boolean settings: `SettingsToggleRow`.
- Confirmations use native `Alert.alert`. Use `style: 'destructive'` for deletes and sign-outs.
- Prefer OS sheets (share, Face ID, date pickers) over custom ones. Where a custom sheet stays, `WipeConfirmSheet` is the reference (top radius 22, handle 36 x 4).
- Every tap target is at least 44 pt. Icon-only buttons need an `accessibilityLabel`.
- Do not break Dynamic Type: no fixed text heights, no `allowFontScaling={false}`.
- All copy is English and short. No health data in alerts, labels or logs.
- A new shared component gets a card in `designsysteem/components.mjs` with a preview, a row in `docs/BUILDING-BLOCKS.md` and a guard in `femmie/src/__tests__/designGuard.test.ts`, in the same PR.
