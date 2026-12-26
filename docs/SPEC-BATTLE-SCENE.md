# SPEC: Drawn battle scene

Status: approved by the user on 2026-12-24 (decision: "Build it in a pull request", after playing a test
battle and saying "This looks right"). Presentation only: **no combat rule, number, RNG call or save field
changes.** `[revised]` DESIGN §8 (was: icons and text only) and, for battles that have a scene, the
2026-07-12 choice to keep two windows side by side on phones.
Second scene approved the same day (decision: "Merge, then make the next scene"): the Kastengard hall and the
Custodian, from the user's own pictures.

## 1. What the player sees

A battle has a scene when BOTH the current area and the monster have scene art. Today that is every
hunting area, with all their monsters and bosses (champions
included, they share the monster id), and the Colosseum. Any other battle, or one whose picture fails to load,
shows the old panel.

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
| S6 | An area's backdrop, the hero and the area's monsters load on any screen while the hero is in that area. Elsewhere nothing loads. The draw loop stops when the canvas is no longer on the page. |
| S7 | Text in the scene is never covered: damage numbers stay below the plate, and the "Defend now!" line stays inside the scene. |
| S8 | One place builds scene picture paths (`Game.UI.sceneSrc(file)`), so `tools/build_artifact.js` can patch that one line, as for icons. |

## 3. Art rules

- Files in `assets/scenes/`: `<areaId>.webp` (about 1670 × 940, quality 82, made from the raw picture), `<monsterId>.png`, `hero_<race>_<gender>.png`.
- One pixel grid: figures are drawn at 1 sprite pixel = a whole number of device pixels, the same number for
  hero and monster, no smoothing. Hero about 150 px tall, monsters 55 to 170, bosses up to about 230.
- For a figure over 180 px tall the phone stage is at least 346px high
  (phones 700px or higher) and 520px on a wide screen, so a boss keeps the same pixel size as the plains.
- From 900px wide the plate is one strip along the top of the stage and the page header is hidden, as on phones. Monsters face left, the hero faces right, light from between them. A dark outline, blue shadows, a pale gold rim.
- Made with ChatGPT / Codex image generation from the user's own pictures, then cleaned with
  `tools/clean_sprite.py`, which also packs the file (`tools/pack_png.py`). Credit in `assets/CREDITS.md`.

## 4. Data: `js/data/battlescenes.js`

`Game.Data.battleScenes = { areas: {…}, monsters: {…}, heroes: {…} }`. Presentation constants, all `[invented]`.

- area: `file`, `light: [x, y]` and `centre: x` and `ground: y` in backdrop pixels.
  `plains_of_averast`: light [907, 154], centre 930, ground 690.
  `kastengard_ruins`: light [628, 138], centre 800, ground 775, `wet: true` (the floor shows a faint, rippling
  reflection of the figures; not with Simple graphics).
  `estari_ruins`: light [925, 118], centre 880, ground 725. `kuraan_border_woods`: [940, 40], 900, 695.
  `gares_riverbanks`: [909, 146], 930, 725. `saratus_plains`: [839, 112], 860, 745.
  `northern_foothills`: [715, 140], 800, 760. `isle_of_juneros`: [909, 151], 900, 745, `wet: true`.
- monster: `eye: [x, y]`, `hit: [x, y above the ground]`, `numUp`, `waist`, optional `float` (pixels above
  the ground), `mantle` (columns right of this sway like a cloak) and `over` (a tail may stick out this many
  columns past the right edge, so a long body does not cover the hero), all in sprite pixels. `eyeGlow: true`:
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
| estari_loose_rubble | 151 × 140 | 75, 40 | 70, 74 | 66 | 70 | |
| estari_construct_sentinel (eyeGlow) | 160 × 150 | 47, 39 | 60, 80 | 70 | 75 | |
| estari_clay_husk | 156 × 150 | 43, 35 | 60, 80 | 70 | 75 | |
| estari_anima_scavenger (eyeGlow) | 144 × 112 | 17, 53 | 50, 59 | 53 | 56 | |
| majiku_forest_scout | 155 × 132 | 34, 25 | 60, 70 | 62 | 66 | |
| majiku_war_shaman | 164 × 160 | 52, 43 | 70, 85 | 74 | 80 | |
| oruk_ravager | 187 × 165 | 67, 34 | 80, 87 | 77 | 82 | |
| majiku_beastmaster | 176 × 152 | 84, 23 | 80, 81 | 71 | 76 | |
| skyspire_wisp (eyeGlow) | 98 × 96 | 22, 44 | 45, 51 | 46 | 0 | 30 |
| kuraan_prowler | 177 × 82 | 18, 44 | 60, 43 | 40 | 41 | |
| kuraan_wind_spirit (eyeGlow) | 123 × 132 | 39, 27 | 60, 70 | 62 | 0 | 10 |
| saratus_wardframe (eyeGlow) | 142 × 140 | 60, 16 | 65, 74 | 66 | 70 | |
| gares_river_stalker | 160 × 80 | 34, 32 | 60, 42 | 39 | 40 | |
| gares_majiku_raider | 158 × 146 | 72, 21 | 85, 77 | 68 | 73 | |
| gares_anima_touched_heron (eyeGlow) | 183 × 165 | 44, 19 | 75, 87 | 77 | 82 | |
| gares_current_wraith (eyeGlow) | 148 × 128 | 45, 20 | 60, 68 | 60 | 0 | 16 |
| gares_bog_adder | 117 × 100 | 34, 17 | 55, 53 | 48 | 50 | |
| gares_shellback | 170 × 128 | 20, 55 | 60, 68 | 60 | 64 | |
| gares_torrent_naga (over 28) | 224 × 152 | 53, 22 | 85, 81 | 71 | 76 | |
| juneros_riptide_hunter | 146 × 150 | 28, 27 | 70, 80 | 70 | 75 | |
| foothills_frost_ram | 168 × 108 | 35, 73 | 60, 57 | 52 | 54 | |
| foothills_barrier_wolf | 161 × 86 | 17, 37 | 55, 46 | 42 | 43 | |
| foothills_stoneback_giant | 174 × 178 | 35, 43 | 80, 94 | 80 | 89 | |
| foothills_ridge_hound | 159 × 84 | 17, 16 | 55, 45 | 41 | 42 | |
| foothills_gale_harrier | 125 × 120 | 17, 76 | 50, 64 | 57 | 0 | 34 |
| juneros_tidewalker (eyeGlow) | 178 × 122 | 28, 46 | 65, 65 | 58 | 61 | |
| juneros_drowned_settler | 122 × 148 | 32, 18 | 55, 78 | 69 | 74 | |
| juneros_coral_warden | 128 × 162 | 54, 34 | 60, 86 | 75 | 81 | |
| juneros_reefstalker (over 24) | 219 × 100 | 24, 44 | 70, 53 | 48 | 50 | |
| estari_ruin_warden (over 10, eyeGlow) | 211 × 205 | 86, 22 | 100, 109 | 80 | 102 | |
| foothills_matriarch (over 56, eyeGlow) | 245 × 152 | 32, 57 | 75, 81 | 71 | 76 | |
| juneros_leviathan (over 95, eyeGlow) | 303 × 205 | 65, 41 | 86, 109 | 80 | 102 | |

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

Every hunting area and every monster and boss in it is drawn (levels 1 to 100), and a test keeps it so. Towns have no
fights, so they have no scene.

## Colosseum, companions and towns

Part of "replace all current sprite work" (user-directed 2026-12-24). `[invented]` like the rest of this spec.

- **Colosseum:** every fight with `battle.arena` uses the `arena` backdrop, whatever town the hero stands in.
- **Companion:** `companions` in the data, 56 to 86 px tall, facing right. It stands behind the hero's feet and a little nearer
  the viewer, so it never covers the monster. It steps forward for its own attack, is hit by blows aimed at it,
  and fades when it is destroyed. The fight never waits for its picture; without it nothing is played for those lines.
- **Towns:** `towns` in the data, a picture above the town's name on the town screen, 190 px high on a phone and 300
  px on a wide screen. It is left out while a facility is open, because the lists need the room.

## Class figures

User-directed 2026-12-24: own sprites for every base class and specialisation, for men, women and both races,
and a small detail for the Legendary classes on top of any class.

- The hero shows the highest Hero Tree class that has a picture (`heroFor` in `js/ui/battlescene.js`), else the
  classless hero. The weapon in the picture belongs to the class, not to the equipped item. `[invented]`
- Files: `hero_<race>_<gender>_<classId>.png`. Data: `heroClasses` in `js/data/battlescenes.js`, only the size and
  the x of the feet. The feet line up with the classless hero, so weapons and cloaks may differ in length.
- A Legendary class adds one floating detail behind the shoulder (`legend_<classId>.png`, `legends` in the data): blue
  runes for the Runeblade, a broken seal for the Vaultbreaker, a crystal for the Heir of the Echo. `[invented]`
- Made four at a time (one sheet per class) from a sheet of the four classless heroes, so face, hair and stance stay
  the same.

## Attack and casting poses (v1.20.0) [invented]

Asked for by the user on 2026-12-26, casters first as a test, then everyone.

- Files: `<figure>_hit.png` for a blow (hero figures, monsters, companions) and `<hero figure>_cast.png` for the seven
  caster classes. Drawn at the size of the standing picture: the pose covers about as many pixels as the figure does
  standing. They load when a fight starts. Until one is there, the standing figure is used.
- Data in `js/data/battlescenes.js`: `strikes` and `casts` per class, in `heroKeys` order: middle of the feet, front
  hand x, front hand height. `strikes.none` is the hero without a class. A monster or companion has `blow`: left edge
  next to the standing picture, hand x, hand height, float.
- A blow shows the pose for 0.34 s. The lunge brings the front hand to the other's middle (at most 90 art pixels);
  the widest bosses step back up to 30, so the hero stays in sight. The monster is in front of the hero while it strikes.
- A spell is any technique with an Anima grade that is not a weapon or body technique (`spellNamed`). The caster stays
  in place: light gathers in the front hand (0.3 s), the spell flies (0.22 s), then the hit. Shape and colours per
  grade are in `spells`. A miss flies past. Healing and buffs use the casting pose too.
- Heroes without a casting pose throw the spell from their standing figure. Monsters cast in their attack pose; their
  Earth techniques are slams and stay a blow.
- The Ranger shoots an arrow (`Arrow` in `spells`) and does not lunge.
- With reduced motion no pose, spell or arrow is shown, only the numbers.
