# Spike: native iOS navigation bar for the You tab

Branch `spike/native-stack`, throwaway. `react-native-screens` 4.26.2 (already installed, no new dependency),
RN 0.86 / new architecture, iOS 26.2 simulator, Release build, driven with Maestro. No React Navigation.

## Verdict

Works. The You tab is a `ScreenStack` of `ScreenStackItem`s with a real `UINavigationController`: large title
that collapses on scroll, system back button, native swipe-back. Recommended to build for real, with the risks below.

| # | Question | Verdict |
|---|----------|---------|
| 1 | Large title in the bottom-tabs scene | Yes. Shows expanded, collapses on scroll. The last row stays above the tab bar (the scene padding still applies). Needs `contentInsetAdjustmentBehavior="automatic"` on the first ScrollView of every pushed screen. |
| 2 | Lock while `flowBusy` | Yes. `hideBackButton` plus `gestureEnabled={false}` on the top item: no back button, and a driven edge swipe does not pop (C1, C2). Both release when busy ends (C3). |
| 3 | Three-level sync | Yes. Backup to Settings by system back and by swipe, Settings to list by swipe and by back; state stayed in step (flows b-three, a-title). |
| 4 | Export / Wipe sheets | Export opens from the pushed Settings (D1). They are RN `Modal`s, untouched. The Wipe confirm uses the same `Sheet`, not driven separately. |
| 5 | Maestro | `run-app-lock.sh`: pass, no change. `tabs.yaml`: needed one change, the back tap `"Back"` becomes `"You"` (the system button shows the title below). |
| 6 | Crash / warnings | No crash, no red box. Fabric fine. Release hides JS warnings, so a Debug run should still be checked once. Simulator log only shows XCTest noise. |
| 7 | Native sheet detents | API exists: `ScreenStackItem` with `stackPresentation="formSheet"` and `sheetAllowedDetents={[0.5, 1]}` or `'fitToContents'`; also `onSheetDetentChanged`. Not built or driven in this spike. Open question: it must live in a stack, so Export needs a stack item (state-driven) rather than a Modal, and the sheet footer and keyboard behaviour need a try. |

## API used

- `ScreenStack` (root, `style` flex) with `ScreenStackItem` children keyed by view.
- Item props: `screenId`, `style`/`contentStyle` (ground `colors.background`), `gestureEnabled`,
  `onDismissed={(e) => e.nativeEvent.dismissCount}`.
- `headerConfig`: `title`, `largeTitle`, `backTitle`, `hideBackButton`, `color` (tint `colors.actionFill`),
  `titleColor`, `largeTitleColor`, `backgroundColor`, `largeTitleBackgroundColor`.
- The stack is derived from state: `['list']`, `['list', view]`, or `['list','settings','backup']`.
  A native pop calls `onDismissed`, which sets the state (`dismissCount` 2 can happen on iOS from the back-button
  long-press menu: handled by going to the list). Programmatic exits remove the item, no callback needed.

## What a real PR must change

- `YouScreen.tsx`: the stack above; delete the hand-drawn header, `BackLink` use and `handleBack`.
- ScrollView on Health, Privacy, Settings and the Backup `Screen` (`Backup/ui.tsx`): `contentInsetAdjustmentBehavior="automatic"`
  and first child of the screen (the large title only tracks the first scroll view). The Backup spike wrapper
  (a toggle `Pressable` to fake busy) is spike-only and must go.
- Backup steps still render their own `BackLink` (step to step). With a system back above it that is two backs:
  decide per step (use the stack for step-to-step too, or keep the in-page link only for steps with no system parent).
- Tests/guards: `designGuard` fails twice and must be re-baselined deliberately, not weakened blindly:
  (a) "Button is the only place that uses the call-to-action fill": `YouScreen` now references `colors.actionFill`
  for the tint, so the ratchet needs a documented tint exception or a `colors.tint` token; (b) "BackLink is used by the
  You pushed views": `You/YouScreen` no longer has `<BackLink`, so drop it from that list. `src/components/You` has no unit tests.
- Maestro: `tabs.yaml` back tap, `"Back"` to `"You"`. Mind that "You" is also the tab label: the tap passed, but a
  more specific selector (accessibility id on the back item) is not available from `ScreenStackHeaderConfig`, so prefer
  swipe-back or `point` in flows where it matters. Add flows for the swipe-pop sync and the busy lock.
- Design handbook: back control, large title and the iOS back pattern change, so the handbook card, Design System
  artifact and `docs/DECISIONS.md` need an entry in the same PR.

## Risks / things seen

- iOS 26 renders the back button as a glass pill and ignores `color` for it (it showed black, not `actionFill`).
  Inline title was not visible once collapsed in the A3 shot; check on iOS 18 and with a Debug build.
- A thin separator line shows under the large title when expanded.
- A busy lock must hide the back button: the bar is then empty (blank glass area), acceptable but plain.
- Fabric `ScreenStackItem` API is young: `onDismissed` semantics (`dismissCount`) are what keeps state honest; a
  cancelled swipe fires `onGestureCancel`, not `onDismissed`.
- Android not tested (the stack uses a different header there). The tab remount on a lock-gate remount resets the view,
  same as before.
- The 10-15 min Release build is the loop; use a dev build for the real work.
