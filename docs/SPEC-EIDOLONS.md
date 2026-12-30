# SPEC — Eidolons and pets (v1.26.0 "Kindred Spirits", save 16)

Approved by the user on 2026-12-28 ("build all 12"). One system covers pets and Eidolons: twelve animal spirits.

- [archived: reference/manual/Version_3.0.md] Eidolons are "spirit companions that you may collect during your
  adventures"; any number owned, up to 4 active, each with a name and an element, no experience, no cost to
  change them; Dryad is of the earth and Aquess of the water element.
- [revised], user-directed 2026-12-28: the original gave them techniques, armor, dodge and an elemental alignment.
  "We should get rid of the combat effects." No Eidolon changes anything inside a fight.
- [revised], user-directed 2026-12-28: "Not more ranks but a more involved method to upgrade", "Just shards is
  boring". Three ranks, earned with deeds. Later that day: "Can we maybe add some anima costs back in to compensate
  for the extra potential income". So ranks II and III also cost Anima Shards, on top of the deeds.
- [invented] the other ten Eidolons and every gift, deed, number and text (`js/data/eidolons.js`).

## 1. Hard rules

1. **No combat effect.** No gift may change damage, defence, maximum health, Energy use, order of attack or
   anything else between the start and the end of a fight. Gifts act before a fight, after it, or outside it.
2. **Nothing in the Colosseum.** `gift()` returns 0 during an Arena run; Arena fights count for no sign or deed.
3. **No new rng draw at gift 0.** Without a bound Eidolon the game makes exactly the draws of v1.25.0, in order.
4. All state is in `character.eidolons`; two transient things (news, a hunt waiting for a choice) are never saved.

## 2. State (save 16)

```
c.eidolons = {
  signs: {},      // id -> { forage, wins, deed, seen: [] }: not found yet
  owned: {},      // id -> { rank: 1..3, name, deed, seen: [], memories: [areaId] }
  bound: [],      // ids, at most slots(c)
  walking: null,  // the bound id that walks beside the hero
  hauntWins: 0    // Aquess: fights won since the Haunting, while she is bound
}
```
Migration v15 -> v16 only adds this object. `deed` is the progress of the current deed (find, then trust), `seen`
the areas or monsters a "different ..." deed has counted.

## 3. Finding

From level `EIDOLON_MIN_LEVEL` (10), standing in an Eidolon's home:
- `EIDOLON_SIGN_FORAGES` (5) forages there, with or without a find;
- `EIDOLON_SIGN_WINS` (10) won fights there (hunts, ambushes, lairs, also far below the hero's level);
- its own deed (`find`), done there unless `anywhere`.

When all three are complete it joins at once, never by chance. It is bound at once if a slot is free, and walks
along if none does.

## 4. Binding

`EIDOLON_SLOT_LEVELS` = [10, 30, 50, 70]: one more slot at each. Binding and unbinding at any Spirit Shrine, free.
Any bound Eidolon can be made the one that walks along, and be named, anywhere outside a fight. A name has at most
`EIDOLON_NAME_MAX` (16) characters; empty means its own name. Progress on ranks happens only while bound and stays
when unbound.

## 5. Ranks

- **I**: found. Gift at 50% (`gift.values[0]`).
- **II "Trust"** (75%): (a) carry the offering, (b) complete `trust` anywhere while bound, (c) then camp in its home
  with both done and `shards[0]` Anima Shards in hand: offering and shards are handed over and the rank rises. The offering's material keeps dropping while the
  Eidolon is owned at rank I.
- **III "Memories"** (100% + `second` + a glow around the figure): (a) at rank II travel with it bound to both
  `memories` areas; it tells its story there; (b) then the rival waits in `rival.area`: a Champion of an existing
  monster, by the normal Champion rules, fought from the Explore screen; (c) winning with it bound costs `shards[1]` Anima Shards
  and gives the rank. The fight can't be started with fewer; nothing is spent on a loss.
  Losing or fleeing costs what it always costs; the rival keeps waiting.

Anima Shards per rank (`shards`, [invented]; the user approved this level of costs on 2026-12-28): both ranks together cost
about what 60 hunts in its home drop (0.16 a hunt at level 10, 0.9 at level 86), a third of it for rank II. The four
that raise income (Scout Swift, Horn Kite, Ember Hart, Gale Falcon) cost double. A hero earns about 500 shards from
level 1 to 100 (section 12), so all twelve take about all of that.

| Eidolon | II | III |
|---|---|---|
| Dryad | 3 | 7 |
| Pearl Newt | 3 | 7 |
| Lantern Fox | 3 | 7 |
| Aquess | 5 | 10 |
| Barrow Badger | 5 | 10 |
| Cinder Moth | 5 | 15 |
| Scout Swift | 15 | 35 |
| Pack Tortoise | 10 | 25 |
| Horn Kite | 25 | 55 |
| Rill Otter | 15 | 30 |
| Ember Hart | 35 | 75 |
| Gale Falcon | 35 | 75 |
| All twelve | 159 | 351 |

## 6. Deed kinds

`need` is the count to reach, `at` a limit. Kinds that say "in a row" fall back to 0 as noted.

| Kind | Counts one when |
|---|---|
| `winPlain` | a fight is won without an item or a technique (Limit Breaks and Defend are fine) |
| `winDodges` | won; counts every dodge of that fight |
| `winWounded` | won with health below `at` of the maximum |
| `winEachKind` | won against a kind of the area's normal monsters not beaten there yet; done when all are |
| `winChampion` | won against a Champion |
| `winStreak` | won; back to 0 on camping, an Inn, a loss or fleeing |
| `winFast` | won within `at` rounds (the hero's actions, the last included) |
| `winFastStreak` | as `winFast`; back to 0 on a slower win, a loss or fleeing |
| `winCrits` | won; counts every critical hit of that fight |
| `winNoHealing` | won without a healing item |
| `winAbove` | won against a monster at least `at` levels above the hero, or a boss of the hero's level or higher |
| `winAreas` | won in an area not counted yet |
| `winLoot` | won and the monster dropped something |
| `forageDouble` | a forage turned up two items or more, carried or not |
| `forageHeavy` | foraged while carrying at least `at` of the limit |
| `forageAreas` | foraged in an area not counted yet |
| `forageStreak` | a forage turned up something; back to 0 when it did not |
| `camp` | camped |
| `campAreas` | camped in an area not counted yet |
| `campNoTent` | camped with no tent in the pack |
| `campWounded` | camped with health below `at` of the maximum before resting |
| `townHeavy` | arrived in a town carrying at least `at` of the limit |

## 7. Gifts

| Effect | Where it acts |
|---|---|
| `forageHeal`, `forageEnergy` | after a find of a trip, share of the maximum; health halved while Haunted, like camping |
| `forageSecond`, `forageThird` | added to `FORAGE_SECOND_ITEM`; a third roll only after a second item |
| `riskLess`, `robberyLess` | multiplies `CAMP_EVENT_CHANCE` and the thieves of a trip by 1 - value; the stolen gold by 1 - value |
| `hauntingFades`, `freeInn` | the Haunting ends after so many won fights (counted from when both hold); Inn fee 0 |
| `deathSoftens`, `keepItems` | gold lost and `DEATH_MISHAP_CHANCE` by 1 - value; a lost item becomes no mishap |
| `campMore`, `campEnergy` | multiplies what camping restores by 1 + value; Energy to full |
| `huntChoice`, `signSooner` | the hero picks from that many different monsters; the first sign of a track counts as two (v1.39, was `huntSure`: a hunt never empty) |
| `carryMore`, `overflowVault` | added to the carrying limit; foraged items that do not fit go to the Vault |
| `championMore`, `championSeen` | added to `CHAMPION_CHANCE`; the trip waits for Fight or Let it pass |
| `winHeal`, `championHeal` | after a won fight, share of the maximum; halved while Haunted |
| `goldMore`, `sellMore` | added to the gold bonus of a won fight; multiplies the shop's price by 1 + value |
| `lootMore`, `lootSeen` | multiplies every drop chance of a monster that is no boss (limit 0.95) by 1 + value; drops shown |

## 8. API of `Game.Eidolons` (`js/core/eidolons.js`, no DOM)

- `get(id)`, `isOwned(c, id)`, `isBound(c, id)`, `rank(c, id)`, `nameOf(c, id)`, `slots(c)`
- `gift(c, effect)`: the value the bound Eidolons give (first or second gift), 0 without, 0 in an Arena run
- `giftText(def, rank)`: the gift's sentence at that rank
- `signs(c, def)` -> `[{ text, have, need, done }]` for the three signs
- `trustSteps(c, def)` -> the same for offering, deed, shards, camp; `memorySteps(c, def)` -> the two areas, shards
  and the rival; `shardCost(def, toRank)`
- `bind(id)`, `unbind(id)`, `walk(id)`, `rename(id, name)` -> `{ ok, message }`
- `rivalHere(c)` -> `{ def, monsterId }` when a bound Eidolon's rival waits in this area; `faceRival(id)` -> battle
- `needsMaterial(c, itemId)`: read by `Game.Quests.materialStillUseful`
- `news()` -> `[{ id, title, text }]` in order, `clearNews()`: joined, story, rank up. Transient, last 6
- events, called by the other core modules: `onForage(c, area, { found, heavy })`, `onCamp(c, area, { share, noTent })`,
  `onInn(c)`, `onTravel(c, area)`, `onWin(battle)`, `onLoss(c)`, `onFlee(c)`

`Game.World.hunt()` can now return `{ ok, encounter: false, choice: [monsterId, ...] }` (Scout Swift) or
`{ ok, encounter: false, champion: { monsterId, affix } }` (Horn Kite). What waits is `Game.World.pendingHunt()`
(`{ areaId, choice }` or `{ areaId, champion }`, or null); a second `hunt()` returns the same. It is answered with
`Game.World.huntPick(monsterId)`, `Game.World.huntChampion(accept)`, which return what `hunt()` returns, and is
dropped by travelling, camping or foraging.

## 9. Screens

- **Eidolons** (own entry in the navigation): the twelve, grouped as found / not found; for each found one its figure,
  name, element, gift, rank, next steps with progress, told stories; for the others a silhouette, the area and the
  signs once the hero may enter the area, before that only "Somewhere from level N".
- **Spirit Shrine**: a section to bind and unbind.
- **Town and Explore**: the hero with the walking Eidolon before the place's own picture; a news card for what just
  happened; at a rival's area a button to face it; the hunt choices.
- Not in the battle scene.

## 10. Pictures

Twelve figures of 28 to 46 pixels tall in the style of `docs/SPEC-BATTLE-SCENE.md`, `assets/scenes/<id>.png`, facing
right; the icon `assets/icons/<id>.png` is the same figure at its own size on 48 × 48.

## 11. Simulation gate

Results in section 12. To check on the built code: gold, Anima Shards, experience and sellable loot per 1,000 hunts at
levels 30, 60 and 90 for the best income set at rank III against no Eidolon. Limits: gold +40%, shards +60%,
experience +20%. Lower the gift, never the shipped numbers.

## 12. Simulation results (2026-12-28, built code)

20,000 hunts per cell, every fight won, quests finished, rank III, against no Eidolon. With Scout Swift the hero always
picks the monster with the most gold.

| Level, place | Eidolons | Gold | Sold loot | Anima Shards | Experience |
|---|---|---|---|---|---|
| 60, Highland War-Camps | Horn Kite, Scout Swift, Pearl Newt | +17% | -51% | +13% | +16% |
| 90, Skyspire Upper Spans | Ember Hart | +15% | +10% | 0 | 0 |
| 90, Skyspire Upper Spans | Gale Falcon | 0 | +22% | 0 | 0 |
| 90, Skyspire Upper Spans | Horn Kite | +8% | +9% | 0 | +8% |
| 90, Skyspire Upper Spans | Horn Kite, Scout Swift, Ember Hart, Gale Falcon | +33% | +55% | +6% | +15% |
| 98, Eidas's Sanctum | the same four | +33% | +45% | +6% | +15% |

- Gold and sold loot together: +41% at level 90 and +37% at 98, with all four slots spent on income. All gifts stay as
  designed; the limits of section 11 hold.
- Pearl Newt: what a forage finds sells for 28% more. No recipe made from shop goods sells at a profit with `sellMore`.

- Anima Shards: at level 90 a hunt gives 0.90; the four income Eidolons add 0.054 and cost 350 to bring to rank III, so
  their extra shards pay that back only after about 6,500 hunts. The extra gold stays: the cost is paid once.
- Anima Shards earned while levelling, in all (every fight won, newest area, experience from hunts only): 9 at level 10,
  24 at 20, 45 at 30, 74 at 40, 110 at 50, 166 at 60, 238 at 70, 324 at 80, 412 at 90, 499 at 100 (956 hunts).

**Three deeds changed.** 100 fights per class line showed that "dodge twice in one fight" (level 20) succeeds in about 1
fight of 100 for most of the eleven lines measured, "three critical hits in one fight" (level 88) in none, and "five drops in a row" at about
25% a fight in 1 of 1,000. They now add up over fights: 3 dodges, 3 critical hits, 5 drops. "Within three rounds" at
the Wellspring is fine: 20% to 98% of the fights at level 78.
