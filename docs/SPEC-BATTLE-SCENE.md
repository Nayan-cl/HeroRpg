# SPEC: Drawn battle scene (Plains of Averast, Ruins of Kastengard)

Status: approved by the user on 2026-12-24 (decision: "Build it in a pull request", after playing a test
battle and saying "This looks right"). Presentation only: **no combat rule, number, RNG call or save field
changes.** `[revised]` DESIGN §8 (was: icons and text only) and, for battles that have a scene, the
2026-07-12 choice to keep two windows side by side on phones.
Second scene approved the same day (decision: "Merge, then make the next scene"): the Kastengard hall and the
Custodian, from the user's own pictures.

## 1. What the player sees

A battle has a scene when BOTH the current area and the monster have scene art. Today that is the Plains
of Averast and its five monsters (champions included, they share the monster id), and the Ruins
of Kastengard with its four monsters and the Custodian. Every other battle,
including a camp ambush elsewhere, looks exactly as before.

- **Scene:** full width at the top of the battle screen. Hero on the left, monster on the right, on a
  painted backdrop, with a light glow, drifting dust, ground shadows and a small breathing movement.
- **Plate** over the top of the scene: monster name, level (with the existing BOSS / CHAMPION text), an ⓘ
  that opens the monster's description and element, HP bar, Energy bar.
- **Hero figure** by race and gender (4 pictures). Unknown values fall back to Human Male.
- **Under the scene on a phone (≤ 640px):** the player's HP and Energy bars, then outcome panel or battle
  log, then the action buttons in two columns, techs, Limit Break. The page header bars and the
  "Battle — …" title are hidden during a scene, because the scene already shows them; the XP bar is left
  out of the vitality panel on phones. On desktop the two columns stay under the scene.
- **Charged attack** (`battle.charge`): the monster's eye glows, sparks gather, and a line in the scene
  says "It gathers force. Defend now!".
- **Simple graphics** checkbox under the actions: no glow, dust or haze, fewer sparks. Remembered per
  browser in localStorage `herorpg_simple_graphics` (guarded; not part of the save).
- `prefers-reduced-motion: reduce`: no breathing, sway, dust, shake, lunge or flash; numbers still show.

## 2. Rules

| # | Rule |
|---|---|
| S1 | The scene never delays play. Buttons are never locked for an animation. The engine and the page's bars, log and buttons update at once, as today; the scene plays the new log lines afterwards. A new action while one is playing drops what is left and plays the newest round. |
| S2 | The scene only READS `Game.state.battle`. It must not call `Game.Battle._rng` or `Math.random` through it, write to the battle, or persist anything. Decorative motion uses fixed patterns. |
| S3 | Animations are derived from new `battle.log` lines (see §4). A line it doesn't recognise plays nothing. |
| S4 | Missing or failed pictures: the battle falls back to the old panel. A scene error must never break the battle screen (guard the calls). |
| S5 | Works from `file://`: only `drawImage` and compositing. Never `getImageData`, `toDataURL` or WebGL (the browser blocks them there). |
| S6 | Pictures load when a scene battle starts, not at page load. The draw loop stops when the canvas is no longer on the page. |
| S7 | Text in the scene is never covered: damage numbers stay below the plate, and the "Defend now!" line stays inside the scene. |
| S8 | One place builds scene picture paths (`Game.UI.sceneSrc(file)`), so `tools/build_artifact.js` can patch that one line, as for icons. |

## 3. Art rules

- Files in `assets/scenes/`: `<areaId>.jpg` (about 1670 × 940), `<monsterId>.png`, `hero_<race>_<gender>.png`.
- One pixel grid: figures are drawn at 1 sprite pixel = a whole number of device pixels, the same number for
  hero and monster, no smoothing. Hero about 150 px tall, monsters 55 to 170, bosses up to about 230.
- For a figure over 180 px tall the phone stage is at least 346px high
  (phones 700px or higher), so a boss keeps the same pixel size as the plains. Monsters face left, the hero faces right, light from between them. A dark outline, blue shadows, a pale gold rim.
- Made with ChatGPT / Codex image generation from the user's own pictures, then cleaned with
  `tools/clean_sprite.py`. Credit in `assets/CREDITS.md`.

## 4. Data: `js/data/battlescenes.js`

`Game.Data.battleScenes = { areas: {…}, monsters: {…}, heroes: {…} }`. Presentation constants, all `[invented]`.

- area: `file`, `light: [x, y]` and `centre: x` and `ground: y` in backdrop pixels.
  `plains_of_averast`: light [907, 154], centre 930, ground 690.
  `kastengard_ruins`: light [628, 138], centre 800, ground 775, `wet: true` (the floor shows a faint, rippling
  reflection of the figures; not with Simple graphics).
- monster: `eye: [x, y]`, `hit: [x, y above the ground]`, `numUp`, `waist`, optional `float` (pixels above
  the ground) and `mantle` (columns right of this sway like a cloak), all in sprite pixels. `eyeGlow: true`:
  the eyes always glow a little, and brightly for a charge.

| monster | size | eye | hit | numUp | waist | float |
|---|---|---|---|---|---|---|
| plains_field_rat | 122 × 68 | 18, 41 | 42, 34 | 36 | 44 | |
| plains_wild_boar | 166 × 97 | 27, 53 | 54, 54 | 54 | 60 | |
| plains_cutpurse_vole | 112 × 58 | 20, 33 | 40, 30 | 34 | 38 | |
| plains_windrunner_kestrel | 150 × 111 | 11, 72 | 55, 50 | 66 | 0 | 38 |
| plains_vermin_swarm | 166 × 93 | 14, 63 | 60, 45 | 52 | 58 | |
| kastengard_custodian (mantle 112, eyeGlow) | 169 × 227 | 61, 32 | 62, 125 | 80 | 118 | |
| kastengard_wardframe (eyeGlow) | 124 × 178 | 57, 33 | 58, 110 | 74 | 88 | |
| kastengard_anima_wraith (eyeGlow) | 134 × 146 | 53, 27 | 60, 82 | 66 | 0 | 14 |
| kastengard_society_remnant | 115 × 147 | 30, 18 | 55, 85 | 64 | 74 | |
| kastengard_earthbound_sentinel | 148 × 146 | 54, 28 | 60, 80 | 68 | 72 | |

Log lines and what they play (texts from `js/core/battle.js`): the hero's weapon hit, tech hit, critical and
double attack; the monster's attack, tech and charged blow; dodge, miss and block; healing and energy; the
charge announcement; win, loss, escape and monster escape.

## 5. Tests: `tests/test_battle_scene.js`

- Every scene area and monster id exists in the game data, every monster of a scene area has an entry, and every file
  named by the data exists (4 heroes included). PNG sizes match the table.
- `Game.UI.BattleScene.sceneFor(battle, character)`: scene for a plains monster on the plains; none for the
  same monster elsewhere or an unlisted monster on the plains.
- The log-line parser is tested against lines produced by real battles (stubbed RNG), not hand-written copies.
- The battle screen renders under fakedom with and without a scene; the old layout is unchanged without one.
- Playing the scene makes no `_rng` call and does not change the battle (compare JSON before and after).
- `tools/build_artifact.js` output contains the scene pictures as data URIs.
