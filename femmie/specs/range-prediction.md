# Range prediction for regular, irregular and long cycles
_Status: spec - 2026-12-06 · D-029 build step 2 · branch `feat/range-prediction`_

## Goal
Every user with a logged period start sees an honest window for her next period, also when her
cycles are irregular or long. Today `predictNextPeriod` (`src/lib/cycle.ts`) returns no window
when the spread is over 5 days, so the ring says "Low confidence — keep logging" to the exact
group Femmie is positioned for (D-029: irregular and long cycles).

## Interface
- No new screen. `PredictionLine` and `CycleSummary` (`src/components/CycleRing/`) and the
  calendar shading (`src/lib/calendar.ts`) keep their layout and read the new fields.
- States:
  - **empty:** no period start, unchanged.
  - **estimate:** fewer than 2 usable cycles. The window comes from the stated length.
  - **normal:** 2 or more usable cycles.
  - **irregular:** 2 or more usable cycles with a spread of 8 days or more. Same layout as normal,
    plus one note line.
  - **overdue:** today is after the window's last day, unchanged.
- Copy: drafts below. Final wording goes through the femmie-app-36 session and the design
  handbook (D-024 repo) before it ships. No hardcoded colours; no change in `common/` or `theme/`.
  - estimate basis: "Based on the {n}-day cycle you told us"
  - normal basis: "Based on your last {n} cycles ({min}–{max} days)"
  - irregular note: "Your cycles vary a lot, so this window is wide."

## Data and API
- Pure logic in `src/lib/cycle.ts`, no React Native imports, no network, no storage change, no
  schema change, nothing leaves the phone.
- `Prediction` (`src/types/cycle.ts`) gets: `windowStart` and `windowEnd` always set when a
  period start exists; `usedCycles: number`; `excludedCycles: number`; `spreadDays: number`;
  `kind: 'estimate' | 'history'`; `irregular: boolean`. `mostLikely` stays.
- Offline or retry: not applicable (on-device only).

## Rules
1. Take the last 12 cycle lengths from `cycleLengths(extractPeriodStarts(logs))`.
2. Drop a length above 1.8 × the median of those lengths: most likely a period that wasn't
   logged. It stays in the history; only the prediction ignores it. Count it in `excludedCycles`.
3. With 2 or more lengths left: `windowStart` = last start + shortest kept length; `windowEnd` =
   last start + longest kept length; `mostLikely` = last start + the rounded median of the kept lengths.
   If the window is narrower than 5 days, widen it to `mostLikely` ± 2.
4. With fewer than 2 lengths left: the stated length from onboarding (`cycleLengthPref`, else 28)
   gives `mostLikely`; the window is `mostLikely` ± 4 (was ± 2).
5. `irregular` = kept longest − kept shortest ≥ 8 days. This follows the FIGO 2018 normal
   variation of at most 7 days for ages 26 to 41; check the source before quoting it in copy.
6. Confidence: `high` with 6 or more kept cycles and a spread of 6 days or less; `low` for
   `estimate`; `medium` otherwise. Confidence never hides the window again.

## Behavior and edge cases
- Two kept cycles with the same length → window `mostLikely` ± 2, not a single day.
- Every recent length is an outlier except one → fewer than 2 kept → stated-length estimate.
- Very long cycles (60+ days) → window can span weeks; the calendar shades every day in it. Accepted
  (owner chose "always a range, even if wide").
- Last start in the future (clock or timezone wrong) → existing `daysBetween` behaviour, no crash;
  a test pins it.
- Onboarding seed (`seeded: true`) counts as a period start, as today.
- Overdue: today after `windowEnd` → "Period may be late", unchanged.

## Out of scope
- Wrist temperature, "ask your own data", AI (D-030 smart layer).
- Asking "did you forget to log?" for an outlier (owner chose to ignore outliers for now).
- Ring phase position for very long cycles (`cyclePositionFor`'s 1.5× cut-off).
- Translations (NL, FR) beyond the English drafts.

## Acceptance criteria (these become tests)
- [ ] Lengths [31, 44, 35, 38] → window last start +31 to +44, `mostLikely` +37 (median 36.5 → 37),
      `irregular` true, `kind` 'history'.
- [ ] Lengths [28, 29, 28, 30, 28, 29] → window +28 to +30 widened to `mostLikely` ± 2,
      confidence `high`, `irregular` false.
- [ ] Lengths [28, 58, 29, 30] → 58 excluded (`excludedCycles` 1), window +28 to +30 widened.
- [ ] Only the last 12 lengths count: a 13th older length of 60 days changes nothing.
- [ ] One logged cycle and `cycleLengthPref` 33 → `kind` 'estimate', window `mostLikely` ± 4,
      confidence `low`.
- [ ] No cycle length and no preference → 28-day estimate ± 4.
- [ ] Spread of 7 days → `irregular` false; spread of 8 → true.
- [ ] Spread of 20 days (previously confidence `low`, no window) now returns a window.
- [ ] `PredictionLine` shows the range for the irregular state, plus the irregular note.
- [ ] `PredictionLine` never shows "Low confidence — keep logging" when a period start exists.
- [ ] Calendar shading covers exactly `windowStart`..`windowEnd` (existing test updated).
- [ ] `cycle.ts` still imports nothing from `react-native` or `expo` (existing guard).
- [ ] Maestro: seed logs with irregular cycles via a test-only path or by tapping in the logs
      on the simulator, open Today and see the range line and the note. No network.

## Decisions (to log in docs/DECISIONS.md by femmie-app-36)
- Range from the shortest to the longest of the last 12 cycles (owner, 2026-12-06).
- Always show a range, even a wide one, with an honest note (owner, 2026-12-06).
- Ignore cycles over 1.8 × the median for the prediction; the history keeps them (owner, 2026-12-06).
- Stated-length estimate is ± 4 days (owner, 2026-12-06).

## Ready check
- [x] Every acceptance criterion is testable
- [x] Edge cases listed (thin history, outliers, very long cycles, wrong clock, seed)
- [x] Open questions: 0. Assumptions: 12 cycles, 1.8×, 8-day spread and a 5-day minimum width are the
      numbers above; the final copy comes from the handbook session.
