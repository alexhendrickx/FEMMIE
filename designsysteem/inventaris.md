# Inventaris

What the screens use today. Counted on 2026-12-06. File counts are from `origin/main`, before the first building blocks (`PrimaryButton`, `SectionLabel`, `SettingsToggleRow`, `theme/tokens.ts`) were extracted; radii, font sizes, ratchets and the component table are from this branch.

- 86 source files outside tests and theme; 25 define a `StyleSheet`; 23 import `theme/colors`.
- **Colours:** all in `colors.ts`. Outside it: three status hexes in `AuditLog.tsx` and one badge tint in `PrivacyScreen.tsx`, held by the "hardcoded colours" ratchet. Shadows use `colors.shadow`.
- **Font sizes:** 17 distinct values. 13, 15, 14 and 16 carry most of the text.
- **Border radii:** 14 distinct values. 14, 16 and 20 are the most used.
- **Spacing:** about 180 literal values; 4, 6, 8, 10, 12, 14, 16, 20, 24 and 28 all occur.
- **Duplicates, worst first:**
  1. Buttons: `PrimaryButton` and the Backup `Button` did one job (merged into `Button` in `common/`, redesign PR 2); the hand-built `*Btn` styles (the "hand-built buttons" ratchet) went from 12 to 5.
  2. Cards: `sectionCard` twice (merged into `Card` in `common/`, redesign PR 5), plus `InfoCard`, the consent card and `insightCard` (still open).
  3. Sheets and modals: 4 `Modal` users, each with its own overlay and handle.
  4. Back links: three, with three styles.
- **Dead components:** none found. Every exported component is used by at least one other file.

## Components ({{COUNT}} exports under `femmie/src/components`)

Refresh with `cd femmie && node ../designsysteem/namen.mjs > ../designsysteem/namen.tsv`.

{{TABLE}}
