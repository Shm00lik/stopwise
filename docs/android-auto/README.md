# Stopwise car app (Android Auto)

A native Android app (`android/`, Kotlin) that **is the Stopwise website in a full-screen WebView** (no address bar, installed from an APK) and also shows tonight's trip in Android Auto as a **media app**. The web app itself is unchanged for iPhone and desktop.

## What it does
- **The app = the site:** it opens https://shm00lik.github.io/stopwise/ full screen (geolocation, back button and the service worker work as in Chrome; Waze / Maps / tel: links open the right app). The WebView has its own storage, so friends saved in Chrome do not carry over. Debug builds can be pointed at a local build with `--es url`. Launcher icon = the site icon.
- **Hand-off (two paths):** (1) a site with the car code calls `window.StopwiseCar.send(tripJson)` on *Start driving* (`src/core/car.ts`; in Chrome on Android the old `intent://` link still works; iPhone and desktop do nothing). (2) **Any site version, including the live one before this is merged:** the app injects a small script at document start (`PlanImport.HOOK`) that reports the plan the site saves in localStorage (`stopwise.activePlan`) when the page opens and on every write; `PlanImport` turns it into the trip once `driving` is true (Start driving pressed). Same trip twice is ignored. So installing the APK is enough; no Pages deploy is needed. See `live-site-handoff-log.txt`.
- **Car home screen:** a *Tonight's trip* row `Arrive 7:50 PM · Continue trip ›` / `3 stops · Dana › Avi › Gym · tap to resume`, with a small static map of the route as its picture (OpenStreetMap tiles downloaded once per trip with an identifying User-Agent, at most 4 tiles, cached; route and stops drawn on them, "© OpenStreetMap" in the corner; the drawn sketch if offline); tapping it opens the drive screen. Below it, *Pickup order*: each friend's coloured circle, time, `+minutes` and address; done friends are dimmed; tapping one makes it the current stop.
- **Car Now Playing = drive screen:** big name badge in the friend's colour (target ring for the destination), title `Dana · 6:42 PM`, subtitle address and `then Avi · 6:51 PM`. Three icon buttons: **Navigate** (generic arrow), Call, Picked up (not on the destination). No progress bar, time or Play/Pause pill. A silent looping track keeps the media session active.
- **Navigate / Call:** Navigate always goes to the **current stop only** (the next friend; the final destination at the last step), never a multi-stop route: Waze if installed (`waze.com/ul?ll=lat,lon&navigate=yes`), otherwise Google Maps (`google.navigation:q=lat,lon&mode=d`); the web app's saved Google Maps choice wins. Each press logs `StopwiseNav: step=N stop=... -> url`. Verified in the DHU for steps 1, 2 and 3 (`90-dhu-navigate-step1.png`, `91-dhu-navigate-step3.png`): the logged URLs were Dana, Avi and Gym's own coordinates. Call dials the friend's optional phone (*Phone* field in the PWA place editor).
- **End trip:** pressing *End trip* in the app clears the car's trip at once: the car app deletes its stored trip (JS bridge `StopwiseCar.clear()` from `endCar()` in `src/core/car.ts`; `intent://end` in Android Chrome; and the injected hook when the site removes the plan or saves it with driving off). Car home then shows *No active trip · Plan one in Stopwise on your phone* with the app icon, and Now Playing shows the same; no restart needed (`92-dhu-end-trip-idle-drive.png`, `93-dhu-end-trip-idle-home.png`). Side effect: opening the app with no active trip also clears an old car trip.
- No planning in the car. Hebrew and English strings (`values-iw`).


## Proof (Pixel 6 emulator, Android 15 / 16, run on the dev PC)
PWA screens (Docker Playwright, 390x844, current main):

| Plan | Result (before *Start driving*) | Drive (after it) |
|---|---|---|
| ![](01-pwa-plan.png) | ![](02-pwa-result-start-driving.png) | ![](03-pwa-drive.png) |

**In the real Android Auto, on the Desktop Head Unit (DHU)**, window-only screenshots, driven by clicking the DHU. The phone is the Play emulator with Android Auto 18.2 and the *Unknown sources* developer toggle on:

Newest (site-in-app build): the app showing the site (Result after Plan), the car home with *Continue trip* and the map thumbnail, and the drive screen with the generic Navigate button:

| App on the phone | Car home | Car drive screen |
|---|---|---|
| ![](22-app-shows-site.png) | ![](20-dhu-home-continue.png) | ![](21-dhu-drive-navigate.png) |

Earlier build (before the *Next* rows were removed), kept for the call and last-stop checks:

| Home screen (old) | Drive screen (old) |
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

## Can the trip open on the car screen by itself? (tested in the DHU)
- **No.** A media app cannot take the car screen. What happens by itself: when *Start driving* sends the trip, the media card on the car home screen updates to the trip (`Dana · 8:04 PM` with Navigate / Call / Picked up) without any tap (`95-dhu-trip-arrives-card-updates.png`), and when Android Auto connects with a trip active the card is already there (`94-dhu-connect-card-with-trip.png`). It needs one tap on the card (or the Stopwise icon in the rail) to open the full drive screen.
- Tried a PLAYING state with the silent track on arrival: the card looked the same as with PAUSED, the screen did not switch, and silent audio can interrupt the user's music. **Not kept.**
- *Start music automatically* (already on in Android Auto) only resumes the last-used media app; with Maps navigating it kept Maps on the main screen and Stopwise in the card. A notification in the car is for messaging/calling apps only; a media app does not get one (documented behaviour, not tried).
- Setup for the best result: nothing beyond the normal one; use Stopwise once in the car so it is the last-used media app.

## NOT verified (needs a real phone and car)
- **Why trips did not reach the car before (found by testing):** the app showed the live Pages site, which is the old `main` with no hand-off code, so nothing ever called the bridge. Fixed by path (2) above. After this is merged and deployed the site also uses path (1).
- **Live site in the app (first proof run):** the proof run loaded a local build of the same code over `http://10.0.2.2:4173` (debug-only override), not the GitHub Pages URL, which serves it only after this reaches `main`.
- **Map thumbnail** is tiny in the DHU row (rows allow only a small icon); tiles were fetched from OpenStreetMap on the emulator. Not tried offline in the car.
- **Car icon:** the old blue pin came from Android Auto's cached icon. Force-stopping Android Auto and restarting the DHU made it show the real Stopwise "S" icon (`23-dhu-new-icon-live-site-trip.png`); nothing was cleared or reinstalled. A phone that had the old build may need the same restart once.
- **A real car screen.** The DHU is Google's simulator; a real head unit can lay things out differently (size, which buttons fit). Pressing the Navigate and Call buttons inside the DHU was not tried (only on the phone side, above).
- Navigate / Call pressed **from the car** while the phone is locked or another app is on screen. Android restricts starting activities from the background; the app asks for *Display over other apps* and *Phone* permission (the phone-side screen has both buttons) to get around that, but this was only tested with the app in front. Calls use `TelecomManager.placeCall`, which does not need an activity.
- Waze itself taking over the car screen; real calls; real USB / Bluetooth; Chrome intent URLs from the *installed* PWA (WebAPK) rather than a Chrome tab.

## Build
Needs JDK 17 and the Android SDK (platform 36). `android/local.properties` (not committed) has `sdk.dir=...`.
```
cd android && ./gradlew testDebugUnitTest assembleDebug     # APK: app/build/outputs/apk/debug/app-debug.apk
```
The debug build also has a "Car probe" screen (not a launcher icon) and a `url` extra for pointing the WebView at a local build; neither exists in the release build.

## Install on a real Android phone
Use the signed release APK (`Stopwise-android-auto.apk`, version 1.1 / code 2). It loads the live site https://shm00lik.github.io/stopwise/ and works with the current `main` site: the app's injected script covers the car hand-off (see the table below).
1. Copy the APK to the phone and open it. Allow *Install unknown apps* for the app you opened it from when asked.
2. Open **Stopwise** once. Answer the first-run box: *Allow calls* (Phone permission) and *Allow opening navigation* (Display over other apps). Allow Location when the site asks.
3. Android Auto developer mode: Settings -> Apps -> Android Auto -> (in the app) Version: tap it about 10 times until "Developer mode" is on. Three-dot menu -> **Developer settings** -> tick **Unknown sources**.
4. Force-stop Android Auto (Settings -> Apps -> Android Auto -> Force stop), then connect to the car.
5. In the car: the media apps list now has **Stopwise** (the "S" icon).
6. At home plan the trip in the app and press **Start driving**. In the car open Stopwise -> *Continue trip*: **Navigate** opens Waze (or Google Maps if Waze is missing), **Call** rings the friend, **Picked up** moves on. *End trip* in the app clears the car.
Add each friend's phone number in the app (Places -> edit) so Call works. Friends saved in Chrome do not carry over: the app has its own storage.

## What works against the current live `main` site (tested on the release build, real origin https://shm00lik.github.io)
| Feature | Needs PR web changes? |
|---|---|
| Trip reaches the car on Start driving | No: the app's injected script reads the plan the site saves in localStorage (`stopwise.activePlan`, `driving: true`) |
| Friend colours and name badges | No: `id` is already in main's plan stops |
| Phone numbers / Call | No: `phone` is already in main's plan stops |
| Address in the car rows and drive screen | No: main's plan lacks it, so the injected script fills it from `stopwise.places` by id |
| ETAs, "+minutes", map thumbnail | No: `leave` and `times` are in main's plan (ETA, lat/lon) |
| Navigate to the current stop; Picked up | No: all inside the Android app |
| End trip clears the car | No: main's End trip removes the plan key, and the script reports it |
| Opening the app with no trip clears a stale car trip | No (same script) |
| Hebrew | Car strings are in `values-iw`; the site is Hebrew itself. Not screenshot-tested in the DHU |
Only `src/core/car.ts` (bridge call, intent link for Android Chrome, `endCar`) and the stop `address` are in the PR; they make the hand-off faster and are not needed for the app.

## Building the release APK (maintainer)
`android/keystore.properties` (git-ignored) points to the release keystore, kept outside the repo. Without it `assembleRelease` builds an unsigned APK. R8 is on; `proguard-rules.pro` keeps the web bridge. Never commit the keystore or its password; updates only install over the app if signed with the same key.
