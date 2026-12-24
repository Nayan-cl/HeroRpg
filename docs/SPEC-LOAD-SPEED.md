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
| First fight with a drawn scene | 2.5 s, 443 KB | unchanged |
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

## For new pictures

A backdrop (290 to 380 KB) is now the largest single download. As WebP at quality 82 the two existing ones are 212
and 137 KB. Starting that download when the hero enters the area would hide most of the wait.
