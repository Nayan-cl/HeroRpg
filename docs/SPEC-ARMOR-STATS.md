# SPEC: Secondary stats on armor, and twelve new uniques

**Status:** approved by Nayan on 2026-12-28 ("Everything"). Built as v1.25.0. No save change (stays 15).
Extends `docs/SPEC-SECONDARY-STATS.md` (its §6 left armor and new uniques for later). Everything here is `[invented]`,
except the final boss's damage, which is `[revised]` (§3). No Armor or Magic Armor value of an existing item changes.

## 1. Stats on armor

Every item with skill Light, Medium or Heavy Armor carries one stat in `bonuses`. The weight decides the stat:

| Slot | Light | Medium | Heavy |
|---|---|---|---|
| body | `spellPower` | `armorPen` | `block` |
| head | `critChance` | `accuracy` | `accuracy` |
| legs | `critChance` | `critDamage` | `critDamage` |
| feet | `luck` | `luck` | `luck` |

The amount follows `band = min(4, floor(levelReq / 20))`. A regular piece gives half of the weapon-family value of its own
band (`SPEC-SECONDARY-STATS.md` §2.8); Luck has its own ladder. `ap_` items and the cursed Circlet count as regular.

| Key | band 0 | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| `spellPower` | 1 | 2 | 3 | 4 | 5 |
| `critChance`, `accuracy` | 0.01 | 0.015 | 0.02 | 0.025 | 0.03 |
| `critDamage` | 0.05 | 0.075 | 0.10 | 0.125 | 0.15 |
| `armorPen` | 0.025 | 0.0375 | 0.05 | 0.0625 | 0.075 |
| `block` | 0.025 | 0.035 | 0.045 | 0.055 | 0.065 |
| `luck` | 1 | 2 | 3 | 4 | 5 |

**Unique armor gives double**, that is the full weapon value: `spellPower` 1 / 3 / 5 / 7 / 9, every other key twice the table.
Caps, the Fear rule and "Block needs a shield" are unchanged. Highest Luck in reach is now 30 (10 class, 10 shrine, 10 boots): +6% battle XP.

## 2. Twelve new uniques

Tag `unique`; never in a shop or recipe. The first stat is the slot's own at the unique value, the second is an extra.
On a regular monster the drop is appended; the Custodian's goes first (boss unique rule, `SPEC-OPEN-BALANCE-DECISIONS.md` B6).

| Id | Name | Skill, slot | levelReq | Base | bonuses | weight, statReqs, value | Drop |
|---|---|---|---|---|---|---|---|
| `medium_body_barrier_wolf_harness` | Barrier-Wolf Harness | Medium Armor, body | 14 | armor 17, magicArmor 5 | armorPen 0.05, critDamage 0.05 | 5, none, 400 | `foothills_barrier_wolf` 0.01 |
| `knife_remnants_whisper` | Remnant's Whisper | Knives, weapon | 28 | damage 68 | critChance 0.04, critDamage 0.075 | 3, dexterity 36, 1100 | `kastengard_society_remnant` 0.01 |
| `heavy_head_custodians_oculus` | The Custodian's Oculus | Heavy Armor, head | 32 | armor 22 | accuracy 0.03, critChance 0.015 | 10, strength 40, 1350 | `kastengard_custodian` 0.05, first |
| `medium_head_ironclad_visor` | Ironclad Visor | Medium Armor, head | 48 | armor 24 | accuracy 0.04, armorPen 0.05 | 5, none, 2500 | `majiku_ironclad_vanguard` 0.02 |
| `light_feet_ridgehawk_striders` | Ridgehawk Striders | Light Armor, feet | 52 | armor 24, magicArmor 5 | luck 6, critChance 0.02 | 2, none, 2600 | `highland_ridgehawk` 0.02 |
| `heavy_body_deep_vanguards_bulwark` | Deep Vanguard's Bulwark | Heavy Armor, body | 68 | armor 42, magicArmor 8 | block 0.11, critDamage 0.125 | 11, strength 71, 3800 | `ukai_deep_vanguard` 0.02 |
| `light_head_conduit_circlet` | Conduit Circlet | Light Armor, head | 72 | armor 34, magicArmor 12 | critChance 0.05, spellPower 4 | 2, none, 3700 | `estari_anima_conduit` 0.02 |
| `knife_renegades_last_word` | Renegade's Last Word | Knives, weapon | 85 | damage 170 | critChance 0.07, critDamage 0.15 | 3, dexterity 94, 4800 | `society_remnant_battlemage` 0.02 |
| `light_feet_arcanists_slippers` | Arcanist's Slippers | Light Armor, feet | 86 | armor 37, magicArmor 8 | luck 10, spellPower 5 | 2, none, 4300 | `society_arcanist_prime` 0.02 |
| `heavy_feet_bridgewarden_sabatons` | Bridgewarden Sabatons | Heavy Armor, feet | 90 | armor 41 | luck 10, block 0.065 | 10, strength 93, 4900 | `moonbridge_ward_sentinel` 0.02 |
| `medium_head_colossus_crown` | Colossus Crown | Medium Armor, head | 95 | armor 42 | accuracy 0.06, armorPen 0.075 | 5, none, 5000 | `sanctum_ward_colossus` 0.02 |
| `knife_exemplars_mercy` | Exemplar's Mercy | Knives, weapon | 96 | damage 188 | critChance 0.07, critDamage 0.15 | 3, dexterity 105, 5100 | `divine_race_exemplar` 0.02 |

Descriptions shown in game:

- Barrier-Wolf Harness: Hide from a wolf that grew up beside the barrier. A faint shimmer still runs along the seams when it is struck.
- Remnant's Whisper: The Society's last members spoke softly and carried this. The blade makes even less noise than they did.
- The Custodian's Oculus: The Custodian watched Kastengard's halls through this visor for centuries. It still picks out every weak point in a room.
- Ironclad Visor: A Majiku vanguard's visor, narrow enough to hide the eyes and wide enough to find yours.
- Ridgehawk Striders: Light boots bound with ridgehawk feathers. Loose stones seem to settle just before you step on them.
- Deep Vanguard's Bulwark: Plate hammered out in the Ukai undercaverns, shaped so that a blow slides toward the shield arm.
- Conduit Circlet: A ring of Estari stone that once steadied a conduit's current. Now it steadies the wearer's thoughts.
- Renegade's Last Word: A battlemage of the broken Society ended every argument with this knife. You had the final say.
- Arcanist's Slippers: Soft slippers sewn with silver thread. The Arcanist Prime never once hurried in them.
- Bridgewarden Sabatons: Boots of the sentinels that guard the Moon-Bridge. They have never taken a step back.
- Colossus Crown: Cut from the brow of a ward colossus. It is heavy, and it makes everyone else look smaller.
- Exemplar's Mercy: The divine race calls a quick end a kindness. This is how they offered it.

Icons: 48×48 in the style of `docs/SPEC-ICONS.md`, each in the look of its level band.

## 3. The final boss `[revised]`

Eidas Ascendant's damage multiplier goes from ×1.1 to ×1.155 (5% more: 399 → 419). User-approved exception to the
rule that shipped constants don't move: without it the armor stats take three class lines below the 45% finale floor.

## 4. Simulation

Real game code (v1.22.0) with seeded RNG and the prepared hero of `tests/boss_fixture.js`.

**Final boss,** HP spent per win by the cheapest build, 2,000 fights per build (floor 45%):

| Line | Before | Armor stats only | With ×1.155 |
|---|---|---|---|
| Assassin | 41.2 (accepted) | 39.6 | 46.1 |
| Conjurer | 45.9 | 43.7 | 45.2 |
| Ranger | 45.7 | 44.3 | 48.2 |
| Gambit | 46.7 | 45.4 | 53.8 |

- **Other ten bosses** (300 fights, every class option, three policies): at most 4.0 points cheaper, lowest 35.2% (Warriors at the L10 boss, 35.9 before).
  Only Gambit and Assassin at the L10 boss are under the 35% floor: 33.7% before (accepted), 33.4% now.
- **Wins:** at least 99% for every class option at every boss.
- **Regulars at level:** 3.74 rounds instead of 3.88. **Five levels up:** unchanged (mean 13.4% before and now).
- **Colosseum:** regular gear reaches 0 to 0.3 tiers further. Uniques in every slot they fit reach 0.1 to 1.0 tiers
  further than today's uniques. With uniques everywhere plus Heir of the Echo, five lines clear T8 more than half the
  time (Cleric, Seer, Magus, Warden, Paladin); Cleric, Magus and Seer already did. The 50% limit of
  `SPEC-ENDGAME-LOOP.md` §8.6 is defined without uniques.

### 4.1 Re-run on the finished code

On the v1.25.0 code (2026-12-28), which also holds v1.23.0 and v1.24.0: the boss grid above gives the same costs in every
cell, and the Ringkeeper (L55) costs 46.8 to 60.8%. Only the accepted L10 twinblade cells are under a floor.

**Trials** (12 lines, Conjurer with Earth, 100 runs per tier): mean tiers of reach each one costs, before and after.

| | Reach, no Trial | Blood | Wrath | Wards | Thirst | Haste | Want |
|---|---|---|---|---|---|---|---|
| v1.24.0 | 5.06 | 1.01 | 1.12 | 0.92 | 0.63 | 0.77 | 1.43 |
| v1.25.0 | 5.22 | 1.08 | 1.18 | 0.99 | 0.70 | 0.75 | 1.45 |

No Trial shifts by more than 0.07, so their Honor bonus stays. The levels differ a little from
`SPEC-ENDGAME-LOOP.md` §8.10 because this run uses one tool set per line instead of the best of three.
