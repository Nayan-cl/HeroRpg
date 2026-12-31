# Charms: a small extra equipment slot

Design approved by the project owner on 2026-12-31. Everything here is **[invented]**; the old forum only has the thread titles
"Charms and Jewelry" and "Rabbit's foot" (`reference/forum/f-87.md`), without effects. v1.47.0, save 22.
Data `js/data/charms.js`, rules `js/core/charms.js` (`Game.Charms`), screen `js/ui/screen-charms.js` (Inventory tab **Charms**).

## 1. Rules

- A hero wears one Charm at a time and can change it whenever there is no fight. No armor, no Damage, no weight, no price.
- Charms are earned by goals the game already has. No quest, drop or shop gives one.
- Until a Charm is earned, its effect is hidden, in the game and in the wiki. Name, shape, goal and progress are shown.
- No effect in the Colosseum: `battle.charm` stays null there. Four Charms have none against a boss either (`noBoss`, section 5).
- A hero without a Charm makes the same `rng()` calls as before.
- State: `character.charms = { owned: { id: true }, worn: id or null }`. An earned Charm stays, also when a later version adds
  monsters or places. The slot is not in `EQUIP_SLOTS`, so nothing that counts armor sees it.

## 2. Goals (chosen by the owner)

| Charm | Goal |
|---|---|
| Rabbit's Foot | Hunter rank Tracker (10 monsters mastered) |
| Hollow Shell | Hunter rank Hunter (30) |
| Cracked Bell | Hunter rank Master Hunter (60) |
| Open Notebook | every monster mastered |
| Pilgrim's Pebble | 33 of the 66 places |
| Slow Hourglass | 5 of the 10 trophies |
| Wardstone | 3 of the 12 Lairs found |
| Last Candle | 6 of the 12 Eidolons |
| Silver Mirror | 3 of the 7 curses broken |
| Twin Knot | the first class mastered |
| Threefold Braid | all three classes of the hero's path mastered |
| Worn Banner | the first technique of rank IX |
| Soft Soles | Tracking 25 |
| Quick Flask | Herb Lore 25 |
| Gambler's Die | Colosseum title Contender (100 Honor) |

`Game.Charms.check(c)` gives every Charm whose goal is reached. `Game.UI.charmNews` calls it at each save and screen change outside a fight and shows a
message, so a hero from an older save gets theirs at the first screen.

## 3. Effects

| Charm | Exactly |
|---|---|
| Rabbit's Foot | The first escape attempt of a fight succeeds without a roll; the Escape button says 100%. |
| Hollow Shell | The first charge that would be released waits one round. A `relentless` boss acts normally in that round, any other monster loses it. |
| Cracked Bell | Each interrupted charge gives 15% of maximum Energy. |
| Open Notebook | The monster's next action is shown. Its choice rolls are drawn one round ahead (`planAhead`); its state still counts, so the hero's action can change it. |
| Pilgrim's Pebble | 2 to 4 levels of Fear count as one less. Nothing at 5 or more: that limit is the difficulty contract. |
| Slow Hourglass | From the hero's 5th action on, every action costs 25% less Energy, rounded in the hero's favour. |
| Wardstone | After the first Defend, the next blow that lands does nothing, side effects included. It waits through dodges and pauses. |
| Last Candle | Once per hunting trip, a hero at 0 HP in a fight of that trip is set to 1 HP. Not while overwhelmed (5 levels or more below the monster): section 5. |
| Silver Mirror | The first poison or curse does not take hold. |
| Twin Knot | The first technique costs no Energy (an Anima Shard price stays). |
| Threefold Braid | After three different techniques the next one costs no Energy; then the count starts again; the free one doesn't count. Ranks of one technique are the same technique. |
| Worn Banner | Half of the Fury stays after an escape or defeat, rounded down. |
| Soft Soles | The hero acts first, also in an ambush. |
| Quick Flask | The first item used does not end the hero's turn. It costs its normal Energy. |
| Gambler's Die | A roll at the start: 1 lose 10% of maximum Energy (at least 1 stays); 2 the enemy acts first; 3 nothing; 4 Dodge +5% within its cap; 5 the first two actions that cost Energy are free (an escape attempt is none); 6 the first landed hit of an attack or technique is critical. |

Out of Energy the hero still cannot act, also when the next action would be free.

## 4. Screens

- Inventory has the tabs Items and Charms, also in the wide menu. The Equipment list ends with the Charm's row.
- The Charms page lists earned Charms first, then the locked ones as dark shapes with goal and progress.
- Prices on the fight screen are the ones really paid. What a Charm did is a line in the battle log, and a boss fight opens with a line when the worn Charm is `noBoss`.
- The wiki lists the Charms with their goals, without effects.

## 5. Simulation

Real game code, prepared heroes. "Spent" is HP lost per win, heals included. Scripts: `exact.js` (final boss, 1,000 fights per build),
`bosses.js` (bosses L60 to L90, 7 builds, 100 fights each), `regs.js` (regular monsters from L30, 4 lineages, 10 fights each).

**Final boss** (floor 45% spent; the cheapest build is the Earth Conjurer with Heir of the Echo, 45.9%, then the Assassin, 46.1%):
- Soft Soles 31%, Gambler's Die 37% and Silver Mirror 40% in a first run of 60 fights, against 44.5% without a Charm there. Wardstone 44.0% for
  the Assassin. These four are therefore `noBoss`.
- Every other Charm that changes a fight: 45.9% or more (Conjurer) and 46.1% or more (Assassin).

**Bosses L60 to L90:** with the Charms that work there no build falls under the 35% floor (lowest 42.8%, the same as without a Charm).

**Regular monsters**, win rate and HP spent:

| | at level | 4 levels up | 5 levels up |
|---|---|---|---|
| no Charm | 100%, 18.2% | 99.6%, 62.5% | 17.5% |
| Pilgrim's Pebble | the same | 100%, 41.4% | the same |
| Soft Soles | 100%, 13.0% | 99.5%, 57.2% | 21.3% |
| Hollow Shell | 100%, 17.8% | 100%, 56.9% | 19.6% |
| Quick Flask | the same | the same | 20.5% |
| Gambler's Die | 100%, 19.0% | 100%, 62.7% | 14.6% |
| Last Candle, first version | the same | 100%, 62.7% | **35.4%** |

- Last Candle doubled the wins 5 levels up, against the difficulty contract. It now does nothing there, and the row is back at 17.5%.
- Slow Hourglass was designed for round 10, but fights last 2 to 5 actions against regular monsters and 4 to 8 against the later bosses,
  so it never worked. It now starts at the 5th action. HP spent does not move.
- The Energy Charms (Twin Knot, Threefold Braid, Slow Hourglass, Cracked Bell) save Energy, not HP. The simulated heroes use few different
  techniques, so the Braid's row says nothing; its limit is one free technique in four.
- Not simulated: Rabbit's Foot, Worn Banner (nothing inside a won fight) and Wardstone against regular monsters (the policy does not Defend there).
