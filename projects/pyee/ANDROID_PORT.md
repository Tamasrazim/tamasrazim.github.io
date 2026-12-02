# PYEE — Android port contract

This document defines the behaviour the native Kotlin version must preserve. The Android release should implement the game natively; do not put the browser edition inside a WebView.

## Game identity and scope

- Product: PYEE
- Genre: single-player physics puzzle / arcade
- Campaign: ten authored rooms, played in order
- Attempts: four per room
- Orientation: landscape game presentation with a responsive 16:9 playfield; handle phones, tablets, foldables, cut-outs and edge-to-edge system bars.
- Distribution: Google Play Android App Bundle (AAB)
- Network: no gameplay network dependency

## Simulation contract

The logical world is 1100 × 620 units. Floor is y=530; positive y points downward.

| Constant | Value |
|---|---:|
| Fixed simulation tick | 1/120 second |
| Gravity | 700 world units/s² |
| Launch speed | 320 + power × 4.4 |
| Power range | 25–100 |
| Launch angle | 8–62 degrees |
| Attempts per room | 4 |
| Source position | character origin + (24, 10) |
| Target vertical baseline | floor − 75 |

Use a fixed-step accumulator. Rendering may interpolate, but game rules advance only in 1/120-second steps. Clamp long frame gaps and do not run an unbounded catch-up loop. Keep floating-point calculations and operation order consistent with core.js to minimise drift between browser and Kotlin implementations.

A projectile step applies local wind acceleration, then gravity, then updates velocity and position using the fixed time step. Target collision uses a swept segment-versus-ellipse test on every tick so a fast projectile cannot skip the small final-room opening between samples. A target is hit only on a descending pass through the target ellipse. Moving targets, moving blocks and wind zones are deterministic functions of room data and simulation time.

## Input contract

- Pointer/touch drag maps to launch angle and power.
- Touch aiming must not be consumed by a scrolling parent.
- Sliders or equivalent native controls provide fine adjustment.
- Include a clearly reachable pause action.
- System back pauses rather than silently exiting a live round.
- Controls must respect cut-outs, gesture insets and minimum touch-target sizes.

## Progress and save contract

Persist locally only:
- save schema version
- highest unlocked room
- resume room
- campaign-complete flag
- campaign score
- best score
- per-room score record
- per-room star record
- sound setting

The portable core.js reference exposes normalizeSave, startNewCampaign and recordRoomClear so the Kotlin save repository can reproduce the same rules. Validate values when loading. Unknown or malformed save versions should safely fall back to a new game without a crash. Keep a migration path if the save schema changes. Do not require sign-in or cloud sync for the first release.

## Room data

levels.js is the canonical ten-room definition. Port every room's target radius/position, movement amplitude/rate, wind-zone bounds and accelerations, and obstacle geometry/motion. Do not retune individual rooms during the port without updating the browser reference and tests.

## Android implementation requirements

- Kotlin native UI and Canvas/SurfaceView rendering; keep game state outside the view.
- Keep simulation, save model, input mapping, rendering and audio in separate components.
- Lifecycle-safe pause/resume; pause when the activity is backgrounded.
- Handle Android system back, edge-to-edge insets, display scaling and 60/90/120 Hz displays.
- Bundle all required art, fonts and sound locally. Do not fetch game assets at runtime.
- No Internet permission unless a future online feature explicitly needs it.
- Test low-memory recovery, process death, rotation, audio focus and interrupted gameplay.
- Use a signed Android App Bundle for Play submission. Enable Play App Signing and keep the upload key backed up securely.

## Google Play submission checklist

- Use target API 36 or newer for new app submissions as of 31 August 2026; re-check the policy immediately before upload.
- Complete the Play Console app-content declarations and IARC content-rating questionnaire accurately; IARC calculates ratings from the submitted answers, so do not guess or self-assign an age rating. Describe the shipped game truthfully as cartoon bathroom humour.
- Provide a public privacy-policy URL and an in-app privacy-policy link. Google Play requires both even when the app collects no personal data. Complete Data Safety for closed, open and production tracks; an app exclusively on internal testing is exempt. Keep all declarations consistent with the final manifest, dependency list and runtime behaviour.
- Provide a 512 × 512 32-bit PNG Play icon (sRGB, max 1 MB, full square with no baked mask/shadow), a 1024 × 500 feature graphic (JPEG or 24-bit PNG, no alpha), genuine gameplay screenshots, short/full descriptions, support contact and release notes. The Play listing icon is separate from the Android adaptive launcher icon.
- Verify package name, app signing, version code/name, min/target SDK, 64-bit support and Android App Bundle output.
- Run internal tests first. If the Play developer account is a personal account created after 13 November 2023, Google Play requires a closed test with at least 12 testers opted in continuously for 14 days before applying for production access.
- Complete content rating, target-audience, ads, data safety and app-access declarations truthfully.
- Run a release-candidate test pass on real Android devices before production rollout.

Policy snapshot checked 2 December 2026. Re-check Google Play requirements immediately before submission. This is a porting contract, not a claim that an Android binary has already been built or approved by Google Play.

## Google Play console declaration checklist

This is a working checklist, not a pre-filled declaration. Complete it against the final AAB after auditing its manifest and dependencies.

- [ ] Confirm app name, game category, package ID and developer contact.
- [ ] Target API is at least 36 for new submissions under the policy in force from 31 August 2026.
- [ ] Privacy policy is public, non-editable, globally accessible over HTTPS, linked in Play Console, and reachable from inside the app.
- [ ] Data Safety form is completed for closed, open and production tracks, even if no data is collected. An app that stays exclusively on internal testing is exempt.
- [ ] Inspect the final merged manifest, permissions, network calls and every SDK before declaring no collection or sharing.
- [ ] Complete IARC content rating questionnaire accurately. The rating is calculated from submitted answers; do not predict or claim a specific age rating in advance.
- [ ] Answer target audience, ads, app access and all other app-content declarations accurately.
- [ ] If the account is a personal developer account created after 13 November 2023, confirm the 12-tester / 14-consecutive-day closed-test rule applies and plan the test.
- [ ] Upload actual release-build screenshots, icon and feature graphic. Do not submit browser mockups as Android screenshots.
- [ ] Generate a signed AAB; verify package ID, version code, target API, 64-bit support and Play App Signing.

Official references:
- Target API: https://support.google.com/googleplay/android-developer/answer/11926878
- User Data and Privacy Policy: https://support.google.com/googleplay/android-developer/answer/10144311
- Data Safety: https://support.google.com/googleplay/android-developer/answer/10787469
- Content ratings: https://support.google.com/googleplay/android-developer/answer/9898843
- New personal developer account testing: https://support.google.com/googleplay/android-developer/answer/14151465
- Store listing assets: https://support.google.com/googleplay/android-developer/answer/9866151
