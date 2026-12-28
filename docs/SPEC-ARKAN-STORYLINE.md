# SPEC: The Arkan storyline (F6)

**Status:** APPROVED by the user 2026-12-28 (decision card, "Medium, as designed"), built and simulated the same day.
Player-facing design: the Claude Doc "The Arkan storyline: design for approval".
**Relationship to authority:** builds out option B3 of `docs/SPEC-ARKAN-DIFFERENTIATION.md`; extends DESIGN.md §7 (quests)
and §2 (lore). No archived rule is overridden. **No save change** (save version stays 14).

## 1. What changes

Before: six Arkan quests (L1 to L12), then the same game as a Human; Kuraan is retaken "under Crown patrol" and nobody
notices that an Arkan hero is coming home. Added: ten Arkan quests (L15 to L60), one Human quest, the hunting area First Circle
(L51, lair L55), three monsters, one optional boss, five choice weapons, one boss unique, two quest items, one Journal chapter.

Lore anchors `[archived]`: the Arkan lost the Forests of Kuraan to the Majiku and built Saratus, "a grand circular city"
(`reference/manual/Arkan.md`); they call themselves "a divine race", and the four peoples were once a brotherhood
(`reference/manual/Prelude.md`); Eidas kept Anima in secret and left to found "a divine race"
(`reference/manual/Chapter_I.md`). Everything else on this page is `[invented]`: the First Circle, the well, the bargain, Tomoe Arashi.

It answers questions the remake had left open: why the Majiku came south (the well poisoned their rivers), what the rituals of
`wraiths_of_the_deepwood` were meant to bind (the same well), and why the Arkan and Eidas share the words "divine race" (it was his price).

## 2. Design

### 2.1 Quests (`js/data/quests.js`) [invented]

| id | L | giver | needs | steps | reward |
|---|---|---|---|---|---|
| arkan_borrowed_stone | 15 | Kaida, Saratus | arkan_beastmaster_watch | 3 Stoneback Giants | 200 g, 260 xp, supply |
| arkan_names_struck_out | 21 | Meilin, Saratus | previous | 4 Drowned Settlers | 280, 360, supply |
| arkan_societys_debt | 28 | Kaida, Kastengard camp | previous | 4 Society Remnants | 380, 500, supply |
| arkan_what_the_archivist_kept | 35 | Kaida, Kastengard camp | previous | 3 Forsaken Archivists | 480, 680, supply |
| arkan_facing_inward | 44 | Meilin, Kuraan camp | previous | 4 Anima-Scarred Revenants | 650, 1000, supply |
| arkan_binding_songs | 47 | Kaida, Kuraan camp | previous | 4 Deepwood Witches | 700, 1100, supply |
| arkan_first_circle | 51 | Meilin, Kuraan camp | previous + the_warlords_end | visit First Circle, 4 Circle Wardens | 900, 1500, supply |
| arkan_well_below | 53 | Kaida, Kuraan camp | previous | 3 Circle Keystones | 950, 1500, supply |
| arkan_ringkeeper | 55 | Meilin, Kuraan camp | previous | the Ringkeeper | 2000, 2850, 4 TP, weapon choice |
| arkan_long_road_home | 60 | Meilin, Kuraan camp | previous + the_chieftains_reckoning | carry the oath to First Circle and Saratus | 1200, 1900, supply |
| what_the_wood_was_hiding (Human) | 55 | Serath, Kuraan camp | the_warlords_end | the Ringkeeper | same as arkan_ringkeeper |

**Fairness rule:** Arkan-only quests pay no Training Points and no gear. The two Ringkeeper quests pay exactly the same.
`tests/test_arkan_story.js` holds both.

`reclaim_the_fringe` and `the_warlords_end` have their own text for an Arkan hero.

### 2.2 Quest rules (`js/core/quests.js`) [invented]

- `requiresQuest` may be a list; every quest in it must be completed (`prerequisitesOf`).
- A chained quest of another race is not listed at all.
- `rewards.itemChoice`: the hero takes exactly one of the listed items at turn-in, as `classChoice` does for classes.
- `byRace: { Arkan: { intro, completionText } }`: other text for that race (`textFor`).
- A quest material that only another race's quest needs does not drop for this hero (`materialStillUseful`).
- A story chapter with `requiresQuest` is listed in the Journal only after that quest.

### 2.3 Monsters and place [invented]

Formulas as in CLAUDE.md; gold and shard chance follow the Band B trend.

| id | L | behavior | armor / magic armor | element | weak to |
|---|---|---|---|---|---|
| first_circle_warden | 51 | telegraph | 56 / 14 | none | spells |
| hollow_runecutter | 53 | caster, curse 0.3 | 40 / 68 | Dark | Light, weapons |
| wellroot_creeper | 54 | enrage | 42 / 10 | Earth | Fire, spells |
| first_circle_ringkeeper (boss) | 55 | relentless; at half health Armor +16 | 49 / 47 | Light | Dark |

The Ringkeeper uses the boss formulas with the ×1.25 HP / ×1.3 damage multipliers of `docs/SPEC-BOSS-COST-RETUNE.md`: 1675 HP, 268
damage. He is **optional**: no main quest needs him. `tests/boss_fixture.js` therefore leaves him and his hunting ground out of the
shard budget, so the Ridge-Chieftain's grid is unchanged.

### 2.4 Items [invented]

Five weapons (`*_first_circle_*`, level 55, attribute 66): 112 damage (rod 57), Magic Armor 5, one signature stat. That is
between the level 55 shop weapons (101 / 51) and the level 55 to 58 uniques (125 / 63). Tagged `unique`, so they are kept on death and a
sale is confirmed; a unique now comes from a monster drop or a choice reward, never from a shop or recipe.
`shield_ringkeepers_oath` (29 / 12, block 0.11) is the Ringkeeper's unique at 5%, first in his table.

### 2.5 Journal

Chapter `the_road_home`, after `arkan_long_road_home`.

## 3. Sim gate (2026-12-28, 300 trials a cell, real code, seeded from 7000)

- **Ringkeeper at 55**, prepared fixture, all 12 lineages × class options, best of `basic`, `techs` and `kit`: every option wins 100%
  (floor 85%). Cheapest option per lineage, HP spent per win: SK 54, Bers 54, Pal 52, Ward 52, Magus 63, Conj 63, Cleric 58, Seer 58,
  Gambit 51, Assn 51, Ranger 60, Drag 61 (floor 35%). At most 0.9 of 12 consumables used (limit 50%).
- **Regulars at level:** 100% wins in every cell, 13 to 32% HP spent, the same as the neighbours on the Border Steppe.
- **Five levels down:** Ringkeeper 0% everywhere. Wardens and Runecutters 0 to 12% for melee; Wardens 21 to 35% and the Creeper
  32 to 50% for casters, 10 to 23% for melee. Their level neighbours give the same or more (Steppe Lancer 21 to 51%, Ridgehawk 31 to 56%), so
  the accepted limit past level 33 (DESIGN §4) is not widened.
- **Reward weapons against the shop weapon:** Ridge-Chieftain at 60 still costs 43 to 48% (was 46 to 50). Five levels down: at most +6
  points (Paladin against the Frost-Exile, 4 to 10%).
- **Shard budget of the older bosses:** identical to before (5 8 9 13 18 38 57 77 91 93 93).

## 4. Pictures

`docs/SPEC-BATTLE-SCENE.md` and `docs/SPEC-ICONS.md` as they stand: few, large pixels, two poses per fighter, a giant boss, a painted
backdrop. First Circle gear has its own look instead of the level band: pale ring-carved steel, gold rings, pale blue runes.

## 5. Out of scope

The rebuilt First Circle as a town with its own shop and Academy (the "Large" size) can follow later without redoing anything here.
