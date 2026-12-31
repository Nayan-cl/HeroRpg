# Hunting trips: the expansion

Design approved by the project owner on 2026-12-30 ("Build all three in a row"). It builds on `docs/SPEC-HUNTING-TRIPS.md`,
whose rules all stay. Everything here is **[invented]**. Three releases: 1 "the road and its quests" (sections 1–4),
2 "skills and strangers", 3 "known ground".

# Release 1 — v1.40.0 "The Road Speaks" (save 19, no migration)

## 1. Quest tracks

- **Wanted monster** (`wanted(t)`): the first active quest step, in quest order, that still needs a regular monster of this
  area: a `kill` step below its count, or a `collect` step whose item the hero has too few of and which a regular monster
  of this area drops. Regular = in `Game.World.nonBossPool(area)`.
- **The sign** is a special event with weight 40 (`TRIP_EVENT_WEIGHTS.trail`), and comes at the latest on the sixth turn
  that a monster is wanted and no trail is open (`TRIP_TRAIL_BY_TURN: 6`). At every level: a newcomer's first quest profits most.
- The hero can follow it or leave it. Leaving starts the count again.
- **The trail**: `t.trail = { monsterId, signs: 1, name }`, separate from `t.track`; both can be open. One more sign, 50% each
  turn (`TRIP_SIGN_CHANCE` with the Tracking bonus, as for tracks), makes `signs` 2 (`TRIP_TRAIL_SIGNS`): the hunting spot.
  The gift `signSooner` finds the spot at once. A turn spent on a sign is a quiet turn. The beast's tracks go first.
- **At the spot** an ordinary fight is with this monster in 75% of the cases (`TRIP_TRAIL_SHARE`), otherwise the usual
  draw. No extra draw is made without a trail. It is met like any ordinary monster, Champion chance included.
- When the monster is no longer wanted the trail closes with a line in the log; another wanted monster can get its own.
- Like tracks, a trail is lost with the trip; the screen does not ask first, because a new one comes by itself.

Model over all 33 kill steps with a regular monster (Balanced, trips of 12 turns): 34.9 turns before, 21.5 with trails; the
slowest tenth 57.2 before, 33.2 after.

## 2. Quests that start on the road

Data: `js/data/roadquests.js`: `Game.Data.roadEvents` and two quests per event, which join `Game.Data.quests`.

- An event is **open** (`openRoad(c, areaId)`) when the hero has its level, and has neither of its quests (active or completed).
- With a full Journal (`MAX_ACTIVE_QUESTS`) it is met as well (v1.45.2, user-directed 2026-12-31): the quests are shown
  but cannot be chosen, and a note says why. Then it comes only as a special event, never forced by turn 10.
- Special event with weight 30 (`road`), at the latest on turn 10 of a trip (`TRIP_ROAD_BY_TURN: 10`).
- The choice names both quests; the third answer is to walk on, after which it can come back on a later trip, not on this one.
- A choice with `needs` hands over the first of those items the hero carries. Without one it is shown, but cannot be chosen,
  and says what is missing.
- `Game.Quests.accept(id, { road: true })` skips the place of the giver and nothing else. Without that option a quest with `road` is
  refused, and no tavern lists it: neither before nor after it is accepted.
- After the choice the quest's `intro` waits on the screen until it is read (`docs/SPEC-HUNTING-TRIPS.md` section 12).
- Cancelling works as for every quest and opens the event again. What was handed over is not returned.
- Fairness: both quests of an event have the same reward; no Training Points, no equipment.
- A `touch` token can carry `verb` (the button) and `text` (what happens). Without them the texts of the Standing Stones stay.
- Turning in one works as for every quest, in the Journal, at the giver's town.

## 3. Marked Bait

`marked_bait`: the hero picks one regular monster of the area (`nonBossPool`); the next three ordinary turns
(`TRIP_ITEM_USES`) are fights with it, never as a Champion. Price 90, sells at the normal rate. Recipe
`synth_marked_bait`: one Hunter's Bait, one Forager's Bundle, 10 gold. Sold wherever Hunter's Bait is sold.
`t.marked = { monsterId, left } | null`. It and Hunter's Bait do not work at the same time.

## 4. More events

`TRIP_EVENT_CHANCE` 0.16 → 0.18, so quest events do not push out tracks and thieves. Order of what is overdue on the same
turn: touch, clue, trail, road.

# Release 2 — v1.41.0 "Skills and Strangers" (save 19, no migration)

An unlock counts by the level of the skill, whatever the stance. `TRIP_EVENT_CHANCE` 0.18 → 0.20.

## 5. Unlocks of the stance skills (`BALANCE.TRIP_UNLOCKS`)

| Skill | Level | Key | Rule |
|---|---|---|---|
| Tracking | 10 | `pickBeast` | At a beast's first sign the hero picks which regular monster of the area it is; the strongest is picked beforehand |
| Tracking | 25 | `seeTrait` | The Champion trait is drawn at the first sign and shown with the tracks |
| Tracking | 50 | `nextTrack` | After a beaten beast the next first sign comes within 6 turns (`TRIP_NEXT_TRACK: 6`) |
| Herb Lore | 10 | `rareHerbs` | 10% of the finds are the rare herb of the area's level instead of the first item (`TRIP_HERB_CHANCE: 0.10`) |
| Herb Lore | 25 | `bestFind` | The first item of a find is drawn twice and the better one is kept: one an active quest still needs, else the one with the higher `value` |
| Herb Lore | 50 | `longPouch` | A Herb Pouch works for 5 finds (`TRIP_POUCH_LONG: 5`) |
| Thievery | 10 | `pickPocket` | New answer to a thief: 60% (`TRIP_POCKET_CHANCE`) gives the gold of one average fight of the area, or the stolen gold back; else the thief fights |
| Thievery | 20 | `slipPast` | Every 5 turns (`TRIP_SLIP_TURNS`) an ordinary fight can be slipped past |

- Changed from the approved design: `bestFind` was to stop and ask at every find. A question every few seconds would undo the
  rest a Gather trip gives and stop every trip behind another screen, so the hero picks by the rule above.
- No draw is made for an unlock the hero does not have.
- A fight that can be slipped past stays on screen for 2.5 seconds instead of 0.9 before it opens.
- The level-up line of a skill names what it unlocks, and the skill's information lists all three with their levels.

## 6. Rare herbs and the Traveller's Brew

| id | Name | Area level | Value |
|---|---|---|---|
| `herb_ember_thistle` | Ember Thistle | 1–35 | 90 |
| `herb_moonleaf` | Moonleaf | 36–70 | 500 |
| `herb_starroot` | Starroot | 71–100 | 1000 |

Each makes one `travellers_brew` (three recipes, 10 gold). Drunk on a trip (`trip: 'brew'`), danger does not grow for 5
turns (`TRIP_BREW_TURNS`). Value 120, `sells: 40`. No shop sells it.

## 7. The thief's hideout

When a thief makes off with gold (`robbed` waits): follow the trail, or let them go (as before: they may turn up again).
- `t.hideout = { step, stolen }`. One sign (50% a turn, `TRIP_SIGN_CHANCE`), next turn the thief (kind `hideout`, the thief's
  normal numbers), one turn of walking, then the leader: `road_thief_leader`, the same numbers with 1.25 × HP and damage
  (`TRIP_LEADER_MULT`). None of the trip's danger in both fights. No other event comes between the two fights.
- Beating the leader gives back the gold, plus a chest: the gold of three average fights (`TRIP_CHEST_FIGHTS`) and one find.
- Escaping from either fight ends the trip (v1.43), and a foe that runs off by itself ends the chase: the gold is gone.
- `road_thief_leader` is `roaming: true`, has the Road Thief's level, element and drops.

Simulated (6 classes, 80% HP at the start, no potions): both fights won in 89% at area level +2, 96% at +4.

## 8. The travelling merchant

- Special event with weight 12 (`merchant`), from level 5, at most once a trip: about one trip in five.
- Three wares: (1) a trip supply: Marked Bait, Herb Pouch, Traveller's Brew or a weapon oil of the area's level; (2) half the time the
  rare herb of the area's level, else another supply; (3) a rumour while the area still hides something, else a third
  supply. Supplies are different from each other. One of each, at the item's `value`.
- **Rumour**: one Lair clue of this area. Price: the gold of six average fights (`TRIP_RUMOUR_FIGHTS`).
- **Selling**: what the hero found on this trip and still carries, at the shop's price (`Game.World.sell`). Not quest materials.
- 10% off (`TRIP_FRIEND_DISCOUNT`) and an own greeting when `road_trader_help` is completed.
- The hero can buy and sell as often as wanted; the merchant leaves when the hero says goodbye. Nothing is saved.
- Picture: `road_merchant` in the trip scene. Not a monster: no wiki entry, no fight.

## 8.1 Simulated with the built code

Whole trips, 6 classes, area level +2, skills at half the hero's level, all unlocks open against none open. Value of a find is
its shop price in average fights of the area.

| Areas | Gather, value per find | Balanced, value per find | Gold per fight | Fights lost |
|---|---|---|---|---|
| 1–35 | 4.16 → 4.72 | 4.13 → 4.31 | unchanged | 1.9% → 2.9% |
| 36–70 | 1.61 → 2.18 | 1.40 → 2.08 | unchanged | 1.8% → 1.6% |
| 71–100 | 1.59 → 2.11 | 1.28 → 1.92 | unchanged | 1.1% → 1.1% |

The extra losses in low areas come from more tracks followed at skill levels a hero has there only much later. Accepted.

# Release 3 — v1.42.0 "Known Ground" (save 20)

`TRIP_EVENT_CHANCE` 0.20 → 0.22. Data: `js/data/knownground.js` (`Game.Data.legends`, `Game.Data.places`).
New saved field `character.wilds = { signs: { areaId: count }, beasts: { areaId: true }, places: { areaId: [indexes found] } }`;
migration v19 → v20 adds it empty and changes nothing else.

## 9. Legendary beasts

One in each of the ten hunting areas without a Lair, for heroes from level 5 (`TRIP_EVENTS_MIN_LEVEL`).

| id | Name | Level | Element | Resists / weak | Techs |
|---|---|---|---|---|---|
| `legend_greytusk` | Old Greytusk | 3 | none | none | `mon_gnawing_bite` |
| `legend_runaway` | The Runaway | 3 | none | none | `mon_stone_slam` |
| `legend_pale_prowler` | The Pale Prowler | 8 | Wind | Wind 0.5 / Earth −0.25 | `mon_gnawing_bite`, `mon_hunters_mark` |
| `legend_reed_mother` | Mother of the Reeds | 12 | Water | Water 0.5 / Earth −0.25 | `mon_water_torrent`, `mon_gnawing_bite` |
| `legend_briarback` | Briarback | 44 | Earth | Earth 0.5 / Fire −0.3 | `mon_earthen_crush`, `mon_venomous_bite` |
| `legend_stormcrest` | Stormcrest | 54 | Wind | Wind 0.5 / Earth −0.3 | `mon_wind_buffet`, `mon_static_arc` |
| `legend_whitemaw` | Whitemaw | 64 | Water | Water 0.5 / Fire −0.3 | `mon_tidal_crush`, `mon_gnawing_bite` |
| `legend_unsealed` | The Unsealed | 74 | Dark | Dark 0.5 / Light −0.3 | `mon_dark_hex`, `mon_anima_lance` |
| `legend_subject_nine` | Subject Nine | 84 | Dark | Dark 0.5 / Star −0.3 | `mon_dark_hex`, `mon_anima_lance` |
| `legend_first_initiate` | The First Initiate | 94 | Star | Star 0.5 / Dark −0.3 | `mon_static_arc`, `mon_radiant_smite` |

- Level, armor, Magic Armor and Energy are those of the area's strongest regular monster (`plains_cutpurse_vole`, the same,
  `skyspire_wisp`, `gares_torrent_naga`, `anima_scarred_revenant`, `anima_scarred_highlander`, `anima_scarred_frostwalker`,
  `anima_scarred_excavator`, `anima_horror_stalker`, `moon_anima_stalker`), except Magic Armor 4 for the Pale Prowler and the
  Mother of the Reeds. HP and damage are a multiple of its own (`LEGEND_STRENGTH`, table below), gold and experience
  twice, `behavior` none. `roaming: true, legend: true`.
- Drops: the same table as that monster (without its quest materials), and the drop chance of a beast (`TRIP_BEAST_DROP_MULT`).
- **Signs.** At most one a trip, three in all, kept between trips (`wilds.signs`). Event `legend`, weight 30; by turn 9
  (`TRIP_LEGEND_BY_TURN`) for certain. The sign waits until it is read (`docs/SPEC-HUNTING-TRIPS.md` section 12; a quiet line before v1.45.3): the text of `signs[n]` and "Sign n of 3 of a legend."
- **The hunt.** With three signs, every trip there brings its track by turn 8 (`TRIP_LEGEND_TRACK_BY`), once a trip and only
  while no other track or hideout is followed. It is followed like any track (`t.track` with `legend: true`): two more
  signs, then the fight, kind `legend`. No danger, no Champion, no trait, never slipped past. The beast cannot be picked with
  Tracking 10. Leaving it ends it for this trip; escaping or losing ends the trip. The signs stay.
- **Trophy.** The first win sets `wilds.beasts[areaId]`: +1% reward level at the start of every trip (`TRIP_TROPHY_REWARD`),
  above the 40% cap. The battle's result names the trophy. The trophy shows the beast's portrait.

**Strength, simulated** (built monsters, 6 classes, 60 fights each, 80% HP at the start, two healing potions). The
approved target was 58% won at area level +2, 91% at +4 and 99% at +7. One multiplier for all (2.5 and 1.5) gave 0% to 100%
depending on beast and class, so each has its own.

| Beast | HP × | Damage × | Won at +2 | +4 | +7 |
|---|---|---|---|---|---|
| `legend_greytusk` | 4 | 2.9 | 82% | 99% | 100% |
| `legend_runaway` | 4 | 2 | 77% | 94% | 99% |
| `legend_pale_prowler` | 2.5 | 1.6 | 71% | 99% | 100% |
| `legend_reed_mother` | 1.7 | 1.6 | 59% | 83% | 100% |
| `legend_briarback` | 2.8 | 1.6 | 62% | 96% | 99% |
| `legend_stormcrest` | 2.5 | 1.55 | 62% | 96% | 99% |
| `legend_whitemaw` | 3 | 1.95 | 53% | 92% | 96% |
| `legend_unsealed` | 3 | 1.85 | 46% | 90% | 94% |
| `legend_subject_nine` | 3 | 1.85 | 48% | 92% | 95% |
| `legend_first_initiate` | 3 | 1.9 | 48% | 91% | 95% |
| All | | | 61% | 93% | 98% |

Area level +2 is counted from level 3 in the two starting areas. The casters lose to the Mother of the Reeds at +2 and win half at
+4; every other cell is above 80% at +4.

## 10. Places to discover

Three in each of the 22 hunting areas, 66 in all, from level 1.
- Event `place`, weight 35, by turn 12 for certain (`TRIP_PLACE_BY_TURN`), at most one a trip; drawn among those not found yet.
- It is found when it appears, not when the hero answers. Panel: name, text, what was found, "Walk on".
- Each gives the gold of two average fights (`TRIP_PLACE_FIGHTS`); the third also one find (`Game.World.chestFind`).
- **Known ground:** with all three, a trip there starts with +6% rewards (`TRIP_KNOWN_REWARD`, three turns' worth), above the
  40% cap and without danger.

## 11. Rumours, Journal

- The merchant's rumour is about one thing the area still hides, drawn among: a Lair clue, a sign of the legend (one more in
  `wilds.signs`, also when this trip had one), a place (found right after the goodbye, also when this trip had one).
  The ware says which: "A rumour about a Lair / a legend / a hidden place".
- **Journal, tab "Wilds":** one row for each hunting area from the hero's level down, highest first, and a line that counts the
  areas still ahead. A row shows the area's preview picture, its name and levels, the three places (found: name, opens the text; not
  found: "Not found yet"), and its beast (signs "1 of 3"; "Its track is known"; or trophy with portrait, name and text) or its
  Lair (clues "1 of 3", or "Lair known"). "Known ground" is marked. On top: places found of 66, trophies of 10, and what
  they give.
- The trip setup screen shows the start bonus when there is one.
