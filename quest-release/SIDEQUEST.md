# Queen of the Seas: SideQuest release kit

**Listing:** https://sidequestvr.com/app/65545 (App Studio: https://sidequestvr.com/app-studio/apps/65545/listing). Created Dec 14, 2026 as a draft with listing, media, APK download and links filled in. Trailer: https://youtu.be/lD5c49yysgs

Everything needed to put Queen of the Seas on SideQuest (sidequestvr.com). Assets are in `quest-release/sidequest/`.

## 1. One-time setup: the signing key (GitHub secrets)

The Quest app is built automatically on GitHub by `.github/workflows/quest-apk.yml`. To sign it with your release key, add two repository secrets. The values are in the private key file you were sent (never in this repo).

1. Open https://github.com/Mrimagemakers/QueenoftheSeas/settings/secrets/actions
2. **New repository secret** → Name `QOS_KEYSTORE_BASE64` → paste the long base64 text → **Add secret**.
3. **New repository secret** → Name `QOS_KEYSTORE_PASSWORD` → paste the password → **Add secret**.
4. Open the **Actions** tab → **Build Quest APK** → **Run workflow** → **Run workflow**.
5. In a few minutes a release appears at https://github.com/Mrimagemakers/QueenoftheSeas/releases with the APK.

Every update must be signed with this same key, so keep the key file and password somewhere safe and private (for example a password manager). Without the secrets the workflow still runs, but only makes a test build signed with a throwaway key, with no release.

**Release key fingerprint (SHA-256):**
`D8:AF:BC:FF:04:6E:5E:2A:C7:FF:4F:D0:EB:AE:BB:9E:58:24:35:81:72:BE:94:D1:12:1D:43:B5:99:66:A7:3E`

The matching Digital Asset Links entry is live at https://mrimagemakers.github.io/.well-known/assetlinks.json (next to World of Coasters), so the installed app opens full-screen with no browser address bar.

## 2. The listing (SideQuest Developer Portal → Create app)

### Required fields
- **App Name:** Queen of the Seas: A Deep Sea Odyssey
- **Package Name:** com.pengamepublishing.queenoftheseas
- **Version code / name:** 1 / 1.0.0
- **Summary:** A match-3 adventure that pops out of the screen and into your room. Grab gems with your hands and dive with marine biologist Dr. Janice Miller.

### Description (SideQuest supports basic markdown)

**Match-3 that lives in your room.** Queen of the Seas pulls a classic puzzle out of the flat screen and drops a big, glowing 3D board onto your coffee table or into the air of your living room. Every expedition pops up out of the floor in front of you.

**Reach out and play.** With hand tracking, poke a gem with your fingertip and slide it to swap, or pinch to grab a gem and drop it on its neighbour. Prefer controllers? Point, pull the trigger and drag. No controllers needed to show it to friends.

**Effects that light up your real walls.** Every match sends sparks flying out of the board and into your room. With your headset's room setup they splash colored light across your actual walls, floor and table.

**Dive with Dr. Janice Miller.** Join the marine biologist known as the Queen of the Seas across 302 underwater expeditions in 21 ocean habitats. She stands beside the board in 3D, cheers your combos and gives puzzle tips.

**Features**
- 302 expeditions across 21 ocean habitats, from Coral Crown Bay to the Crown of the Abyss and beyond
- Mixed reality on your table, or a full underwater reef in VR
- Hand tracking: poke, slide and pinch-grab gems
- Table mode, resizable board, reposition anywhere
- Turtle Torpedoes, Depth Bombs, Tides, Whirlpools and the Queen's Amulet
- Treasure chests, first-clear relics, milestone treasures and the 3D Treasure Dive mission
- Relaxing, family-friendly, no ads

Made by PenGame Publishing, LLC (Atlanta, GA). Support: info@pengamepublishing.com

**Health & safety:** contains flashing lights and bursts of color. Not recommended for people with photosensitive epilepsy. Clear your play space and take regular breaks.

### Links
- **Privacy policy, safety and support:** https://mrimagemakers.github.io/QueenoftheSeas/privacy.html
- **Play in the browser:** https://mrimagemakers.github.io/QueenoftheSeas/
- **Website:** https://pengamepublishing.com

### Search tags
puzzle, match 3, match-3, mixed reality, passthrough, hand tracking, casual, family, relaxing, ocean, underwater, gems, board game, AR

### Compatibility and options
- **Devices:** Meta Quest 3, Quest 3S, Quest 2, Quest Pro (full-color mixed reality on Quest 3 / 3S / Pro)
- **Comfort:** Comfortable (stationary, no artificial movement)
- **Seated:** Yes, seated or standing
- **License:** Free (or set a price)
- **Wall and floor splashes** use the headset's Space Setup (room scan). Without it, sparks still fly into the room.

### Download URL
After the first signed release (step 1):

`https://github.com/Mrimagemakers/QueenoftheSeas/releases/download/v1.0.0/QueenOfTheSeas-1.0.0-quest.apk`

Or use SideQuest's **GitHub Releases** option with the repo `Mrimagemakers/QueenoftheSeas`, so new releases reach players automatically.

## 3. Assets in `quest-release/sidequest/`

| File | Use | Size |
|---|---|---|
| sq-banner-16x9.png | Listing banner (current SideQuest App Studio) | 1920×1080 |
| sq-icon-square.png | App icon (current App Studio, square) | 1024×1024 |
| sq-title.png | Title image, transparent PNG | 1600×277 |
| sq-banner.png | Older-style wide banner (key content in the middle 500×300) | 2048×370 |
| sq-icon.png | Listing icon | 580×470 |
| sq-feature.png | Optional free homepage feature request | 2048×500 |
| trailer.mp4 | 45.7 s trailer, 1920×1080, original music (for YouTube, then the listing's Trailer URL) | 1920×1080 |
| screenshot-vr-table.jpg | Table mode with match sparks and Janice | 1920×1080 |
| screenshot-vr-reef.jpg | Upright 3D board in the VR reef | 1920×1080 |
| screenshot-board.jpg | Expedition in the flat-screen view | 1920×1080 |
| screenshot-map.jpg | Expedition map | 1920×1080 |
| screenshot-title.jpg | Title screen | 1920×1080 |
| screenshot-dive.jpg | Treasure Dive mission | 1920×1080 |

**Still to capture on the headset:** a short gameplay video in mixed reality (your real room behind the board, hands grabbing gems, sparks hitting the wall). Upload it to YouTube (unlisted is fine) and paste the link into the listing. A mixed-reality screenshot or two from the headset (Quest: press the Meta button + trigger) will also sell the feature better than the VR shots.

## 4. Releasing an update later

1. Change the game as usual.
2. In `quest-release/android/twa-manifest.json`, raise `appVersionCode` by 1 and set a new `appVersionName` (for example 2 / 1.1.0). Committing that file starts the build.
3. Put the new version code on the SideQuest listing (or let the GitHub Releases link do it).

Most game changes don't need a new APK at all: the app loads the live game from GitHub Pages, so players get updates the next time they open it. A new APK is only needed when the app shell changes (name, icon, permissions, version).

## 5. Before you submit: test on the Quest

1. Install the APK with SideQuest (or `adb install`).
2. Open it from **Library → Unknown Sources**. Check it opens full-screen with no address bar.
3. Play Expedition 1 in the panel, then tap **AR**: place the board, try **Lay on table**, poke and pinch-grab gems with your hands, and watch the sparks hit the walls (needs Space Setup).
4. Check **VR**, **Back to Home**, sound, pause, and that progress is still there after closing and reopening the app.
