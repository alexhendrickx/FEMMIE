# Doctor report (PDF made on the phone)

Status: spec, waiting for mockup approval (`doctor-report-mockup.html`) and the owner questions below.

Step 3 of the D-029 build order (claims, then range, then this). It replaces the old F4-23
(`roadmap/phase-4-medical-depth/F4-23-clinical-report-export.md`), which assumed a server reading
plaintext. That is forbidden: the PDF is made on the phone, never uploaded, and leaves the app only
through the OS share sheet. Builds on D-029 (describe, never diagnose), D-031 (range rules), D-023
(export pattern and warning) and `specs/data-export.md`.

## Goal
Before an appointment, the user taps one row and gets a one-to-two page PDF she can show or send:
her period dates, her cycle lengths, her expected range, and the flow and symptoms she logged. It
describes what she logged. It never says what it means.

## What goes in the report
All values come from `logStore` and `src/lib/cycle.ts`. Nothing is added that she did not log.

1. **Header:** "Cycle report", her chosen range ("1 Jun 2026 to 6 Dec 2026"), the date made. No name, no email, no account id.
2. **Summary line:** number of cycles in range, shortest, longest and median cycle length in days, average period length. Shown only with 2 or more complete cycles.
3. **Periods table:** one row per period start in range: start date, period length in days (first to last flow day), cycle length to the next start (blank for the latest). Cycles over 1.8 times the median keep their row and get a footnote "may include an unlogged period" (D-031: left out of the range, kept in history).
4. **Expected next period:** the D-031 range, "Next period expected between 3 Jan and 9 Jan 2027", plus the basis line ("Based on your last 6 cycles (26 to 41 days)"). With 0 or 1 cycles, the stated-length estimate with the existing basis line. No confidence label.
5. **Flow:** only if logged. Per period: heaviest flow logged, number of days with each flow level, clots yes/no days.
6. **Symptoms:** only categories she logged in range. One line each: label, days logged, and how many days were rated 4 or 5 (scales), or days marked yes (booleans). Mood as counts per level. Sleep, energy, and other lifestyle categories follow the same rule. No averages across categories, no scores.
7. **Estimated days:** a day with `seeded: true` (onboarding's stated last period) is marked "estimated" in the periods table.
8. **Disclaimer (the last line of the PDF):** "Made by Femmie from what the user logged. It describes her entries and is not medical advice or a diagnosis."

Never in the report: free-text advice, "normal" or "abnormal", condition names, ovulation or fertility claims, PCOS or other flags, comparison with averages of other people, the account email, keys.

## Date range
A chip row in the confirm sheet: Last 3 months, Last 6 months (default), Last 12 months, All time. Range ends today. A period counts when it starts inside the range. "All time" shows the table over multiple pages (see edge cases). The range is never remembered, to keep the sheet stateless.

## Where it lives
You tab, Settings, section "Your data": row "Doctor report" directly under "Export my data" (same `SettingsLinkRow`, chevron, hint "A PDF for your appointment"). It opens `DoctorReportSheet`, built the same way as `ExportSheet` (same sheet shell, same notice style, `Button` from `Backup/ui.tsx`). No new tokens, no new primitive.

## Flow table (also the Maestro script, `.maestro/doctor-report.yaml`)
| # | Step | Expected |
|---|---|---|
| 1 | Open You, scroll to "Your data" | Rows "Export my data" and "Doctor report" visible |
| 2 | Tap "Doctor report" (demo data: 8 logged cycles) | Sheet opens: title "Doctor report", range chips with "Last 6 months" selected, notice, "Create PDF", "Cancel" |
| 3 | Tap "Last 12 months" | Chip selected, preview line updates: "9 periods, 8 cycles" |
| 4 | Tap "Create PDF" (lock off) | Button shows "Creating..." and is disabled |
| 5 | Same, lock on | OS Face ID or passcode prompt first; cancel returns to the sheet with no file made |
| 6 | PDF is made | System share sheet opens with `femmie-report-YYYY-MM-DD.pdf` |
| 7 | Dismiss or finish the share sheet | Sheet closes, temp file is gone from cache (iOS now; Android on return to Femmie or after 60 s, D-051) |
| 8 | Reopen the sheet on an empty store | "Create PDF" disabled, hint "Nothing to report yet." |
| 9 | Fresh install with 1 cycle | Enabled, preview "1 period, no full cycle yet" |
| 10 | Share sheet throws | Line "Couldn't create the PDF. Try again." and the button works again |

## Confirm sheet copy
- Title: "Doctor report". Body: "A PDF of your periods, cycle lengths, and what you logged. It is created on this phone and never sent to Femmie."
- Warning (notice style, `noticeBackground`, same wording as export): "The file is not encrypted. Anyone who gets it can read your cycle data. Share it only with people and places you trust."
- Included line: "Included: period dates, cycle lengths, your expected range, and the flow and symptoms you logged in this range. Not included: your name, email, backup or keys."
- Buttons: "Create PDF" (primary), "Cancel".

## Privacy rules
1. Made on the phone from the decrypted store. No `fetch`, no Supabase call, no upload, no analytics event with report contents or even the fact that one was made.
2. HTML is built in memory, passed to `expo-print`, never written as an `.html` file by Femmie, and loads no remote resource (no web fonts, no images by URL, no script). A test asserts the HTML has no `http`, `<script>` or `<link`.
3. The PDF is written to the cache directory only (not Documents, so no iCloud backup), named `femmie-report-YYYY-MM-DD.pdf`. `expo-print` writes under its own name, so the service moves it to that name straight after printing.
4. Deleted when the share sheet closes (iOS), or on Android when she comes back to Femmie or after 60 seconds, whichever is first (D-051) (same reason as export: the receiving app may still be reading). `services/exportCleanup.ts` (on `feat/lock-export`) deletes by the prefix `femmie-export-`. Extend it to also match `femmie-report-` so cold start, the next export or report, and the data wipe all remove leftovers. One cleanup, not a second one.
5. With app lock on, the OS prompt comes first (`appLockAuth`, same as export).
6. Errors log one fixed string, never contents or dates.
7. The file is not password-protected. The warning says so.

## Dependency verdict
`femmie/package.json` has no PDF library. Expo ships `expo-print` (first-party, SDK 57 line): `printToFileAsync({ html, width, height })` renders HTML to a PDF file on iOS (WebKit) and Android (WebView), offline. It is the native route; a JS PDF library (pdf-lib, react-native-pdf-lib) would be a third-party dependency and heavier. **`expo-print` is a new dependency and needs the owner's yes** (D-016 and D-023 approve other packages only). It adds a native module, so it needs a rebuild (EAS build), like `expo-file-system` and `expo-sharing`, which D-023 already approved and this feature also needs. No network access, no SDK, no tracking.

## Code shape
- `src/lib/doctorReport.ts` (pure, framework-free): `buildReportModel(logs, categories, range, todayISO, cycleLengthPref)` returns `{ periods, cycles, summary, prediction, flow, symptoms, flags }`. Uses `extractPeriodStarts`, `cycleLengths`, `predictNextPeriod`, `predictFromCycleLength`. Also `reportRange(kind, todayISO)` and `reportFileName(now)`.
- `src/lib/doctorReportHtml.ts` (pure): `renderReportHtml(model, copy)` returns an HTML string with inline CSS, A4 page rules, system font stack, HTML-escaped values. Copy lives in one `REPORT_COPY` object so Dutch and French can be added with the D-029 translations.
- `src/services/doctorReport.ts`: the only impure file. Lock prompt, cleanup, build model, `Print.printToFileAsync({ html, width: 595, height: 842 })`, move to the named file in cache, `Sharing.shareAsync` inside `withAuthSuspended`, delete.
- `src/components/You/DoctorReportSheet.tsx`, one Settings row. Range chips reuse the existing chip style from the History week/month/list control if it fits; if not, the check is recorded in the handbook PR.
- Design: reuse sheet, notice, `Button`, `SettingsLinkRow`. PDF colors come from `src/theme/colors.ts` values (period `#D95F78`, text `#1A1A2E`, muted `#5A5A72`); printed in light only, never dark. Same PR: handbook card, catalog entry, `CODEMAP.md`, `PROJECT.md`, `TODO.md`.

## Acceptance criteria
- [ ] `buildReportModel` over 8 demo cycles gives the same period starts and cycle lengths as `extractPeriodStarts` and `cycleLengths` (no second implementation).
- [ ] The expected range equals `predictNextPeriod` output (D-031) for the same logs, including the 1.8 times median outlier exclusion; an excluded cycle still appears in the table with its footnote.
- [ ] With 0 or 1 cycles the range is the stated-length estimate plus or minus 4 days and the summary line is absent.
- [ ] Categories never logged in the range do not appear in the HTML at all.
- [ ] A log with an unknown `categoryId` is skipped without a crash.
- [ ] The HTML contains the disclaimer once, as the last line (iOS prints `position: fixed` footers once, not per page) and none of: "normal", "abnormal", "diagnos" outside the disclaimer, "PCOS", "ovulat", "fertile".
- [ ] The HTML contains no `http`, `<script>`, `<link` or `@import`, and escapes `<`, `&` and quotes in every value.
- [ ] `reportFileName` gives `femmie-report-YYYY-MM-DD.pdf` in the device's local date.
- [ ] Range kinds 3, 6, 12 months and all time select the right periods; a period starting on the first day is included.
- [ ] Service with lock on and a cancelled prompt: no `printToFileAsync`, no share sheet.
- [ ] Service calls `deleteExportLeftoversQuietly` first, and cleanup deletes `femmie-report-` files and leaves other cache files alone.
- [ ] After the share sheet closes on iOS the file does not exist; on Android it is removed on the return to Femmie or after 60 s (unit test with mocks for both platforms, `shareCacheFile.test.ts`).
- [ ] The service source contains no `fetch`, no Supabase import, no logger call with report content.
- [ ] Empty store: the row opens the sheet, "Create PDF" is disabled, hint shown.
- [ ] Double tap on "Create PDF" makes one file.
- [ ] Driven: `maestro test femmie/.maestro/doctor-report.yaml` on the iOS simulator (steps 1 to 4, 6, 8, 9) and on an Android emulator; the PDF opened once and read by eye against the demo data (page count, table, range).
- [ ] `tsc --noEmit` clean, `npm test` green, iOS export bundles.

## Edge cases
- **No data:** disabled button, "Nothing to report yet."
- **Logs but no flow days:** no periods. The report still lists logged symptoms in range; periods table says "No periods logged in this range." Range section shows the stated-length estimate only if a stated last period exists.
- **One cycle:** one period row, no cycle length, no summary line, estimate with plus or minus 4 days and the basis "Based on the N-day cycle you set".
- **Irregular cycles (spread 8 days or more):** the range is shown as is, with the existing note "Your cycles vary a lot, so this window is wide." No "irregular" label in the PDF.
- **Cycles over 60 days:** kept (this is the gap in Clue's report). Over 1.8 times the median they get the footnote only.
- **Very long history:** All time over 5 years is 60+ periods. The periods table paginates (CSS `page-break-inside: avoid` on rows, header repeats via `thead`), the symptoms section stays one block. A 10-page cap with a suggestion to pick a shorter range is a follow-up, not v1. Built in memory, a few hundred KB of HTML.
- **Backdated or edited logs:** the report reads the store at the moment of tapping; nothing is cached.
- **Seeded estimate only:** one period row marked "estimated".
- **Time zone:** dates are the stored `YYYY-MM-DD` strings; "date made" uses the device's local date.
- **Share sheet dismissed:** file still deleted (iOS), or deleted on the return to Femmie or after 60 s (Android).
- **Storage full or print fails:** fixed error line, button re-enabled.
- **App killed with the sheet open:** the leftover is deleted at the next cold start.

## Assumptions (veto any)
1. English copy now, in one `REPORT_COPY` object. Dutch and French follow with the app translations (D-029).
2. A4 page size, portrait (Belgium and EU). US Letter is not offered.
3. The report is ungated in v1. When billing exists, the doctor report is Plus content (D-027); the row then shows the paywall, and nothing else changes.
4. No chart or ring in the PDF in v1: plain tables print crisply, read well in black and white, and need no images.
5. Pain scores and other scales are reported as counts, never averaged into a score.
6. A symptom day "rated 4 or 5" is described as "rated 4 or 5 of 5", not as severe.
7. No per-day table in v1. The summary per category is what a doctor skims; the full daily log stays in the JSON and CSV export.
8. The same temp-file rules as export; the report adds no new storage and no setting.

## Owner questions (answered)

The owner chose the recommended option (A) for every question below on 2026-12-06; see D-032 and D-034 in `docs/DECISIONS.md`.

1. **New dependency `expo-print`: allowed?**
   - A (recommended): yes, `expo-print` (first-party, offline, native HTML-to-PDF). Reason: the only native route; needs an EAS rebuild you already need for export.
   - B: no, hand-build the PDF with a JS library (pdf-lib). Third-party, more code, slower on long history.
   - C: no PDF, share the report as a plain-text or HTML file. Not what D-029 promised.
   - D: wait until the export and lock build ships, then add it.
2. **Default date range?**
   - A (recommended): last 6 months. Reason: covers 4 to 8 cycles, enough to see a pattern without 5 pages.
   - B: last 3 months. Short, but 1 to 3 cycles can look thin.
   - C: last 12 months. Fuller for long or irregular cycles, longer PDF.
   - D: ask every time, no default.
3. **How much symptom detail?**
   - A (recommended): per-category summary (days logged, days rated 4 or 5). Reason: fits one page and avoids reading as a verdict.
   - B: summary plus a day-by-day table. Complete, but 3 to 6 pages.
   - C: periods and cycle lengths only, no symptoms. Safest, least useful at the appointment.
   - D: let the user tick which categories to include in the sheet.
4. **Free or Plus in v1?**
   - A (recommended): ship ungated now, gate when billing exists. Reason: there is no billing to put it behind yet.
   - B: build the Plus gate with it, using a stub entitlement.
   - C: keep it free for good (a pure privacy feature).
   - D: free for the first PDF, Plus for more.
