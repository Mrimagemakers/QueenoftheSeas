# Queen of the Seas — Gameplay Expansion and Quest Test Plan

Updated: 2026-12-05

## Existing systems confirmed in source
- `board.js` already implements 4-match line specials, 5-match royal bomb, T/L whirlpool, square specials, special-to-special combinations, cascades and score multipliers.
- `index.html` advertises 302 expeditions. Do not assume all 302 are verified playable.
- Preserve saved player progress and current board rules when introducing new systems.

## Implementation priority
1. **Combo polish:** Make each special visually distinct; provide on-board descriptions and tutorial prompts; test all pairwise combinations, including Royal Pearl + Rocket, Rocket + Whirl, and square-special combos. Preserve existing special IDs (b,w,h,q) and avoid redefining them.
2. **New objectives:** Seaweed clearing, chained pearls, frozen tiles, sunken artifact collection, and creature rescue. Each objective requires a deterministic win condition and level generator support.
3. **Mini-games:** Short Treasure Dive, shell-memory, reef maze, and timed pearl hunt. Make these optional between regular levels and compatible with Quest controller pointing.
4. **Restoration hub:** Spend stars earned from level completion to restore coral gardens, observatory, palace and relic gallery. Persist each restoration transaction and never charge twice.
5. **Events:** Daily reef challenge and weekly treasure expedition; offline-safe local-date logic, no paid randomized prizes.
6. **Reward economy:** Coral every 3 levels, Pearl every 10, Royal every 25; define precedence at overlapping milestones; persist chest IDs and grant exactly once.
7. **Art upgrade:** Six visually distinct gems with WebP sprites; three chest tiers; 3D GLB props only for immersive reveal scenes; provide a low-effects setting for Quest 2.

## Release gates
- Test cold load, refresh, lost connection, save/reload, all 4/5/T/L/square combos, combo interactions, every objective, prize duplication, XR enter/exit, controllers, and performance on Quest 2 and 3.
- Verify GitHub Pages live URL separately from repository content and ensure all referenced assets return HTTP 200.
- Build and test a signed APK; passing web-browser tests does not establish Meta Horizon Store readiness.
- Validate licenses and store policies before submission.

This is an implementation plan, not a claim that these new features are live.
