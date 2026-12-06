# Rules

1. Every design change follows the design-handboek skill: reuse a component, else adjust one (check every call site), only then build new, with a card here.
2. Colours come from `femmie/src/theme/colors.ts`. No hex in a screen. Three `shadowColor: '#000'` and three status hexes in `AuditLog.tsx` are known offenders.
3. Buttons: use `Button` from `components/Backup/ui.tsx`. Do not add a new `*Btn` style; `handBuiltButtons.test.ts` fails if you do.
4. Touch targets at least 44 high (the shared Button is 50, compact 44).
5. Sheets: `WipeConfirmSheet` is the reference (top radius 22, handle 36x4).
6. Privacy first: no new field, call or log without saying where it is encrypted.
