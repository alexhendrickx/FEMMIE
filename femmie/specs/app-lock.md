# App lock: Face ID, Touch ID or passcode

Status: spec, waiting for mockup approval (`lock-export-mockups.html`). Dependency `expo-local-authentication` is approved (D-016; the entry is not yet in `docs/DECISIONS.md` on this branch, add it with the build).

## Goal
Someone who holds the unlocked phone cannot open Femmie without the owner's face, finger or the device passcode. Off by default. The lock is a screen gate. It does not change encryption: the data key still sits in the Keychain/Keystore (Privacy screen copy stays as is).

## Behaviour

### Setting
- Settings, new section "Privacy", row "App lock" with a switch. Hint: "Ask for Face ID when you open Femmie". The word follows the device: Face ID, Touch ID, Fingerprint, Face unlock, or "your device passcode".
- Turning it on first asks the OS to authenticate. Only on success is the setting saved. Cancel leaves the switch off.
- Turning it off also asks the OS to authenticate (a thief must not be able to switch it off).
- The setting is per device. It is not backed up, not synced, not exported. Restoring a backup does not turn it on.
- Stored in a small plain Zustand store `appLockStore` (AsyncStorage, key `femmie-app-lock`, value `{ enabled }`). It holds no health data, and it must be readable before the encrypted store hydrates. Not SecureStore: the Keychain survives an iOS reinstall and would leave a lock with no data behind it.

### When it locks
- Cold start: locked before any screen renders.
- Return from background: locked if away 60 seconds or more. Proposed N = 60 s, fixed, no setting. It is short enough for a health app and long enough that checking a text does not cost a Face ID scan.
- Only `AppState` `background` starts the timer. `inactive` (Control Center, notification pull-down, the Face ID sheet, an incoming call) never starts it.
- Never persisted: "unlocked" lives in memory only.
- Clock safety: if `now < backgroundedAt` (clock moved back), lock. Unknown `backgroundedAt`, lock.

### What the user sees
- Lock screen: app background colour, Femmie wordmark, "Femmie is locked", one button "Unlock with Face ID". No dates, no cycle day, no counts, no tab bar.
- The OS prompt opens by itself on show and again on button tap. Prompt text: "Unlock Femmie".
- App switcher: whenever the app is `inactive` or `background` and the lock is on, the tree is replaced by the same neutral shield (wordmark on background colour), so the OS snapshot shows nothing private. With the lock off, nothing changes.
- All open sheets (You, Daily flow, Calendar) are RN Modals that sit above any overlay view, so the gate unmounts the main tree instead of covering it. Side effect: an unsaved daily entry is lost when the shield shows. Accepted (see assumptions).

### Fallback and failure
- OS prompt with device passcode fallback on (`disableDeviceFallback: false`). After failed Face ID the OS offers the passcode itself. There is no app-level PIN and no "forgot" path.
- User cancels the OS sheet: stay locked, button stays.
- Biometric lockout (too many tries): the OS asks for the passcode. Nothing in the app wipes data on failed attempts.
- Auth error that is not a cancel (system error): stay locked, line under the button "Couldn't unlock. Try again."
- No hardware or nothing enrolled (`getEnrolledLevelAsync` is NONE): the switch is disabled, hint "Set a passcode in your phone's settings to use app lock."
- Biometrics removed in iOS settings, passcode still set: the lock keeps working with the passcode. Hint wording updates to "your device passcode".
- Passcode removed entirely while the lock is on: at the next lock, the OS cannot authenticate. The gate sets `enabled = false`, opens the app, and Settings shows the hint above. Reason: the lock cannot protect anything on a phone with no passcode, and the user must not be locked out of their own data.

### Notifications
- The only notification is the daily reminder: title "How was your day?", body "Take a moment to log how you felt today." No health text, so nothing leaks on the lock screen. The lock needs no change here.
- A test pins this: reminder title and body must contain none of the category labels from `data/categories.ts`.
- Tapping the reminder opens the app, and the app lock shows first.

### Lock and restore in onboarding
- Onboarding only shows before any data exists, and the lock is off by default, so the gate is inert there.
- After "Restore from backup" the lock stays off. The user can turn it on in Settings.
- Account deletion and "Delete from this phone only" reset `appLockStore` to off (add to `wipeDevice`).

## Code shape
- `src/lib/appLock.ts` (pure, no react-native or expo imports):
  - `LOCK_TIMEOUT_MS = 60_000`
  - `shouldLockOnResume({ enabled, backgroundedAt, now, timeoutMs })`
  - `lockAvailability({ hasHardware, enrolledLevel })` returns `'ok' | 'no-hardware' | 'no-secret'`
  - `reduceLock(state, event)` for events `coldStart`, `appState(next, now)`, `unlocked`, `disabled`
  - `lockCopy(...)`: switch hint and button label per method
- `src/store/appLockStore.ts`: `enabled`, `setEnabled`; `useAppLockRead` (`hydrated`, `readFailed`) and `isLockOn()`. A setting that cannot be read (storage error, corrupt or wrong-shaped value, no answer within `LOCK_READ_TIMEOUT_MS` = 3 s) counts as on, so the app locks instead of skipping the lock or staying blank. No stored setting is a normal "off". A failed read writes nothing.
- `src/services/appLockAuth.ts`: wraps `expo-local-authentication` (`authenticateAsync`, `getEnrolledLevelAsync`, `supportedAuthenticationTypesAsync`).
- `src/components/AppLock/AppLockGate.tsx` and `LockScreen.tsx`: the gate wraps `AppGate` content inside `AuthProvider`. Settings row reuses the existing `row`, `rowTextWrap`, `rowLabel`, `hint` styles and the `Switch` props of "Daily reminder". No new row component.
- `app.json`: `expo-local-authentication` plugin with `faceIDPermission: "Femmie uses Face ID to keep your health data private."` Needs a new native build (build 12).
- `CODEMAP.md` and `PROJECT.md` updated in the same PR.

## Acceptance criteria
1. Default after a fresh install: no lock, no prompt.
2. Turn on: OS prompt appears; success saves `enabled`, cancel leaves the switch off.
3. Turn off: OS prompt required; cancel keeps it on.
4. Cold start with lock on: the first rendered screen is the lock screen. No Today content, no flash of it.
5. Background 59 s then return: no lock. Background 60 s: lock (unit tested with injected `now`).
6. `inactive` alone (Control Center, Face ID sheet) never locks and never starts the timer.
7. Clock moved back: locks.
8. Locked screen shows only wordmark, title, button, optional error line. A render test asserts no store data is read by `LockScreen`.
9. App switcher with lock on shows the shield (checked on a real device, see edge cases); with lock off, the normal app.
10. Cancel on the OS sheet stays locked. Passcode fallback unlocks.
11. Device without hardware or passcode: switch disabled with the hint.
12. Passcode removed while lock on: app opens, `enabled` becomes false, hint shown.
13. Reminder title and body contain no category label.
14. Account deletion and phone-only wipe set `enabled` to false.
15. Restore from backup in onboarding leaves the lock off.
16. `tsc --noEmit` clean, `npm test` green. Unit tests for every function in `lib/appLock.ts`, a store test, a copy test.
17. Driven on a device or simulator: enable, background 60 s, return, Face ID succeeds (Simulator: Features, Face ID, Matching) and fails (Non-matching), then passcode.

## Edge cases
- Face ID sheet opens `inactive` on top of the lock screen. The shield is already shown, so no loop.
- Auth call finishing after the user left the app: ignore a result when state is no longer `locked`.
- Two quick `appState` events: the reducer is idempotent.
- Android: the recents thumbnail may be taken before React renders the shield. Best effort. Hard guarantee needs `FLAG_SECURE` (`expo-screen-capture`, a new dependency, not part of this spec).
- iOS: the snapshot may also race the shield render. Verify on a device in build 12 (criterion 9). If it leaks, a native shield is a follow-up and a separate decision.
- Background sync keeps running while locked. It reads no UI state.
- Tablet or split view: same rules.

## Assumptions (veto any)
1. N = 60 seconds, not configurable.
2. Passcode fallback is allowed. No biometrics-only mode.
3. Turning the lock off needs authentication too.
4. Passcode removed: the lock turns itself off, the user is not stranded.
5. Unmounting the main tree on shield loses an unsaved daily entry.
6. The setting lives in plain AsyncStorage, per device, never in backup.
7. No Android hard screenshot block.
8. No wipe after failed attempts.

## Driven on the simulator
2026-12-06, iOS 18.6 simulator `femmie-lock`, Release build, `SIM=<udid> .maestro/scripts/run-app-lock.sh` (it runs `.maestro/app-lock.yaml` and plays the face).

| Step | Seen |
|---|---|
| Onboarding, Settings, tap the App lock switch | Face ID prompt; after a match the switch is on |
| Stop and relaunch | Lock screen "Femmie is locked" with the Face ID prompt; no app content behind it |
| Face ID match | Lock screen goes away |
| App content after unlock | **Fails.** The welcome screen shows again instead of Today |

The last step is not a lock fault. In a Release build `src/services/encryption.ts` uses a global `Buffer` that Hermes does not have, so the device key is never created and no encrypted store is saved: every relaunch starts at onboarding. The file is the same on `feat/backup-finish`. It needs its own fix and review; this flow passes once that lands.

Not driven: background 60 s then return, a non-matching face, the passcode fallback, the app switcher shield (criterion 17 stays open for those).

A worktree needs `femmie/.env` before a Release build. Without it the bundle has no Supabase URL, `services/supabase.ts` throws while loading and the app shows a white screen. Metro caches that result, so bundle once with `--reset-cache` after adding the file.
