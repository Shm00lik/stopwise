# Stopwise car app (Android Auto)

A small native Android app (`android/`, Kotlin) that shows tonight's trip in Android Auto as a **media app**. It is optional: the PWA works the same without it, and on iPhone nothing changes.

## What it does
- **Hand-off:** on Android, pressing *Start driving* on the Result screen also sends the trip to the car app on the same phone (`src/core/car.ts`): an `intent://trip#Intent;scheme=stopwise;package=il.stopwise.car;S.trip=<json>;...` link. The car app's invisible `TripReceiverActivity` stores it and closes, so the PWA stays on screen. Without the app installed, the link's fallback is a hash-only change of the page: no reload, no error. Everywhere else (iPhone, desktop) it does nothing.
- **Car home screen (browse) = tonight's trip**, like the site's Result: a *Tonight's trip* row (route sketch icon, `Arrive 7:01 PM`, `3 stops · Dana › Avi › Gym`); a *Next* group with big labelled rows **Go with Waze → <friend>** (opens Waze to that stop; Google Maps with the whole remaining route if that is the PWA's app), **Call <friend>** (shows the number) and **Picked up <friend>** (subtitle `then <next friend> · time`); a *Pickup order* timeline with each friend's coloured circle, time, `+minutes` and address. Done friends are dimmed. Tapping a row does its action.
- **Car Now Playing = drive screen:** big name badge in the friend's colour (target ring for the destination), title `Dana · 6:42 PM`, subtitle address and `then Avi · 6:51 PM`. Three icon buttons: Waze (or map pin for Google Maps), Call, Picked up (not on the destination). No progress bar, time or Play/Pause pill. A silent looping track keeps the media session active.
- **Navigate / Call:** Waze has no waypoints, so it gets the next stop; Google Maps gets the whole remaining route. Call dials the friend's optional phone (*Phone* field in the PWA place editor, also in the exported JSON).
- No planning in the car. Hebrew and English strings (`values-iw`).


## Proof (Pixel 6 emulator, Android 15 / 16, run on the dev PC)
PWA screens (Docker Playwright, 390x844, current main):

| Plan | Result (before *Start driving*) | Drive (after it) |
|---|---|---|
| ![](01-pwa-plan.png) | ![](02-pwa-result-start-driving.png) | ![](03-pwa-drive.png) |

**In the real Android Auto, on the Desktop Head Unit (DHU)**, window-only screenshots, driven by clicking the DHU. The phone is the Play emulator with Android Auto 18.2 and the *Unknown sources* developer toggle on:

| Home screen: trip, Waze/Call/Picked up rows, pickup order | Drive screen (Now Playing) |
|---|---|
| ![](16-dhu-home-trip.png) | ![](15-dhu-drive-screen.png) |

| Tapped the *Call Dana* row: the call starts, car shows the drive screen | Last stop: no Picked up button | Home at the last stop |
|---|---|---|
| ![](17-dhu-call-row.png) | ![](18-dhu-drive-destination.png) | ![](19-dhu-home-destination.png) |

**What the car allows (tested):**
- Buttons with both icon and text: **possible only as rows on the browse (home) screen.** Rows get a big round icon, a title and a subtitle, and run an action when tapped (`onPlayFromMediaId`). That is the labelled "Go with Waze → Dana / Call Dana / Picked up Dana" set above.
- On the drive (Now Playing) screen the custom buttons are **icon-only**. The car draws no label, and hovering showed no tooltip. Their size is fixed by Android Auto; they cannot be bigger or carry text.
- No progress bar or player pill appears when the app reports no duration/position and offers no play/pause action; that is how the player feel was removed.
- A real map (street tiles) cannot be shown by a media app. The browse row icon is a small drawn route sketch (size fixed by the car). A 3-button big labelled drive screen is impossible in a media app; it would need Google's Car App Library (navigation/POI template, Play review), a different, bigger app.
- Tapping a browse row also opens the drive screen after it acts (the car's behaviour for playable items).

Earlier version of the screens (before the website-style redesign), as the media service published them (`ProbeActivity`, debug build only, reads the service the way a car would; **not** the Android Auto renderer):

| Hand-off received: browse list with friend avatars + Now Playing | *Call* pressed: Telecom call is `ACTIVE` to Dana's number |
|---|---|
| ![](04-car-browse-and-now-playing.png) | ![](05-call-dana-dialing.png) |

| *Picked up* once: Avi | *Picked up* twice: destination, no Picked up | *Navigate*: opens the Waze link (Waze is not on the emulator, so the browser handles it) |
|---|---|---|
| ![](06-car-after-picked-up-avi.png) | ![](07-car-destination-no-picked-up.png) | ![](08-navigate-handoff.png) |

The hand-off itself: the exact `intent://` URL that `src/core/car.ts` builds was sent to the emulator with `am start`, and the car app stored the trip (4 stops, phones, ETAs). Chrome's own handling of that URL (opening the app from a tap) was proven earlier on the previous PWA build; on the rebased build the Chrome profile in the Play emulator was blocked by an ads-privacy prompt that was left alone.

Commands and results:
```
docker compose run --rm --build test    # 16 files, 141 tests passed (incl. src/core/car.test.ts)
docker compose run --rm --build build   # tsc + vite build OK
android> gradlew testDebugUnitTest assembleDebug   # 5 tests, 0 failures; app-debug.apk built
adb install -r app-debug.apk                       # Success
am start "<intent URL from car.ts>"                # trip stored in shared_prefs/trip.xml, step=1
adb shell dumpsys telecom                          # Call TC@1 state=ACTIVE handle=tel:***
```

## NOT verified (needs a real phone and car)
- **A real car screen.** The DHU is Google's simulator; a real head unit can lay things out differently (size, which buttons fit). Pressing the Navigate and Call buttons inside the DHU was not tried (only on the phone side, above).
- Navigate / Call pressed **from the car** while the phone is locked or another app is on screen. Android restricts starting activities from the background; the app asks for *Display over other apps* and *Phone* permission (the phone-side screen has both buttons) to get around that, but this was only tested with the app in front. Calls use `TelecomManager.placeCall`, which does not need an activity.
- Waze itself taking over the car screen; real calls; real USB / Bluetooth; Chrome intent URLs from the *installed* PWA (WebAPK) rather than a Chrome tab.

## Build
Needs JDK 17 and the Android SDK (platform 36). `android/local.properties` (not committed) has `sdk.dir=...`.
```
cd android && ./gradlew testDebugUnitTest assembleDebug     # APK: app/build/outputs/apk/debug/app-debug.apk
```
The debug build also has a "Car probe" launcher icon: a plain screen that connects to the service like a car would. Use `assembleRelease` with your own signing for a build without it. (Android builds run on the host, not Docker: the emulator needs the host's hypervisor.)

## Setup for a friend (Android phone + Android Auto car)
1. Install `app-debug.apk` (allow installing from your browser or files app when asked). Open **Stopwise** once. Tap *Allow calls* and *Allow opening navigation from the car* and say yes to both.
2. Android Auto developer mode: open **Android Auto** settings, scroll to *Version*, tap it about 10 times until "Developer mode" is on. Menu (three dots) -> **Developer settings** -> tick **Unknown sources**.
3. Connect to the car. Stopwise appears in the media apps list.
4. At home, plan the trip in the Stopwise web app and press **Start driving**. In the car: Media -> Stopwise -> *Start trip*.
5. In the car: **Navigate** opens Waze / Google Maps, **Call** rings the friend, **Picked up** moves on to the next friend.
Add each friend's phone number in the web app (Places -> edit) so Call works.
