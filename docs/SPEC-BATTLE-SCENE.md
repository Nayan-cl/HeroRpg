# SPEC: Drawn battle scene

Status: approved by the user on 2026-12-24 (decision: "Build it in a pull request", after playing a test
battle and saying "This looks right"). Presentation only: **no combat rule, number, RNG call or save field
changes.** `[revised]` DESIGN §8 (was: icons and text only) and, for battles that have a scene, the
2026-07-12 choice to keep two windows side by side on phones.
Second scene approved the same day (decision: "Merge, then make the next scene"): the Kastengard hall and the
Custodian, from the user's own pictures.

**Reworked in v1.22.0** (user-directed 2026-12-26, with six example pictures: "create a battle screen more in line with
these examples. A more pixel art style for the characters. More dynamic sizes. And the battle screen and options as part
of the battle scene"; then the choice "Classic menu" from three playable mockups). Sections 1, 3 and 4 describe
the new screen; the first version is in this file's history.

## 1. What the player sees

A battle has a scene when BOTH the current area and the monster have scene art. Today that is every
hunting area, with all their monsters and bosses (champions
included, they share the monster id), and the Colosseum. Any other battle, or one whose picture fails to load,
shows the old panel.

The scene fills the window (`position: fixed`, over the page header and the tab bar). Everything else is a small
window over the picture, all in one look (`.bscene-panel`): dark blue, a double gold line, diamonds on the top corners.

| window | wide screen | upright screen |
|---|---|---|
| Enemy plate: name, level, ⓘ (description, element, weaknesses, resistances), HP, Energy, in the Colosseum the round and the crowd's patience | top right | top, full width |
| Messages: the whole log, opened at this round's last five lines, scrolls in place; a tap opens it in a large window, with the Simple graphics checkbox | top left | under the plate |
| Menu: Attack, Techniques, Items, Defend, the Limit Break when the class line has one, Escape | bottom left | bottom left |
| List of the open menu line: techniques (3 sets, name, Energy, ⓘ) or items (one row per item, with the amount carried, in the Colosseum the supplies left) | beside the menu | above the menu |
| Hero: name, level, HP, Energy, Fear, Fury, status effects (`docs/SPEC-STATUS-EFFECTS.md`), companion | bottom right | bottom right |
| Outcome: rewards, loot, Continue; the menu is gone | middle | middle |

- "Upright" is any window less wide than 1.05 times its height, the same limit in `css/theme.css` and `battlescene.js`.
- A phone held sideways (at most 480 px high) gets slim health windows: about a third narrower, with thinner bars.
- A sideways phone with its browser bars open leaves a strip of only about 1000 by 255 px. At 340 px high or less
  (`FLAT`) the menu has two columns, so the messages keep their room, the figures get larger pixels, and a giant's horns
  or wing tips may leave the picture. Test every layout change at 1003 by 255 (Nayan's phone).
- Full screen button: on a sideways phone, above the hero's window (beside it on a flat one), only where the browser supports it. It hides the
  browser's bars; the button or the phone's back gesture ends it, and it stays on between fights.
- Everyone stands low on the open ground, with a firm dark patch in whole art pixels under the feet, so no one seems to
  float (Nayan's playtest, 2026-12-26). On a wide screen the group has one fixed shape: companion and enemy stand a set
  number of art pixels from the hero, and the group stands midway between the menu and the hero's window.
- Upright the hero stands just above the menu, however many lines it has (`menuTop`), at most 80% down, and the others a set number
  of art pixels farther back (Nayan's playtest, 2027-01-01: the hero stood behind the menu and the figures floated in front of the
  hills). The backdrop goes up with them: its row at 80% of the height (`GROUND`, or `ground` of the area) is under the hero's feet,
  and the ground below it is drawn taller towards the viewer until it fills the screen. An area with its own `ground` (the Moon-Bridge, whose lower part is
  the side of the bridge) gets the same on a wide screen: the picture comes nearer until that row is under the feet. Numbers stay below the messages.
- The charge warning stands under the enemy plate, or beside it on a sideways phone without room there; upright it stands beside the menu, above the hero's window.
- Letters and windows grow with the shorter side of the window. Menu lines are at least 36 px high, techniques 42 px.
- The list stays open for the next round. After a technique it is away for about a second, so the blow can be seen.
  The menu itself never goes away (S1). Escape on the keyboard closes the list.
- An empty place in a technique set is not shown; "Techniques" is off while no set holds anything.
- **Charged attack** (`battle.charge`): the monster's eye glows, sparks gather, and a line at the bottom
  says "It gathers force. Defend now!".
- **Simple graphics:** no glow, dust or haze, fewer sparks. Remembered per
  browser in localStorage `herorpg_simple_graphics` (guarded; not part of the save).
- `prefers-reduced-motion: reduce`: no breathing, sway, dust, shake, lunge or flash; numbers still show.
- Tutorial tips find the commands by `data-tip` (`docs/SPEC-TUTORIAL.md`). `tech-menu` is the Techniques line: a tip about a
  technique points there while the list is closed. A tip stands beside or above the whole window, so no command is covered.

## 2. Rules

| # | Rule |
|---|---|
| S1 | The scene never delays play. Buttons are never locked for an animation. The engine and the bars, messages and menu update at once; the scene plays the new log lines afterwards. A new action while one is playing drops what is left and plays the newest round. |
| S2 | The scene only READS `Game.state.battle`. It must not call `Game.Battle._rng` or `Math.random` through it, write to the battle, or persist anything. Decorative motion uses fixed patterns. |
| S3 | Animations are derived from new `battle.log` lines (see §4). A line it doesn't recognise plays nothing. |
| S4 | Missing or failed pictures: the battle falls back to the old panel. A scene error must never break the battle screen (guard the calls). |
| S5 | Works from `file://`: only `drawImage` and compositing. Never `getImageData`, `toDataURL` or WebGL (the browser blocks them there). |
| S6 | An area's backdrop, the hero and the area's monsters load on any screen while the hero is in that area. Elsewhere nothing loads. The draw loop stops when the canvas is no longer on the page. |
| S7 | Text in the scene is never covered: damage numbers stay below the plate, and the windows lie over the figures, never over each other (except the outcome and the log). |
| S8 | One place builds scene picture paths (`Game.UI.sceneSrc(file)`), so `tools/build_artifact.js` can patch that one line, as for icons. |

## 3. Art rules

- Files in `assets/scenes/`: `<areaId>.webp` (about 1670 × 940, quality 82), `<monsterId>.png`,
  `hero_<race>_<gender>[_<classId>].png`, each figure with its second picture (`_hit` or `_cast`, below).
- **Few, large pixels.** Heroes are about 55 px tall with a large head (3 heads tall), about 32 colours a sheet, dark one-pixel
  outline, pale gold one-pixel rim. The backdrops stay finely painted; that contrast is the look.
- **Sizes tell a story.** Vermin 20 to 35 px, people 50 to 65, brutes and giants 70 to 100, companions about 30, bosses 129 to 231.
- One pixel grid: a figure pixel is a whole number of device pixels, the same number for every figure in the fight, no smoothing. The
  camera moves back (a smaller number) when a boss would not fit.
- Monsters face left, heroes and companions right.
- Made with Codex image generation, from the v1.20.0 figures, so every one stays recognisable: one sheet per class (4 heroes ×
  2 poses), four monsters × 2 poses per sheet, one picture per boss with both poses. The sheets come on an even grid of large
  squares; cutting is taking the middle of every square, so nothing is scaled or smoothed. Packed with `tools/pack_png.py`.
  Credit in `assets/CREDITS.md`.

## 4. Data: `js/data/battlescenes.js`

Presentation constants, all `[invented]`; the file's header explains each field. The data file is the only list of values.

- area: `file`, `light: [x, y]` and `centre: x` in backdrop pixels, `ground` (the row the hero stands
  on, as a share of the height; without it 0.8 upright and about 0.9 wide), `wet: true` (the floor shows a faint, rippling
  reflection of the figures; not with Simple graphics). Upright screens show the middle of the same picture.
- monster: `size`, `feet` (the x that stands on its place), `eye`, `hit: [x, y above the ground]`, `numUp`, `waist`, optional
  `float`, `boss: true` (stands on the giants' place), `eyeGlow: true` (the eyes always glow a little, and brightly for a charge),
  and `blow` for the second picture.
- heroes: per class, for each of `heroKeys`, one row for both pictures.
- Places on the screen (`PLACES`) and how much of the scene must fit (`ROOM`) are at the top of `js/ui/battlescene.js`.

Log lines and what they play (texts from `js/core/battle.js`): the hero's weapon hit, tech hit, critical and
double attack; the monster's attack, tech and charged blow; dodge, miss and block; healing and energy; the
charge announcement; win, loss, escape and monster escape.

## 5. Tests: `tests/test_battle_scene.js`

- Every scene area and monster id exists in the game data, every monster of a scene area has an entry, and every file
  named by the data exists (4 heroes included). PNG sizes match the data, feet, eyes and hands are inside the picture, and `boss` agrees with the game data.
- `Game.UI.BattleScene.sceneFor(battle, character)`: scene for a plains monster on the plains; none for the
  same monster elsewhere or an unlisted monster on the plains.
- The log-line parser is tested against lines produced by real battles (stubbed RNG), not hand-written copies.
- The battle screen renders under fakedom with and without a scene; the old layout is unchanged without one, and the menu has
  every command of the old layout. The lists open, replace each other, stay open and close.
- Playing the scene makes no `_rng` call and does not change the battle (compare JSON before and after).
- `tools/build_artifact.js` output contains the scene pictures as data URIs.

Every hunting area and every monster and boss in it is drawn (levels 1 to 100), and a test keeps it so. Towns have no
fights, so they have no scene.

## Colosseum, companions and towns

Part of "replace all current sprite work" (user-directed 2026-12-24). `[invented]` like the rest of this spec.

- **Colosseum:** every fight with `battle.arena` uses the `arena` backdrop, whatever town the hero stands in.
- **Companion:** `companions` in the data, facing right. It stands behind the hero, farther from the viewer, beside the menu. It steps forward for its own attack, is hit by blows aimed at it,
  and fades when it is destroyed. The fight never waits for its picture; without it nothing is played for those lines.
- **Towns:** `towns` in the data, a picture above the town's name on the town screen, 190 px high on a phone and 300
  px on a wide screen. It is left out while a facility is open, because the lists need the room.

## Class figures

User-directed 2026-12-24: own sprites for every base class and specialisation, for men, women and both races,
and a small detail for the Legendary classes on top of any class.

- The hero shows the highest Hero Tree class that has a picture (`heroFor` in `js/ui/battlescene.js`), else the
  classless hero. The weapon in the picture belongs to the class, not to the equipped item. `[invented]`
- Files: `hero_<race>_<gender>_<classId>.png`. Data: `heroes` in `js/data/battlescenes.js`. All stand on the middle of their
  feet, so weapons and cloaks may differ in length.
- A Legendary class adds one floating detail behind the shoulder (`legend_<classId>.png`, `legends` in the data): blue
  runes for the Runeblade, a broken seal for the Vaultbreaker, a crystal for the Heir of the Echo. `[invented]`

## The hero on the Status screen (v1.35.0) [invented]

User-directed 2026-12-29. The top panel shows the standing figure (`heroPicture`) with its Legendary detail (`legendPicture`),
so it is always the figure of the fights and new class art needs nothing extra. One art pixel is 2.5 CSS pixels on a wide
window, 2 up to 1000 and 1.5 up to 380; the text runs beside it. **On a computer the panel keeps the height it has without
the picture** (user-directed 2026-12-29). The figure is
mirrored, so it looks at the text (user-directed 2026-12-29); in battle it still faces right. A picture that fails goes away.
Code: `heroPortrait` in `js/ui/screen-status.js`.

## Attack and casting poses (v1.20.0) [invented]

Asked for by the user on 2026-12-26, casters first as a test, then everyone.

- Files: `<figure>_hit.png` for a blow (hero figures, monsters, companions) and `<hero figure>_cast.png` for the seven
  caster classes. Drawn at the size of the standing picture: the pose covers about as many pixels as the figure does
  standing. They load when a fight starts. Until one is there, the standing figure is used.
- Data in `js/data/battlescenes.js`: `casters` lists the classes with a casting pose. A hero's row ends with the middle of the feet, front
  hand x and front hand height of the second picture. A monster or companion has `blow`: left edge
  next to the standing picture, hand x, hand height, float.
- A blow shows the pose for 0.34 s. The lunge brings the front hand to the other's
  middle and the feet to the other's ground, and back. A boss that already reaches the hero only leans in. The monster is in front of
  the hero while it strikes; otherwise who stands lower on the screen is in front, and a boss is behind.
- A spell is any technique with an Anima grade that is not a weapon or body technique (`spellNamed`). The caster stays
  in place: light gathers in the front hand (0.3 s), the spell flies (0.22 s), then the hit. Shape and colours per
  grade are in `spells`. A miss flies past. Healing and buffs use the casting pose too.
- Heroes without a casting pose throw the spell from their standing figure. Monsters cast in their attack pose; their
  Earth techniques are slams and stay a blow.
- The Ranger shoots an arrow (`Arrow` in `spells`) and does not lunge.
- With reduced motion no pose, spell or arrow is shown, only the numbers.
