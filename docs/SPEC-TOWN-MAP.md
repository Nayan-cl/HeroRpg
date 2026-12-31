# Clickable town pictures

User-directed 2026-12-28: every location of a town clearly recognizable in the town picture, clickable to open it, and
the player's hero in town. Presentation only: no rule, number or save change. All layout numbers are `[invented]`.

**State:** all eight towns have a map (2026-12-28).

## 1. Rules

- One building per facility of the town (`facilities` in `js/data/areas.js`), and no building that opens nothing.
- The same facility has the same emblem in every town, so it is learned once; the building around it fits the town:
  Shop = shield with crossed swords, always with a red and white striped awning (user-directed) and a silver suit of armour,
  Synthesis = green flask, Inn = moon and bed sign, Vault = round iron door,
  Academy = open book, Spirit Shrine = floating blue crystal, Tavern = beer mug, AA Exchange = golden star medal,
  Colosseum = arena gate.
- The picture is always shown whole, never cropped: as wide as the panel and never higher than the window. On a phone held
  sideways the town's name and text stand beside it.
- Every building is a real button with its name on the roof (keyboard, screen readers) and carries the facility's `data-tip`
  name for the tutorial. The facility list stays.
- The Town button of the menu, and a press on the town's picture on the Explore screen, always open this overview, also
  while a facility is open (user-directed 2026-12-29). Above an open facility stands a
  row with "◂ Town" and every place of the town (`facilityTabs` in `js/ui/screen-town.js`, user-directed 2026-12-31).
- Every tap area is at least 44 px on a 360 px wide phone.

## 2. The hero in town

- The hero (`Game.UI.BattleScene.heroPicture`) stands on the square, with the Eidolon that walks along one step behind.
- A press on a building makes them walk there, at most 0.7 s, and then the facility opens. A second press during the walk opens
  at once. With "reduce motion" on, and from the list or the row of places, there is no walk.
- On return the hero stands at the last building. This is not saved.
- The hero is smaller farther up in the picture (`far` in the data), and casts a long shadow to the lower right, as the
  buildings do.

## 3. Data and code

- `towns.<id>.map` in `js/data/battlescenes.js`; screen code in `js/ui/townmap.js`. All `path` lists of a town start at the same
  point. Two paths that share their first points share that part of the walk (`route`).
- A town without `map` keeps the plain picture, or the company picture of `docs/SPEC-EIDOLONS.md`.
- `fronts` holds the outline of a building that a path passes behind, and the height of its base: while the hero's feet are
  farther up than the base, that part of the picture lies over the hero.
- Buildings are listed back to front; where two tap areas overlap a little, the front one wins.
- Pictures: 1356 × 904 (Eldor) or 1440 × 960 or 1536 × 1024, WebP, `assets/scenes/town_<id>.webp`. `tests/test_ui_townmap.js` checks the data.

## 4. Style of the pictures

User-directed 2026-12-28 ("the intended 2d-hd style"): a town is a small three-dimensional scene, not a flat drawing.

- High camera, looking down at about 35 degrees; little or no sky. All houses share one perspective: plain boxes with one
  gable roof.
- Coarse pixel textures of one size on every surface, no outlines, muted colours.
- One strong light from the upper left: long hard shadows, light shafts, lit lanterns. Never evenly lit.
- Blur in front (roofs, a tree, a railing along the bottom edge) and behind, dark corners.
- Every door is reached over visible paving; no path starts at a wall. The square is empty and keeps room for the hero.
- Buildings and ground fit what the place is, and towns must not look alike (user-directed): a vanguard camp is tents on
  trampled earth, a reclamation camp builds with what the forest gives and has hardly any stone, a waystation lies along a road
  and has no square.
