# SPEC — Endgame Loop (the Colosseum: Ascension, Relics, Honor)

**Status:** DRAFT, not started. Written 2026-07-12; brought in line with v1.15.0 plus PRs 1–7 on
2026-12-24. D1–D5 (§10) are the user's calls and are written here as recommended. Nothing gets built
before they are settled and E0 (§9) has locked the numbers.
**Relationship to authority:** adds a layer above level 100; no archived leveling rule changes. Three
archived *names* are reused, their mechanics are lost, so everything hung on them is **[invented]**:

| Name | Archived evidence |
|---|---|
| Colosseum | a thread title, "Colliseum" [archived: `reference/forum/f-84.md`] |
| Honor | thread titles "Honor" and "how do i get honer ?" [archived: `reference/forum/f-87.md`] |
| Relic | some classes "may be obtained by creating a Relic" [archived: `reference/manual/Classes.md`] |

Every rule and number below without another tag is **[invented]**. Numbers marked *(E0)* are proposals
until the sim gate locks them.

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
  draft's 0.15–0.25 is too coarse: at 0.15 the ladder would hold about three usable tiers (§8.2).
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
  contract is judged on. Without a cap, a stock of 60 barely beats 24, so the cap only sets how much
  sustain decides the middle tiers (§8.2).
- **Companion:** HP carries over between fights, as it does today. **Fury** carries over too.
- **Shrine buffs** tick one battle per fight, as today.
- **Losing or fleeing ends the run (D4).** Recommended: only the run is lost. The death penalty in
  `onLoss` (10% of carried gold, 12% chance of Haunting or a lost item) is skipped, supplies stay used,
  and the hero leaves with the Honor of the fights already won.
- **Reloading** abandons the run without pay (run state is transient, like `Game.state.battle`).
- **Fight rewards:** AP, skill XP and class XP only, as if every opponent were level 100. No gold,
  drops, stolen loot or Anima Shards, so boss uniques (4–5% since PR 7) stay a reason to visit the
  Lairs. Arena kills don't count for quests or class unlocks.

**Where:** a new `colosseum` facility in Skyspire Landing (L85), the last town before the end of the
story. **Entry (D3):** level 100 with `the_ascendants_fall` completed. The quest status is already
saved, so heroes who finished it get in at once.

## 5. Rewards *(all E0)*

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
- Forged and improved at the Colosseum with Relic Shards. Rank r costs 5 × r *(E0)*: 75 Shards for
  rank V, about 19 clears at tier 4. Relics can't be sold, traded for AP or dropped on death.
- `Game.Relics.relicBonus(c, effect)` adds into the same sums as `Game.Classes.classBonus`, with the
  same effect names (`damage_pct`, `dodge_pct`, `crit_chance_flat`, `spell_power_flat`, …), so existing
  caps apply and battle math gets no new branches. It returns 0 outside a run. HP and Energy maxima are
  recalculated on entering and leaving.

Launch set. Rank V only; ranks I–IV are even steps toward it. Only the first three were simulated:

| Id | Name | Rank V *(E0)* | Description shown in game |
|---|---|---|---|
| `relic_victors_edge` | Victor's Edge | `damage_pct` +0.15 | A champion's broken blade tip, still sharp enough to teach the next one. |
| `relic_star_of_the_sands` | Star of the Sands | `spell_power_flat` +22 | Glass fused from arena sand by one well-placed spell. |
| `relic_heart_of_the_colossus` | Heart of the Colossus | `hp_max_flat` +90 | It beats slowly, and only when you are losing. |
| `relic_gatekeepers_plate` | Gatekeeper's Plate | `armor_flat` | Cut from the gate that held back everything but you. |
| `relic_moonless_veil` | Moonless Veil | `magic_armor_flat` | Spells lose their way in its folds. |
| `relic_dancers_anklet` | Dancer's Anklet | `dodge_pct` | The crowd never learned the dancer's name. No opponent ever touched it, either. |
| `relic_executioners_coin` | Executioner's Coin | `crit_chance_flat` | One side shows a crown. The other has been worn smooth. |
| `relic_everburning_lamp` | Everburning Lamp | `energy_max_flat` | Lit on the Colosseum's first night. Nobody has managed to put it out. |

Relic sets are cut: with two slots, a two-piece set would leave no choice.

## 7. Honor

Honor buys titles shown on the Status screen and never combat power. Proposed ranks *(E0)*: Contender
100, Gladiator of the Gate 400, Champion of Averast 1,200, Victor Eternal 3,000. The highest tier
cleared is shown next to the title and is ready to serve as a leaderboard value if
`docs/SPEC-ONLINE-HOSTING.md` is ever built.

## 8. First simulation (2026-12-24)

Feasibility check, not the E0 gate. Real game code of v1.15.0 with PRs 5, 6 and 7 merged, seeded RNG,
the full-kit prepared hero of `tests/boss_fixture.js` at level 100, all 12 lines without a Legendary
class (Conjurer with the Water pact). Tool choice was made once, against the final boss. No Limit
Breaks. "Health and damage ×" is the tier multiplier.

### 8.1 Clear rate per tier, step 0.10, 25% recovery, 12 consumables, no Relics (100 runs per cell, %)

| Line | T1 | T2 | T3 | T4 | T5 | T6 | T7 | T8 |
|---|---|---|---|---|---|---|---|---|
| Shadowknight | 100 | 100 | 99 | 93 | 79 | 39 | 10 | 1 |
| Berserker | 100 | 100 | 95 | 91 | 65 | 31 | 4 | 0 |
| Paladin | 100 | 100 | 99 | 96 | 68 | 25 | 9 | 1 |
| Warden | 100 | 100 | 100 | 96 | 63 | 28 | 3 | 1 |
| Magus | 100 | 100 | 99 | 97 | 80 | 40 | 9 | 0 |
| Conjurer (Water) | 100 | 99 | 95 | 81 | 76 | 75 | 70 | 54 |
| Cleric | 100 | 98 | 96 | 90 | 77 | 47 | 18 | 5 |
| Seer | 100 | 96 | 94 | 89 | 64 | 33 | 9 | 2 |
| Gambit | 100 | 97 | 91 | 78 | 50 | 31 | 12 | 3 |
| Assassin | 100 | 100 | 93 | 87 | 75 | 48 | 25 | 12 |
| Ranger | 100 | 100 | 91 | 59 | 17 | 4 | 1 | 0 |
| Dragoon | 100 | 98 | 79 | 37 | 12 | 0 | 0 | 0 |

The ladder works: every line clears the first tiers and every line meets a wall. Two lines sit apart:
the Conjurer keeps going (33% even at T10), and Ranger and Dragoon stop one to two tiers early. Among
the Conjurer's other pacts, without Relics, Fire reaches T6 (55%), Earth T6 (71%) and Wind T4 (73%), so
only Water runs away.

### 8.2 Recovery and supplies (60 runs per cell, clear % at ×1.3 / ×1.5 / ×1.75)

| Recovery / consumables | Paladin | Magus | Assassin | Dragoon |
|---|---|---|---|---|
| 0% / 12 | 83 / 7 / 0 | 83 / 7 / 0 | 78 / 32 / 2 | 8 / 0 / 0 |
| **25% / 12** | 93 / 27 / 0 | 97 / 47 / 0 | 92 / 43 / 8 | 38 / 0 / 0 |
| 50% / 12 | 100 / 52 / 2 | 97 / 67 / 0 | 93 / 55 / 7 | 52 / 3 / 0 |
| 25% / 24 | 97 / 88 / 17 | 98 / 82 / 28 | 92 / 48 / 10 | 87 / 27 / 0 |
| 25% / 60 | 97 / 88 / 27 | 98 / 82 / 45 | 92 / 48 / 10 | 87 / 42 / 0 |

### 8.3 What Relics do

Damage Relic (+15% weapon damage, or +22 Spell Power for casters), health Relic (+15% max HP), or both.
"Reach" is the highest tier cleared at least half the time (100 runs per cell). "Final boss" is HP spent
per win against the normal Eidas Ascendant if Relics worked everywhere (150 fights; floor 45%).

| Line | Reach: none / damage / health / both | Final boss: none / both |
|---|---|---|
| Shadowknight | T5 / T6 / T6 / T7 | 58% / **44%** |
| Berserker | T5 / T6 / T6 / T7 | 59% / 45% |
| Paladin | T5 / T6 / T6 / T7 | 60% / 45% |
| Warden | T5 / T6 / T6 / T7 | 59% / **44%** |
| Magus | T5 / T6 / T6 / T7 | 70% / 52% |
| Conjurer (Water) | T8 / T9 / T9 / T9 | 54% / 48% |
| Cleric | T5 / T6 / T7 / T7 | 59% / **44%** |
| Seer | T5 / T6 / T6 / T7 | 63% / 47% |
| Gambit | T5 / T5 / T6 / T6 | 62% / 45% |
| Assassin | T5 / T6 / T7 / T7 | 50% / **40%** |
| Ranger | T4 / T4 / T4 / T5 | 83% / 63% |
| Dragoon | T3 / T4 / T4 / T5 | 89% / 66% |

One strong Relic is worth about one tier, two about two. Because Relic ranks end, each build also has a
last tier; that personal best is the goal, not an endless climb.

## 9. Balance gate and phases

**E0 — sim gate, before any game code** (300 runs per cell; every line × Legendary × pact, with and
without Relics, with Limit Breaks). Locks every *(E0)* number. Pass when:

1. every line's weakest option clears T1 ≥ 85% and T3 ≥ 50% without Relics;
2. no option without Relics clears T8 ≥ 50% (today the Water Conjurer does, 54%: find out why, and fix it in the
   arena's rules, not in the class);
3. one rank V Relic moves an option by at least half a tier and at most 1.5 tiers, and no Relic is the
   best pick for more than half of the lines;
4. fights outside the Colosseum are identical with and without Relics worn (if D5 is as recommended).

| Phase | Delivers |
|---|---|
| E1 | `js/core/arena.js` (`Game.Arena`, no DOM), `options.arena` in `Game.Battle.start`, the facility, tiers, Honor, best tier, save step |
| E2 | `js/core/relics.js`, the forge, the 8 Relics and their icons |
| E3 | Trials, Honor titles |
| E4 | Bounties, Codex |

E1 is playable by itself. E1 and E2 should ship together, since Relics are the reason to repeat a run.

**Implementation notes**
- `options.arena` = `{ scale }`, combined with `champion: true` for fights 1–3. Scale the monster *copy*
  before the first strike inside `start()`, never the shared definition.
- `onWin` needs an arena branch before the 5-level cutoff: `society_anima_horror` is 10 levels under the
  hero and would otherwise pay nothing. `onLoss` needs one before the death penalty.
- `finishRound`, companion write-back and shrine ticks stay shared with normal battles.
- All rolls go through `Game.Battle._rng`.

**Save:** current version is **12**; this adds one step to the next free number (13 today). New fields:
`honor` 0, `relicShards` 0, `relics` `{ owned: {}, slots: [null, null] }`, `ascensionHigh` 0, all in one
step in E1; `bounties` and `achievements` arrive with E4. Needs `create()`, the migration and the full
v1→current chain test. An older copy of the game then shows PR 3's "made by a newer version" screen
(`docs/SPEC-UNREADABLE-SAVES.md`) instead of overwriting the save.

**Handoff checklist**
- [ ] Icons: 8 × `assets/icons/relic_*.png`, plus `CREDITS.md`
- [ ] New scripts in `index.html` with `?v=`, in the single-file build and in the deploy list
- [ ] New suites `test_arena.js`, `test_relics.js`; save-version constants updated; no assertion weakened
- [ ] No new monsters, so monster counts stay; drop tables untouched
- [ ] `DESIGN.md` section with tags, wiki, README, changelog, `CLAUDE.md`

## 10. Decisions

| # | Question | Recommended | State |
|---|---|---|---|
| D1 | Progress after level 100: harder tiers plus Relics, or endless levels | Harder tiers plus Relics | open |
| D2 | One or two Relic slots | Two | open |
| D3 | Opens after the final boss quest, at level 100, or as practice from level 90 | After the final boss quest | open |
| D4 | A lost run costs only the run, or the normal death penalty | Only the run | open |
| D5 | Relics work only in the Colosseum, or everywhere | Only in the Colosseum | open |

Settled without asking, because they are easy to change later: no daily Trial (§5), no Relic sets (§6),
Relics open to every class (§6), no gold or drops in the arena (§4).

## 11. Out of scope

Levels past 100, PvP and online leaderboards, unlocking classes through Relics, new monsters. The
archived 2005–06 boss names Swamp Dragon, Beregard of the Trees, Coveter and Validor
[archived: `reference/site/homepage_2006.md`] are unused and would suit later arena-only bosses.
