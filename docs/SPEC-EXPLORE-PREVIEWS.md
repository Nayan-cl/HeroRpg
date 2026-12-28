# Pictures on the Explore screen

User-directed 2026-12-28: "overhaul the explore page to show a small preview of the location, with the text behind a small
information button". Presentation only: no rule, number or save change. Layout numbers are `[invented]`. This replaces the
cards of `docs/SPEC-V1.7-CONTENT-UX.md` section 1; the lock rule there stays.

## 1. What the player sees

- **A card per destination**, in the order of `js/data/areas.js`. On the picture: the name, the level range of the monsters
  (or "Town"), and ⓘ. Under it: the weather now and next, the home element, and Explore or "Requires Level N".
- **What a player needs to choose a place is always in sight.** Only the story text and the element percentages are behind ⓘ.
- ⓘ opens the usual information window: large picture, level range, story, weather and home element.
- Pressing the picture of an open place travels, like Explore. A locked place is grey and its picture does nothing.
- Two cards beside each other on an upright phone, four on a laptop.
- **The current place** has a larger picture, with the walking Eidolon if there is one. A place without
  weather gets the full width. In a town, pressing the picture opens the town screen; it carries no "Town" label and there
  is no separate button (user-directed 2026-12-28).
- After travelling the page jumps to the top, where the place and its commands are.

## 2. Files

- `assets/scenes/preview_<area id>.webp`, 400 × 225, all 30 together 0.45 MB. `tools/cut_previews.py` cuts them from the
  backdrop, or from the town picture around its `focus`. **Run it for every new or redrawn place.**
- Cards use the previews, and each is fetched when it comes near the screen (`docs/SPEC-LOAD-SPEED.md`). The current place and
  the information window use the full picture, one at a time; a hunting area has already fetched its own.
- A place without art, or whose picture fails, keeps a dark frame with its name.
- Code: `placePicture`, `placeFrame`, `openPlaceInfo` and `renderExplore` in `js/ui/screen-explore.js`. Checked by
  `tests/test_ui_explore.js`.
