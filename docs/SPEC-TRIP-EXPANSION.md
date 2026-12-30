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

- An event is **open** (`openRoad(c, areaId)`) when the hero has its level, has neither of its quests (active or completed),
  and has room in the Journal (`MAX_ACTIVE_QUESTS`).
- Special event with weight 30 (`road`), at the latest on turn 10 of a trip (`TRIP_ROAD_BY_TURN: 10`).
- The choice names both quests; the third answer is to walk on, after which it can come back on a later trip, not on this one.
- A choice with `needs` hands over the first of those items the hero carries. Without one it is shown, but cannot be chosen,
  and says what is missing.
- `Game.Quests.accept(id, { road: true })` skips the place of the giver and nothing else. Without that option a quest with `road` is
  refused, and no tavern lists it: neither before nor after it is accepted.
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
