# Inventaris

Read-only count on 2026-12-06 (branch `docs/design-handboek`, from `origin/main`).

- 86 source files outside tests and theme; 25 define a `StyleSheet`; 23 import `theme/colors`.
- **Colours:** 20 tokens, all in `colors.ts`. Outside it: 3 `shadowColor: '#000'` (HealthIntegrationScreen, PrivacyScreen, WipeConfirmSheet) and 3 status hexes in `AuditLog.tsx` (`#4CAF80`, `#E57373`, `#FF9800`). Everything else uses tokens.
- **Font sizes:** 17 distinct values. 13 (24x), 15 (21x), 14 (16x), 16 (15x), 11 and 12 (8x each), then 20, 26, 17, 28, 40 and others.
- **Border radii:** 13 distinct values. 14 (14x), 16 (8x), 20 (5x), 10 and 12 (4x each), then 2, 3, 4, 6, 8, 24, 28, 36.
- **Spacing:** no scale; gaps and paddings of 4, 6, 8, 10, 12, 14, 16, 20, 24, 28 all occur.
- **Worst duplicates:**
  1. Buttons: one shared `Button` (Backup flow only) against 11 hand-built `*Btn` styles in 8 files, radius 10 to 16. The count is guarded by `handBuiltButtons.test.ts`. Not counted: plain `btn` keys and Text/Disabled variants.
  2. Cards: `sectionCard` twice with identical values, plus InfoCard, consent card, `insightCard`.
  3. Sheets and modals: 4 `Modal` users, each with its own overlay and handle. 4 `Switch` uses.
  4. Touch: 31 `TouchableOpacity` and 10 `Pressable`, mixed.
- **Dead components:** none found. Every exported component is used by at least one other file.

## Components ({{COUNT}} exports under `femmie/src/components`)

Refresh with `cd femmie && node ../designsysteem/namen.mjs > ../designsysteem/namen.tsv`.

{{TABLE}}
