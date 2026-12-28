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

## Second round (v1.31.0, user-directed 2026-12-28)

No rule, number, art or save change. Measured with the same phone profile (three runs, medians). A return visit is one
after the 10 minutes that GitHub Pages lets a browser keep files. Battle work is the time per second spent drawing in software,
so only the ratio says something about a real phone.

| What | v1.30.0 | v1.31.0 |
|---|---|---|
| First visit, until the game is usable | 1.9 s, 284 KB, 48 requests | 1.6 s, 249 KB, 3 requests |
| Return visit | 0.7 s, 48 requests | 0.3 s, 1 request |
| Battle work per second, phone: Plains of Averast / Kastengard boss / rain | 633 / 749 / 702 ms | 250 / 320 / 346 ms |
| Battle work per second, laptop | 266 ms | 104 ms |

The return visit of v1.31.0 was measured with a server that answers after 150 ms, because browser throttling skips a service worker.

### S1. Lighter battles (`js/ui/battlescene.js`)

- Backdrop, lamp glow and fog are composed on a canvas of their own (`made.mix`, as large as `made.back`) 15 times a second
  (`MIX_MS` 66); each frame draws that one canvas. The glow and the fog move less than a pixel between two compositions.
  Simple graphics has neither, so it draws `made.back` directly. The dust is drawn on every frame, over the fog.
- While nothing plays, frames less than 30 ms apart are skipped (`IDLE_FRAME_MS`): 30 frames a second. A frame rate of 60
  returns as soon as anything is scheduled, moves, flashes, shakes, guards or gathers force, and always in falling rain or a storm.
  Everything else on an idle scene moves in whole art pixels, slower than 30 steps a second.

### S2. One script per page (`tools/build_site.js`, published version only)

- The external scripts of each page become one file, in the same order: `js/page-index.js`, `js/page-wiki.js`,
  `js/page-changelog.js`. The build stops when another tag stands between two external scripts, because the order could change.
- The game only needs the newest Version Log entry (footer), so its file holds that one alone.
- HTML comments, and the comments and spacing in inline scripts, are removed.
- `?v=` on scripts and styles becomes the first 10 characters of the file's SHA-256, so a file that did not change stays in the
  cache over a release. The repository keeps `?v=<version>` for `tools/deploy.sh`.
- The separate script files stay in the published folder: a browser may still hold a page of the version before for 10 minutes.

### S3. Kept on the device (`tools/sw.template.js` -> `sw.js`, published version only)

A service worker keeps what has been loaded. It exists only in the published version; `file://`, the single-file build and the
Strato copy have none.

- **Pages** always ask the server first (`cache: 'no-cache'`), so a new version shows on the first opening after a publish.
  Without an answer within 2.5 seconds (`PAGE_WAIT_MS` [invented]), or without a connection, the kept page is shown.
- **Scripts and styles** with a `?v=` come from the device when they are there: the content decides the address.
- **Pictures** come from the device when they are there. `sw.js` lists every picture with a hash of its content, so after a
  release only changed pictures are fetched again.
- The page carries the build number (`<meta name="build">`). When a page has another number than the running `sw.js`, pictures
  come from the server until the new `sw.js` has taken over: new code never meets an old picture.
- A new `sw.js` takes over at once, then removes everything from the cache that its version does not use.
- A page is only kept by the worker of its own build, after its script and style. So a kept page always has its files, also when
  the connection drops halfway through an update. The Version Log and the wiki are kept again at the next visit after a release.
- Only pictures the player has come across are kept; nothing is fetched ahead except the page, its script and its style.
- Only answers with status 200 are kept. Every failure of the cache itself falls back to the network. Saves (`localStorage`) are not touched.
- **Switching it off:** publish a `sw.js` that deletes the cache `herorpg` and calls `self.registration.unregister()`.
  Only removing the file is not enough, because browsers then keep the old one for a while.
