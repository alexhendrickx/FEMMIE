# Femmie design system

Femmie is a privacy-first, end-to-end-encrypted cycle tracker for iOS and Android (Expo, React Native), made by Officina Studios in Belgium. This handbook describes what the app looks like **today**, taken from `femmie/src/theme/colors.ts` and the StyleSheets. Nothing here is new design.

- **Tokens:** colours only. Spacing, radius, type size and shadow are hard-coded per StyleSheet; see Inventaris for the spread and Plan for the proposal.
- **Voice:** English UI copy, calm and plain. No claim the app can't back up (a source-text test guards this).
- **Fonts:** system font, plus a monospace for the recovery code (`monoFont` in `Backup/ui.tsx`).
- **Shell:** two tabs, Today and You.
- **Sensitivity:** menstrual health data. Nothing readable leaves the device, so a design change never adds a network call, log line or analytics event.

Source: `designsysteem/` in the repo. Build: `node designsysteem/gen.mjs <outDir>`.
