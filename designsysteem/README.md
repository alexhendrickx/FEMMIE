# Designsysteem

Handbook of the Femmie app (published as the "Femmie Design System" artifact). One source per value:

- `tokens.mjs`: colours copied from `femmie/src/theme/colors.ts`. Other token groups are empty on purpose: the app has none yet.
- `components.mjs`: one card per component whose StyleSheet was read (state Live, Samenvoegen, Te bouwen or Weg).
- `bundle.css`: draws the previews. The app does not use it.
- `sections/`: brand (`README.md`), rules, plan. `inventaris.md` is the template for the generated inventory; `namen.tsv` comes from `namen.mjs`.

Build: `node designsysteem/gen.mjs <outDir>` writes `<outDir>/project/...` and `<outDir>/contact.html` (all previews on one page).

Guard: `femmie/src/__tests__/handBuiltButtons.test.ts` (ratchet on hand-built buttons).

When a building block lands, set its card to Live, lower the ratchet, rebuild and republish.
