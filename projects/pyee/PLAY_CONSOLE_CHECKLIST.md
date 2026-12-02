# PYEE — Play Console release checklist

Policy snapshot: 2 December 2026. Re-check every requirement when the actual Android binary is ready to upload.

## App identity
- [ ] Confirm final app title, short description and full description.
- [ ] Choose a package/application ID carefully; it must be final before the first upload.
- [ ] Confirm category, tags, support email and developer identity.
- [ ] Set initial version code and version name; increase version code for every upload.
- [ ] Enable Play App Signing and keep the upload key backed up securely.

## Technical release
- [ ] Build a native Kotlin Android app. The browser page is only the gameplay reference; do not ship a WebView wrapper.
- [ ] Target API 36 or higher for a new app submission under the rule effective 31 August 2026.
- [ ] Choose minSdk from the devices we intend to support; do not pick one blindly.
- [ ] Verify 64-bit support, app bundle signing and version metadata.
- [ ] Inspect the final merged manifest, permissions, network access, SDKs and transitive dependencies.
- [ ] Keep gameplay offline. No Internet permission should be needed unless a later feature genuinely requires it.
- [ ] Run unit tests, device tests, crash checks and Play pre-launch report before production.

## Privacy and content declarations
- [ ] Host the PYEE privacy policy at https://tamasrazim.github.io/projects/pyee/privacy/ and link it inside the app.
- [ ] Keep that policy accurate for the final AAB; update it before launch if the app adds SDKs, permissions, ads, analytics, accounts, online services or cloud saves.
- [ ] Complete Data Safety for closed, open and production tracks. The form is still required if the app collects no data. Apps exclusively on internal testing are exempt.
- [ ] Only declare "no data collected" after checking the final manifest, SDK inventory and runtime traffic. On-device-only saves that are not transmitted are different from off-device collection.
- [ ] Complete the IARC content-rating questionnaire truthfully. Do not assume a rating in advance.
- [ ] Declare target audience, ads and app access accurately. Do not label the game as directed at children unless that is genuinely the intended audience and related policies are met.
- [ ] Describe the actual shipped game accurately in the questionnaire: cartoon bathroom humour, a fully clothed character and an animated stream directed at a toilet; no nudity or explicit anatomy is intended.
- [ ] If account creation is added in future, revisit the separate account-deletion requirements.

## Store listing assets
- [ ] 512 × 512 Play listing icon: 32-bit PNG with alpha, sRGB, max 1 MB, full square artwork. Do not bake rounded corners or drop shadows into it; Google Play applies its own mask and shadow. This store icon is separate from the Android launcher/adaptive icon.
- [ ] 1024 × 500 feature graphic: JPEG or 24-bit PNG, no alpha.
- [ ] At least two screenshots across supported device types for the listing minimum.
- [ ] For stronger games listing eligibility: at least three genuine 16:9 landscape screenshots at 1920 × 1080 or better, or three 9:16 portrait screenshots at 1080 × 1920 or better.
- [ ] Capture screenshots from the actual native Android release candidate. Browser captures and mockups are not acceptable substitutes for the shipped Android experience.
- [ ] Optional gameplay preview video, captured from the actual game.

## Testing and rollout
- [ ] Internal test with a small trusted group.
- [ ] Closed test and feedback fixes.
- [ ] For personal developer accounts created after 13 November 2023: at least 12 testers must remain opted in continuously for 14 days before the production-access application.
- [ ] Complete Play Console app-content declarations and resolve all policy warnings.
- [ ] Release notes reviewed.
- [ ] Staged production rollout with crash and ANR monitoring.

## Current official references
- Target API: https://support.google.com/googleplay/android-developer/answer/11926878
- Privacy policy: https://support.google.com/googleplay/android-developer/answer/10144311
- Data Safety: https://support.google.com/googleplay/android-developer/answer/10787469
- IARC content ratings: https://support.google.com/googleplay/android-developer/answer/9898843
- Personal account testing: https://support.google.com/googleplay/android-developer/answer/14151465
- Store listing graphics: https://support.google.com/googleplay/android-developer/answer/9866151
