# Data export

Status: spec, waiting for mockup approval (`lock-export-mockups.html`).

## Goal
The user can take all their own data out of Femmie as a file, in one tap flow. The file is made on the phone from the decrypted store and handed to the system share sheet. It is never uploaded by Femmie, never goes through Supabase, and nothing about it is logged.

## What exists (checked in `src/store/`)
| Store | Holds | In export |
|---|---|---|
| `logStore` | `logs` (day, cycle day, entries, savedAt, `seeded`), `tombstones`, `cycleLengthPref`, `reminderEnabled`, `phaseContentMuted`, `onboardingDone` | logs, `cycleLengthPref` |
| `healthStore` | permission status, paused ids, last sync, sync audit log | no (app bookkeeping, no cycle data) |
| `backupStore` | account email, sync hashes, status | no (account and bookkeeping) |
| Keychain / Keystore | device data key, backup key | never |

Also left out: tombstones (deletion bookkeeping, and a deleted day should stay gone), UI toggles, recovery code, predictions (derived, can be recomputed from the days).

## Formats
Two, both from the same data. Reason: JSON is the lossless, machine-readable copy that another app or a doctor's tool can import. CSV is what a person opens in Numbers or Excel. A single file would force one reader to cope with the other's format.

### JSON `femmie-export-YYYY-MM-DD.json`
```
{ "format": "femmie-export", "version": 1, "exportedAt": ISO,
  "settings": { "cycleLengthPref": 28 },
  "days": [ { "date": "2026-12-01", "cycleDay": 3, "savedAt": ISO,
              "estimated": true?, "entries": [ { "categoryId": "cramps", "value": 3 } ] } ] }
```
Days sorted by date ascending. `estimated` is the `seeded` flag, present only when true. Raw values, as stored.

### CSV `femmie-export-YYYY-MM-DD.csv` (days only)
- Header: `date,cycle_day`, then one column per category in `data/categories.ts` order (labels as headers: Flow, Spotting, Clots, Cramps, ...), then `saved_at`.
- One row per logged day, ascending. Empty cell if not logged that day.
- Readable values: flow as text (spotting, light, medium, heavy, very heavy), mood as text, booleans as `yes`/`no`, scales as `1` to `5`, hours as numbers.
- UTF-8 with a BOM so Excel reads it. Comma separator, `\r\n`, fields quoted when needed. All values come from fixed lists, there is no free text, so no formula-injection risk. The builder still prefixes any cell starting with `= + - @` with `'`.
- A category id not in `categories.ts` (older build): column named by its id, appended at the end.

## Flow
1. Settings, new section "Your data", row "Export my data" (chevron).
2. Opens the confirm screen (a sheet, same pattern as `YouSheet`). Content: title "Export your data", the warning, two buttons: "Export as JSON" (primary), "Export as CSV" (secondary), and "Cancel".
3. If the app lock is on, the OS asks for Face ID or passcode first (same `appLockAuth` service). Cancel returns to the confirm screen.
4. The file is built and written to the cache directory (not Documents, so no iCloud backup), then the system share sheet opens (`expo-sharing`: iOS share sheet, Android chooser). The user picks Files, AirDrop, Mail and so on. Femmie does not choose the destination.
5. When the share sheet closes (any outcome), Femmie deletes the file: on iOS at once, on Android when she comes back to Femmie or after 60 seconds, whichever is first while Femmie stays open (D-051), because the receiving app may still be reading it. Leftovers from a crash are deleted at cold start and at the start of the next export.
6. No success toast needed on iOS: the share sheet is the confirmation. If the call throws: "Couldn't create the file. Try again."

### Copy
- Row: "Export my data", hint "Save a copy of your logs".
- Confirm title: "Export your data".
- Warning (notice style, `noticeBackground`): "The file is not encrypted. Anyone who gets it can read your cycle data. Share it only with people and places you trust."
- Body: "It is created on this phone and never sent to Femmie."
- Included line: "Included: your daily logs and your cycle length. Not included: your backup, your account and your keys."
- Empty state: button disabled, hint "Nothing to export yet."

## Dependencies (flag)
`femmie/package.json` has neither. Both are new, need the owner's yes, and need a native rebuild:
- `expo-file-system` (`~57.0.x`, first-party): write and delete the cache file.
- `expo-sharing` (`~57.0.x`, first-party): open the share sheet with a file on iOS and Android. React Native's built-in `Share` cannot send a file on Android, which is why it is not enough.
Both are Expo SDK 57 packages, same maintainer as the current Expo deps, no network access, no third-party SDK.

## Code shape
- `src/lib/exportData.ts` (pure): `buildExportJson(state, now)`, `buildExportCsv(logs, categories)`, `exportFileName(kind, now)`, `csvCell(value)`.
- `src/services/dataExport.ts`: reads `useLogStore.getState()`, calls the builders, writes, shares, deletes. The only impure file.
- `src/components/You/ExportSheet.tsx`, one Settings row. Reuses the Settings row styles, `Button` from `Backup/ui.tsx`, and the notice style. No new tokens.
- `CODEMAP.md` and `PROJECT.md` updated in the same PR.

## Privacy checks
- Contents never reach a log, analytics, Supabase or a crash report. Errors log only a fixed string.
- File lives in cache only for the length of the share sheet.
- No keys, no email, no tokens in the file (a test asserts this by scanning the JSON for the stored email and key field names).

## Acceptance criteria
1. A store with 3 logged days gives a JSON with `format`, `version: 1`, 3 days ascending, `cycleLengthPref`, and no `tombstones`, `email`, key or recovery field.
2. The CSV has a header row, one row per day, values in readable form, a BOM, and parses back to the same days (round-trip test on the numbers and flags).
3. A seeded day is `estimated: true` in JSON and an ordinary row in CSV.
4. Unknown category id gets its own column, not a crash.
5. Empty store: the row opens the sheet, both buttons disabled, hint shown.
6. File name matches `femmie-export-YYYY-MM-DD.(json|csv)` in the device's local date.
7. With lock on, a cancelled auth builds no file and opens no share sheet.
8. The share sheet opens (iOS device and Android emulator driven). The file is gone from the cache after the sheet closes (iOS), or after the return to Femmie or 60 seconds (Android).
9. Airplane mode: export still works. No network call is made (assert no `fetch` in the service).
10. `tsc --noEmit` clean, `npm test` green, builders fully unit tested.

## Edge cases
- 1,000+ days: built in memory, a few hundred KB. Fine.
- Share sheet dismissed: still delete the file.
- User taps export twice: button disabled while a call runs.
- Device storage full: write throws, the error line shows.
- Time zone: dates are the stored `YYYY-MM-DD` strings. `exportedAt` is UTC ISO.

## Assumptions (veto any)
1. JSON plus CSV, chosen by the user on the confirm screen. No PDF, no ZIP.
2. Health sync bookkeeping and the account email are not exported.
3. Export asks for the OS lock prompt only when app lock is on.
4. The file is not password-protected. The warning says so.
5. Cache directory, deleted after the share sheet, instead of Documents.
6. Excel BOM on CSV.
7. Both new dependencies are acceptable. If not, export is blocked on iOS and Android alike, because there is no native file API without them.

## Driven on the simulator
2026-12-06, iOS 18.6 simulator `femmie-lock`, Release build, `.maestro/data-export.yaml`: passed.

| Step | Seen |
|---|---|
| Onboarding with a period start, Settings, Export my data | Sheet "Export your data" with the "not encrypted" warning |
| Export as JSON | OS share sheet: `femmie-export-2026-12-06`, "JSON · 403 bytes", Copy, Save to Files |
| Close the share sheet | Back on the export sheet, no error line; no `femmie-export*` file left in the app container |

Not driven: CSV, the OS prompt before export with app lock on, the empty state, an actual save to Files.
