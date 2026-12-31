# Browser tests

Asked by the user on 2026-12-28: "some automated test scripts that we can run after updates to test everything".
The Node suites (`tests/test_*.js`) check rules and data against a fake page. These tests play the published build in
Chromium and check what a player sees. They change nothing in the game.

## Starting them

| What | How |
| --- | --- |
| Everything, on this checkout | `node tests/browser/run.js` |
| One file or one test | `node tests/browser/run.js battles -g "weapon oil"` |
| The short check of the published game | `node tests/browser/run.js --live` |

Playwright 1.63 with Chromium is needed: `npm install --no-save playwright@1.63.0 && npx playwright install chromium`.
The game itself still has no dependencies.

GitHub runs them by itself (`.github/workflows/browser-tests.yml`): on every pull request, on every push to `main`,
before every publish, and the short check on the live site right after a publish. By hand: Actions > Browser tests >
Run workflow. The run's page has a summary that says what failed, in words.

## Rules for the tests

- Press and read what the player sees. `window.Game` only puts a hero in place (`game.hero()`, `heroes.js`) and reads
  content lists (`game.data()`). Never depend on a file name or an internal function: the code may be reorganized.
- Loop over the game's own lists (areas, items, monsters, techs, quests), so new content is covered without a new test.
- Same result every time: `Math.random` is seeded, animations are off (except in `motion.spec.js`), and there are no
  fixed waits. No retries on a checkout: a test that needs one is broken. The live check has one, for the internet.
- Every test also fails on a script error, a missing file, an alert box, or text such as "undefined" or "NaN" anywhere on
  the page (`game.js`). A test that causes one on purpose says so with `game.allow()`.
- `{ tag: '@phone' }` runs a test on a phone screen too, `{ tag: '@live' }` adds it to the check of the published game.

## What they cover

| File | Part of the game |
| --- | --- |
| `new-hero` | Making a hero of both races, keeping it, the tutorial from the first tip to the last |
| `screens` | Every screen and tab for three heroes, every place, hunting in every area, wiki and Version Log |
| `wide` | Menu and bars beside every screen on wide windows, the menu's own tab entries, battles there |
| `towns`, `shops` | Every facility of every town, opened in three ways; every stock item, recipe, technique and blessing |
| `inventory` | Every wearable item, every information window, sorting, discarding, dragging, technique sets, attributes |
| `quests` | Every quest from the Tavern to the reward |
| `curses` | Every cursed item from putting it on to the purified one; taking one off; saying no |
| `battles`, `elements`, `companions`, `motion` | Every command, class, technique, monster and Champion kind; oils, weather, companions; animations on |
| `effects` | Status effects: a technique counting down, and everything at once on four screen sizes |
| `eidolons`, `colosseum` | Finding, binding, walking, naming, the hunting choices, a rival; runs, Trials, Relics, Bounties, Codex |
| `saves`, `offline` | Export, Import, damaged and newer saves, a save of every version since 8; no connection, a new version |
| `pictures` | Every icon, scene and town picture, everything named in the wiki |
| `random` | 1,500 seeded random presses for each of five heroes, on both screens, with checks on the hero after each |

Checked on 2026-12-28 with eleven faults put in on purpose (a missing picture, a dead button, items lost in the Vault,
old saves losing their Vault, a page too wide for a phone, "NaN" in a text, a stuck update, ...): each one was found.

**Not covered:** whether something looks good or reads well, balance (the simulations do that), real phones and other
browsers than Chromium, the old Strato site. Quests take the first choice of class or
item only, an Eidolon's offerings and stories are set up instead of played, and the full-screen button is not pressed.

## When something changes

- **A new save version:** save a mid-level hero with the first version that has it and add the stored text as
  `tests/browser/saves/v<number>.json`. A test fails until it is there.
- **A new kind of town facility:** add its line to `FACILITIES` in `towns.spec.js`; a test says so.
- **A test marked `test.fail`** shows a known bug. It turns red once the bug is fixed; make it a normal test then.
- **A failure in `random`** names the last presses. After a change in content the presses run differently, so it can
  find an old bug at that moment.
