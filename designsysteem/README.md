# Designsysteem

The one design handbook of the Femmie app (decision D-024), published as the "Femmie Design System" artifact. Follow the `design-handboek` skill for every design change.

Each fact has one home:

| What | Where |
|---|---|
| Colour, spacing, radius and type values | the app code: `femmie/src/theme/colors.ts`, `femmie/src/theme/tokens.ts` |
| What each token is for | `tokens.mjs` |
| Component cards (state, variants, notes) | `components.mjs`, preview in `previews/<dir>.html` |
| Brand, voice, foundations | `sections/README.md` |
| What merges next, in order | `sections/plan.md` |
| UI rules | `.claude/rules/ui.md` |
| Which block for which job, with flags | `docs/BUILDING-BLOCKS.md` |
| Counts of what the screens use today | `inventaris.md`, `namen.tsv` (from `namen.mjs`) |
| Guard | `femmie/src/__tests__/designGuard.test.ts` |

Build: `node designsysteem/gen.mjs <outDir>` writes `<outDir>/project/...`. It reads the values from the code and stops when a token has no usage line or a card has no preview.

When a building block lands or changes: update its card and preview, its row in `docs/BUILDING-BLOCKS.md` and its guard, rebuild and republish the artifact, and update the Femmie row in `~/.claude/design-handboeken.md`.
