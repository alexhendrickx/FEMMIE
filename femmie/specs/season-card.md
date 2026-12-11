# Season card

Status: spec, waiting for mockup approval (`mockups/season-card.html`) and the owner questions at the end.

Builds on D-047 (the twist), D-029 (describe, never diagnose), D-031 (range rules) and D-046 (dark mode tokens). The substance of the twist is the doctor report; this card and the yearly recap are the part people share.

## Goal
She can turn how her cycle feels right now into one card: a season name, a short mood line and a look that changes per phase. She sees it, chooses what it shows, and shares it through the iPhone share sheet. The image is drawn on the phone. Nothing is sent to a server, and the card carries no date and no number.

## The four seasons
The season comes from `cyclePhase()` in `src/lib/cycle.ts`. It is a mood label, not a medical statement: the card never says "period", "fertile" or "ovulation".

| Phase | Season | Mood line | Shown when |
|---|---|---|---|
| period | Winter | Slow and quiet. | cycle day 1 to 5 |
| follicular | Spring | Light and fresh. | after the period, before the fertile window |
| fertile | Summer | Bright and warm. | the fertile window of `cyclePhase` |
| luteal | Autumn | Winding down, soft edges. | after the window until the next period |

The mood lines describe a feeling and promise nothing about energy, mood or body. No cycle-syncing claims (D-029). Copy is English now; Dutch and French follow with the rest of the app (D-029).

A fifth neutral card, "Between seasons" (line: "No season fits right now."), covers every case the phases do not fit (see edge cases).

### Colours
Each season has a gradient (top-left stop A, bottom-right stop B), a text colour, a ring colour pair (R to R2) and a secondary text colour. Values are plain hex, in a new `src/theme/seasons.ts` with a `light` and a `dark` set. The card is rendered into an image, so it uses fixed hex and never a `DynamicColorIOS` token; the card follows the system light or dark by default and she can override it in the preview.

| Season | Scheme | A | B | Text | Secondary | Ring R | Ring R2 |
|---|---|---|---|---|---|---|---|
| Winter | light | #E8ECF8 | #C9D3F0 | #1F2A55 | #4A5A8A | #3D4FA8 | #9DB0FF |
| Winter | dark | #141A33 | #2A3566 | #E6EAFF | #B5BEE6 | #9DB0FF | #4A5AA8 |
| Spring | light | #E3F4E6 | #BFE3C8 | #1D4A2C | #2A5538 | #2E8A4E | #8FD3A6 |
| Spring | dark | #0F2A1B | #1F5236 | #E3F8EA | #B0D8BC | #7FDFA0 | #2C7A52 |
| Summer | light | #FFF0CF | #FFC9A0 | #6B2D0E | #8A4A2A | #C2570C | #FFB27A |
| Summer | dark | #3A2108 | #8A4A1A | #FFF1DC | #F0D4B0 | #FFB566 | #C97A2C |
| Autumn | light | #F9E0D6 | #E9A99A | #5A1F26 | #682C33 | #A8323F | #F0A09A |
| Autumn | dark | #3A1018 | #7A2E3A | #FFE6E2 | #F0C4C4 | #FF9AA6 | #B0485A |
| Between | light | #F2F2F7 | #E0DCEA | #1A1A2E | #5A5A72 | #6B6B80 | #C6C2D4 |

Contrast, computed with the WCAG formula against both gradient stops (worst case shown). Text needs 4.5:1 and the ring, a graphic, needs 3:1.

| Season, scheme | Text on A / B | Secondary on A / B | Ring R on A / B |
|---|---|---|---|
| Winter light | 11.70 / 9.25 | 5.70 / 4.51 | 6.17 / 4.88 |
| Spring light | 8.87 / 7.27 | 7.47 / 6.13 | 3.77 / 3.09 |
| Summer light | 9.28 / 7.03 | 6.02 / 4.56 | 3.99 / 3.03 |
| Autumn light | 10.04 / 6.39 | 8.34 / 5.31 | 5.22 / 3.32 |
| Winter dark | 14.35 / 9.77 | 9.36 / 6.38 | 8.23 / 5.61 |
| Spring dark | 13.81 / 8.14 | 9.80 / 5.78 | 9.48 / 5.59 |
| Summer dark | 13.47 / 6.14 | 10.53 / 4.80 | 8.60 / 3.92 |
| Autumn dark | 13.94 / 7.75 | 10.57 / 5.88 | 8.23 / 4.57 |

The neutral "Between" card (light values only here; its dark values are chosen in the build and tested the same way) measures 15.29 / 12.67 for text, 5.99 / 4.97 for secondary text and 4.66 / 3.86 for the ring. All pass. The build adds these pairs to `colorContrast.test.ts` so a later colour change cannot break them.

## The card
A 1080 x 1920 px image (9:16, the Stories size, shown at 200 x 356 pt in the preview). From top: the word "Femmie" small in capitals; a ring with a gradient stroke, a soft glow and a grain layer; the season name in the system rounded font; the mood line; the endorsement line at the bottom.

- **The ring is decoration.** It is always the same arc, so it does not show which day she is on.
- **Grain:** `react-native-svg` has no `feTurbulence`, so the grain is a fixed set of about 1,500 tiny semi-transparent dots from a seeded generator, the same in every render.
- **Fonts:** system fonts only (SF Pro Rounded on iOS). No font file added.
- **Endorsement line** (studio brand rule, short form): "Femmie, made by Officina Studios". Always on, small, not a toggle. It names the app, which she accepts by sharing; the preview shows it.
- Accessibility: the preview has the label "Season card: Winter. Slow and quiet." The shared image has no alt text slot on iOS share, so nothing more is possible.

## Where it appears
1. **Today:** one row under the ring, "Your season: Winter", with a small gradient swatch and the hint "Tap to preview and share". Always there once a season exists. A native row (`Card` plus `SettingsLinkRow` style), no banner.
2. **After a log:** when she saves a log and the season has changed since the last time she saw the card, the Today row gets a small dot. No alert, no push notification, no sound.
3. **Yearly recap:** a row in You, "Your year in seasons", shown from 20 December until 31 January, and always reachable in You, Settings, "Your data" for any year with at least 60 days logged. It opens an in-app recap (private, may show counts such as number of cycles logged) and a share card: the year, a band of the seasons she lived and one line, "A year of listening in." The shared recap card has no counts and no dates.

## Share flow
Flow table, also the Maestro script (`.maestro/season-card.yaml`).

| # | Step | Expected |
|---|---|---|
| 1 | Today, tap "Your season: Winter" | Half-height sheet (D-045, same `Sheet` as Export) titled "Share your season" |
| 2 | Look at the preview | The exact image that would leave the phone, live; the note "Made on your phone. No dates, no numbers." |
| 3 | Switch "Show season name" off | The card shows only the look and the mood line. The toggle's helper text says "The colours still match your season", because the gradient and the mood line still hint at it |
| 4 | Switch "Show mood line" off | The card shows only the look and the name; with both off the button is disabled and the sheet says "Choose at least one" |
| 5 | Switch "Dark card" on | The preview redraws in the dark set |
| 6 | Tap "Share..." | The card is rendered at full size, saved to a temp file, and the iOS share sheet opens (`expo-sharing`) |
| 7 | Pick an app or "Save Image", or dismiss | The temp file is deleted when the sheet closes, also on dismiss and on error (Android: on the return to Femmie or after 60 s, D-051) |
| 8 | Tap "Cancel" or swipe the sheet down | Nothing is rendered or written; no image exists |

The choices are not remembered: the sheet opens with name and mood on and the system scheme, each time. She always sees a preview before anything is shared, so nothing is shared by accident.

## How the image is made
Already installed (`femmie/package.json`): `react-native-svg` 15.15.4, `expo-sharing` ~57.0.27, `expo-file-system` ~57.0.7. Not installed: `react-native-view-shot`, `expo-image-manipulator`, any gradient package.

Plan with no new dependency:
1. `SeasonCard.tsx` draws the card as one `<Svg>` (gradients, ring, grain dots, `<Text>`), sized 1080 x 1920 in its viewBox and scaled in the preview.
2. For sharing, `svgRef.toDataURL(cb)` returns a base64 PNG made by the native layer, on the phone.
3. `expo-file-system` writes it to the cache directory as `femmie-season.png` (a fixed name, no date in it), `expo-sharing` opens the share sheet, a `finally` deletes the file, and app start removes any leftover.

Risk to check in a one-hour spike before the build: `toDataURL` output size and font rendering at 1080 x 1920 on a real iPhone and an Android phone. If it fails, the fallback is a new dependency:

| Option | Cost | Risk | Note |
|---|---|---|---|
| `Svg.toDataURL` (recommended) | none, already installed | text rendering of system fonts may differ slightly; spike first | no new native code |
| `react-native-view-shot` (new dependency) | one native module in the dev build; it is the common solution and Expo SDK ships a supported version | any View renders as is; Android capture of blur or SVG can differ | needs the owner's yes under the project rule "flag every new dependency" |

Nothing else is new. No server, no upload, no analytics event.

## Privacy
- The card has no number and no date: no cycle day, no cycle length, no flow, no symptom, no prediction, no name, no email.
- The season is a coarse label from a phase she can already see in the app. Her choice to share it is the consent; the preview is the proof of what is shared.
- The PNG is created by the app from drawn shapes, not a screenshot, so it has no location and no device data. iOS writes a small `eXIf` chunk (orientation, pixel size, dpi, sRGB only; see `spike-season-card-image.md`). The file name has no date. The build test reads the bytes of a rendered card and asserts that there is no `tEXt`, `iTXt` or `zTXt` chunk, and that any `eXIf` chunk has no date, GPS, make or model tag.
- Nothing is logged: no `console.*` of the season, the choices or the image. No analytics, no crash-report breadcrumb with the season.
- Temp file lives in the app cache only for the length of the share and is deleted in `finally`.
- Android keeps the same flow through `expo-sharing`; Android stays light for now (D-046), so the dark card option is shown on iOS only until Android dark exists.
- What she posts is outside the app. The sheet says so in one line: "Once shared, the image is outside Femmie."

## Link to the doctor report
The doctor report (`specs/doctor-report.md`, branch `docs/doctor-report-spec`, not rewritten here) is the substance of D-047: a PDF made on the phone for perimenopause, PCOS and endometriosis appointments, which describes her entries and never diagnoses. This card is the wrapper that gets Femmie noticed; the report is why she stays. The two share nothing in code except the phase helper and the share-sheet service. The card never carries report content, and the report never carries a season. The yearly recap can offer one link at the end, "Make a doctor report", which opens the report sheet; nothing else crosses over.

## Edge cases
| Case | Behaviour |
|---|---|
| No data yet (no logged period, no seed) | Today shows no season row. The neutral card is not offered |
| Only the onboarding seed (`seeded: true`) | The season is drawn from the estimate, same as the ring; fine, since it shows only a mood |
| Irregular cycles | Phase uses the average from `cyclePhase`; if the day count passes the end of the D-031 range, show "Between seasons" instead of guessing |
| Cycle day over 1.8 times the median (likely a missed log, D-031) | "Between seasons" |
| Gap over 60 days (proposed threshold, same idea as Clue dropping cycles over 60 days; the owner can change it) | "Between seasons": no season is forced onto a cycle that does not fit |
| Pregnancy | There is no pregnancy mode yet; if one is added, the season row hides while it is on. Until then a long gap gives "Between seasons" |
| Perimenopause or no periods | Same as the long gap: neutral card only, with the mood line "No season fits right now." |
| App lock on | The row and the preview only exist after unlock, as part of Today. The shield (`LockScreen`) covers them when the app goes inactive. The shared image never contains lock state |
| Recap with less than 60 logged days | The year-in-seasons row is not shown for that year |
| Share sheet dismissed or fails | Temp file deleted, no error text with data, the sheet stays open |
| Large text (Dynamic Type) | The preview scrolls; the image itself is fixed and unaffected |
| Phone offline | No effect; nothing is networked |

## Acceptance criteria
1. A card for each of the four seasons, in light and dark, plus the neutral card, renders with the values above.
2. Every text and ring pair passes 4.5:1 and 3:1, enforced in `colorContrast.test.ts`.
3. `seasonFor(...)` lives in `src/lib/season.ts` without `react-native` imports and is covered by unit tests for all four phases, the neutral cases and the irregular cases above.
4. The preview shows exactly the image that is shared. With name and mood both off, "Share..." is disabled.
5. The shared PNG has no date, number, text chunk or EXIF date/GPS/device tag (byte test), and no `console` call touches season data (a grep guard test).
6. The image is made with no network request (asserted in a test with `fetch` and `XMLHttpRequest` replaced by throwing stubs).
7. The temp file is gone after share, dismiss and error.
8. The endorsement line is on every card and the copy passes a no-diagnosis check (no word from the banned list: fertile, ovulation, PMS, hormone, symptom).
9. Today row, after-log dot, and the You recap row exist; the Maestro flow above passes on iOS.
10. `tsc` clean, tests green; handbook card, preview, guard test and BUILDING-BLOCKS row added in the same PR (D-024).

## Out of scope
Partner sharing (later, D-047); a feed, friends or any social graph; posting to a platform from inside the app; animated or video cards; a square or landscape format; notifications about the season; any server-side image; cycle-syncing advice, food, workout or mood forecasts; remembering the card choices; sharing from Android dark mode.

## Decisions (owner, 2026-12-10, D-048)

1. Image: `Svg.toDataURL` with expo-file-system and expo-sharing, no new dependency. A one-hour spike proves it first; `react-native-view-shot` is the fallback and needs a new yes.
2. Four seasons. In the preview she can switch the season name off.
3. The shared yearly recap has no numbers.
4. Entry: a permanent row on Today, plus a dot when a new season starts. No notifications.

## Yearly recap, as built (assumptions, owner to confirm)

- A logged day is a day with a log; the one placeholder log onboarding seeds for the stated last period does not count toward the 60.
- 20 to 31 December shows this year, January shows last year (local dates). Settings, "Your data" shows one "Your year in seasons" row per year with 60 or more logged days, newest first.
- Each day of the band is judged as it was that day (only the period starts up to that day), so the band matches what the Today row showed then. Days before her first period are an empty track.
- The recap is a screen on the You stack; it keeps no state of its own and writes nothing. The share file is `femmie-recap.png`, deleted on every exit (Android: on the return to Femmie or after 60 s, D-051), with the same PNG metadata gate as the season card.
- Decided (D-049): the shared band is blurred to months. Each month takes its most common season (`blurByMonth`), so no day-level timing can be read off it.
- Decided (D-050, owner 2026-12-11): before the blur, "between" days count as no season (`shareBand`). After the blur every empty stretch takes a neighbour's season: a gap in the middle or at the end takes the season before it, a gap at the start takes the season after it, so the card never shows a gap, which could only mean missed periods. A month where most days have no real season counts as empty before the carry-over, so a few days after a gap cannot mark where it ended. A year with no season at all cannot be shared: the screen hides Share (assumption: it reveals least). The in-app preview draws the same band; the private counts stay in the app. A guard in `seasonPrivacy.test.ts` fails if `RecapCard` draws from anything but `shareBand`.
- Open: D-049 says the private in-app recap keeps the day band, but `RecapScreen` shows only the blurred card and the counts. A day band on the private screen is a follow-up, not built.
