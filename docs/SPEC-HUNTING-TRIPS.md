# Hunting trips

Status: built as v1.39.0, save version 19. Design approved by the project owner on 2026-12-30 ("Build it as designed").
Everything here is **[invented]** unless a line says otherwise; replacing the Hunt and Forage buttons is **[revised]**,
user-directed. Code: `js/core/trip.js` (rules, no clock and no DOM), `js/ui/trip.js` (clock, screen, calls).

## 1. What changes

One command, **Set out**, takes the place of Hunt, Forage and the Lair button. While the hero is out, a turn passes every
few seconds and brings a fight, a find or a special event. The player steers with stances, items and choices, and decides
how long to stay. Camp stays as it was, with its archived risk [archived: `reference/forum/t-756.md`].

The 95% chance to find a monster [archived: `reference/forum/t-755.md`] is now the most a stance can reach; an empty turn
does not exist. The random find follows the area's own table, as in v1.4 (`docs/DESIGN.md` §6).

## 2. A trip

- State: `Game.state.trip`, never saved. Closing the game is going back.
- **Time** runs while the hero walks: also behind other screens and in a hidden tab. It stands still in a fight, while a
  choice waits and while paused. `advance(ms)` plays the turns that fit and stops at the first fight or choice, so time
  away never goes further than that.
- **Each turn**, walking restores 10% of HP and Energy (`TRIP_RECOVER`; half the HP while Haunted). Without it trips
  ended after three or four fights.
- **Rewards** grow by 2% a turn up to 40%: gold and drop chance, not experience. A drop chance never passes 95%.
- **Danger** grows by 1% a turn up to 30%: HP and damage of ordinary monsters and thieves.
- **The end**: going back, camping, travelling, losing a fight, or escaping from one (any fight, a Lair's boss too; v1.43,
  asked for by the player: the lost rewards and tracks are the price of escaping). A foe that runs off by itself doesn't end it. Tracks are lost (the screen asks first); finds and Lair
  clues stay. A foe that has seen the hero must be fought: going back, camping and travelling are refused until then.

## 3. Stances, areas and skills

| Stance | Turn | Effect | Skill | At full skill |
|---|---|---|---|---|
| Stalk | 3 s | fights +15% | Tracking | fights +30%, signs of a track sooner (+30%) |
| Balanced | 4 s | none | none | |
| Gather | 5 s | finds +15% | Herb Lore | finds +30%, second item +30% |
| Sneak | 5 s | finds +7%, special events +8% (v1.50.1), danger +0.5% a turn, 60% of the thieves miss | Thievery | half of the remaining thieves miss too |

- The chance of a fight is the area's `fightChance` plus the stance's shift, held between 15% and 95%. The rest are finds.
- Sneak had no shift before v1.50.1. [revised], user-directed 2027-01-01: fewer fights than Balanced, more than Gather, and
  the same at every Thievery level. Its special events (section 4) come at 30% instead of 22% a turn (`events`), also
  user-directed; this covers every kind, tracks most of all, and thieves still miss. Simulated in section 10.
- `fightChance` is 0.40 at riverbanks and springs, 0.50 to 0.60 on plains and in woods, 0.65 to 0.75 in ruins, camps and
  deep places. The full table is in `js/data/areas.js`.
- Tracking and Herb Lore are new and start at 0, for old heroes too. They stand in `BALANCE.TRAVEL_SKILLS`, apart from the
  18 archived skills, so character creation does not offer them. They are full at level 50, Thievery at 20.
- Every turn trains the skill of the stance; the amount grows with the area's level.
- The stance can change at any time; the bar keeps its share.

## 4. Special events and items

Later releases add events and items: `docs/SPEC-TRIP-EXPANSION.md`.

- After two ordinary turns, each turn has a chance of a special event (16% in v1.39; now `TRIP_EVENT_CHANCE`, more while sneaking). Weights:
  tracks 55, a quest place 40, a Lair clue 30, a thief 25; what cannot happen now does not count.
- Tracks and thieves come from level 5, where Fear starts too (`docs/SPEC-FIRST-LEVELS.md`).
- **Hunter's Bait**: the next three ordinary turns bring a fight. **Herb Pouch**: the next three finds count double. Both are
  sold in towns and can be made from finds. The Pouch costs 550 gold and shops give 40 for it (`sells`), because three double
  finds sell for more than a cheap Pouch would cost at a high level.

## 5. Tracks

The first sign names the beast, the strongest monster of the area, and warns when it is above the hero's level. Two more
signs follow, each turn with 50% chance. Then the beast stands there: a Champion with a random trait (never Hoarder),
double pay as every Champion, three times the drop chance, and none of the trip's danger. It is gone when it runs off by itself, and escaping ends the trip.

Because tracks give Champions, a random fight is one in 3% of the cases, not 8% (`CHAMPION_CHANCE`).

## 6. Thieves

The hideout and picking a pocket: `docs/SPEC-TRIP-EXPANSION.md` sections 5 and 7.

Only with gold in the pack. Confront: a fight with a thief as strong as the average monster of the area. Drop 5% of the
gold: gone. Ignore: half the time nothing, half the time 15% is lost, the share of the archived camp robbery. A thief who
got away can come back on the same trip; beating them returns the gold.

## 7. Quest places

A stone or shrine that an active quest or a worn cursed item needs turns up as an event, at the latest on turn 8. It used
to be a link on the Explore screen. Walking on keeps it open. What happens there stays on the screen until it is read (section 12).

## 8. Weather

[revised], user-directed: a weather lasts 5 to 12 turns, not always 8. `c.weather = { period, left }`; the length comes from
a hash of the hero's name and the period, so no random draw is added. During the last two turns the screen says "The sky is
changing". A turn of a trip counts once it is over, so a fight happens in the weather that was shown. Camping counts as one.

## 9. Lairs

- From the Lair's level a trip in its area turns up clues, at least one every 8 turns. Three show the way, for good.
- **Head for the Lair** takes five turns. At the entrance the hero can rest fully, once a trip.
- The boss is exactly as before: no danger, no trip rewards. After a win the trip goes on.
- Heroes from older versions know the Lairs of the bosses they have beaten, as far as their save shows it: a kill count of a
  quest, a completed quest or class that needs that boss, or an item only that boss drops.

## 10. Simulation

Built code, 6 classes at the area's level +2, 19 areas, 15 trips each, going back below 35% HP.

| | Stalk | Balanced | Gather | Sneak | Before (v1.38) |
|---|---|---|---|---|---|
| Turns per trip | 8.9 | 11.5 | 14.7 | 13.6 | |
| Fights per trip | 6.0 | 6.4 | 6.2 | 7.3 | |
| Finds per trip | 1.5 | 3.2 | 6.0 | 3.8 | |
| Gold per fight | 1.30× | 1.35× | 1.42× | 1.40× | 1× |
| Champions among fights | 8.9% | 11.1% | 15.2% | 12.1% | 8% |
| Fights lost | 1.5% | 1.8% | 2.3% | 1.4% | |
| Beasts beaten | 93% | 93% | 90% | 94% | |

- **Sneak at -7% (v1.50.1)**, same fixture, all on the code of v1.50.1. Walking income is gold of fights plus the sale value of
  finds, in average fights of the area, per minute of walking; time in fights is not in it. A full Herb Lore needs level 100,
  so "with skill" means Tracking and Herb Lore at half the hero's level.

  | | Balanced | Sneak before | Sneak now | Gather |
  |---|---|---|---|---|
  | Turns per trip | 12.9 | 15.3 | 16.9 | 16.7 |
  | Fights per trip | 6.6 | 7.5 | 7.3 | 6.5 |
  | Finds per trip | 3.4 | 4.0 | 5.2 | 6.3 |
  | Finds per trip, with skill | 3.4 | 4.1 | 5.4 | 8.2 |
  | Income per trip | 13.9 | 16.4 | 18.3 | 18.9 |
  | Income per trip, with skill | 15.4 | 18.5 | 20.9 | 26.3 |
  | Walking income | 16.2 | 12.8 | 13.0 | 13.6 |
  | Walking income, with skill | 18.1 | 14.3 | 14.6 | 16.6 |
  | Fights lost | 1.7% | 1.5% | 1.6% | 1.8% |

  Gather stays ahead in finds and income, Balanced in income for the time. This table is without the extra events below.
- **Sneak with +8% special events (v1.50.1)**, 30 trips each, without and with: choices met per trip 2.3 → 2.6, beasts met
  0.91 → 1.08, Champions among fights 14.2 → 16.4%, finds 5.6 → 5.3, income per trip 19.1 → 18.8 (with skill 21.7 → 20.8),
  fights lost 1.5 → 1.6%. Events take the place of ordinary turns, so Sneak meets more and earns no more.
- Full skills: Stalk loses 1.4% in 8 turns, Gather brings 7.9 finds in 17 turns.
- At an area's lowest level 9 to 12% of the fights are lost and under half of the beasts are beaten; four levels above it
  under 1% and nearly all. The hardest areas stay at or under what they were.
- Always ignoring thieves with the gold of 40 fights in the pack costs 0.19 fight's gold per fight.
- Not covered: heroes at levels 1 and 2, whom the fixture cannot build. An earlier model of the rules gave them no
  trouble, and they meet no Champions, tracks or thieves.
- Bosses and the Colosseum are untouched, so their gates stand.

## 11. Saves

Version 18 → 19: adds `lairs` (clues per area), the two skills and `weather`, which continues the old eight-turn period;
drops `weatherTurn`. Nothing else changes.

## 12. Screen and calls

- Explore shows the four stances with the chances of this area, Set out, the Lair and Camp. During a trip it shows the
  place, the hero, the bar, the weather, the last events and, when something waits, the choice with the foe in the picture.
- A foe is seen for 0.9 seconds before its fight opens (2.5 when it can be slipped past, `docs/SPEC-TRIP-EXPANSION.md` section 5). It never opens while the player looks at something else.
- **The way into the fight** (user-directed; form and times `[invented]`, `js/ui/transition.js`): blocks close in on the foe
  in the picture (0.32 seconds), the battle screen is put under them, and they open again (0.36 seconds). Only the closing
  takes the controls away, and a click or key ends it at once. The blocks stay shut until the battle's pictures are there,
  at most 0.5 seconds. A foe that strikes first waits until it can be seen. With reduced motion it is a fade of 0.14 seconds
  each way, and in a hidden page nothing is shown. Camp ambushes and an Eidolon's rival open the same way; the Colosseum does not.
- **Messages that stay** (v1.45.3, user-directed; form `[invented]`): a text that comes only once waits like a choice
  (`kind: 'news'`, answer "Walk on"), so it stays until it is read and the calls below work for it. These are a sign of a
  legend, the story of a road quest after the choice, and what happens at a quest place. Its notification carries the
  text. The log keeps it as well. Routine lines (finds, tracks, Lair clues, whose count stays on the screen) never stop the trip.
  To read back: the Journal has "Read the story" at each active quest and the found signs in the area's chapter in its tab Notes.
- **On another screen** a bar at the top says what waits, with "Go there". **In a hidden tab** the title and icon change.
- **Browser notifications** are off until the player switches them on during a trip; the setting belongs to the browser,
  not to the save. They need a web address with https, so the single-file game does not offer them. The service worker
  shows them, because phones allow no other way.
- Browsers slow down hidden pages and phones stop them after some minutes; missed turns are worked out on return.

## 13. Tests

`tests/test_trip.js` (rules, chances, save), `tests/test_ui_trip.js` (screen, clock, calls), `tests/browser/trips.spec.js`.
