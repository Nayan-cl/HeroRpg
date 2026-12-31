# SPEC: Icons

`[revised]`, user-directed 2026-12-24: "I want to improve and replace all current sprite work". Replaces the
Dungeon Crawl tiles for every item, player technique and Relic. Presentation only: no rule, number or save change.

- One 48×48 PNG per id in `assets/icons/<id>.png`. All ranks of a technique share one picture.
- Monsters and companions: a portrait cut from the battle figure by `tools/cut_portraits.py`, 48 × 48 at the
  figure's own size: a small figure whole, a large one as head and shoulders. Run it again when a figure or its `eye` changes.
- Eidolons: the whole figure of `assets/scenes/<id>.png`, centred on 48 × 48 (`docs/SPEC-EIDOLONS.md` section 10).
- `Game.UI.icon(id, 48)` everywhere. Shown at exactly 48 px, so one drawn pixel is one CSS pixel.
- Style: one bold shape that fills the square, light from the top left, dark outline, at most 28 colours.
  Dark subjects get a light edge so they stay visible on dark rows.
- Weapons lie with the point at the top right. Armour is empty and seen from the front.
- Gear shows its level band:

| Required level | Look |
|---|---|
| 1 to 15 | worn iron, wood, plain leather |
| 16 to 24 | good steel with brass |
| 25 to 34 | sea-grey steel with blue-green inlay |
| 35 to 44 | dark bronze with amber light |
| 45 to 54 | green-grey steel, leaf engraving (Kuraan) |
| 55 to 64 | black iron, red cloth, bone (Majiku) |
| 65 to 74 | frosted steel, ice-blue light (Frosthold) |
| 75 to 84 | black stone, teal runes (Estari) |
| 85 to 94 | silver and gold, yellow storm light (Skyspire) |
| 95 and up | white and black metal, red moon |

- First Circle gear (`docs/SPEC-ARKAN-STORYLINE.md`) has its own look instead of the band: pale ring-carved steel, gold rings, pale blue runes.
- Crystals and Spheres: one colour per class (B blue, C green, D orange, E ice white, F teal, G yellow, H red).
  The grade shows in the number of points or rings.
- Gold, XP, AP and Anima Shards (user-directed, 2026-12-31): `currency_gold`, `currency_xp`, `currency_ap`, `currency_shard`.
  Drawn on a 24×24 grid and saved doubled (`tools/cut_icons.py --coarse`), because they stand beside a number at 12 to
  24 px. `Game.UI.amountText(text)` puts the right one before every amount in a text; `Game.UI.amountIcon(kind)` gives one
  alone. The word or the "g" always stays: the picture is silent for screen readers and new players don't know it yet.
  Relic Shards and Honor have none. The battle log and the browser's own confirm windows stay plain text.
- Status effects in battle (`status_*`, user-directed, 2026-12-31): drawn on the same 24×24 grid, shown at 20 to 32 px
  (`docs/SPEC-STATUS-EFFECTS.md`). A violet subject on magenta loses its colour in the cutter: turn the background green first.
- Making new ones: a generated sheet of 4 by 4 pictures on flat magenta (green for purple subjects), cut with
  `tools/cut_icons.py`. Credit in `assets/CREDITS.md`. `tests/test_icons.js` checks that every id has a file of
  the right size.
