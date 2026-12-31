# Hunter's Notes: the bestiary

Design approved by the project owner on 2026-12-31 ("Build it"). Everything here is **[invented]**. v1.46.0, save 21.
Data `js/data/hunternotes.js`, rules `js/core/notes.js` (`Game.Notes`), screen `js/ui/screen-notes.js` (Journal tab **Notes**).
Nothing in it changes a fight: no bonus, no `rng()` draw. The information button in a fight and the wiki stay as they are.

## 1. State

`character.notes = { monsters: { monsterId: { wins, champions, found: [itemId] } }, paid: { chapterId: true } }`, save v21.
- An entry exists from the first meeting (`Game.Battle.start`), so `wins` can be 0.
- `champions` counts the wins against it as a Champion (hunted beasts are Champions). Such a win counts in `wins` too.
- `found` holds what it dropped for this hero (loot and Thievery's extra roll), claimed or not.
- The Colosseum counts for nothing here: no meeting, no win.

## 2. Chapters

One for each hunting area in the order of `Game.Data.areas`: its regular monsters, then its Lair's boss or its legend. Last, `road`
("The Road"): the monsters with `roaming` that are no legend. A monster that lives in two areas has one page, shown in both chapters.
Every monster is in at least one chapter (tested).

## 3. The page

| Step | Regular | Regular, level 12 or lower | Boss, legend, thief |
|---|---|---|---|
| Name, picture, story, level, element, weak to, resists | met | met | met |
| How it fights | 2 | 1 | 1 |
| Common drops, names / chances | 4 / 6 | 2 / 3 | 1 / 2 |
| Uncommon drops, names / chances | 8 / 10 | 4 / 5 | 2 / 3 |
| Rare drops, names / chances | 12 / 15 | 6 / 8 | 3 / 3 |
| Mastered | 25 wins, 3 as a Champion | the same | 3 wins |

- Common is a listed chance of 10% or more, uncommon 3% or more, rare less (`NOTES_COMMON`, `NOTES_UNCOMMON`).
- A step without drops is left out. The page is **full** when every step it has is reached: at 10 wins without rare drops.
- An item in `found` shows its name at once; its chance waits for its step.
- An unknown drop shows as "Common item", "Uncommon item" or "Rare item".
- Mastered shows the stamp and the hero's own note (`Game.Data.hunterNotes[monsterId]`).

Why these numbers: levelling through an area takes about 13 wins per monster from level 13 on, and 2 to 4 before that. So most of a
page fills by playing, and Mastered takes about twice as many wins plus tracks that lead to Champions (owner: "If it, on average,
masters in normal kill amounts, it doesn't feel like an accomplishment").

## 4. Rewards

- **Chapter complete:** when all its pages are full, once: the gold of ten average fights there (`NOTES_CHAPTER_FIGHTS`), plain
  gold without bonuses. The Road: its area counts as the one the hero is in.
- **Hunter rank:** by the number of Mastered monsters: Tracker 10, Hunter 30, Master Hunter 60, Legend of the Wilds all of them
  (`HUNTER_RANKS`; the last has `count: 'all'`). Shown on top of the Notes, on the Status screen and once on the victory panel.
- No other reward: "The information that you get is also a reward of its own."

## 5. After a fight

`battle.notesNews`: a list of lines, shown on the victory panel under "Hunter's Notes" and not in the battle log: what the page gained,
"Mastered", chapter complete with its gold, a new rank. A win far below the hero's level counts and shows them too.

## 6. Saves from before

Saves only hold a total of wins. Migration v20 → v21 fills in what a save proves: for each monster the highest kill count in
one quest or curse (or the count of a completed quest's kill step), one win for a Lair boss that gave a Legendary class, one for a legend with
a trophy. The rest starts empty. Chapters full by this pay at the next win in them.

## 7. Places, legends and Lairs (v1.48.0, user-directed: "we can combine the wilds and notes tab")

The former Journal tab Wilds is part of the chapters. No rule, number or save change.
- **Chapter list:** highest area first, The Road last. On top the rank, then places found of 66, trophies of 10 and what a trophy
  gives. Each area shows its levels, pages full, mastered, places found, and its legend (signs, track known, trophy won) or Lair
  (clues, known). "Complete" and "Known ground" are marked beside the name.
- **Chapter:** first its places (found: name, opens the text; else "Not found yet") with what all three give, then its legend (signs,
  "Read them"; or the trophy with portrait, name and text) or Lair, then its monsters.
- The legend's name stays hidden until the hero has met or beaten it.
