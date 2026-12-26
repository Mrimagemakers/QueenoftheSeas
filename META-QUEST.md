# Queen of the Seas on the Meta Horizon Store

**Status:** submitted for review on Dec 25, 2026 (submission v1, build 1.0.1, code 2).
Dashboard: https://developers.meta.com/horizon/manage → PenGame Publishing LLC → Queen of the Seas (app id 1434190476453766).

## The build

- Packaged web app (PWA) made with Meta's Bubblewrap, package `com.pengamepublishing.queenoftheseas`.
- **Immersive app mode** (`horizonOSAppMode: "immersive"` in `quest-release/android/twa-manifest.json`). Build 1.0.0 was 2D mode, where WebXR sessions cannot start; do not go back to 2D.
- Inside the Quest app the game opens straight into VR (`inQuestApp` in `campaign-vr.js`); leaving VR shows the Play in VR / Play in AR buttons.
- Built and signed by `.github/workflows/quest-apk.yml` on every push to `quest-release/`; the signed APK is attached to a GitHub release (`v<version>`). Keystore lives only in the repo secrets `QOS_KEYSTORE_BASE64` / `QOS_KEYSTORE_PASSWORD`.
- Game updates on GitHub Pages reach players without a new APK. Bump `appVersion` / `appVersionCode` and upload a new APK only when the wrapper changes.

## Uploading a new build

1. Push the version bump; wait for the "Quest APK" workflow and download the APK from the release.
2. Dashboard → Release channels → Production (Store) → Channel actions → **Upload new build** (use Chrome or Edge; the Claude app's built-in browser cannot open a file picker).
3. Open the submission → **Build** tab → pick the new build, **Confirm** the age group (mixed ages), keep the USE_SCENE explanation, Save.
4. Submission tab → test credentials **No** → **Submit for Review**.

## Listing (as submitted)

- **Name:** Queen of the Seas
- **Short description:** Match gems, set off Power Booms and build the Queen's coral realm with Dr. Janice Miller across 302 underwater expeditions in VR and mixed reality.
- **Keywords:** puzzle, ocean, family, gems, reef (one word each; Meta refuses spaces)
- **Category / genre:** Games / Puzzle
- **Specs:** single player · Touch controllers and hands · no movement · sitting · comfort moderate · internet required · English
- **Content rating (IARC):** ESRB Everyone, PEGI 3
- **Privacy policy:** https://mrimagemakers.github.io/QueenoftheSeas/privacy.html
- **USE_SCENE permission note:** mixed reality uses plane detection to place the board on the player's table and splash effects on walls; scene data stays on the device.
- **Reviewer note:** no login; opens straight into VR; mixed reality from the in-game controls; hands and controllers both work; internet required.

## Store art

`quest-release/meta/` holds the refreshed art with the new Janice model: landscape cover 2560×1440, hero 3000×900, square 1440×1440, portrait 1008×1440, mini landscape 1080×360, store icon 512, spatial icon background/foreground (512 and 180), transparent logo and trailer cover. The listing submitted on Dec 25 still uses the Dec 18 art and screenshots; swap in the new set (and new 2560×1440 in-headset screenshots) after approval.
