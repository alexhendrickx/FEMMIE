# Merge order for the open PRs, 2026-12-11

Repo `alexhendrickx/FEMMIE`. This session started at 12:15 to plan the merge round for #35 to #66. While it worked, the round was already running: by 12:35, #35 to #57 were merged in the `TODO.md` order. #43 and #46 were merged after a conflict was resolved on their branches. This note covers what is left and what the review found. It merged and pushed nothing.

**Update 12:40:** the round is finished. #58 to #66 are merged too, so all of #35 to #66 are on `main`, #66 included, before the hold below took effect. The owner chose the recommendations (D-050, D-051). They are built on two branches off `main`:
- `fix/review-2026-12-11` fixes the password claim, names both key stores, and deletes the Android share file on return or after 60 s.
- `fix/recap-band-privacy` makes the shared recap draw missed periods as empty, with a guard test.

The rest of this note is the plan as written at 12:35.

**Short version:**

1. Merge #58, #59 and #60. Fix one conflict in #58 first.
2. Merge #61 and #62. Fix one conflict in #61 first (`TODO.md`).
3. Merge #63, #64 and #65. Fix one conflict in #65 first.
4. Hold #66 for one test and one privacy decision.
5. Open one fix PR on `main` for the false password claim and the Android export file.
6. Make build 14 and do the iPhone checks.

## Where things stand (12:35)

| PRs | State |
|---|---|
| #35, #39, #40, #36, #37, #38, #41, #42, #46, #43, #44, #45, #47, #48, #49 to #57 | merged into `main` between 12:21 and 12:30 |
| #58 to #66 | open, all retargeted to `main` as they come up; #58 shows **conflicting** |

## Conflicts left, and how to resolve them

Every remaining merge was simulated on 2026-12-11 with real merges in a throwaway worktree, from `origin/main` at `098726c`. Exactly three PRs conflict. After each is resolved, the next ones merge clean:

| PR | File | Why | Resolve |
|---|---|---|---|
| #58 grey ground and tokens | `femmie/src/components/Backup/SignInStep.tsx` | #37 (merged) added the `legacyNote` line; #58 restyled the same styles block | Take #58's styles (tokens) and keep #37's two additions: the `<Text style={[styles.legacyPrompt, styles.legacyNote]}>{SIGN_IN_COPY.legacyNote}</Text>` line under the legacy link and `legacyNote: { textAlign: 'center' }` |
| #61 native bar and sheets | `TODO.md` | #43 (merged) rewrote the to-do; #61 adds its owner-check line | Keep `main`'s `TODO.md`, add #61's owner-check line for the native stack |
| #65 doctor report | `femmie/specs/doctor-report.md` | #47 (merged) added the spec; #65 added it again with two later fixes | Take #65's version (it corrects the footer line and the 10-page cap) |

For each: in a worktree, `git checkout <branch> && git merge origin/main`, resolve as above, commit, push with the owner's yes, then merge the PR with a merge commit (`gh pr merge <n> --merge`). Never squash: the PRs are stacked, and a squash makes every later PR conflict.

The tree after all of this (with #66) passes `tsc --noEmit` and jest 952/952 in 64 suites. That is #66's 950 tests plus #37's 2, run in the simulated tree.

## The commands for the rest

Run them from any folder. `-R` keeps `gh` off the local checkout.

```bash
R=alexhendrickx/FEMMIE
m() { for n in "$@"; do gh pr edit "$n" -R $R --base main >/dev/null && sleep 5 && gh pr merge "$n" -R $R --merge || { echo "STOPPED at #$n"; return 1; }; done; echo "done: $*"; }

# after #58 is resolved and pushed
m 58 59 60
# after #61 is resolved and pushed
m 61 62 63 64
# after #65 is resolved and pushed
m 65
# #66 only after decision 1 below
```

If a line prints `STOPPED at #N` with "not mergeable" or "still being computed", wait 20 seconds and run it again from #N.

Do not delete the merged branches yet. The worktrees under `products/femmie/.worktrees/` still use them.

## Health data, encryption and privacy: what was reviewed

| PR | Touches | Review on record |
|---|---|---|
| #35 backup finish | backup, keys | Opus review passed (PR body) |
| #39 Hermes byte helpers | crypto | "fixed and reviewed" in `TODO.md` (road-to-revenue, line 76); not in the PR |
| #40 local day | which day a log lands on | same line 76 |
| #37 privacy claims | privacy copy | **Opus, today: one more false claim** (below) |
| #42 lock and export | lock, decrypted export | **Opus, today: lock passes; Android export finding** (below) |
| #57, #61 shell and native stack | lock shield, Backup steps | 8a review follow-ups (#57); Opus passed with the blocker fixed (#61) |
| #64 season card | shares an image | Opus found no leak; its missing tests were added |
| #65 doctor report | health data in a PDF | Opus blocked on a plaintext print file; fixed and tested, not rebuilt on a simulator |
| #66 yearly recap | shares a year band | **Opus, today: hold** (below) |
| #50 to #53, #58 to #62 | restyle of Backup, Privacy and Health screens | UI only. The only copy change is #51, which swaps emoji for icon names on the Privacy screen; the claims stay the same |
| #36, #44, #45, #47, #48 | docs | not live text |

### What today's review found

One Opus reviewer read #37, #42 and #66 read-only on 2026-12-11. These were the PRs touching health data or privacy claims with no review on record.

1. **#37 (merged): the Privacy screen still makes a false claim.** `femmie/src/lib/privacyCopy.ts:89` and `:94` say the server sees "Never your password…". `backupAccount.ts` sends the typed password on the old sign-in, and #37's own `legacyNote` says so. Line 51 says "iOS Keychain" on an app that also targets Android. **Fix on `main`** before any build goes outside the team. Suggested text: "Never your recovery code or your keys. Your password only if you once used the old sign-in." Add a test that fails if this line and `legacyNote` contradict each other.
2. **#42 (merged): on Android the decrypted export stays in the cache.** After sharing, the full JSON or CSV of every logged day stays in the app cache until the next cold start, share or wipe (`dataExport.ts:52`, on the stack `shareCacheFile.ts:28`). The spec promises it is "deleted when the share sheet closes". iOS is fine. Femmie has no Android build out yet (`TODO.md`: "Android at launch or later"), so no user is exposed. **Fix on `main`** before any Android build: delete the file on the next `active` AppState, and update `specs/data-export.md` and the Android tests. The same fix covers the recap PNG of #66.
3. **#66: hold.** Only the pure `blurByMonth` is tested. If `RecapCard.tsx:28` stopped calling it, the share card would show the day-level band and no test would fail. Add a guard test. Privacy call for you: the shared band also draws the "between" months (a late or missing period). Blurred to months, a run like "no period from May to December" can still hint at a pregnancy. Recommended: draw those months as the empty track on the shared card only. Smaller: `recap.ts:23` says "No dates, no numbers." under a card that shows the year; `season-card.md:157` says the in-app recap keeps the day band, but the screen shows only the blurred card.

The reviewer confirmed:
- The backup-key claim from #37 is now true.
- Production fails closed when the key is missing.
- The Hermes fix is on the stack.
- On the lock: turning it off needs Face ID, an unreadable setting locks the app, and a wipe resets the lock.
- No `console` calls in the export, share or recap paths.

It could not check these, so they are in the build 14 checks:
- The app switcher snapshot.
- The Face ID fallback flows.
- Real PNG bytes from a device.

## Decisions for you

1. **#66.** Recommended: hold it. Add the guard test, and draw the "between" months as empty on the shared card, then merge. Holding it blocks nothing, because it is the top of the stack. The alternative: merge now and fix on top of `main`.
2. **The fix PR on `main`** (the password claim, "Keychain / Keystore", the Android export file). Recommended: one branch `fix/review-2026-12-11`, built by a project session, before build 14 goes to anyone outside the team. It needs your yes to push.
3. **Build 14 timing.** Recommended: right after #65, from `main`. The season card, doctor report and native-stack PRs ask for a phone check, and build 13 cannot do it: it lacks the new native modules (`expo-print`, `expo-symbols`, `expo-haptics`, `expo-local-authentication`, `expo-file-system`, `expo-sharing`, `react-native-bottom-tabs`).

## Build 14 and the iPhone checks

1. In a session on `main`, in `femmie/`: `eas build -p ios --profile production --auto-submit`. The build number moves to 14 in `app.json` (`appVersionSource: local`), so commit that change on a branch.
2. When TestFlight shows build 14, install it and go through these checks. Each one comes from the PRs' own owner-check lines:
   1. **Still keeps data.** Log a day, close the app fully, reopen: the log is there. Then do the backup restore once more (backup on, delete the app, reinstall, sign in, history is back), because the redesign touched every backup screen.
   2. **App lock** (#42). Settings, Privacy, turn on App lock, accept Face ID. Leave the app for over a minute and reopen: the lock screen shows and Face ID unlocks. In the app switcher, Femmie shows only its name.
   3. **Export** (#42, #61). Settings, Export my data, Export as JSON, save to Files. The file holds your days, with no email and no keys. Open Export once more, send the app to the background while the share sheet is up, and come back: the sheet must not stay stuck.
   4. **Range** (#38). Today shows the range line under the ring.
   5. **Native bar** (#61). Large titles collapse on scroll on all three tabs. Settings and the Backup steps push and swipe back. Export and Delete open as half sheets.
   6. **Dark mode** (#62). Switch the iPhone to dark and walk through Today, Calendar and You.
   7. **Season card** (#64). The row on Today, then the preview, Share and Save Image. The image shows no dates and no numbers.
   8. **Doctor report** (#65). Make a PDF from your real history and read it against the Calendar. Check that the periods match and that the last line says it is not medical advice.
   9. **Yearly recap** (#66, once merged). The You row shows only from 20 December to 31 January, and only for a year with at least 60 days of data.

If a check fails, note the screen and what you saw. A session fixes it on top of `main`.
