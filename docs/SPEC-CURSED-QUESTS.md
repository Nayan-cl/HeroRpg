# SPEC: Cursed items and their quests

**Status:** design approved by the user on 2026-12-28 ("Build as designed"). Version v1.32.0, save 18.
The curse itself (can't be taken off; a Spirit Shrine removes it for a fee that follows the item's value) is `[archived]`
(`reference/manual/Cursed.md`). The quests, the purified versions, the HP downside, the numbers and the items are `[invented]`.
"Curse" is also a battle status and a Conjuration technique: player text here says "cursed item" and "the item's curse".

## 1. Rules

- Putting on a cursed item starts its quest. It sits in the Journal, uses none of the `MAX_ACTIVE_QUESTS` places and can't be
  cancelled. The screen asks for confirmation before the item goes on.
- **Downside:** while worn, each cursed item lowers maximum HP: `CURSE_HP_WEAPON` 0.10 for the weapon slot, `CURSE_HP_ARMOR`
  0.05 for every other slot. They add up. `Game.Character.recalcDerived` applies it last: `round(max × (1 - sum))`.
- Steps are `kill` and `touch`, shaped like quest steps. They count only while the item is worn. A step with `after: true`
  counts only once every step before it is done. Kills in the Colosseum don't count.
- When all steps are done, "Break the curse" at any Spirit Shrine turns the worn item into its purified version in the same slot. Free, no gold or XP.
- **Taking it off early** (Shrine): fee = `ceil(value × CURSE_FEE_RATE)`, rate 0.5; the item goes to the bag, still cursed. Progress stays.
- **Later copies:** once the quest is done, the Shrine purifies a worn or carried copy for that same fee. A later copy starts no quest but has the downside.
- The quest shows in the Journal from the first time the item is worn, as long as a copy is worn, in the bag or in the Vault (not worn: with "Put the item on to go on").
  Without a copy it is hidden; the progress is kept.
- A purified item is an ordinary unique. It can't be cursed again.

## 2. Items

Purified = the strength of a unique of that level. Cursed = about 15% more. All fourteen carry `unique`; the cursed ones also `cursed`.

| Id | Name | Skill, slot, levelReq | Base | bonuses | weight, statReqs, value |
|---|---|---|---|---|---|
| `polearm_drowned_raiders_pike` | Drowned Raider's Pike | Polearms, weapon, 11 | damage 36 | armorPen 0.06 | 8, strength 18, 340 |
| `polearm_riverwake_pike` | Riverwake Pike | same | damage 31 | armorPen 0.05 | same |
| `ring_of_the_hollow_king` (existing) | Circlet of the Hollow King | Light Armor, head, **15** (was 1) | armor 21, magicArmor 7 (was 18, 0) | critChance 0.03 (was 0.01) | 1, none, **420** (was 1) |
| `light_head_quiet_king_circlet` | Circlet of the Quiet King | same | armor 18, magicArmor 6 | critChance 0.02 | same |
| `hth_matriarchs_fang_wraps` (existing) | Matriarch's Fang-Wraps | Hand to Hand, weapon, 18 | damage 55, magicArmor 6 (was 48, 5) | critDamage 0.18 (was 0.15) | 3, strength 28, **620** (was 8) |
| `hth_pack_mothers_wraps` | Pack-Mother's Wraps | same | damage 48, magicArmor 5 | critDamage 0.15 | same |
| `medium_legs_runebound_greaves` | Runebound Greaves | Medium Armor, legs, 34 | armor 27 | critDamage 0.18, armorPen 0.05 | 5, none, 1450 |
| `medium_legs_runeward_greaves` | Runeward Greaves | same | armor 23 | critDamage 0.15, armorPen 0.0375 | same |
| `light_legs_fallen_riders_leggings` | Fallen Rider's Leggings | Light Armor, legs, 53 | armor 32, magicArmor 11 | critChance 0.05, spellPower 4 | 2, none, 2650 |
| `light_legs_homeward_leggings` | Homeward Leggings | same | armor 28, magicArmor 9 | critChance 0.04, spellPower 3 | same |
| `shield_broken_seal` | The Broken Seal | Shields, offhand, 74 | armor 41, magicArmor 16 | block 0.15 | 8, strength 87, 3950 |
| `shield_mended_seal` | The Mended Seal | same | armor 36, magicArmor 14 | block 0.13 | same |
| `hth_ravagers_hunger` | Ravager's Hunger | Hand to Hand, weapon, 88 | damage 207, armor 7 | critDamage 0.40 | 4, strength 97, 4450 |
| `hth_ravagers_rest` | Ravager's Rest | same | damage 180, armor 6 | critDamage 0.35 | same |

A worn item is never re-checked, so a hero under level 15 who wears the Circlet keeps it on.

Descriptions (the existing two keep theirs):

- Drowned Raider's Pike: A Majiku boarding pike, black with river water that never dries. Hold it still and it leans toward the current.
- Riverwake Pike: The same pike, dry at last. The blue ribbon on the shaft is the kind a crew ties on for the way home.
- Circlet of the Quiet King: The iron has lightened to a soft gold and the crown inside the band has worn away. It sits lightly now, like something that has been forgiven.
- Pack-Mother's Wraps: The fangs lie flat and the fur has gone pale. Wolves look at your hands first, and then they look away.
- Runebound Greaves: Leg armor written over with a ward that nobody finished. When you stop paying attention, your feet turn back toward the vault.
- Runeward Greaves: The last rune is in place and the ward glows a steady blue. Your feet go where you tell them.
- Fallen Rider's Leggings: Riding leggings from a patrol that never reported back. They stay cold, and they know the road better than you do.
- Homeward Leggings: Mended, brushed and warm. Whoever wore them first has gone off duty.
- The Broken Seal: A slab of a door that the Estari meant to stay shut, with straps bolted on by someone in a hurry. Something breathes through the crack.
- The Mended Seal: Gold runs through the crack where the dark used to leak out. It is a door again, and it is closed.
- Ravager's Hunger: Claws of raw Anima with a mouth in each palm. They are always warm, and never full.
- Ravager's Rest: The mouths have closed and the claws are cool and silver. They look almost peaceful until you use them.

## 3. Drops

Each is appended to the regular monster's own list (before the essence that a loop adds last), chance 0.015. The Circlet and the Wraps keep theirs.

`gares_current_wraith`: pike · `vault_runic_horror`: greaves · `anima_scarred_highlander`: leggings · `anima_scarred_excavator`: seal · `anima_horror_ravager`: hunger.

## 4. Quests

One entry per cursed item in `js/data/curses.js`: `{ itemId, pureId, name, intro, steps, completionText }`.

| Item | Name | Steps, in order (`→` = `after: true`) |
|---|---|---|
| pike | The Raid That Never Ended | kill 5 `gares_current_wraith` → touch: `kuraan_border_woods` "Raiders' Landing" |
| Circlet | A Crown Without a House | kill 5 `foothills_ridge_hound` → touch: `northern_foothills` "Kneeling Stone of the Guard", `estari_ruins` "Kneeling Stone of the Mason", `plains_of_averast` "Kneeling Stone of the Cupbearer" |
| Wraps | The Pack Without a Mother | kill 6 `foothills_barrier_wolf` → kill 1 `foothills_matriarch` |
| greaves | The Unfinished Ward | kill 6 `vault_runic_horror`; kill 3 `vault_forsaken_archivist` |
| leggings | The Last Patrol | kill 6 `anima_scarred_highlander`; kill 4 `majiku_steppe_lancer` → touch: `majiku_border_steppe` "Northern Patrol Marker", `kuraan_fringe_woods` "Southern Patrol Marker" |
| seal | What the Seal Held Back | kill 6 `anima_scarred_excavator`; kill 4 `estari_sublevel_warden` → touch: `estari_ruins` "Old Estari Door" |
| hunger | Nothing Left to Eat | kill 8 `anima_horror_ravager` → kill 1 `society_anima_horror` |

Texts (intro / completion):

- **The Raid That Never Ended.** "The man who carried this pike drowned on a river raid, and nobody ever told him it was over. At night you hear oars, and an order to attack. His crew still haunts the Gares, waiting for the same order. Put them to rest, then carry the pike to the landing in the Kuraan Border Woods where they set out." / "The oars go quiet. Somewhere upriver a crew ships its paddles and walks home, and the water runs out of the wood at last."
- **A Crown Without a House.** "The circlet closes on your brow, and three voices ask when the king is coming back. He told his guard, his mason and his cupbearer to wait for him on their knees, and then he never returned. They have waited so long that they turned to stone. Drive off the hounds that sleep on their hill, then find each of them and tell them they may stand up." / "Three stones crack in three places, and three people nobody remembers get to their feet. The voices thank you, one after the other. Then it is quiet."
- **The Pack Without a Mother.** "The wraps tighten the moment they smell a wolf. The pack knows that scent, and it is on your hands now. Some of them will want to follow you and others will want your throat. Settle it with the wolves first, and then with the one whose teeth you are wearing." / "The pack lowers its head and goes back up the mountain without you. The fangs loosen, one knuckle at a time."
- **The Unfinished Ward.** "Somebody was writing a ward on these greaves and never reached the last line. An open ward pulls toward the place where it was begun, and so do your legs. Break up the runes that escaped in the Deep Vaults, and take the last line from the Archivists. They filed it, of course." / "You speak the last line and the runes close, neat as a ledger. For the first time in three hundred years the greaves stand still."
- **The Last Patrol.** "The rider who wore these was left for dead halfway through a patrol. The leggings remember the route and mean to finish it. Release the riders who fell with him, stop the lancers who rode on without looking back, and then touch both markers so that the patrol can be signed off." / "You touch the last marker and a cold weight swings down from a saddle that isn't there. The patrol has reported in. All present."
- **What the Seal Held Back.** "This is not a shield. It is a piece of a door, and somebody broke it out from the wrong side. Whatever the door was holding back now leaks through the crack and into your arm. Stop the excavators who are still digging and the wardens who can no longer tell friend from thief, then hold the slab against the old door in the Estari Ruins, where its other half still stands." / "The two halves meet, and for a moment you hear something on the other side stop breathing. When you lift the slab away the crack is full of gold."
- **Nothing Left to Eat.** "The claws are hungry, and they have started looking at your pack, your boots and your friends. Give them what they are made of. The Ravagers of the Upper Spans will do to start with. After that there is only one thing left in the Skyspire that is big enough to fill them." / "The mouths close. A long, slow breath goes through the claws, and then nothing at all. They are finally full."

## 5. Code

- `js/data/curses.js` → `Game.Data.curses`. `js/core/curses.js` → `Game.Curses`, no DOM, no `rng()`:
  `defFor(itemId)`, `isCursed(item)`, `hpPenalty(c)`, `fee(item)`, `begin(c, itemId)` (called by `Inventory.equip`),
  `isDone(c, itemId)`, `progress(c, itemId)`, `stepDone`, `stepOpen` (false while an `after` step waits), `ready(c, itemId)`,
  `visible(c)`, `completed(c)`, `recordKill(monsterId)` (beside `Quests.recordKill` in `onWin`), `touch(itemId, tokenIndex)`,
  `breakCurse(slot)`, `purify(itemId)`, `takeOff(slot)`. The last three check for a Spirit Shrine here. `Game.World.uncurse` stays and calls `takeOff`.
- State: `c.curses = { [cursedItemId]: { done: false, progress: { kills: {}, touched: {} } } }`. Migration v17→v18 adds `{}`, creates the
  entry for each cursed item that is worn, and the new maximum HP applies on load.
- A save written during a Colosseum run stores maximum HP without the Relic bonus (`save.js`); that sum must stay exact with the downside applied last.
- Text helpers of `Game.Quests` (`stepProgressText`) are reused where they fit.

## 6. Simulation

600 fights per monster on v1.31.0 with the prepared hero of `tests/boss_fixture.js`; HP spent per win (healing included).

| Item, hero, boss | Shop gear | Cursed, no downside | Cursed | Purified |
|---|---|---|---|---|
| Circlet, Magus, Matriarch (L18) | 41.4 | 41.0 | 43.3 | 41.2 |
| Wraps, hand-to-hand Berserker, Leviathan (L25) | 52.2 | 49.9 | 55.6 | 57.7 |
| Greaves, Ranger, Echo of Eidas (L40) | 70.6 | 67.6 | 70.9 | 68.3 |
| Leggings, Magus, Ridge-Chieftain (L60) | 51.0 | 48.8 | 51.3 | 49.4 |
| Seal, Paladin, Warden-Prime (L80) | 50.2 | 47.3 | 49.6 | 48.5 |
| Hunger, hand-to-hand Berserker, final boss (L100) | 57.4 | 47.1 | 52.4 | 52.0 |

- Pike against monsters around L12 (Dragoon): shop gear 47.6, cursed 30.4, purified 31.0.
- Every boss fight and every fight at level was won. Hunger and Seal together at the final boss: 57.3 (floor 45).
- Five levels up, Ravager's Hunger wins 9.8% cursed and 16.2% purified (shop gear 5.7%); the unique sword of L85 gives a Berserker 15.6%.
- Without the downside the cursed version beat the purified one in every cell, so the quest would have been a loss.

Repeated on the finished code with the shipped items (600 fights per cell): the same numbers.
