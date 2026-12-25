# SPEC: Load speed

User-directed 2026-12-24: optimize the application without hindering the art redesign. No rule, number, look or
save change.

## Measured first

Chromium with a phone screen, CPU slowed 4×, 1.6 Mbit/s with 150 ms delay, HTTP/2 and gzip as on GitHub Pages.
The hero is level 90 with 110 different items and every Academy technique. Screen times are medians of 7 redraws.

| What | Before | After |
|---|---|---|
| First visit, until the game is usable | 2.5 s, 395 KB | 1.6 s, 197 KB |
| Inventory, until all pictures are in | 3.3 s, 110 requests | 0.6 s, 15 requests |
| Shop (Eldor) | 3.4 s, 113 requests | 0.9 s, 24 requests |
| Techs | 5.2 s, 180 requests | 1.3 s, 35 requests |
| First fight with a drawn scene | 2.5 s, 443 KB | see "Battle pictures" |
| Redrawing a screen | at most 63 ms | same |
| One attack in battle | 10 to 16 ms | same |

The game's own work is fast enough, so the engine and the screens were left as they are.

## Changes

- `tools/build_site.js` makes the published version: the same files, with comments and spacing removed from
  scripts and styles by a fixed version of esbuild. Names and structure stay, so browser errors still name the real
  function. Only `pages.yml` uses it. The repository, `file://` play, `tools/deploy.sh` and the single-file build
  need no build step and no npm.
- `--check` runs the suites on the compacted scripts, on every pull request. `test_battle_scene.js` and
  `test_reload.js` are left out because they check comments and exact source lines.
- `Game.UI.icon` fetches a picture only when it comes near the screen. A picture that has loaded before is
  requested normally, so redrawing a screen doesn't make it blink.

## Battle pictures

Measured after PR 18, which made the backdrops WebP and fetched them on the Explore screen. Same phone profile, in the
Plains of Averast; drawing at 1236 × 1153 pixels in software, so only the ratio says something about a real phone.

| What | Before | After |
|---|---|---|
| Hunting straight after opening the game, until the scene shows | 1.6 s | 0.05 s |
| All icons and battle figures | 3.1 MB | 0.9 MB |
| Drawing one frame, Plains / Kastengard | 10.5 / 11.8 ms | 6.3 / 7.3 ms |

- `tools/pack_png.py` stores a picture as one byte per pixel plus a colour list. It checks that every visible pixel is
  the same. `clean_sprite.py` and `cut_icons.py` save through it, so new pictures are small from the start.
- Every screen in a hunting area fetches the backdrop, the hero and the area's monsters (`Game.UI.BattleScene.preload`,
  called in `navigate`), because every screen offers Hunt there.
- The backdrop is resized to the stage once per stage size, not on every frame.
- Frames less than 10 ms apart are skipped (`MIN_FRAME_MS`): a 120 Hz phone draws 60 frames a second.
