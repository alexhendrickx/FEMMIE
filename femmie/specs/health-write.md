# Health write: period days to Apple Health and Health Connect

Builds D-026 (`docs/DECISIONS.md`): the permission text says Femmie saves period days to
Apple Health, and today it never does. This spec makes the text true. Opt-in, off by default.
Nothing goes to our server. No app code in this PR.

## What exists today
- `src/health/` reads sleep, HRV, resting heart rate, weight and workouts (`dataTypes.ts`).
  One write type is declared (`cycle_start`, `MenstrualFlow` / `MenstruationFlow`).
- `requestPermissions()` asks read and write together, from the Health screen
  (`HealthIntegrationScreen`). No caller ever calls `writeData`.
- `healthKit.ts` calls `HK.saveMenstrualCycleSample` with `startDate = endDate`: no
  metadata, no cycle-start flag, no delete. `healthConnect.ts` inserts a `MenstruationFlow`
  record type that is not a real Health Connect type name. Both writers are dead code.
- `app.json` has `healthUpdatePermission`: "Femmie saves the period days you log to Apple
  Health so your cycle history stays in one place." That promise is only true after this spec.
- `react-native-health` 1.19.0 is unmaintained and carries a local patch
  (`patches/react-native-health+1.19.0.patch`) for RN 0.86.

## Library choice (needs the owner's yes: new dependency)

| Option | Maintenance | Expo config plugin | Menstrual write | Migration cost |
|---|---|---|---|---|
| A. `@kingstinct/react-native-healthkit` (iOS) + keep `react-native-health-connect` (Android) | Active, MIT, Nitro modules (v9) | Yes, sets both usage strings | Generic category-sample save with metadata, plus `deleteObjects` with filters; menstrual types to confirm at build | Medium: rewrite `healthKit.ts` (5 reads, 1 write), drop the patch |
| B. Keep patched `react-native-health` | Unmaintained; each RN upgrade needs a new patch | Yes | `saveMenstrualCycleSample` only: no metadata, no delete, no sync identifier | None now, repeated patch cost later |
| C. Do not write on iOS | n/a | n/a | n/a | Drop the write permission and the copy: the other branch of D-026, which the owner rejected |

**Recommend A.** Idempotent writes and deletes (below) need metadata and delete by metadata;
B cannot do either, so reinstall would duplicate samples. Android stays on
`react-native-health-connect`, already installed and plugin-ready. It exposes
`MenstruationFlow` and `MenstruationPeriod` records, with a client record ID for idempotent
inserts. Check at build time: its 6.x line needs RN 0.89 or higher, so stay on 5.x for Expo
SDK 57, and confirm the installed version has `deleteRecordsByClientRecordId`-style delete.
Facts above come from the libraries' README pages, not from a device. The first build step
is a spike that proves each call on a device.

## Privacy

Writing is a user-chosen copy of data to the OS health store. It is not egress to us.
- Opt-in, off by default. The toggle lives in the Health screen. The write permission is
  requested only when the toggle goes on, never with the read permissions.
- Only the OS call receives plaintext (day, flow level). Nothing is logged, sent to
  Supabase, or put in the backup. The write state (`enabled`, sample IDs) lives in the
  encrypted store, not in AsyncStorage plaintext.
- Once a day is in Apple Health, other apps with read access can see it, and Apple Health's
  own backup and iCloud sync apply. The copy says so.
- Copy (English, plain):
  - Toggle title: "Save period days to Apple Health" (Android: "Health Connect").
  - Explainer: "Femmie adds the days you log as period days to Apple Health. Other apps you allow there can read them. Femmie never sends them to us. You can turn this off at any time."
  - Turn-off sheet: "Remove Femmie's period days from Apple Health?" Buttons: "Remove them", "Keep them", "Cancel" (see Owner question 3).
- `app.json`: keep `healthUpdatePermission`, reword to: "Femmie adds the period days you log to Apple Health, only if you turn that on." The read string no longer says "cycle data" for reads unless cycle reads exist (it does not today: fix).
- Update the privacy screen / site policy claim (claims-check #6) in the build PR.

## Sync rules

**Which days.** A day is written when its log has a `menstrual_flow` entry that is not
`seeded`. Seeded logs (stated last period, a guess) are skipped.

**Flow mapping** (pure function, `src/lib/healthWrite.ts`):

| Femmie value | Apple `MenstrualFlow` | Health Connect `MenstruationFlow` |
|---|---|---|
| spotting | not written (Owner question 4) | not written |
| light | light | LIGHT |
| medium | medium | MEDIUM |
| heavy | heavy | HEAVY |
| very_heavy | heavy | HEAVY |
| a period day with no level | unspecified | UNKNOWN |

**Cycle start.** Apple needs `HKMetadataKeyMenstrualCycleStart = true` on the first day of
each period, `false` on the others. Starts come from `extractPeriodStarts`. Health Connect
also gets one `MenstruationPeriod` record per run of consecutive days (start day to end
day), plus one `MenstruationFlow` record per day.

**Identity (no duplicates).** One sample per day with a stable ID:
- Apple: `HKMetadataKeySyncIdentifier = "femmie.flow.<YYYY-MM-DD>"`, `HKMetadataKeySyncVersion` = integer that grows on every rewrite. HealthKit replaces a sample with the same identifier and a higher version. Reinstall, restore or a second device then rewrites instead of duplicating.
- Android: `clientRecordId = "femmie.flow.<YYYY-MM-DD>"` and `clientRecordVersion`. Period records use `femmie.period.<start-date>`.
- Dates are local calendar days (`YYYY-MM-DD`, see `lib/timezone.ts`): the sample spans that day from local midnight to the next.

**Edits.** Changing the flow level rewrites that day (higher version). Moving a period start
changes which days carry `CycleStart`: the diff rewrites all affected days.

**Deletes.** Removing the flow entry from a day (or, later, D-010 "Delete this day") deletes
Femmie's sample for that day by sync identifier / client ID. We delete only our own samples,
never another app's.

**Backfill.** On the first opt-in, write all past days that qualify, oldest first, in
batches of 100, with a progress line ("Saving 240 days…"). The run is resumable: it is
idempotent, so a kill mid-way is repaired on the next launch.

**When it runs.** After each log save while the toggle is on, and once at app start to
reconcile. Reconcile = compute the desired set of `(date, flow, isStart)`, compare with the
stored last-written set, write the diff. Failures leave the item in the diff for the next run.

**Turning off.** Stops all writes. By default asks whether to remove Femmie's samples (Owner
question 3). Removal deletes by sync identifier prefix `femmie.` / by our app as source.
Revoking permission in iOS Settings or Health Connect is detected on the next run: the toggle
shows off with "Permission was removed. Turn it on again to resume."

## Flow table (doubles as the Maestro script)

| # | Step | Expected |
|---|---|---|
| 1 | Fresh install, onboard, open You > Health | Write toggle off. No write permission asked yet. |
| 2 | Turn the toggle on | Explainer shown, then the OS permission sheet for writing menstrual flow. |
| 3 | Deny in the OS sheet | Toggle stays off, one-line "Not allowed. You can allow it in Settings." |
| 4 | Allow, with 3 past period days logged | "Saving 3 days…", then "Saved". |
| 5 | Open Apple Health / Health Connect (device only) | 3 days under Cycle Tracking, first marked as cycle start. |
| 6 | Log today as heavy | Today appears in Health within one run. |
| 7 | Change today to light | Health shows light, still one sample. |
| 8 | Remove today's flow | The sample is gone from Health. |
| 9 | Delete app, reinstall, restore backup, toggle on | No duplicate days in Health. |
| 10 | Turn toggle off, choose "Remove them" | Femmie's days vanish from Health, other apps' days stay. |
| 11 | Turn on again, "Keep them" first time | Samples stay, no rewrite until the next change. |

Maestro (simulator) drives steps 1-4 and 10-11 up to the OS sheet: it checks toggle state
and copy. HealthKit's simulator store and the Health Connect app cannot be read by Maestro, so
steps 5-9 need a device test by the owner. Real write verification is that device test.

## Acceptance criteria

Pure logic in `src/lib/healthWrite.ts` (no `react-native` or `expo` imports), tested with jest:
- [ ] `flowToApple` and `flowToHealthConnect` return the table above for every value, `null` for spotting.
- [ ] `desiredSamples(logs)` skips seeded logs and days without `menstrual_flow`.
- [ ] `desiredSamples` marks `isStart` exactly on the days `extractPeriodStarts` returns.
- [ ] `periodRuns(days)` groups consecutive days into `{start, end}` runs, including a run across a month and a DST change.
- [ ] `diffSamples(desired, written)` returns `toWrite` (new or changed, with a higher version) and `toDelete` (in written, not in desired); empty when equal.
- [ ] `syncIdFor(date)` is stable: same date, same ID, always `femmie.flow.<date>`.
- [ ] A day crossing local midnight stays on its calendar day.
- [ ] Two reconcile runs in a row produce an empty diff the second time.

Wiring (jest with the bridge mocked):
- [ ] Toggle off: `writeData` and delete are never called; no write permission is requested.
- [ ] Toggle on: only the write permission for menstrual flow is requested.
- [ ] A failed write stays in the diff and retries on the next run; the log save itself never fails because of it.
- [ ] Turn off with "Remove them" deletes exactly the written IDs; "Keep them" deletes none.
- [ ] No health value appears in any `console` call or in a network request (grep test over `src/health/`).
- [ ] `tsc --noEmit` clean, full jest green, iOS export bundles.
- [ ] Design handbook: toggle and turn-off sheet reuse existing components, or get a catalog entry in the same PR.

## Edge cases
- Permission denied or later revoked: toggle off, no crash, no retry loop.
- Health Connect not installed or old Android: toggle shows "Health Connect is not available on this phone" and stays off.
- No data: toggle on with zero qualifying days writes nothing.
- Offline: writes are local to the OS store, so offline works.
- Backup restore brings old logs: reconcile runs after restore and writes the missing days idempotently.
- Same day logged on two phones: both write the same sync ID, the higher version wins.
- User deletes Femmie's samples in Health by hand: the next reconcile sees none in the store only if we read back. We do not read back; the stored set is the truth, so the days stay gone until the flow changes. Documented, not fixed.
- Very large history (3+ years): batches of 100, one run per launch step, no UI block.
- Android 13 and lower: Health Connect is an app, not part of the OS. Android 14+ built in.

## Assumptions
- A "confirmed" period day is a non-seeded log with a `menstrual_flow` entry.
- Femmie writes no other data (no mood, symptoms, ovulation) and never reads its own cycle data back for predictions.
- The Health screen's read side is unchanged.
- Sample source name is "Femmie" (set by the OS from the app).
- Apple Health metadata keys and Health Connect client IDs behave as documented: the device spike confirms before the build continues.

## Owner questions (answered)

The owner chose the recommended option (A) for every question below on 2026-12-06; see D-033 and D-035 in `docs/DECISIONS.md`.


1. **Library: switch iOS to `@kingstinct/react-native-healthkit`?**
   - A. Yes, switch (recommended): maintained, supports metadata and delete; drops the patch.
   - B. Keep patched `react-native-health`: no new dependency, but duplicates on reinstall.
   - C. Drop the write and fix the copy instead.
2. **Backfill on first opt-in?**
   - A. All qualifying history (recommended): the text promises "your cycle history in one place".
   - B. Last 12 months only: smaller write, less of a surprise.
   - C. Nothing before today: new days only.
3. **Turning the toggle off: what happens to Femmie's samples?**
   - A. Ask each time: "Remove them / Keep them" (recommended): reversible and the user decides.
   - B. Always remove: cleanest privacy, can lose history the user wanted to keep.
   - C. Always keep: simplest, leaves data behind.
4. **Spotting days?**
   - A. Skip (recommended): Apple treats spotting as intermenstrual bleeding, not a period day.
   - B. Write as light flow: matches Femmie's "period day", may inflate cycle length in other apps.
   - C. Write to Apple's separate spotting type: right model, extra permission and work.
