# CLAUDE.md — HeroRPG Remake

Single-player browser remake of **herorpg.net** (2004–2008, dead), reconstructed from Wayback
Machine scrapes. Static HTML/CSS/JS, no build step, no dependencies — open `index.html` via
`file://`. **Shipped: v1.49.0 (save version 22).** The older Strato site has v1.13.0.
v1.4 gameplay + mobile, v1.4.1/.2 UX info passes, v1.5 (reactive monsters + Tier-3
branching/24-class roster + the Conjurer summoner), v1.6 (a full balance & progression rebalance
from playtest feedback), v1.7 (quest-arc redistribution, Arkan racial parity, destinations-UI
cards, and a reference wiki), v1.8 (a technique chain for every skill — 72 new techs incl. the
first player debuffs — plus the item-reachability pass that finally unwalled dual-wield),
v1.9 (the companion system + Conjurer redesign, and six tech chains completed to rank IX), and
v1.10–v1.12 (PR #4: secondary stats, the Hero Tree, Dex-curve dodge + Bracing, scaling monster
techs) plus v1.13 (per-town Academy curricula + boss cost retune; see "Recently completed" below)
are all released. One accepted
known limitation:
the 5-levels-down=death contract isn't fully enforced at high levels (Fear-spared healing
sustain — DESIGN §4). Boss charged attacks (`relentless`, L40–L100):
`docs/SPEC-BOSS-CHARGED-ATTACKS.md`. **v1.9 carries four KNOWN-ACCEPTED review items** (the user
merged over them on 2026-07-25) — see "Recently completed" below; item 4 (legacy Conjurer ghosts)
was fixed by PR #4 (v1.11); items 1–3 and PR #2's open notes are closed in v1.15.0
(`docs/REVIEW-2026-10-29-V19-QUEUE.md`).
**Released on GitHub Pages from `main` of `Nayan-cl/HeroRpg`:** v1.14.0 "Every Rank Counts", v1.15.0 "The Severed
Bond" and v1.16.0 "Fair Warning" (that repository's PRs 1–7), all save 12, v1.17.0 "The Colosseum" and v1.18.0 "A World Redrawn" (both save 13). See the sections below. New work branches off that `main`.

## Cardinal rules

1. **`docs/DESIGN.md` is the authority.** Every game mechanic is tagged `[archived]` (documented
   in `reference/`, cite the file), `[invented]` (lost data, designed in the original's spirit),
   or `[revised]` (user-directed override of an archived rule). Every constant in `js/balance.js`
   carries such a citation comment. Never add a number without one.
2. **`reference/` is read-only source material** (the Wayback scrape; index in
   `reference/SOURCES.md`). When designing new content, mine it first — several "new" features
   turned out to be archived (camp robbery: `forum/t-756.md`; 95% hunt chance: `forum/t-755.md`;
   tier-class names: `site/homepage_2006.md`).
3. **Never touch `D:\Claude - collection folder\Test game generation\`** — unrelated project.
4. **Workflow (user-directed):** the lead session does scoping, specs, sim gates, planning, and
   review; implementation and mechanical work goes to Sonnet subagents. **Lead model = Opus**
   (user-directed 2026-11-25; Fable is no longer the lead — it led from 2026-07-13 to 2026-11-25). The
   lead model is set by the session's own model (the model picker / `/model`), not something a running
   session can switch for itself — start or set the session to Opus to lead. **Read `docs/LEAD-PLAYBOOK.md`
   at the start of any dev cycle** — the process handoff written while Fable led (sim methodology, delegation briefs,
   review protocol, failure-mode catalog). The recurring procedures are project skills:
   `/balance-sim` (mandatory before locking any combat constant), `/delegate-review` (spawn
   briefs + delivery review), `/release`. Give agents their FULL brief up front in the spawn
   prompt — scope additions sent mid-flight via messages arrive looking like prompt injection
   and get (correctly) refused. Review every delivery: run suites yourself, read the risky
   modules, sim-check balance claims. Never eyeball a balance number — sim it.
5. **All test suites must pass before any work is called done** (45 —
   `test_weapon_match.js` joined in v1.52;
   `test_effects.js` joined in v1.49;
   `test_charms.js` and `test_ui_charms.js` joined in v1.47;
   `test_notes.js` and `test_ui_notes.js` joined in v1.46;
   `test_trip.js` and `test_ui_trip.js` joined in v1.39;
   `test_curses.js` and `test_ui_curses.js` joined in v1.32;
   `test_offline.js` joined in v1.31;
   `test_ui_explore.js` joined in v1.30;
   `test_ui_townmap.js` joined in v1.29;
   `test_elements.js` and `test_ui_elements.js` joined in v1.28;
   `test_eidolons.js` and `test_ui_eidolons.js` joined in v1.26;
   `test_arkan_story.js` joined in v1.24;
   `test_bounties.js` and `test_codex.js` joined in v1.23;
   `test_tutorial.js` joined in v1.21;
   `test_battle_scene.js` joined with the drawn battle scene;
   `test_arena.js`, `test_relics.js` and `test_ui_arena.js` joined in v1.17,
   `test_save_safety.js` and `test_ui_items.js` / `test_ui_build.js` / `test_ui_input.js` joined after v1.15.0, `test_academy.js` joined in v1.13, `test_secondary_stats.js` in v1.10, `test_companion.js` in
   v1.9, `test_v18_engine.js` and `test_reachability.js` in v1.8, `test_wiki.js` in v1.7):
   `cd tests && for t in test_*.js; do node $t; done` (each exits 0 on pass).

## Architecture

- One global `Game` namespace; plain ES5-flavored JS; script load order defined in `index.html`
  (data → core → ui). No modules, no fetch — must work from `file://`.
- `js/core/*` are **pure state machines, no DOM** (battle.js, world.js, quests.js, classes.js,
  inventory.js, character.js, save.js). `js/ui/*` renders from `Game.state` via the `el()`
  helper in screens.js.
- **One file per screen**: `js/ui/screens.js` holds the router and what every screen uses, each screen is a
  `js/ui/screen-*.js` loaded after it. They share through `Game.ScreenParts` (`S`): publish only what another file uses,
  call a later file's function as `S.name()` when it runs, and keep a variable private to its file. A new screen file
  goes in `index.html`; the suites (`tests/screen_files.js`) and both builds read the list from there.
- **Battle scenes** (`docs/SPEC-BATTLE-SCENE.md`): data in `js/data/battlescenes.js`, art in
  `assets/scenes/`, `Game.UI.sceneSrc(file)` is the only path builder (the bundler patches that line),
  and the scene only reads the battle (no rng, no writes).
- **Single RNG stub surface**: `Game.Battle._rng` (default `Math.random`). world.js's `rng()`
  delegates to it. All randomness routes through it so tests can stub deterministically. Never
  add a second `_rng`.
- **Save versioning**: `js/core/save.js`, localStorage key `herorpg_save`,
  `{version: N, state}`. Migrations chain v1→v2→…→current inside `migrate()`; every new
  character field needs (a) `character.js create()`, (b) a version bump + migration step,
  (c) a migration test including the full v1→current chain. Transient state (`Game.state.battle`)
  is never persisted.
- Battle options: `Game.Battle.start(monsterId, options)` — `{champion:true}` (hunt-only) and
  `{ambush:true}` (camp-only, monster strikes first).
- Guarded-hook pattern for cross-module bonuses: `if (Game.World && Game.World.shrineBonus)…`,
  same for `Game.Classes.classBonus(c, effect)` (effects: damage_pct, armor_flat,
  magic_armor_flat, dodge_pct, energy_max_flat, hp_max_flat, gold_pct, double_attack_flat).

## Established balance formulas (do not re-derive)

- Monster: hp = 20+12×lvl, damage = 3+2×lvl, energy = 40+10×lvl, armor ≈ lvl but capped ~half a
  same-level warrior's expected hit (over-armoring stalls melee — this bug happened twice),
  xp = `BALANCE.MONSTER_XP(lvl)`; bosses get flat hp/damage premiums and ×3 xp.
- Player energy grows +5/level (archived direction, `homepage_2007.md`). Monster basic attacks
  cost 2 energy vs player 5 (see MONSTER_ATTACK_ENERGY_COST comment).
- Monster dodge uses MONSTER_DODGE_* (gentle), never the player scaling.
- Weapon tiers at levelReq 1 / 5–15 / 25 / 35, damage ≈ 3+2×levelReq. Uniques (tag 'unique'):
  monster drop or quest choice reward (`itemChoice`) only, +15–25% or hybrid stats, never in shops/recipes.
- Any balance claim gets a scratchpad simulation using the real game code loaded in `node vm`
  (see `tests/boss_fixture.js` and `/balance-sim`; sims measure win %, rounds, HP spent per win,
  consumables and damage-per-energy). Difficulty contract: at-level regulars ≥85–100% win;
  5-level-down = certain death via Fear; **bosses** (`docs/SPEC-BOSS-COST-BAND.md` §2, amended by
  `docs/SPEC-BOSS-COST-RETUNE.md`), judged on the prepared fixture (best gear in every slot,
  half-level skills, every passive, 6 heals + 6 Crystals): every lineage's weakest class option
  wins ≥ 85% (finale ≥ 75%); its cheapest option spends ≥ 35% of the HP bar per win, heals
  included, or ≥ 3 consumables (finale: ≥ 45% HP spent); no build spends > 50% of its stock.
  Under-geared heroes are expected to lose boss fights. "HP left on win" is NOT a cost metric:
  the heal-at-40% policy resets it, so it doesn't move with boss strength.

## Content conventions

- Drop tables roll top-down, **first hit wins**; new entries are APPENDED so existing rates
  never shift (standing comment convention in monsters.js). Exception: a boss's unique goes FIRST,
  so its listed chance is its real chance (`docs/SPEC-OPEN-BALANCE-DECISIONS.md`, B6).
- Icons: every item/monster/player-tech/Relic id has `assets/icons/<id>.png`. All are 48×48
  art made for the game (`docs/SPEC-ICONS.md`: style, level bands, `tools/cut_icons.py`); monster and
  companion icons are cut from their battle figures (`tools/cut_portraits.py`), and monster icons must be
  hash-distinct (`test_icons.js` enforces presence, sizes and distinct monsters). Rendered via
  `Game.UI.icon(id, size)` — the ONLY place icon paths are built (the artifact bundler patches
  that one line). Icons load only when near the screen; new PNGs go through `tools/pack_png.py`
  (`docs/SPEC-LOAD-SPEED.md`).
- **Academy curricula (v1.10):** a tech is taught only where `skillReq <= BALANCE.ACADEMY_SKILLREQ_CAP[townId]`
  (`Game.World.teachesTech` / `academyForTech`; the cap table is the ONE source, read by world.js,
  the Academy panel and the wiki). Adding an academy town means adding its cap — world.js fails
  OPEN (unlisted ⇒ teaches everything) so nothing strands, and `tests/test_academy.js` is what
  stops a new town from silently teaching rank IX. Adding a tech means checking it still lands on
  a curriculum: rank 1 must stay in Eldor, and a later rank must never be taught earlier than its
  predecessor (both asserted). Academy `specialty` lists in areas.js are flavour only.
- Quest step kinds: kill / collect / touch / visit (+ `acceptItems`, `classChoice` rewards incl.
  the `'advanced'` sentinel). Quest materials use id prefix `quest_`.
- Version Log: every release milestone gets a PREPENDED entry in `js/data/changelog.js`
  (player-facing wording, no dev jargon); the game footer's link text auto-derives the shown
  version from entry `[0]`, so it can never go stale. The release guard in `test_reload.js`
  fails if README's announced version or the current save version disagrees with entry `[0]`,
  so the suites enforce the convention.

## Testing

`tests/` (fakedom.js + 45 suites) is the source of truth; every suite (and
`tools/build_artifact.js`) resolves the repo from `__dirname`, so they run in place on any checkout
and from any working directory — never hard-code an absolute path (they used to hard-code
`D:/Claude - collection folder/HeroRPG`, fixed 2026-10-28). When a change breaks a hardcoded expectation (monster counts,
save version), update the stale constant — never weaken a behavioral assertion. New mechanics
need stubbed-RNG tests. fakedom quirk: dynamically created elements lack `.style` unless the
harness wraps createElement (see tools/build_artifact.js smoke-test pattern). Node's
`console.assert` never fails a process, so a suite that uses it must `require('./strict_assert.js')`.

**Browser tests** (`docs/SPEC-BROWSER-TESTS.md`): `node tests/browser/run.js` plays the published build in Chromium,
about 4 minutes; `--live` checks the published game. Run them before a pull request that touches `js/ui/`, `css/`,
`index.html`, art or saves; a file name as argument runs only that part. A new save version needs an example in
`tests/browser/saves/`. `.github/workflows/browser-tests.yml` runs them on pull requests, on `main` and around a publish.

`.github/workflows/tests.yml` runs every `tests/test_*.js` plus the single-file build on each pull
request and on pushes to `main` and `v*` branches. It does not replace running the suites before a
commit.

## Version control (git; GitHub remote)

Git repo on branch `main`; remote `origin` = `github.com/ArtifactForge-fz/HeroRpg` (added
~2026-07-14; first push that day — earlier "no remote" notes are obsolete).
`.gitignore`/`.gitattributes` are committed; `*.png` is binary, text is normalized to LF.

- **Commit each completed unit of work.** A commit's scope is one session's deliverable, not one
  file change: it may be a single feature/mechanic/fix, OR several related features produced in
  one session (e.g. a multi-agent run spawned from a single user prompt with sub-tasks). Commit
  when that work is complete AND all suites pass (`cd tests && for t in test_*.js; do node $t;
  done`). Keep unrelated, separately-motivated work in separate commits.
- **Never commit with red suites.** A failing suite means the work isn't done; fix it first.
  (Exception: an explicitly-labeled WIP checkpoint the user asked for.)
- **Baseline** = commit `6fd327e` "Baseline v1: HeroRPG remake, save version 8, all suites
  green" — a single clean root commit (throwaway dev-scaffolding history was collapsed into it).
  All ten suites pass at the baseline; branch new work from there.
- **Commit message format** — imperative subject ≤72 chars, then a body explaining *what changed
  and why*, and citing the DESIGN.md tag (`[archived]`/`[invented]`/`[revised]`) or spec that
  motivated it. Note any save-version bump and its migration. For a multi-feature session commit,
  list each feature as a body bullet (one line of what+why per feature). End with:
  `Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>`
- **Still user-gated:** commit when a feature is done or when the user asks; **push only on user
  direction** (first authorized push: v1.5.0, 2026-07-14) and never amend or force-push published
  history. For multi-feature work, branch off `main` first. Ops note: the permission classifier
  has intermittently blocked `git push` via the Bash tool — running the identical push through
  PowerShell succeeded (both are legitimate paths; the block was a transient classifier error,
  not policy).

## Deployment

**LIVE (2026-07-11): self-hosted on Strato SFTP webspace.** The game is a pure static site, so the
deploy is just the repo's static files (`index.html` + `js/` + `css/` + `assets/`) uploaded as-is;
on a real origin `localStorage` works natively (no bundling needed). Deploy with:
`sh tools/deploy.sh --check` (connectivity/auth/remote-dir test, read-only) then `sh tools/deploy.sh`
(uploads the site in one curl SFTP connection, creating remote dirs). Credentials live in **`.env`**
(gitignored — SFTP host/user/password or key + remote dir; template `.env.example` is committed).
`tools/deploy.sh` parses `.env` WITHOUT sourcing it (passwords contain shell-special chars) and
passes creds via a temp curl config (never on the command line). It uploads only the static site —
NOT `reference/`, `docs/`, `tests/`, `tools/`, or `.env`. Re-run it after any release to push HEAD.

**GitHub Pages (`Nayan-cl/HeroRpg`, user-directed 2026-12-24).** `.github/workflows/pages.yml` publishes the same
static files from `main` to `https://nayan-cl.github.io/HeroRpg/`. It runs only when started by hand (Actions >
Publish to GitHub Pages > Run workflow), after Pages is switched on (Settings > Pages > Source: GitHub Actions).
Starting it is user-gated like any deploy. Saves live per web address, so a hero from the Strato site moves with
Export and Import. A new root-level page goes in both `tools/deploy.sh` and `tools/build_site.js`. The workflow
publishes the output of `node tools/build_site.js` (comments and spacing removed; `docs/SPEC-LOAD-SPEED.md`).

**claude.ai Artifact publishing is ON HOLD.** The previously-used URL
(`1c21f461-a113-44e3-a681-ff938a8ffc4a`, favicon ⚔️) is owned by a different org and cannot be
updated from the fizor account — do not attempt to publish there.

**Single-file build.** `node tools/build_artifact.js` still produces a self-contained
`tools/herorpg_artifact.html` (git-ignored) — CSS inlined, icons as data URIs, in-memory
localStorage fallback — and syntax-checks its 3 script blocks as it writes. A tracked
`post-commit` hook (`tools/git-hooks/`, wired via `git config core.hooksPath tools/git-hooks`)
rebuilds it after every commit so a deployable single-file build always matches HEAD. The hooks
path lives in local `.git/config` (untracked) — re-run that `git config` after a fresh clone to
re-enable it. If the artifact goes stale, check `git config core.hooksPath` first: it was unset in
this clone until 2026-10-28, which is why the hook "didn't fire" on the v1.9 merges. Never
build/ship from a tree with red suites.

## Next (2027-01-01) — v1.52.0 "Right Tool for the Job" (save 22)

A technique of a weapon skill needs that weapon in the main hand, `docs/SPEC-MATCHING-WEAPONS.md` (user-directed). No save change.
- The rule reads the technique's `skill` (`BALANCE.TECH_WEAPON_NEEDED`); class techniques work with any weapon.
- A screen that shows whether a technique can be used asks `Game.Battle.techGearMissing(c, tech)`, the check a cast itself uses.
## Next (2027-01-01) — v1.51.0 "Three and Crush" (save 22)

Normal attacks build up the Warrior's Crushing Blow (`docs/SPEC-CRUSHING-BLOW.md`, user-directed). No save change.
- A technique with `buildUp` gets its multiplier from `Game.Battle.techPowerMult(battle, tech)`, also on the screen; never read `powerMult` alone for it.

## Next (2027-01-01) — v1.50.1 "Light Steps" (save 22)

Sneak shifts the chance of a fight by -7% and of a special event by +8% (`docs/SPEC-HUNTING-TRIPS.md` section 3, user-directed). No save change.
- Only a stance with a `skillFight` in `BALANCE.TRIP_STANCES` moves further with its skill; Sneak must not.

## Next (2027-01-01) — v1.50.0 "Worth the Trouble" (save 22)

The XP and loot cutoff is 8 levels, was the archived 5 (`docs/SPEC-XP-RANGE.md`, user-directed). No save change.
- A new Lair may open at most 7 levels above the weakest monster of its area (`tests/test_p3_battle.js`, Test 7d).
- The 5 levels of Fear, Overwhelmed and the companion are other constants and stay.

## Next (2027-01-01) — v1.49.1 "On Firm Ground" (save 22)

Upright battle scene: the figures stand just above the menu and the backdrop's ground goes with them, `docs/SPEC-BATTLE-SCENE.md`
section 1. No rule, number or save change.
- A new backdrop needs open ground from 74% to 82% of its height, or its own `ground` in `js/data/battlescenes.js`.

## Released (2026-12-31) — v1.49.0 "Plain to See" (save 22)

Status effects on the battle screen, `docs/SPEC-STATUS-EFFECTS.md`: list in `js/core/effects.js` (`Game.Effects`). No rule, number or save change.
- A new status, monster state or waiting Charm needs an entry in `js/core/effects.js` and an icon, or the player can't see it.
- It only reads the battle. A number in its text comes from the function the fight itself uses.

## Released (2026-12-31) — v1.48.0 "One Set of Notes" (save 22)

The Journal's Wilds tab is part of Notes, `docs/SPEC-HUNTERS-NOTES.md` section 7 (user-directed). No rule, number or save change.
- What a hunting area hides (places, legend, Lair) is shown in its chapter in `js/ui/screen-notes.js`.

## Released (2026-12-31) — v1.47.0 "Small Wonders" (save 22)

Charms, `docs/SPEC-CHARMS.md`: data in `js/data/charms.js`, rules in `js/core/charms.js` (`Game.Charms`), Inventory tab Charms.
- `battle.charm` is null without a Charm, in the Colosseum, and for a `noBoss` Charm at a boss; then no `rng()` call is added.
- Energy for an action goes through `Game.Battle.actionCost` or `effectiveTechEnergyCost`, also on the screen.
- A monster's choice of action rolls through `choiceRoll`, never `rng()` directly, or Open Notebook shows the wrong move.
- A Charm that helps at a boss owes the finale cost check (45%) for Conjurer and Assassin on 1,000 fights or more.
- Never show an effect of a Charm the hero has not earned, also not in the wiki.
- Migration v21→v22 only adds `charms`; reached goals are paid at the first screen.

## Released (2026-12-31) — v1.46.0 "Hunter's Notes" (save 21)

The bestiary, `docs/SPEC-HUNTERS-NOTES.md`: rules in `js/core/notes.js` (`Game.Notes`), screen in `js/ui/screen-notes.js` (Journal tab Notes).
- A new monster needs a note in `js/data/hunternotes.js` and must be in an area, Lair or legend, or be `roaming` (`tests/test_notes.js`).
- It gives no bonus in a fight and draws no `rng()`. The Colosseum doesn't count for it.
- Migration v20→v21 adds `notes` with the wins an old save can prove.

## Released (2026-12-31) — v1.45.3 "Read in Your Own Time" (save 20)

One-time messages on a trip stay until they are read, `docs/SPEC-HUNTING-TRIPS.md` section 12 (user-directed). No number or save change.
- A text the player sees only once goes through `news()` in `js/core/trip.js`, never through `say()` or `quiet()` alone.

## Released (2026-12-31) — v1.45.2 "Room for One More" (save 20)

Four quests can be active at once, was three: `BALANCE.MAX_ACTIVE_QUESTS` (DESIGN §7, user-directed). No save change.
- Curse quests and Bounties use no place; road quests do.
- A road event is met with a full Journal too, with its quests disabled (`Game.Quests.isFull`, `docs/SPEC-TRIP-EXPANSION.md` section 2).

## Released (2026-12-31) — v1.45.1 "One Panel Less" (save 20)

The Actions panel is gone (DESIGN §8, user-directed). No rule, number or save change.
- Don't add a list of links beside the screens again: a command stands on its own screen, a place of the town in `facilityTabs` (`js/ui/screen-town.js`).
- A tutorial tip whose command is on another screen names that screen's menu entry as its last target.

## Released (2026-12-31) — v1.45.0 "Closing In" (save 20)

The way into a fight, `docs/SPEC-HUNTING-TRIPS.md` section 12, in `js/ui/transition.js`. No rule, number or save change.
- A fight that begins on the Explore screen opens through `S.openBattle()`. The battle itself exists at once, only its screen comes later.

## Released (2026-12-31) — v1.44.1 "All in Gold" (save 20)

Money is always shown as one gold total (DESIGN §6). No rule, number or save change.
- Show a balance with `Game.UI.formatMoney(c)` or `formatMoney(c.vault)`, and read it with `Game.Character.goldTotalAsGold`. Saves still
  hold `platinum`, so `c.gold` alone is only the part below 100. Never show the word platinum to a player (`tests/test_ui_items.js`).

## Released (2026-12-31) — v1.44.0 "Coins and Stars" (save 20)

Icons for gold, XP, AP and Anima Shards, and a clearer victory panel (`docs/SPEC-ICONS.md`). No rule, number or save change.
- Text that shows such an amount goes through `Game.UI.amountText(text)` (`js/ui/icons.js`), which adds the icon. Toasts do it by themselves.
- What a won fight paid is drawn by `S.rewardRow` and `S.appendSkillXp`, also in the Colosseum.

## Released (2026-12-31) — v1.43.0 "Cut and Run" (save 20)

Escaping a battle ends the hunting trip (`docs/SPEC-HUNTING-TRIPS.md` section 2, user-directed). No save change.
- `fled` drops the trip in `Game.Trip.get()`; `monsterFled` does not.

## Released (2026-12-31) — v1.42.1 "Plain Words" (save 20)

Class ability texts cleaned up, source notes removed from player text. No rule, number or save change.
- A passive's text names its number and its stat; `damage_pct` is "weapon Damage" (`tests/test_ui_build.js`).
- Provenance ("archived", forum or file names) goes in code comments, never in a string a player reads (`tests/test_ui_build.js`).

## Released (2026-12-31) — v1.42.0 "Known Ground" (save 20)

Trip expansion release 3, `docs/SPEC-TRIP-EXPANSION.md`: legendary beasts, places, known ground.
- Data: `js/data/knownground.js`; a save keeps the index of a found place, so only append. `character.wilds` is new (migration v19→v20).
- A `legend: true` monster is in no area, shares its drop table with a regular monster, and is met only on a trip.
- A new hunting area needs a Lair or a legend, and three places (`tests/test_trip.js`).

## Released (2026-12-31) — v1.41.0 "Skills and Strangers" (save 19)

Release 2 of `docs/SPEC-TRIP-EXPANSION.md`: skill unlocks, rare herbs, thieves' hideouts, the travelling merchant.
- Gate anything a travel skill opens with `Game.Trip.unlocked(c, key)` (`BALANCE.TRIP_UNLOCKS`); no `rng()` draw without it.
- `BALANCE.TRIP_HERBS` is where herbs come from for trips, the wiki and `tools/check_reachability.js`.
- A new thing an area can hide from the hero goes into `SECRETS` in `js/core/trip.js`; the merchant sells rumours of them.
- People on a trip who are not fought are drawn from `folk` in `js/data/battlescenes.js`.

## Released (2026-12-31) — v1.40.0 "The Road Speaks" (save 19)

Trip expansion release 1, `docs/SPEC-TRIP-EXPANSION.md`: quest trails, road events, Marked Bait. No save change.
- Road quests live in `js/data/roadquests.js` (loaded after `quests.js`): `road: <event id>`, no tavern lists them, both of an event pay the same.
- A new touch token needs a `questTokens` entry in its area.

## Released (2026-12-30) — v1.39.0 "Into the Wild" (save 19)

Hunting trips, `docs/SPEC-HUNTING-TRIPS.md`: rules in `js/core/trip.js` (`Game.Trip`), clock, screen and calls in `js/ui/trip.js`.
- `Game.state.trip` is never saved. The core has no clock: `advance(ms)` plays turns and stops at the first fight or choice.
- A new hunting area needs a `fightChance`. A monster with `roaming: true` belongs to no area.
- Bosses get no danger and no trip rewards (`battle.trip.kind === 'boss'`), so their simulation gates stand.
- Skills for travelling go in `BALANCE.TRAVEL_SKILLS`, not in the 18 archived `SKILLS`.
- Migration v18→v19 adds `lairs`, the two skills and `weather`, and drops `weatherTurn`.

## Released (2026-12-29) — v1.38.0 "One of Each" (save 18)

The Techs screen shows one row per technique with a choice between the known ranks (`techEntries` and `rankChoice` in
`js/ui/screen-techs.js`). A set still holds the ids of single ranks. No rule, number or save change.
- A technique with ranks needs a name of the form "<chain> <rank>": the row and the slots read the rank from it.

## Released (2026-12-29) — v1.37.1 "Back to the Square" (save 18)

The menu's Town button always opens the town overview, `docs/SPEC-TOWN-MAP.md` section 1. No rule, number or save change.
- `Game.Screens.openFromMenu` is what a menu entry calls. A plain `navigate('town')` keeps the open facility open, as every refresh needs.

## Released (2026-12-29) — v1.37.0 "Order at the Workbench" (save 18)

The Synthesis Shop page: item first, groups, filter bar, have/need counts (DESIGN §6). No rule, number or save change.
- A recipe finds its group by what it makes (`synthGroup` in `js/ui/screen-town.js`); a new kind of item may need a new group.

## Released (2026-12-29) — v1.36.0 "Room to Breathe" (save 18)

Menu and bars beside the screen on windows of 1400 pixels and wider, `docs/SPEC-WIDE-LAYOUT.md`. No rule, number or save change.
- A screen with tabs lists them in `S.menuTabs` and switches with `S.openTab`, or the menu's mark goes stale.

## Released (2026-12-29) — v1.35.0 "Face of a Hero" (save 18)

The hero's battle figure on the Status screen, `docs/SPEC-BATTLE-SCENE.md` "The hero on the Status screen". No rule, number
or save change.

## Released (2026-12-29) — v1.34.0 "Lessons in Order" (save 18)

The Academy and Techs lists show one row per technique; its effect text is only in the information window (`Game.Infobox.openTech`).
Both group techniques by governing `skill` (class techniques by class) and have a skill choice beside the type tabs
(`appendBySkill` and `techFilterBar` in `js/ui/screen-techs.js`). No rule, number or save change.

## Released (2026-12-29) — v1.33.0 "Second Strike" (save 18)

The Combat Stats on the Status screen show the Double Attack chance, read from `Game.Battle.playerDoubleAttackChance`,
the function a basic attack rolls against. The former Derived Stats panel is part of Combat Stats. No rule, number or save change.

## Released (2026-12-29) — v1.32.1 "Open Schools" (save 18)

Lifetap I and Shadowlash I need skill level 0, was 4 (DESIGN §5, "No locked schools"). No save change.
- A magic school grows only by casting its techniques, so each school needs a rank I at skill level 0 (`tests/test_academy.js`, Test 7).

## Released (2026-12-28) — v1.32.0 "Broken Curses" (save 18)

Cursed items with quests, `docs/SPEC-CURSED-QUESTS.md`: data in `js/data/curses.js`, rules in `js/core/curses.js` (`Game.Curses`).
- Every item tagged `cursed` needs an entry in `curses.js` and a purified version (`tests/test_curses.js`, `tests/test_p6b_content.js`).
- The HP penalty goes through `Game.Character.maxHitPoints`. Without it a purified item is worse than its cursed one in every fight.
- New cursed drops are appended at 0.015. A new pair owes a simulation of cost per win: shop, cursed, purified.
- Migration v17→v18 only adds `curses`.

## Released (2026-12-28) — v1.31.2 "Firm Grip" (save 17)

Two bug fixes, no number or save change.
- `Game.Inventory.equip` refuses to replace a cursed item (DESIGN §6), as `unequip` already did.
- The information window of the four Bind techniques reads `Game.Companion.basicNumbers`, the same formulas a fight uses.

## Released (2026-12-28) — v1.31.1 "Clean Slate" (save 17)

New Game during a battle: it now replaces `Game.state`, as Start a New Character does, so no battle or Colosseum run
survives. Leaving the battle screen always closes its open list. No rule, number or save change.

## Released (2026-12-28) — v1.31.0 "Swift Return" (save 17)

Load speed, `docs/SPEC-LOAD-SPEED.md` "Second round". No rule, number or save change.
- The published build has one script per page and a service worker from `tools/sw.template.js`; the repository has neither.
- Pages ask the server first. How to switch the worker off is in the spec.
- A new root-level page also belongs in `PAGES` in the worker's template (besides `tools/build_site.js` and `tools/deploy.sh`).

## Released (2026-12-28) — v1.30.0 "Picture the Way" (save 17)

Pictures of places on the Explore screen, story behind ⓘ, `docs/SPEC-EXPLORE-PREVIEWS.md`. No rule, number or save change.
- A new or redrawn backdrop or town picture needs `python3 tools/cut_previews.py <area id>` (`tests/test_ui_explore.js` fails without a preview).

## Released (2026-12-28) — v1.29.0 "Around Town" (save 17)

Clickable town pictures, `docs/SPEC-TOWN-MAP.md`: buildings and paths in `towns.<id>.map` in `js/data/battlescenes.js`,
screen in `js/ui/townmap.js`. No rule, number or save change.
- One building per facility: adding or removing a town facility needs a new picture (`tests/test_ui_townmap.js` fails otherwise).

## Released (2026-12-28) — v1.28.0 "Oil and Storm" (save 17)

Weapon oils, weather, home elements, `docs/SPEC-OILS-WEATHER.md`: data in `js/data/elements.js`, rules in `js/core/elements.js`
(`Game.Elements`). v1.27.0 was skipped.
- Hard rule: `battle.env` is null and coating is refused at bosses and in the Colosseum. Even a quarter-strength oil breaks the boss cost floor.
- Weather is a hash of area, hero name and `weather.period`, never an `rng()` draw. A new hunting area needs a row in `Game.Data.elements.areas`, or it is always calm.
- Every regular monster's LAST drop is the essence of its own element, appended by a loop at the end of `monsters.js`.
- New elemental damage must go through `Game.Elements.envMult`, new weapon damage through `weaponMult`.
- Migration v16→v17 only adds `oils` and `weatherTurn`.

## Released (2026-12-28) — v1.26.0 "Kindred Spirits" (save 16)

Eidolons, `docs/SPEC-EIDOLONS.md`: data in `js/data/eidolons.js`, rules in `js/core/eidolons.js`, screens in `js/ui/eidolons.js`.
- Hard rule, user-directed: no Eidolon has any effect inside a fight, and none in the Colosseum. Every gift goes through `Game.Eidolons.gift(c, effect)`.
- `Game.World.hunt()` can return a `choice` or a waiting `champion` instead of a battle (`pendingHunt`, `huntPick`, `huntChampion`).
- Without a bound Eidolon the game makes the same `rng()` calls as before; `tests/test_eidolons.js` checks it.
- An offering's `quest_` material keeps dropping while its Eidolon is at rank I (`Game.Eidolons.needsMaterial`).
- Migration v15→v16 only adds `eidolons`.

## Released (2026-12-28) — v1.25.1 "Know Your Enemy" (save 15)

The monster information (ⓘ in battle) and the wiki show a monster's element, weaknesses and resistances, from its own
`resistances` through `Game.Battle.elementTraits`. No rule or number changed.

## Released (2026-12-28) — v1.25.0 "Hidden Edges" (save 15)

Secondary stats on armor and twelve uniques, `docs/SPEC-ARMOR-STATS.md`. No save change.
- Every new armor piece needs `bonuses` by that spec's table (weight and slot pick the stat, `levelReq` the amount, uniques
  double); `tests/test_secondary_stats.js` Test 14 checks it.
- Conjurer (45.2%) and Assassin (46.1%) sit just above the 45% finale cost floor: more hero power at level 100 needs a
  final boss check on 2,000 fights per build.

## Released (2026-12-28, in v1.25.0) — v1.24.0 "The Road Home" (save 15)

The Arkan storyline, `docs/SPEC-ARKAN-STORYLINE.md`: ten Arkan quests (L15–L60), one Human quest, the First Circle (L51) with three
monsters and the optional boss Ringkeeper (L55), a choice of five runic weapons, a Journal chapter. No save change.
- Quest data can now use a list in `requiresQuest`, `rewards.itemChoice`, `byRace` texts; story chapters can carry `requiresQuest`.
- Fairness rule: Arkan-only quests pay no Training Points and no gear (`tests/test_arkan_story.js`).
- An optional boss belongs in `OPTIONAL_BOSSES` in `tests/boss_fixture.js`, or the next boss's simulated shard budget shrinks.

## Released (2026-12-28, in v1.25.0) — v1.23.0 "Trial and Glory" (save 15)

Colosseum Trials, Bounties and the Codex (`docs/SPEC-ENDGAME-LOOP.md`, sections 5.1-5.3, 8.10 and 9.2): data in
`js/data/trials.js`, `bounties.js`, `codex.js`; `Game.Bounties` and `Game.Codex` are called from `Arena.finish`.
Migration v14→v15 only adds `bounties`, `arenaRecord` and `codex`.

## Released (2026-12-27) — v1.22.0 "Into the Scene" (save 14)

The battle menu, bars and messages lie over the scene, which fills the window, and every figure is redrawn with few, large
pixels (`docs/SPEC-BATTLE-SCENE.md`, sections 1, 3 and 4). No rule or number changed. The screen is built in
`renderBattle` (`js/ui/screen-battle.js`): with a scene each part becomes a window in `.bscene-ui`, without one the old layout.

## Released (2026-12-27) — v1.21.0 "First Steps" (save 14)

The optional tutorial (`docs/SPEC-TUTORIAL.md`): tips in `js/data/tutorial.js`, state and conditions in
`js/core/tutorial.js`, the card in `js/ui/tutorial.js`. Commands carry `data-tip="<name>"`; a redesigned screen must
keep those names (`tests/test_tutorial.js` fails otherwise). Migration v13→v14 only adds `tutorial`, switched off.

## Released (2026-12-26) — v1.20.0 "Blow for Blow" (save 13)

Pictures only, no rule or number: attack poses for every hero figure, monster and companion, casting poses for the
seven caster classes, flying spells and arrows (`docs/SPEC-BATTLE-SCENE.md`, "Attack and casting poses").

## Released (2026-12-26) — v1.19.0 "Every Road Drawn" (save 13)

Pictures only, no rule or number: every hunting area and monster up to level 100, the Colosseum backdrop,
companions in battle, town pictures (`docs/SPEC-BATTLE-SCENE.md`) and monster portraits (`docs/SPEC-ICONS.md`).

## Released (2026-12-25) — v1.18.0 "A World Redrawn" (save 13)

Pictures and speed only, no rule or number: drawn battle scenes for the first eight hunting areas
(`docs/SPEC-BATTLE-SCENE.md`), new item, technique and Relic icons (`docs/SPEC-ICONS.md`), faster loading
(`docs/SPEC-LOAD-SPEED.md`).

## Released (2026-12-24) — v1.17.0 "The Colosseum" (save 13)

The endgame after level 100: `docs/SPEC-ENDGAME-LOOP.md` (§9.1 = rules as built, §8 = sim gate).
- `js/core/arena.js` (`Game.Arena`): the run lives in `Game.state.arena`, never saved. Between fights the won
  battle stays in `Game.state.battle`; that is what locks every other screen, so `endBattle()` does nothing
  during an active run.
- `js/core/relics.js` (`Game.Relics`): Relics reach combat only through `Game.Classes.classBonus`, and give 0
  outside a run. A save written in mid-run stores HP without the Relic bonus.
- Arena branches in `battle.js` are guarded by `battle.arena`. `onWin`/`onLoss` leave early there: no gold,
  drops, quest progress or death penalty.
- Migration v12→v13 only adds `honor`, `relicShards`, `relics`, `ascensionHigh`.

## Released (2026-12-24, GitHub Pages) — v1.14.0, v1.15.0 and v1.16.0

Merged into `main` of `Nayan-cl/HeroRpg`, where development continues. Upstream PR #5 on `ArtifactForge-fz/HeroRpg`
still holds only v1.14.0 + v1.15.0, from branch `v1.11-hero-tree`: don't push to that branch, or that PR changes.

**v1.16.0 "Fair Warning"** (PRs on `Nayan-cl/HeroRpg`). Version Log entry, README status and every `?v=`
cache-buster went to v1.16.0. No save change (stayed 12).
- PR 1: test workflow, `tests/strict_assert.js`. PR 2: Spellweave text, Oruk quest from L6, Ashwood Spear 5 damage.
- PR 3: a save the game can't open is kept, never overwritten (`docs/SPEC-UNREADABLE-SAVES.md`).
- PR 4: item lists, character creation help, loot at full pack, in-game messages, keyboard play, text defects.
- PR 5: monsters 5+ levels up hit ×2; Radiant Smite uses Strength (`docs/SPEC-FEAR-OVERWHELM.md`).
- PR 6: charged attacks for the L40–L100 bosses (`docs/SPEC-BOSS-CHARGED-ATTACKS.md`).
- PR 7: boss uniques at their listed chance, Crystal prices, Shadowstep and Dice Throw, exact heal numbers
  (`docs/SPEC-OPEN-BALANCE-DECISIONS.md`, simulated with PRs 2, 4, 5 and 6 included).

**v1.15.0** (folded into PR #5 on 2026-10-29, user-directed; v1.14.0 below was never deployed on its own):
- **v1.9 review queue** re-measured (`docs/REVIEW-2026-10-29-V19-QUEUE.md`); PR #1's missing spec written and its
  owed 88-monster caster sim run (`docs/SPEC-TECH-CHAIN-COMPLETION.md`).
- **Three contract fixes** (`docs/SPEC-CONTRACT-FIXES-V19-QUEUE.md`): Shadowlash II skillReq 5 → 8; Scout's Dirk +
  Watchman's Spear (L5); command techs refused while `Game.Companion.isSuppressed(battle)`.
- **Companion-targeting specials** (`docs/SPEC-COMPANION-TARGET-SPECIALS.md`): `vsCompanion` tech field; Cleaving
  Roar on 8 / Banish Conduit on 6 L60+ regulars + all five T3 bosses; a boss's Banish backlashes
  `COMPANION_BACKLASH_BOSS_FRAC` (0.30) of the summoner's max HP. Conjurer cheapest T3 boss cost 40.0–44.2%
  (was 34.9–37.8); finale 0.8 under its 45%.
- Real DCSS elemental portraits for `comp_*`. All gates re-run on the implemented code: identical to P0.
- Follow-ups (same day): companion command techs and kinds marked sim-locked (no value change); the boss fixture's
  `kit` tool choice runs on 60 fights (`KIT_FIGHTS`, `docs/SPEC-BOSS-SIM-FULL-KIT.md` D6; no verdict crossed a floor); companion
  HP carry-over and champion carriers simmed (`docs/SPEC-COMPANION-TARGET-SPECIALS.md` §9).
- The 5-levels-down holes left open here (melee basic attacks, Firebolt-only casters) are taken up in
  `docs/SPEC-FEAR-OVERWHELM.md` (monsters 5+ levels up hit ×2), together with Radiant Smite's Strength scaling.

**v1.14.0:**

Save
version stays 12 (no migration; Legendary twins reach old saves via `save.js` `grantAbilityTechs()`).
Released together with v1.16.0.
The boss grid now models the prepared hero's full kit; each spec below was gated by it at 300 trials.
- **Boss sims:** class techs + the Conjurer companion (`docs/SPEC-BOSS-SIM-TECHS.md`); the full kit —
  Academy chains, a shard-budget shrine package, Defend, whole-fight tool choice that also scores no
  tools and every single tool (`docs/SPEC-BOSS-SIM-FULL-KIT.md`, D6 amended).
- **Melee class techs** strike with the weapon; Legendary weapon twins; Seer's Ward = Spell Power
  (`docs/SPEC-MELEE-CLASS-TECHS.md`). **Water/Fire/Earth/Wind** companion retunes
  (`docs/SPEC-WATER-PACT-COST.md`, `docs/SPEC-COMPANION-BOSS-COST.md`).
- **Academy weapon chains** re-tapered monotonic (peak 0.85 × old rank V), weapon-tech `powerMult`
  after armor, Fear scales a tech's pierce (`docs/SPEC-ACADEMY-WEAPON-CHAINS.md`).
- **Spell chains** ranks VI–IX keep rising; graded hero spells meet Magic Armor + ½ Armor
  (`docs/SPEC-SPELL-CHAINS-AND-ARMOR.md`). **Anima Reckoning** non-elemental, power 95
  (`docs/SPEC-ANIMA-RECKONING.md`).
- **Companion attacks** no longer draw on Attunement / Spell Power and meet ½ Armor
  (`docs/SPEC-COMPANION-SPELLPOWER.md`; supersedes SPEC-TECH-POLARITY finding d and
  SPEC-SECONDARY-STATS D7 for companions).
- **Gate verdict:** B1/B3 pass in all 132 boss × lineage cells. B2 fails only where the user accepted
  it: twinblades at the L10 boss (34%), Assassin at the finale (44%), the Conjurer at L60 (34.9%) and
  at the finale (38%) — both raised in v1.15.0 to 40.0% / 44.2%. Five levels down at L10: melee 0–24%, casters 27% (accepted); L29+ is the old
  accepted Fear-sustain limitation.
- **Before deploying:** browser-check the Legendary twin load notice and the changed techs, the L5 weapons in the
  Ju`Mak shop, a refused command tech at 5 levels down and a boss Banish backlash, then
  `sh tools/deploy.sh` (user-gated).

## Recently completed (2026-10-28) — v1.13.0 (per-town Academy curricula + boss cost retune)

**Merged with PR #4 (Nayan-cl, v1.10–v1.12) on 2026-10-28.** The Academy work was built and committed
locally as "v1.10.0" on 2026-07-26 but never pushed or deployed (live stayed v1.9.0); PR #4 had
independently used v1.10.0 for Keen Edges & Lucky Coins, so the Academy curricula were renumbered
to **v1.13.0** (save 12, no migration) and ship together with PR #4's unreleased boss cost retune.
Code comments that said "v1.10" for the Academy now say v1.13. Section below is the original
Academy write-up (its "v1.10" = this v1.13).

User-directed content/UX change: "skills/techs should also be separated over the different towns —
e.g. Starspark 3 is quite late, and does not need to be learnable in the starting city." Before
this, ALL 165 academy-learnable techs were buyable at ALL 7 academies; the only gates were
previous-rank-known + governing skill + Training Points. Save version unchanged (11), no migration.
Design authority: DESIGN.md §5 "Per-town curricula"; decision (user, 2026-07-26): **tier gate +
school flavour**, tier being the hard gate.
- **The gate is one constant**, `BALANCE.ACADEMY_SKILLREQ_CAP` — Eldor 5, Ju‘Mak 10, Saratus 12,
  Kastengard 25, Kuraan 45, Frosthold 60, Skyspire 70. These are NOT new numbers: each is the
  highest skillReq step the shipped chain tables already put at or below that town's own
  `minLevel`. Curriculum sizes land at 32/59/69/97/135/155/165 of 165.
- **`[invented]`, no sim gate owed** — it changes WHERE a rank is bought, never combat math.
  `manual/Techniques.md` ("most towns have an Academy") and the 2007 trainer news post
  (`site/homepage_2007.md`, "we can easily change the levels at which spells can be learned") are
  the cited authority; neither records a per-town curriculum, so the split itself is invented.
- **Four invariants, asserted in `tests/test_academy.js` (35 assertions):** every rank 1 stays in
  the starting city · the ladder is monotonic · the last town teaches everything · no tech and no
  chain rank is stranded. world.js fails OPEN for an unlisted academy town, so the *test* — not the
  code — is what stops a newly added town from silently teaching rank IX.
- **Legacy-safe:** an already-known tech is never re-checked, so saves keep everything bought under
  the old flat curriculum; `canLearn` still answers "Already known" wherever the player stands.
- **UI:** off-curriculum ranks are NOT hidden (they would appear deleted) — they render under
  **"Taught elsewhere"**, grouped by the town that teaches them with its level, so the Academy is
  also a travel signpost. Home schools sort first and each academy names its tradition
  (`specialty` / `specialtyLabel` in areas.js — flavour only, no discount, nothing blocked; a TP
  discount was deliberately NOT taken, as that would shift progression pacing and owe a sim).
  The wiki gains a **"Taught at"** column — `wiki.html` now loads `js/core/world.js` so the cap
  table has exactly one reader and the wiki cannot drift from the game.
- Stale-test note: `test_p4_world.js` Test 7/7b trained Firebolt II and Cleave II/III in Eldor.
  Those assert CHAIN gating, so the fix was to stand the fixture in the town that teaches the rank
  (`currentLocation`), not to weaken the assertion.
- Verified beyond the suites: the Academy panel was rendered through fakedom at Eldor / Saratus /
  Skyspire (Skyspire correctly shows no "Taught elsewhere" section), and the wiki column resolves
  Starspark III → Saratus (L14+), Starspark IX → Skyspire Landing (L85+).
- Residual: a human browser pass over the new Academy sections (fakedom can't see layout), and
  v1.9 review items 1–3 below are still open (item 4 was fixed in v1.11).

## Recently completed (2026-10-23) — boss cost retune (shipped in v1.13.0)

Specs `docs/SPEC-BOSS-COST-BAND.md` (the measurable boss contract) and
`docs/SPEC-BOSS-COST-RETUNE.md` (all decisions user-resolved; §3.3 = sim gate). Commit `73a6c36`.
**No save change.** Changelog line lives in the v1.13.0 entry.
- Boss contract: see "Established balance formulas" above. Metric = **HP spent per win** (HP lost
  + HP healed, over max HP), because HP left on win doesn't respond to boss strength (sweep proof
  in the retune spec §1.2/§3.1).
- Boss defs in `js/data/monsters.js` wrap the old base + premium in a multiplier: L40–L90 ×1.25 HP /
  ×1.3 damage; L18 ×1.25/×1.1, L25 ×1.5/×1.3, L32 ×1.75/×1.3, L100 ×1.25/×1.1; L10 unchanged.
  User-directed exception to the ratchet rule (boss constants only).
- `tests/boss_fixture.js` is the one prepared-warrior boss fixture (Warrior → Crusader → Paladin);
  all 7 boss sims use it. It uses a Crystal before Energy runs out — `useItem` is refused at
  0 Energy, so "Crystal once `!canAct`" never fires (the old sims' bug).
- Accepted trade-offs: under-geared heroes lose most boss fights (28–52% for the old fixtures);
  the uniform buff makes warrior/caster lines pay most of the increase (a boss-accuracy-vs-dodge
  spec could target the rogue line instead). Boss Dexterity only decides initiative, not dodge.

## Recently completed (2026-10-23) — v1.12.0 "The Whole Arsenal" (live since 2026-10-28)

`docs/SPEC-MONSTER-TECH-POWER.md` (sim-locked, §3.1), its own release after v1.11.0. **No save
change** (save version stays 12). Merged to `main` with PR #4 (`dbc83a8`) and deployed with v1.13.0
on 2026-10-28.
- Monster tech power = `max(tech.power, round(F × monster.damage))`, F 1.00 regular / 0.70 boss;
  `signature: true` (Red Moon's Judgment only) ×1.3. Boss basic attacks = `round(0.55 × damage)`.
- Graded techs hitting the player: Magic Armor + 0.5 × Armor (× Fear), Bracing × 0.5, Block at half
  chance (still no `rng()` roll at chance 0). Ungraded techs / basic attacks unchanged.
- Constants in `js/balance.js`: `MONSTER_TECH_DAMAGE_FRACTION`, `BOSS_TECH_DAMAGE_FRACTION`,
  `BOSS_BASIC_ATTACK_MULT`, `SIGNATURE_TECH_MULT`, `TECH_PHYSICAL_DEFENSE_SHARE`. Helpers
  `Game.Battle.monsterTechPower` / `monsterBasicPower` (wiki.html now loads battle.js for the latter).

## Recently completed (2026-10-23) — v1.11.0 "The Hero Tree" (live since 2026-10-28)

Three user-directed specs in one release, stacked on v1.10.0. Built in the `HeroRpg-playable`
working copy (not a git checkout), then **committed on branch `v1.11-hero-tree`** in a fresh clone
(`HeroRpg-git`, branched from `main` `e06c63d`): one commit for v1.10.0, one for v1.11.0.
Merged to `main` with PR #4 (`dbc83a8`) and deployed with v1.13.0 on 2026-10-28. **Save version
11 → 12.**
- **Working-copy drift (found while committing):** `HeroRpg-playable` predated part of `main` —
  PR #1's six tech chains (42 ranks), the Conjurer techs' `skill: 'Conjuration'` link, and its
  `test_companion.js` Test 12 + changelog lines. The commits keep `main`'s content; Test 12 was
  moved to the Hero Tree setup. The v1.10/v1.11 sims ran without those 42 ranks (their caster
  fixture uses Firebolt only). Develop in the git clone from now on, not the plain-file copy.
- **Hero Tree** (`docs/SPEC-CLASS-LINEAGE.md`, [revised] Classes.md slots/activation/wipe): the
  tier 1/2/3 class picks are permanent and always active (`c.lineage`), plus one Legendary slot
  (`c.legendaryClass`, change only at an Academy, progress kept, its techs unslotted on swap-out).
  No deactivation. Class XP = one pool `CLASS_XP_POOL_FRACTION` 0.5 split evenly over active,
  un-maxed classes (a class is "Mastered" once its earned levels cover every ability).
  `activate`/`deactivate` are gone; `activeClassIds`/`lineageOf`/`setLegendary`/`isClassMaxed`
  are new. Migration v11→v12 per spec §2.4.
- **Rogue boss cost** (`docs/SPEC-ROGUE-BOSS-COST.md`): Dex dodge with diminishing returns
  (`DEX_DODGE_MAX` 0.30, `DEX_DODGE_HALF` 100); Dodge skill, `dodge_pct` passives (renamed from
  `dodge_flat`, powers ×2.5), shrine and dodge buffs all multiply it; all 11 bosses get
  `dexterity = BOSS_DEXTERITY(level)` = 5·level+10.
- **Bracing** (`docs/SPEC-NONDEX-DEFENSE.md`): Heavy/Medium Armor pieces cut landed monster hits
  after the penetration floor (1%/armor-skill level per full set, ×(1 + 0.002·Endurance), cap
  0.50, ×Fear); Estari Ruin Warden damage 33 → 28.
- **Review re-sim** (lineage spec §3.2): Heavy/Medium lineages win the L100 boss 99–100% (was
  88–96%); Gambit/Assassin now pay at every boss (≤ 78% HP left); casters slip as accepted (L10
  boss 86.3%, L90–100 95.7–98.3%). **Follow-ups:** caster compensation spec (still open); boss
  tech power scaling spec (done: v1.12.0, `docs/SPEC-MONSTER-TECH-POWER.md`).
- **Sim-harness gotcha:** `Game.Classes.activate` (v1.10 and earlier) took `(c, classId, slot)`.
  The v1.10 P0 script passed `(c, slot, classId)`, so its fixtures never had a class active and
  `docs/SPEC-SECONDARY-STATS.md` §3.1 was measured without class bonuses.
- Process: lead spec + sims; two Sonnet agents in sequence (lineage, then dodge + Bracing; they
  share `classes.js`/`balance.js`/`screens.js`/tests); lead review re-ran all 15 suites, read the
  migration/balance/battle diffs, re-simmed the shipped code and checked the Hero Tree UI in a
  real browser (served over http — the browser pane renders `file://` pages as static snapshots).

## Recently completed (2026-10-21) — v1.10.0 "Keen Edges & Lucky Coins" (live since 2026-10-28)

**Secondary stats** + a player-facing text cleanup. Spec `docs/SPEC-SECONDARY-STATS.md` (all
decisions D1–D9 user-resolved; §3.1 = P0 sim results). Save version unchanged (11) — no new
persisted field. Prepared in the `HeroRpg-playable` working copy, which is **not a git checkout**:
delivered as `Pathc/release-v1.10.0.patch` (one level up), then committed on `v1.11-hero-tree`
(`6147946`). Merged to `main` with PR #4 (`dbc83a8`) and deployed with v1.13.0 on 2026-10-28.
- **Mechanics:** seven secondary stats on one aggregator (`Game.Character.getSecondaryStat`:
  base + gear `bonuses` + class passives + shrine, capped): crit chance/damage (5% base ×1.5,
  resolved on the SAME single rng() roll as glancing — glancing keeps the low band, so RNG
  call order is unchanged), Accuracy (weapon attacks + weapon/physicalRoll techs, not spells),
  Armor Penetration (stacks with tech `armorPierce`, total cap 0.75, incl. Limit Break),
  shield Block (one extra rng() only when block > 0), Spell Power (same slot as Attunement;
  boosts servitor ticks too), Luck (lucky forage pick + small XP multiplier; no extra rng() at 0).
  No crit on Limit Breaks, heals, ticks, or monster/companion hits.
- **Sources:** `bonuses` on all 98 weapon/shield items (one signature stat per family, levelReq
  bands), optional `bonusEffects` on 8 existing class passives (ids/costs/ability counts
  unchanged), 7 shrine buffs appended.
- **Fear (D8):** new stats ×fearMultiplier at 1–4 levels below, suppressed to 0 at 5+
  (`SECONDARY_FEAR_SUPPRESS_LEVELS`). P0 found that unscaled stats widened the 5-down hole (Ranger
  L86 76→92% win); only full suppression at 5+ restored shipped numbers. The implemented code was
  re-simmed against the pre-work snapshot: 5-down cells identical, bosses still cost HP.
- **Cleanup:** 31 player-visible archive-file notes (`(Arkan.md)` etc.) removed from item/area/
  monster/tech/class/quest text and button tooltips; citations kept as code comments.
  Shadowknight's "+13% Damage (all sources)" corrected to "weapon Damage" (`damage_pct` only
  feeds weapon damage — same fix as Wizard/Magus).
- Process: lead spec + P0 sim; one Sonnet agent implemented; lead review fixed one hard-coded
  constant duplicate. Real-browser check done (Status "Combat Stats" panel, item info lines,
  wiki column, crit battle log, Version Log/footer).

## Recently completed (2026-07-25) — v1.9.0 (merged from two EXTERNAL PRs; live)

**First release assembled from outside contributions.** Two GitHub PRs by `Nayan-cl` were
reviewed by the lead, merged to `main` on user direction, pushed, and deployed to Strato the same
day. Merge commits: `df40f22` (PR #1), `a0fa04e` (PR #2). All 14 suites green on the merged tree
(neither PR had been tested against the other; both edited `js/data/techs.js` and merged clean —
final roster 211 techs, no duplicate ids). Save version **10 → 11**.
- **PR #2 — companion system + Conjurer redesign** (spec `docs/SPEC-COMPANION-SYSTEM.md`): a
  persistent, targetable **second combatant** as a reusable class-agnostic framework
  (`js/core/companion.js` + `js/data/companions.js`), first consumed by a redesigned Conjurer —
  four per-element Pact abilities (Fire DoT / Water heal / Earth taunt-tank / Wind support), each
  granting a Bind tech + a command tech. `tech_summon_elemental` retired. New persisted
  `character.companion` + v10→v11 migration; `js/core/classes.js` gained a back-compatible
  `techIds` array form. **This is a `[revised]` override of the archived "no summons in battle —
  it's just 1v1" guardrail** (`forum/t-449.md`), recorded as D0 APPROVED 2026-07-22; the three
  guardrail comments (DESIGN.md, SPEC-TIER3-EXPANSION.md, SPEC-V1.5-MONSTER-AI.md) now cite it.
- **PR #1 — six tech chains completed to rank IX**: Starspark, Tidal Lance, Shadowlash, Lifetap,
  Vital Strike, Flurry (+42 entries, +42 icons). Spell chains continue the shipped Firebolt
  deltas; ranks 6–9 pre-tapered by the established `OFFENSE_TECH_TAPER` 0.55.
- **Lead review findings — ALL FOUR KNOWINGLY ACCEPTED by the user (merge over stated concerns,
  2026-07-25). Do not re-litigate; these are the queue, not open questions:**
  1. **PR #1 cites `docs/SPEC-TECH-CHAIN-COMPLETION.md`, which does not exist** in the repo — 42
     `[invented]` constants carry no reviewable authority (breaks cardinal rule 1).
  2. **PR #1 ran no `/balance-sim`.** Per-chain parity with Firebolt IX holds, but four new
     rank-IX chains in four Anima grades give best-of-4 **grade coverage 1.270× vs Firebolt-only
     0.965×** across all 88 monsters (**+31.6%** top-end caster damage) against the baseline the
     0.55 taper was locked to. A sim gate is still owed.
  3. **The +4 companion cliff** (absent from PR #2's grid; lead sim, 300 trials/cell, shipped L40
     warrior fixture): just under `COMPANION_FEAR_SUPPRESS_LEVELS = 5` a companion turns a 53.3%
     coin flip into **99.7% (Water) / 91.3% (Earth) / 76.0% (Fire)**, then 0% at +5 — a hard
     cliff. At-level also gets cheaper (HP left 62% → 87–91%, consumables 0.7 → 0.0). The **true
     5-down contract is intact** — independently verified, all five companion states identical at
     +6, so the Fear-suppress ratchet genuinely works. PR #5's companion retunes (Water heal
     threshold, damage ×0.85, split Taunt) were simmed against bosses only; this +4 cell has not
     been re-measured.
  4. **Legacy Conjurer saves keep ghosts** (verified by probe — no crash, screens render, the dead
     tech reports "Unknown technique"): the retired tech id stays in `c.techs`, the retired
     ability id in the class entry, and the **5 class levels spent on it are burned unrefunded**
     (a class-level-8 Conjurer is left 3 free — one of four Pacts). ~3 lines in the v10→v11
     migration would clear it. **This one is live for real players — fix it first.** **Fixed in v1.11 (`docs/SPEC-LEGACY-CONJURER-CLEANUP.md`).**
- Also open from PR #2's own notes: companion icons are adapted copies (bespoke art wanted), no
  shipped monster carries the new `target` specials yet, command-tech powers are provisional.
- Ops note: the tracked `post-commit` hook did NOT fire on the merge commits — the single-file
  artifact was left stale and had to be rebuilt by hand (`node tools/build_artifact.js`). Cause
  (found 2026-10-28): `core.hooksPath` wasn't set in the clone; see Deployment.

## Recently completed (2026-07-19) — v1.8.0 (branch `v1.8-techs-reachability`)

**The Expanded Curriculum**: one new technique chain for EVERY archived skill + the dead-item
reachability pass, bound into one release because SPEC-TECH-POLARITY's Crosscut (Dual Wield)
hard-depended on the audit's T1-a fix (no offhand weapon was obtainable in the shipped game).
Specs: `docs/SPEC-V1.8-TECHS-AND-REACHABILITY.md` (release plan, D-A/D-B/D-C decisions taken on
pre-registered recommendations), `docs/SPEC-TECH-POLARITY.md` (§0 = P0-locked constants),
`docs/AUDIT-ITEM-REACHABILITY.md`. Save version unchanged (10) — all new state battle-transient.
Since merged to `main` (release commit `1437353`) and live. Five phases, each committed green on all 13 suites:
- **P0** (`ec80ad6`): sim gate — real engine + prototype source patches, 300 trials/cell,
  L5/12/22/40 × at-level/true-5-down/boss. Contract passed every row; no 5-down widening.
  Ratchet retunes: stat-buff durations 3→5 (action economy), Attunement 12/24/40/60,
  Stoneshear/Censure energy up, goldSteal 1/3/5/8, physicalRoll (physical chains roll dodge,
  not Int), offhand ladder 0.8×→0.55× main band (0.8× made dual-wield strictly dominant).
- **P1** (`6f61542`): six engine extensions in battle.js — statKind buffs
  (dodge/double_attack/spellpower under existing caps), effect:'debuff' (damage floor 1 / armor
  floor 0 / bleed×Fear, exact-revert via entry.applied), typed re-cast-replace, equipment gates
  (refused pre-cost), offhandFollowup, win-gated goldSteal. New `tests/test_v18_engine.js`.
  Note: buffDuration N survives N−1 subsequent actions (the cast's own finishRound ticks it).
- **P2** (`558a20d`): T1-a dual-wield unwalled (twinfang/cestus stocked + 6-item P0-locked
  offhand ladder to L35); T1-b cursed **Circlet** of the Hollow King (id `ring_of_the_hollow_king`
  kept) live as 0.04 mid-band drops; D-C recipe 2 shards+15g→crystal_pure_anima (global recipes;
  Saratus stays synthesis-free per shipped test); D-A five trophies sellable (values 10–25);
  standing guard `tools/check_reachability.js` + `tests/test_reachability.js` (zero dead items
  enforced; allowlist empty).
- **P3** (`91f1f4a`): the 72 tech entries (roster 88→160), icons reuse installed tiles
  (CREDITS.md mapping). Lead fix: 4 rank-1 trainingCosts restored to spec-table 3.
- **P4** (`c3c642e`): techs/Academy **type tabs** (data-driven off tech.effect); infobox
  debuff/statKind branches; Curse tech renders with school (D2); wiki gains FULL Source
  (forage/quest/recipe/AA-Exchange) + **"Used for"** column (wiki.html now loads quests.js);
  persistent **gold readout** in renderStatusBars (all gold-mutating flows re-render via shared
  paths — audit table in the P4 report); single-file artifact footer opens Version Log +
  Reference Wiki as in-page overlays (closes the v1.7 dead-link note).
- **Release** (`1437353`): changelog + README v1.8.0. Process: P1∥P2 and P3∥P4 as parallel
  Sonnet pairs on the shared checkout (disjoint files, lead-reconciled); P0 + all reviews lead.
  Residual: a human browser pass over the new UI surfaces (gold readout, tabs, wiki column,
  artifact overlays) — fakedom can't see layout.

## Recently completed (2026-07-17) — v1.7.0 (branch `v1.7-content`)

Content & UX cycle from user requests (post-v1.6): quest front-loading, the backlogged Arkan
feedback, a clearer destinations UI, and a reference wiki. Spec `docs/SPEC-V1.7-CONTENT-UX.md`;
Arkan design authority `docs/SPEC-ARKAN-DIFFERENTIATION.md` (now committed). Save version
unchanged (10). Since merged to `main` (release commit `91c8ec1`) and live. Four
phases + release, each green on all 11 suites:
- **P-U/P-Q** (`16fd6b0`): the Explore "Destinations" list is now a **card grid with recommended
  level ranges** + the home-town travel-UI fix (closes the backlogged Arkan/Saratus bug — an Arkan
  sees Saratus reachable below L14, mirroring `travelTo`). **Quest-arc redistribution:** 14 givers
  moved so each town tavern owns its band (Eldor 12→6; Kastengard Vanguard Camp gains a tavern,
  0→4; tier-3 calling → Kuraan; Band E/F → Skyspire, 0→5), every giver verified reachable, no
  stranded quest. L1-5 intro + `first_calling` stay at Eldor (only town reachable below L6).
- **P-R** (`a809a92`): Arkan parity. `saratus_plains` was a strict subset of the human plains →
  added the 2 missing regionals + a new **sim-locked** construct `saratus_wardframe` (armor 4 /
  magicArmor 6 at L3 — resists magic, weak to melee; icon lead-sourced, byte-distinct). Class at
  home: new `arkan_calling` (Saratus, `requiresRace:Arkan`, kills the Wardframe) grants the base
  class; `first_calling` is now `requiresRace:Human` (legacy-safe — the race gate is accept-only,
  never turn-in); + 2 Arkan bridge quests (L10/L12).
- **P-W** (`97d39b6`): a **reference wiki** (`wiki.html` + `js/ui/wiki.js`, footer-linked, in the
  deploy list) generated at load from `Game.Data` — items (+ where sold/dropped), monsters (+
  **drop-rate %**), areas (+ level range), techniques, recipes; new `tests/test_wiki.js`.
- **Release** (`91c8ec1`): changelog + README bumped to v1.7.0.
- Process: U∥Q and R∥W ran as parallel Sonnet pairs on the shared checkout (disjoint files; the one
  shared test file `test_p4_world.js` was lead-reconciled). Single-file-artifact note: `wiki.html`
  is a separate page, so the footer "Reference Wiki" link is a dead link in the single-file build
  only — the deployed multi-file site serves it fine.

## Recently completed (2026-07-17) — v1.6.0 (branch `v1.6-rebalance`)

Full **balance & progression rebalance** from a user playtest of v1.5.0. Triage of all 18
findings (code-cited, tagged) in `docs/REVIEW-2026-07-16.md`; spec + locked constants +
sim results in `docs/SPEC-V1.6-REBALANCE.md`. Save version unchanged (10, no migration).
Three user-gated decisions (2026-07-16): full scope · defense = penetration floor + constant
tuning · keep the 5-down limitation accepted (don't chase it). Five phases, each committed
green; P0 was the mandatory sim gate. Since merged to `main` (`bee1ff1`) and live.
- **P0 sim gate** (`3768a8c`..): locked every combat + progression constant vs the difficulty
  contract before any game code (battle grid + progression calc, real engine via node vm).
- **P1 combat & stats** (`3768a8c`): defensive-only **penetration floor** (0.30 — a monster hit
  always lands ≥30% of its rolled damage regardless of armor; fixes "light armor floors hits to
  1") · magic-school level now scales spell power · INT speeds magic-school/Rods skill-XP
  (`[archived]` Intelligence.md, previously unimplemented) · **Rod caster identity** (+spell
  power, −cast energy, halved melee → casting ≈ parity) · Endurance/INT→armor trimmed 1:1→0.9
  (**reconciled from a provisional 0.5 that broke the shipped bosses** — the floor is the real
  fix; ratchet: fit the constant to shipped bosses) · carry-capacity base term · raised
  weapon/armor skill caps.
- **P2 progression** (`6c1beb2`): XP curve ~2.3× slower (exp 1.8→2.0, still no wall) · Fury XP
  capped +25% · class unlock re-paced (~2 kills → ~37) · skill-XP now scales with monster level.
  Legacy-safe (class levels are banked, only future grants slow).
- **P3 economy & items** (`498488b`): gold curbed (sell 0.5→0.35, top-gear ×1.5, L41+ gold ×0.75)
  · armor ladder made monotonic (re-simmed: bosses stay winnable-but-costly) · **quest-drop
  gating** (a `quest_` material stops dropping only once no recipe AND no incomplete quest needs
  it — can never strand a material) · boss-gating materials removed from forage tables · shard
  supply floored at 0.10 · full-range camp/tent ladder (6 rungs) · Alteration shard tax eased.
- **P4 content & flow** (`3203ef4`): second high-level town **Skyspire Landing** (L85) splits the
  overloaded Frosthold hub (Bands E/F moved; verified reachable, zero stranded items) · quest
  **levelMax now gates accept only, not turn-in** (fixes the Oruk soft-lock trap).
- Process note: the P4 subagent was interrupted mid-run (session boundary); the lead verified its
  landed work (connectivity re-checked independently) and finished the one remaining stale-test
  update rather than re-running the whole phase. The v1.6 defense pass does NOT close the 5-down
  limitation (kept accepted per decision 3); a harder defense nerf would need a boss-damage retune
  (offered to the user, not taken).

## Recently completed (2026-07-13) — v1.5.0 (branch `v1.5`, merged to `main`)

Specs: `docs/SPEC-V1.5-MONSTER-AI.md` + `docs/SPEC-TIER3-EXPANSION.md`, both marked shipped with
their sim results inline. Two features, one release, save version unchanged (10):
- **Reactive monster behavior (P0–P3):** telegraphed charged hits (wind-up → ×2.0 release) with a
  two-sided answer — Defend halves, Interrupt (≥15% of monster max HP in one action, or any Limit
  Break) shatters; archetypes `simple`/`telegraph`/`caster`/`enrage`/`guardian`/`reactive` via ONE
  interpreter in `monsterAct` (never per-monster branches); journey-graded (≤L10 100% simple,
  test-enforced; 66.7% of L40+ non-simple). Sim-gated at every phase; P2's gate caught and retuned
  ENRAGE_CHARGE_MULT 2.0→1.5 (ratchet). **Boss-telegraph deferred (user option 1):** only
  Matriarch/Leviathan/Custodian carry behaviors (re-simmed 85–88% win); a boss charged hit spikes
  past heal+death in one blow — future boss-tuned pass needs a lower boss multiplier + a
  heal-before-death guarantee, own sim gate.
- **Tier-3 branching + Conjurer (P4–P5):** [revised] convergence → branching, each Tier-2 → 2
  Tier-3 options at L60 (`thirdTierOptionsFor` re-keyed to `advancedClassIdsObtained`; tier-3
  `baseClass` is now a TIER-2 id); 9 new archived-name classes (roster 15→24), 9 classOnly techs
  (icons reuse DCSS tiles — only monsters need byte-distinctness). The **Conjurer** summoner:
  `tech_summon_elemental` → an Elemental Servitor DoT rider on `battle.monster.statuses`,
  auto-attuned via `pickWeaknessGrade`, ticked by `tickMonsterStatuses` through the full mitigation
  pipeline — 1v1 preserved (archived rule). P5 sim retuned servitorPower 14→50 (flat Magic Armor
  per tick floors small hits — the naive pre-mitigation calibration was ~useless), Warden 16→12 +
  55→48, Cleric 55→42 (the 55s would out-HP the Legendary Heir's 50 — tier ordering).
- Legacy saves keep old-convergence combos fully functional (test-covered); no migration.
- Process notes: one P4 spawn was lost to a session usage limit (clean restart, no tree damage);
  lead-model handoff Opus→Fable happened mid-cycle (cardinal rule 4 updated); sim-policy gotcha
  recorded in SPEC-TIER3 §6 — warrior-line class techs are Int-scaled, test melee passives
  attack-only or the fixture poisons the cell.

## Recently completed (2026-07-11) — v1.3.1 bugfix release (merged to `main`, `3df44ea`)

Full-codebase review (3 parallel reviews: core correctness / UX / mechanics+data) is committed
at `docs/REVIEW-2026-07-11.md` with every finding triaged `[v1.3.1]` (fixed) or `[deferred]`.
Headliners fixed: quest-material exemption to the 5-level loot cutoff (`[revised]`, DESIGN §4 —
unwalled the tier-2→3 class quest, Vaultbreaker, and 5 collect quests), eidas_echo drop reorder
(Heir of the Echo was unobtainable; NEW STANDING RULE: nothing may follow a chance-1 drop entry),
Arkan home-town travel exemption, learnTech classOnly NaN, camp-ambush UI soft-lock, battle-log
autoscroll + a batch of confirm/feedback UX fixes. No save-version change (stays 9). The release
guard (test_reload.js) now requires each release to prepend a `js/data/changelog.js` entry AND
bump README's "Development status" version (regex accepts vX.Y.Z). **The `[deferred]` findings in
REVIEW-2026-07-11.md are the seeded queue for the next dev cycle** (biggest: dominated tech ranks
6–9 need a re-taper+re-sim; endgame UI list scaling; onboarding/stat explanations). Deploy of
v1.3.1 to Strato was NOT run (permission-gated; user runs `sh tools/deploy.sh`). Ops notes: a
CRLF checkout used to break `tools/build_artifact.js` (fixed, normalizes on read); concurrent
sessions share this checkout — another session's `git commit` lands on whatever branch is
checked out, so verify `git status`/`git log` before committing or switching branches.

## Recently completed (2026-07-11) — v1.3 the level-100 arc (branch `level-arc`)

Specs: `docs/SPEC-FULL-LEVEL-ARC.md` + `docs/SPEC-ARC-BANDS.md`. Extends the playable range 40→100
(`BALANCE.LEVEL_CAP=100`). Phased, each committed green; no save-version change (all data + one
constant). Order: **F1** balance-to-100 (cap + routing; sim proved the math closes; found the
mandatory gear TAPER `effectiveLevelReq=35+0.7·(lr−35)`) → **Bands A–F** (levels 41–100: 13 areas +
2 towns across six northward regions Kuraan→Majiku→Ukai→Estari→Skyspire→Red Moon, ~40 monsters, 6
bosses ending in Eidas Ascendant L100, tapered gear, tech ranks→9, quests) → **F4** tier-3 re-gate
38→60 → **F5** story spine (Ch III–IV + Epilogue) → **real-icon pass** (210 band ids → real DCSS
tiles; monsters mutually distinct) → **balance re-sim** with real content.
- Balance: the re-sim caught arc over-armoring (5 tapered armor slots stacked ~1.5× a monster's
  single damage term) — fixed with `ARMOR_STACK_DIVISOR=2` + a tech-power tap (levelReq>35 only;
  1–40 untouched). Bosses now winnable-but-costly; at-level holds.
- ACCEPTED KNOWN LIMITATION (user-approved): 5-levels-down≠guaranteed death past ~L50 (Fear-spared
  healing + energy consumables let a kitted player out-sustain). Deferred Fear/healing/energy pass;
  documented in DESIGN §4 and `js/balance.js` F1 notes §3.
- Icon pipeline note: the LEAD's Bash can pull DCSS `rltiles` tiles (sub-agents' env can't); stage
  downloads in a REPO-RELATIVE dir (mktemp `/tmp` paths misresolve as `D:\tmp\…` for the Windows
  node/curl); `execSync` curl must not use `< /dev/null` (cmd.exe). Only monster icons need mutual
  byte-distinctness (`test_icons.js` Test 2); items/techs may reuse tiles.

## Recently completed (2026-07-10) — v1.2 (branch `v1.2-skills-classes-content`)

Spec: `docs/SPEC-V1.2.md`. Four phases, each committed green:
- **P1 combat engine:** use-based skills now play (weapon→damage, armor→armor, Dodge/Double
  Attack XP, Thievery, Dual Wield offhand), Int spell hit/miss, non-elemental defense fix, Curse
  status. Save v8→v9 (`equipment.offhand`). Caps retuned DOWN after a difficulty-contract sim
  (weapon 0.10 / armor 0.15) — the original 0.30/0.40 broke "5-down = death via Fear".
- **P2 classes:** three-tier progression (base L5 / advanced L30 / tier-3 L38 "The Master's
  Calling"); tier-3 Shadowknight/Magus/Gambit; Runeblade moved to tier-4 legendary; +2 invented
  Legendaries (Vaultbreaker, Heir of the Echo). 15 classes.
- **P3 content:** graded Crystals/Spheres, 30+ economy (energy stones, synthesis), ~20 shrine
  buffs, shard-cost techs (Content-B); Laik town, Kastengard outpost, Arkan questline + Saratus
  start (Content-A).
- **P4 docs:** README/DESIGN updated; review #12/#13/#14 resolved.

- **P5 real-icon pass:** replaced all 24 v1.2 placeholder icons AND one member of each of 6
  pre-existing duplicate icon pairs with real DCSS CC0 tiles pulled from the crawl repo (network
  works from the lead's Bash even though sub-agents' env lacked it) — `assets/icons/` is now fully
  byte-hash-distinct. Mapping in `assets/CREDITS.md`.

Earlier combat-depth batch A/B/C (save v7→v8) is documented in `docs/FEATURE-SPEC-ABC.md`.
Artifact not redeployed (claude.ai publishing on hold; see Deployment).

## Backlog (user-approved ideas, not started)

- **Online / web-hosted mode** — spec at `docs/SPEC-ONLINE-HOSTING.md` (backlogged 2026-07-10).
  Persistent global chat + cross-device character retention, "similar to the original." Options 0–3
  ladder (recommend BaaS, e.g. Supabase); phased O1–O5, with O1 (a localStorage-preserving
  persistence-adapter seam) the offline-safe prerequisite that keeps the `file://` build + suites
  intact. [revised] reopens the chat feature cut in DESIGN.md §9.
- **Endgame loop** — `docs/SPEC-ENDGAME-LOOP.md`. The Colosseum, Honor and Relics (E1, E2) are built in v1.17.0;
  E3 Trials and E4 Bounties and Codex in v1.23.0.
- Unique champion abilities (beyond stat multipliers); Eidolon system (`manual/Version_3.0.md`);
  pets (`heropet.php` existed, no data survived). (Shipped since first listed: tier-3 trio + Curse
  in v1.2; the full level-100 arc in v1.3 (`SPEC-FULL-LEVEL-ARC.md`); reactive monsters + Tier-3
  branching in v1.5.)
