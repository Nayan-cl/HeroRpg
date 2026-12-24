# SPEC — Endgame Loop (the Colosseum: Ascension, Relics, Honor)

**Status:** designed and sim-locked, not built. Written 2026-07-12; brought in line with v1.15.0 plus PRs 1–7 on
2026-12-24. D1–D5 (§10) were decided by the user and E0, the sim gate (§8), locked the combat numbers
the same day.
**Relationship to authority:** adds a layer above level 100; no archived leveling rule changes. Three
archived *names* are reused, their mechanics are lost, so everything hung on them is **[invented]**:

| Name | Archived evidence |
|---|---|
| Colosseum | a thread title, "Colliseum" [archived: `reference/forum/f-84.md`] |
| Honor | thread titles "Honor" and "how do i get honer ?" [archived: `reference/forum/f-87.md`] |
| Relic | some classes "may be obtained by creating a Relic" [archived: `reference/manual/Classes.md`] |

Every rule and number below without another tag is **[invented]**. Numbers marked *(E0)* are locked by the
sim gate in §8; reward amounts are not combat math and come from the counts in §5.

## 1. The problem

At `BALANCE.LEVEL_CAP` (100) `addXp` returns 0. Skill XP, class XP, Anima Shards and Advantage Points
(AP) still flow, but once Eidas Ascendant falls nothing in the game is harder and nothing is left to
chase. The endgame needs a challenge that keeps rising, a way to grow without levels, and something
worth saving up for.

## 2. The loop

Pick a tier in the Colosseum → win five fights in a row on limited supplies → earn Honor and Relic
Shards → forge and improve Relics → try the next tier. The highest tier cleared is the hero's rank.

## 3. Ascension tiers (D1)

- Tier T starts at 1. Clearing T opens T+1; no skipping.
- Monster HP and damage × `1 + ASCENSION_STEP × (T − 1)`, **`ASCENSION_STEP` = 0.10** *(E0)*. The first
  draft's 0.15–0.25 is too coarse: at 0.15 most heroes would have about four usable tiers (§8.1).
- Armor, Magic Armor, level and Dexterity don't scale. Armor scaling stalls melee (the over-armoring
  bug); a level above 100 would trigger Fear and, from 5 levels up, the ×2 Overwhelm
  (`docs/SPEC-FEAR-OVERWHELM.md`).
- Monster techs already scale: `monsterTechPower` derives from `monster.damage` (v1.12).

## 4. A run

| Fight | Opponent |
|---|---|
| 1–3 | a Champion, drawn from the four L94–L99 regulars (`moon_anima_stalker`, `sanctum_ward_colossus`, `divine_race_exemplar`, `moon_anima_devourer`); each rolls its normal affix |
| 4 | `society_anima_horror` |
| 5 | `eidas_ascendant` |

- **Between fights** the hero recovers 25% of max HP and Energy *(E0)*. No camp, inn, shrine, shop,
  equipment or tech changes until the run ends.
- **Supplies:** at most 12 consumables per run *(E0)*, chosen at the gate, the same stock the boss
  contract is judged on. 24 instead of 12 lifts the middle tiers a lot, and beyond 24 little
  changes (§8.3).
- **Companion:** HP carries over between fights, as it does today. **A companion that falls can't be
  called back, nor another bound, until the run is over** *(E0)*. Without this rule each new binding is a
  fresh health bar, and the Earth Conjurer with Heir of the Echo reached tier 10 (§8.2).
- **The crowd loses patience** *(E0)*: from round 21 of a fight, the monster's damage grows by 10% of its
  value per round. Without it a Water Conjurer and the final boss could heal and stall without end (over
  500 rounds seen). Other lines finish within about 21 rounds, so they don't notice.
- **Fury** carries over. A Limit Break against the final boss changes little (§8.1).
- **Shrine buffs** tick one battle per fight, as today.
- **Losing or fleeing ends the run (D4)**, and only the run is lost. The death penalty in
  `onLoss` (10% of carried gold, 12% chance of Haunting or a lost item) is skipped, supplies stay used,
  and the hero leaves with the Honor of the fights already won.
- **Reloading** abandons the run without pay (run state is transient, like `Game.state.battle`).
- **Fight rewards:** AP, skill XP and class XP only, as if every opponent were level 100. No gold,
  drops, stolen loot or Anima Shards, so boss uniques (4–5% since PR 7) stay a reason to visit the
  Lairs. Arena kills don't count for quests or class unlocks.

**Where:** a new `colosseum` facility in Skyspire Landing (L85), the last town before the end of the
story. **Entry (D3):** level 100 with `the_ascendants_fall` completed. The quest status is already
saved, so heroes who finished it get in at once.

## 5. Rewards

| | Amount | Used for |
|---|---|---|
| Honor | 10 × T per clear; T per fight won in a lost run | ranks and titles (§7) |
| Relic Shards | T per clear, none for a lost run | Relics (§6) |

**Later phases:** *Trials* (E3) put 0–2 modifiers on a whole run by applying a champion affix to every
opponent, plus "healing halved" and "+50% Honor". *Bounties* and the *Codex* (E4) pay Honor for goals
such as "clear tier 5 without a Limit Break"; a bounty is replaced when completed, never by a clock.

**No daily Trial.** It would need the real date, which is hard to test, and it can be added on top of
Trials later without changing anything here.

## 6. Relics

- **Two slots (D2)**, any class, separate from equipment. Two of the same Relic can't be worn.
- **They work only in the Colosseum (D5).** Worn everywhere, two strong Relics take the final boss
  below its 45% cost floor for 4 of the 12 lines simulated and leave 3 more right on it (§8.3).
- Forged and improved at the Colosseum with Relic Shards. Rank r costs 5 × r: 5 Shards for rank I, 75 in
  all for rank V. That is about 19 clears at tier 4, and 38 for two full Relics. Relics can't be sold, traded for AP or dropped on death.
- `Game.Relics.relicBonus(c, effect)` adds into the same sums as `Game.Classes.classBonus`, with the
  same effect names, so existing caps apply and battle math gets no new branches. It returns 0 outside a
  run. HP is recalculated on entering and leaving.

Seven launch Relics. Rank r gives r/5 of the rank V value (whole numbers rounded).

| Id | Name | Rank V *(E0)* | Description shown in game |
|---|---|---|---|
| `relic_victors_edge` | Victor's Edge | `damage_pct` +0.15 | A champion's broken blade tip, still sharp enough to teach the next one. |
| `relic_star_of_the_sands` | Star of the Sands | `spell_power_flat` +22 | Glass fused from arena sand by one well-placed spell. |
| `relic_heart_of_the_colossus` | Heart of the Colossus | `hp_max_flat` +70 | It beats slowly, and only when you are losing. |
| `relic_gatekeepers_plate` | Gatekeeper's Plate | `armor_flat` +40, `magic_armor_flat` +20 | Cut from the gate that held back everything but you. |
| `relic_moonless_veil` | Moonless Veil | `magic_armor_flat` +50 | Spells lose their way in its folds. |
| `relic_executioners_coin` | Executioner's Coin | `crit_chance_flat` +0.25 | One side shows a crown. The other has been worn smooth. |
| `relic_everburning_lamp` | Everburning Lamp | recovery between fights 25% → 50% | Lit on the Colosseum's first night. Nobody has managed to put it out. |

Dropped after simulation because they moved no line by more than 0.3 tier: dodge (+40%), maximum Energy
(+250) and Double Attack (+20%).

Relic sets are cut: with two slots, a two-piece set would leave no choice.

## 7. Honor

Honor buys titles shown on the Status screen and never combat power. Ranks: Contender
100, Gladiator of the Gate 400, Champion of Averast 1,200, Victor Eternal 3,000. The highest tier
cleared is shown next to the title and is ready to serve as a leaderboard value if
`docs/SPEC-ONLINE-HOSTING.md` is ever built.

## 8. Sim gate E0 (2026-12-24) — passed

Real game code of v1.15.0 plus PRs 1–7, seeded RNG, the full-kit prepared hero of
`tests/boss_fixture.js` at level 100, all 60 options (12 lines × Legendary × Conjurer pact). Tool choice:
the best of three kits, chosen against the final boss, the final boss at ×1.4 and a regular at ×1.8, and
scored on whole runs. Rules as in §3–§4.

### 8.1 Clear rate without Relics (300 runs per cell, %)

Each cell is the range over the Legendary choices (none and all three).

| Line | T1 | T3 | T4 | T5 | T6 | T8 | T5 with a Limit Break |
|---|---|---|---|---|---|---|---|
| Shadowknight | 100 | 99–100 | 93–98 | 73–94 | 36–73 | 1–13 | 71–93 |
| Berserker | 100 | 98–100 | 93–99 | 68–94 | 35–73 | 0–10 | 69–92 |
| Paladin | 100 | 100 | 96–99 | 67–95 | 27–75 | 0–12 | 72–95 |
| Warden | 100 | 100 | 96–100 | 67–97 | 26–80 | 1–11 | 73–98 |
| Magus | 99–100 | 96–99 | 91–98 | 77–85 | 36–54 | 1–3 | 75–88 |
| Conjurer (Fire) | 100 | 94–98 | 74–88 | 43–78 | 15–63 | 0–6 | 48–78 |
| Conjurer (Water) | 100 | 97–99 | 83–92 | 60–74 | 34–44 | 10–13 | 66–74 |
| Conjurer (Earth) | 100 | 100 | 93–100 | 65–99 | 31–91 | 2–34 | 69–98 |
| Conjurer (Wind) | 100 | 97–100 | 80–89 | 45–63 | 23–31 | 1–5 | 46–66 |
| Cleric | 100 | 95–97 | 93–95 | 81–92 | 53–71 | 5–11 | 79–91 |
| Seer | 99–100 | 94–96 | 89–93 | 69–86 | 38–55 | 1–7 | 66–84 |
| Gambit | 100 | 94–96 | 78–91 | 50–77 | 25–58 | 2–17 | 51–77 |
| Assassin | 100 | 94–97 | 86–93 | 69–83 | 50–65 | 12–23 | 70–84 |
| Ranger | 100 | 88–98 | 54–88 | 13–56 | 4–20 | 0 | 13–56 |
| Dragoon | 100 | 84–96 | 53–83 | 13–51 | 4–16 | 0 | 13–55 |

### 8.2 Why two Conjurers climbed too far

"Reach" is the highest tier cleared at least half the time, interpolated (100 runs per tier). Without a
Legendary unless named.

| Option | No extra rules | Patience only | No rebinding in the run | Both (chosen) |
|---|---|---|---|---|
| Earth + Heir of the Echo | 10.1 | 10.1 | 7.6 | 7.6 |
| Earth | 8.8 | 8.8 | 5.5 | 5.5 |
| Water + Heir of the Echo | 9.2 | 9.0 | 6.0 | 6.0 |
| Water | 8.2 | 8.1 | 5.6 | 5.6 |
| Fire | 5.8 | 5.8 | 4.7 | 4.7 |
| Wind | 6.4 | 6.4 | 4.9 | 4.9 |
| Paladin, Warden, Gambit | 5.4, 5.4, 5.0 | same | same | same |

### 8.3 Recovery and supplies (first pass, 60 runs per cell, clear % at ×1.3 / ×1.5 / ×1.75)

| Recovery / consumables | Paladin | Magus | Assassin | Dragoon |
|---|---|---|---|---|
| 0% / 12 | 83 / 7 / 0 | 83 / 7 / 0 | 78 / 32 / 2 | 8 / 0 / 0 |
| **25% / 12** | 93 / 27 / 0 | 97 / 47 / 0 | 92 / 43 / 8 | 38 / 0 / 0 |
| 50% / 12 | 100 / 52 / 2 | 97 / 67 / 0 | 93 / 55 / 7 | 52 / 3 / 0 |
| 25% / 24 | 97 / 88 / 17 | 98 / 82 / 28 | 92 / 48 / 10 | 87 / 27 / 0 |
| 25% / 60 | 97 / 88 / 27 | 98 / 82 / 45 | 92 / 48 / 10 | 87 / 42 / 0 |

### 8.4 Reach with rank V Relics (no Legendary; 200 runs per tier, pairs 60)

| Line | None | Edge | Star | Heart | Plate | Veil | Coin | Lamp | Best pair |
|---|---|---|---|---|---|---|---|---|---|
| Shadowknight | 5.6 | 6.4 | 5.6 | 6.3 | 6.3 | **6.5** | 6.2 | 6.0 | Edge + Veil 7.4 |
| Berserker | 5.6 | 6.2 | 5.6 | 6.2 | **6.3** | **6.3** | 6.0 | 5.9 | Edge + Veil 7.3 |
| Paladin | 5.4 | 6.2 | 5.4 | 6.1 | 6.2 | **6.3** | **6.3** | 6.1 | Plate + Veil 7.2 |
| Warden | 5.4 | **6.3** | 5.4 | 5.9 | 6.2 | **6.3** | 6.2 | 6.1 | Edge + Veil 7.3 |
| Magus | 5.6 | 5.6 | **6.7** | 6.5 | 5.9 | 5.6 | 6.1 | 6.2 | Star + Heart 7.4 |
| Conjurer (Fire) | 4.8 | 4.8 | **5.8** | 5.4 | 4.9 | 4.8 | 5.5 | 5.2 | Star + Heart 6.5 |
| Conjurer (Water) | 5.5 | 5.5 | **6.6** | 6.0 | 5.5 | 5.5 | 6.3 | 5.5 | Star + Heart 7.2 |
| Conjurer (Earth) | 5.4 | 5.4 | **6.5** | 6.0 | 5.5 | 5.4 | 6.1 | 5.7 | Star + Heart 7.2 |
| Conjurer (Wind) | 4.9 | 4.9 | **5.8** | 5.6 | 5.0 | 4.9 | 5.6 | 5.2 | Star + Heart 6.6 |
| Cleric | 6.0 | 6.0 | 6.6 | **6.8** | 6.3 | 6.0 | 6.4 | 6.5 | Heart + Coin 7.4 |
| Seer | 5.5 | 5.5 | 6.0 | **6.4** | 6.0 | 5.5 | 6.0 | 6.2 | Star + Heart 7.0 |
| Gambit | 4.9 | 5.6 | 4.9 | 5.8 | **5.9** | **5.9** | 5.6 | 5.3 | Heart + Plate 6.6 |
| Assassin | 6.1 | 6.4 | 6.1 | **7.0** | **7.0** | 6.9 | 6.5 | 6.4 | Plate + Coin 8.1 |
| Ranger | 4.2 | 4.8 | 4.2 | 4.8 | 4.8 | **4.9** | 4.6 | 4.3 | Edge + Plate 5.9 |
| Dragoon | 4.1 | 4.5 | 4.1 | 4.7 | **4.8** | **4.8** | 4.6 | 4.4 | Edge + Veil 5.7 |

### 8.5 Why Relics stay in the Colosseum (first pass, 150 fights, no Legendary)

Worn everywhere, a damage and a health Relic (+15% damage or +22 Spell Power, +15% max HP) cut the HP
spent per win against the normal Eidas Ascendant to 40–45% for Shadowknight, Berserker, Paladin, Warden,
Cleric, Gambit and Assassin (50–62% without). The floor is 45%.

### 8.6 Verdict

| Criterion | Result |
|---|---|
| Every option without Relics clears T1 ≥ 85% and T3 ≥ 50% | pass: lowest 99% and 84% (Dragoon) |
| No option without Relics clears T8 ≥ 50% | pass: highest 34% (Earth Conjurer with Heir of the Echo) |
| The best single Relic adds 0.5 to 1.5 tiers for every line | pass: 0.7 to 1.1; the best pair adds 1.4 to 2.0. The first draft asked this of *every* Relic, which can't hold: a weapon Relic does nothing for a caster |
| No Relic is the best pick for more than half of the lines | pass, narrowly: Veil leads or ties for 7 of 15, Star leads for 5 |
| Relics change nothing outside the Colosseum | holds by design (`relicBonus` returns 0); E2 tests it |

Because Relic ranks end, each build has a last tier. That personal best is the goal, not an endless climb.
Ranger and Dragoon stop about a tier earlier than the rest; left as is here, because the cause is the
classes (they also pay the most at the normal final boss) and a Legendary adds up to a tier. Not simulated: Relics together with a
Legendary, Relic ranks I–IV, other tent or shop stock.

## 9. Phases

| Phase | Delivers |
|---|---|
| E1 | `js/core/arena.js` (`Game.Arena`, no DOM), `options.arena` in `Game.Battle.start`, the facility, tiers, Honor, best tier, save step |
| E2 | `js/core/relics.js`, the forge, the 7 Relics and their icons, then a re-run of §8 on the real code |
| E3 | Trials, Honor titles |
| E4 | Bounties, Codex |

E1 is playable by itself. E1 and E2 should ship together, since Relics are the reason to repeat a run.

**Implementation notes**
- `options.arena` = `{ scale }`, combined with `champion: true` for fights 1–3. Scale the monster *copy*
  before the first strike inside `start()`, never the shared definition.
- `onWin` needs an arena branch before the 5-level cutoff: `society_anima_horror` is 10 levels under the
  hero and would otherwise pay nothing. `onLoss` needs one before the death penalty.
- Bind techs are refused in a run once a companion has fallen, before any Energy is spent.
- `finishRound`, companion write-back and shrine ticks stay shared with normal battles.
- All rolls go through `Game.Battle._rng`.

**Save:** current version is **12**; this adds one step to the next free number (13 today). New fields:
`honor` 0, `relicShards` 0, `relics` `{ owned: {}, slots: [null, null] }`, `ascensionHigh` 0, all in one
step in E1; `bounties` and `achievements` arrive with E4. Needs `create()`, the migration and the full
v1→current chain test. An older copy of the game then shows PR 3's "made by a newer version" screen
(`docs/SPEC-UNREADABLE-SAVES.md`) instead of overwriting the save.

**Handoff checklist**
- [ ] Icons: 7 × `assets/icons/relic_*.png`, plus `CREDITS.md`
- [ ] New scripts in `index.html` with `?v=`, in the single-file build and in the deploy list
- [ ] New suites `test_arena.js`, `test_relics.js`; save-version constants updated; no assertion weakened
- [ ] No new monsters, so monster counts stay; drop tables untouched
- [ ] `DESIGN.md` section with tags, wiki, README, changelog, `CLAUDE.md`

## 10. Decisions

| # | Question | Decision | State |
|---|---|---|---|
| D1 | Progress after level 100: harder tiers plus Relics, or endless levels | Harder tiers plus Relics | approved 2026-12-24 |
| D2 | One or two Relic slots | Two | approved 2026-12-24 |
| D3 | Opens after the final boss quest, at level 100, or as practice from level 90 | After the final boss quest | approved 2026-12-24 |
| D4 | A lost run costs only the run, or the normal death penalty | Only the run | approved 2026-12-24 |
| D5 | Relics work only in the Colosseum, or everywhere | Only in the Colosseum | approved 2026-12-24 |

Settled without asking, because they are easy to change later: no daily Trial (§5), no Relic sets (§6),
Relics open to every class (§6), no gold or drops in the arena (§4), and a
fallen companion stays down for the run (§4), which only concerns Conjurers.

## 11. Out of scope

Levels past 100, PvP and online leaderboards, unlocking classes through Relics, new monsters. The
archived 2005–06 boss names Swamp Dragon, Beregard of the Trees, Coveter and Validor
[archived: `reference/site/homepage_2006.md`] are unused and would suit later arena-only bosses.
