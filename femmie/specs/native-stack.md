# Native iOS navigation bar on every tab, native half sheets

Decisions: D-044 (all three tabs, `react-native-screens` `ScreenStack`, no new dependency), D-045 (Export and Wipe as native half-height sheets). Proof: `specs/spike-native-stack.md` (branch `spike/native-stack`, commit e802015). Builds on `fix/muted-grey-contrast`.

## What changes for the user

| Tab | Now | After |
|---|---|---|
| Today | Drawn date line and large title "Today" | Native large title "Today" that collapses to a small centred title on scroll; the date line is the first line of the content, under the title |
| Calendar | Drawn large title, "Today" text button at the right | Native large title "Calendar"; the "Today" button sits in the bar (right), same action |
| You | Drawn title, rows push a fake view with "‹ Back" | Native large title "You"; Health, Privacy and Settings push with the system slide; system back labelled "You", swipe-back works |
| Backup (inside Settings) | Each step draws its own back link | Each step is pushed on the stack; the system back goes one step back; no drawn back link |
| Export, Wipe | Full-height sheet with empty space | Native form sheet, sized to its content (`fitToContents`, or `[0.5, 1]` if content scrolls), drag handle, swipe down to close |

Unchanged: the tab bar, the daily log (it stays a full-screen modal flow), onboarding (keeps `BackLink`), the lock screen and the privacy shield, all copy.

## Structure

- One wrapper block in `common/` (e.g. `common/NativeStack.tsx`): renders `ScreenStack` and `ScreenStackItem`s from an array of routes and owns the header defaults: large title, `titleColor`/`largeTitleColor` `colors.text`, tint `colors.actionFill`, ground `colors.background`, `contentStyle` ground, no shadow when expanded if the API allows. Screens never import `react-native-screens` themselves (guard).
- The stack is derived from state, as in the spike: You is `['list']`, `['list', view]`, or `['list', 'settings', ...backupSteps]`. A native pop calls `onDismissed` with `dismissCount`; state drops that many routes (long-press back menu can pop more than one).
- Every screen's first child is its ScrollView with `contentInsetAdjustmentBehavior="automatic"`, so the large title tracks it.
- Busy backup step (`flowBusy`): the top item has `hideBackButton` and `gestureEnabled={false}`; both return when busy ends.
- `Sheet` stays the one sheet block. It renders as a native form-sheet stack item with detents instead of an RN `Modal`. Its API for callers (`visible`, `onClose`, title, children) stays the same, so `ExportSheet` and the Wipe confirm change little.

## Acceptance criteria

- [ ] All three tabs show a native large title; scrolling collapses it to a small centred title (the spike's missing inline title is fixed), on iPhone 16 and iPhone SE.
- [ ] No content hides under the tab bar or under the bar at the top; the last row of Settings is reachable.
- [ ] You → Health/Privacy/Settings push and pop with the system back and with an edge swipe; state stays in sync (no blank screen, no double push) after a swipe, after back, and after the long-press back menu.
- [ ] Settings → Backup steps → back walks one step at a time; while a step is busy there is no back button and an edge swipe does nothing.
- [ ] Calendar's "Today" bar button jumps to the current month, as now.
- [ ] Export and Wipe open as native sheets sized to their content, close by swipe down and by their buttons; export still reaches the system share sheet.
- [ ] The lock gate: a locked or shielded app mounts no tab bar, no stack and no health text (the existing render test still passes); `run-app-lock.sh` passes.
- [ ] Reminder tap on a killed or locked app still opens the daily log once.
- [ ] `designGuard`: `react-native-screens` imported only in the wrapper; `actionFill` allowed in the wrapper as the bar tint (documented); `BackLink` no longer expected in You or Backup steps, still used by onboarding; the `‹` ratchet stays at zero.
- [ ] `tsc --noEmit` clean, full `npm test` green, every Maestro flow green (back taps become "You" / "Settings" or a swipe), plus new flows: `native-stack.yaml` (push, swipe pop, back, collapse) and the sheet flow.
- [ ] Handbook: a card for the wrapper block, `Sheet` and `BackLink` cards updated, `flows.md` sections 1, 3, 4, 6, 8 and the shell flow table describe the native bar; artifact republished.

## Edge cases

- A tab switch while a pushed screen is open keeps that screen (tab state is per tab, as the tab bar keeps scenes mounted).
- The lock shield remounting the shell resets You to its list (same as today, accepted).
- Long-press on back (pop to root) while a backup step is open: drop all routes above the target, cancel nothing in flight that `flowBusy` would block (back is hidden then).
- Dynamic Type at accessibility XXXL: large title wraps or shrinks as iOS does; no overlap.
- Android: the stack renders a native Material header. Not driven here (no Android setup); it must type-check and not import iOS-only props unguarded. Assumption, logged in the PR.

## Out of scope

Dark mode (PR 10), a search bar, Android-specific polish, moving the daily log into the stack.
