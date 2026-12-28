# SPEC — Endgame Loop (the Colosseum: Ascension, Relics, Honor)

**Status:** E1 and E2 are live since v1.17.0 (§9.1); E3 and E4 are built for v1.23.0 (§5.1–§5.3, §9.2).
Written 2026-07-12; brought in line with v1.15.0 plus PRs 1–7 on 2026-12-24. D1–D7 (§10) were decided by
the user; E0, the sim gate (§8), locked the combat numbers.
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
- **Companion:** HP carries over between fights, as it does today. **Every companion the run has already
  seen, the one brought along included, adds `ARENA_REBIND_COST_STEP` = 350 Energy to the next Bind**
  *(§8.7)*: 380, then 730, at any moment in any fight. Without a price each new binding is a cheap, fresh
  health bar, and the Earth Conjurer with Heir of the Echo reached tier 10 (§8.2).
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

### 5.1 Trials (E3)

At the gate the player picks **0 to 2 Trials** (D7). A Trial changes one rule for the whole run, and each one
adds **+50% Honor to a clear** (Honor × 1.5 with one, × 2 with two). Relic Shards, the pay of a lost run and the
opening of the next tier don't change. All numbers *(sim, §8.10)*.

| Id | Name | Rule |
|---|---|---|
| `trial_blood` | Trial of Blood | Opponents heal 150% of the damage they deal to the hero (Vampiric, normally 25%) |
| `trial_wrath` | Trial of Wrath | Opponents hit 5% harder per action, up to +15% (Frenzied, normally up to +40%) |
| `trial_wards` | Trial of Wards | The first hostile technique in every fight has no effect (Warded) |
| `trial_thirst` | Trial of Thirst | Every heal the hero receives is cut to a third: items, techniques, drains, a companion's heal, and the HP recovered between fights |
| `trial_haste` | Trial of Haste | The crowd loses patience after 5 rounds instead of 20 |
| `trial_want` | Trial of Want | 8 supplies instead of 12 |

- A Champion never rolls an affix that a chosen Trial already gives it.
- Haunting and the Trial of Thirst don't stack; the harsher one counts. Haunting still doesn't touch the
  recovery between fights or a companion's heal.
- Venomous and plain Vampiric/Haste variants were dropped or strengthened because they cost next to nothing (§8.10).

### 5.2 Bounties (E4)

The board holds **three** Bounties. Each names a tier and a condition; it is completed by **clearing that tier or a
higher one** while the condition holds, and pays `HONOR_PER_BOUNTY` (5) × its tier × its weight on top of the run. One
run can complete several.

| Id | Condition | Tier offset | Weight |
|---|---|---|---|
| `bounty_limit` | no Limit Break used | 0 | 1 |
| `bounty_bare` | no Relic worn | −1 | 2 |
| `bounty_frugal` | at most 4 supplies used | −2 | 2 |
| `bounty_unbowed` | end the last fight with at least half of the HP | −1 | 1 |
| `bounty_swift` | no fight longer than 12 rounds | −2 | 1 |
| `bounty_blood` … `bounty_want` (six) | under that Trial | −1 | 2 |
| `bounty_double` | under two Trials | −2 | 2 |

- The tier is fixed when the Bounty appears: highest tier cleared + offset, at least 1.
- A completed Bounty is replaced at once, never by a clock. The new one is drawn evenly from the ids that are not on
  the board and were not just completed, with at most one Trial Bounty (the last seven) on the board.
- **Swap:** the player may exchange one Bounty for a new draw; after that, a cleared run is needed before the next
  swap. Otherwise a goal that doesn't suit a class would block a place for good.

### 5.3 The Codex (E4)

A permanent list of deeds. Each pays its Honor once, as soon as it is true: at the end of a run, when a Relic is
forged, or when the Colosseum is opened (which also pays for what a hero had done before the Codex existed).

| Group | Deed → Honor |
|---|---|
| Ascension | clear tier 1 → 10, 3 → 30, 5 → 50, 7 → 80, 9 → 150; clear 10 runs → 30, 50 runs → 100 |
| Trials | clear a run under each of the six Trials → 15 each; under two Trials → 40 |
| Bounties | complete 1 → 10, 10 → 50, 30 → 100 |
| Relics | forge one → 10, all seven → 50; one at rank V → 40, all at rank V → 150 |
| Feats | clear a run without using a supply → 30; clear a run with no fight longer than 8 rounds → 30 |
| The road here | 1,000 monsters defeated → 20, 5,000 → 60; earn a Legendary class → 40 |

In total 1,170 Honor, about a third of the way to Victor Eternal. Honor still buys only titles.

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

## 8. Sim gate E0 (2026-12-24) — passed, re-run on the built code in §8.7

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

The "no rebinding" rule in this table was the first answer. The user rejected it, because summoning in
battle is how a Conjurer fights; §8.7 replaces it.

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
Ranger and Dragoon stop about a tier earlier than the rest because the simulated hero carried no shield (§8.8). Not simulated: Relics together with a
Legendary, Relic ranks I–IV, other tent or shop stock.

### 8.7 Re-run on the built code, with the rising Bind cost (2026-12-24)

Same method on the v1.17.0 code, which plays whole runs through `Game.Arena`. For Conjurers the number of
new Binds (none, one, two, unlimited) was a choice as well, tried at every tier with every kit; the best two
of 60-run trials got 400 fresh runs. "Reach" as in §8.2.

**Which step.** Tier 8 clear rate (%) of the two strongest Conjurers, both with Heir of the Echo; the limit is 50:

| Step | 300 | 325 | **350** | 375 | 400 | no new Bind at all |
|---|---|---|---|---|---|---|
| Earth | 64 | 49 | **45** | 44 | 42 | 39 |
| Water | 40 | – | **37** | – | 37 | – |

325 passes only within the noise, so the step is **350**. The Energy bar of the hero simulated is 716, so
380 fits and 730 doesn't: a hero who brings a companion can in practice replace it once per run.

| Conjurer | Reach, free new Binds | Reach, step 350 | With Heir of the Echo: free | step 350 |
|---|---|---|---|---|
| Earth | 8.6 | **5.9** | 9.9 | **7.8** |
| Water | 8.3 | **6.7** | 9.0 | **7.3** |
| Fire | 6.1 | **5.9** | 6.7 | **6.6** |
| Wind | 6.3 | **5.0** | 7.0 | **6.7** |

Other lines without a Legendary reach 5.2 to 6.1, Ranger and Dragoon 4.1 and 4.0 (without a shield; with one 5.2, §8.8).

**Clear rate without Relics (%)**, 300 runs per cell (Conjurers 400, their Limit Break column 300), range over
the Legendary choices:

| Line | T1 | T3 | T4 | T5 | T6 | T8 | T5 with a Limit Break |
|---|---|---|---|---|---|---|---|
| Shadowknight | 100 | 100 | 96–99 | 75–96 | 36–76 | 1–16 | 75–96 |
| Berserker | 100 | 99–100 | 94–99 | 70–93 | 34–69 | 1–14 | 72–93 |
| Paladin | 100 | 100 | 97–100 | 67–96 | 28–78 | 0–11 | 66–96 |
| Warden | 100 | 100 | 95–100 | 73–96 | 25–79 | 0–8 | 70–97 |
| Magus | 100 | 97–99 | 92–96 | 80–86 | 39–51 | 1–4 | 78–86 |
| Conjurer (Fire) | 97–100 | 97–99 | 86–91 | 72–85 | 47–66 | 5–12 | 78–83 |
| Conjurer (Water) | 100 | 95–99 | 88–96 | 78–85 | 63–75 | 27–37 | 78–82 |
| Conjurer (Earth) | 100 | 99–100 | 95–100 | 75–100 | 46–96 | 11–45 | 79–100 |
| Conjurer (Wind) | 98–99 | 94–99 | 80–94 | 49–85 | 26–67 | 2–14 | 62–80 |
| Cleric | 100 | 94–99 | 93–94 | 83–89 | 50–71 | 3–12 | 81–87 |
| Seer | 100 | 92–98 | 89–93 | 70–83 | 33–54 | 2–7 | 66–82 |
| Gambit | 99–100 | 94–98 | 77–91 | 56–80 | 31–61 | 3–17 | 57–80 |
| Assassin | 99–100 | 95–98 | 82–90 | 68–82 | 52–64 | 13–28 | 67–82 |
| Ranger | 100 | 89–99 | 56–87 | 17–52 | 3–26 | 0 | 16–51 |
| Dragoon | 100 | 85–97 | 49–84 | 18–53 | 3–19 | 0 | 18–53 |

**Reach with rank V Relics** (no Legendary; 150 runs per tier, pairs 60):

| Line | None | Edge | Star | Heart | Plate | Veil | Coin | Lamp | Best pair |
|---|---|---|---|---|---|---|---|---|---|
| Shadowknight | 5.7 | 6.3 | 5.7 | 6.4 | 6.3 | **6.5** | 6.4 | 6.1 | Veil + Coin 7.5 |
| Berserker | 5.5 | 6.2 | 5.5 | 6.2 | 6.3 | **6.4** | 6.1 | 5.8 | Veil + Edge 7.2 |
| Paladin | 5.4 | 6.2 | 5.4 | 6.0 | 6.2 | **6.3** | 6.2 | **6.3** | Lamp + Veil 7.0 |
| Warden | 5.5 | **6.3** | 5.5 | 6.1 | 6.2 | 6.2 | 6.2 | 6.2 | Veil + Coin 7.0 |
| Magus | 5.8 | 5.8 | **6.8** | 6.6 | 6.2 | 5.8 | 6.4 | 6.3 | Star + Heart 7.6 |
| Conjurer (Fire) | 6.1 | 6.1 | 6.3 | **6.6** | 6.3 | 6.1 | 6.2 | 6.5 | Heart + Plate 7.5 |
| Conjurer (Water) | 6.9 | 6.9 | 7.5 | **7.7** | 7.2 | 6.9 | 7.4 | 7.2 | Heart + Star 8.1 |
| Conjurer (Earth) | 6.0 | 6.0 | **7.2** | 6.3 | 6.2 | 6.0 | 6.7 | 6.2 | Star + Coin 7.7 |
| Conjurer (Wind) | 4.9 | 4.9 | **5.7** | **5.7** | 5.2 | 4.9 | 5.5 | 5.5 | Star + Coin 6.6 |
| Cleric | 6.1 | 6.1 | 6.6 | **7.0** | 6.7 | 6.1 | 6.6 | 6.7 | Heart + Lamp 7.3 |
| Seer | 5.6 | 5.6 | 6.2 | **6.6** | 5.9 | 5.6 | 6.0 | 6.3 | Heart + Lamp 7.3 |
| Gambit | 5.2 | 5.6 | 5.2 | **6.1** | 6.0 | **6.1** | 5.5 | 5.1 | Veil + Plate 6.8 |
| Assassin | 5.9 | 6.2 | 5.9 | **6.7** | **6.7** | **6.7** | 6.1 | 5.9 | Plate + Veil 8.1 |
| Ranger | 4.1 | 4.8 | 4.1 | 4.8 | **4.9** | **4.9** | 4.6 | 4.5 | Veil + Plate 6.1 |
| Dragoon | 4.0 | 4.6 | 4.0 | **4.8** | **4.8** | **4.8** | 4.5 | 4.4 | Veil + Plate 5.5 |

At this precision Heart leads or ties for 8 of 15 lines, four of them as ties. Those four lines were run again
with 1,000 runs per tier, and Heart leads none of them:

| Line | Heart | Plate | Veil | Star |
|---|---|---|---|---|
| Assassin | 6.70 | **6.85** | 6.46 | |
| Dragoon | 4.75 | 4.80 | **4.89** | |
| Gambit | 5.87 | **5.99** | 5.89 | |
| Conjurer (Wind) | 5.69 | | | **5.85** |

| Criterion | Result |
|---|---|
| Every option without Relics clears T1 ≥ 85% and T3 ≥ 50% | pass: lowest 97% (Fire Conjurer) and 85% (Dragoon) |
| No option without Relics clears T8 ≥ 50% | pass: highest 45% (Earth Conjurer with Heir of the Echo) |
| The best single Relic adds 0.5 to 1.5 tiers for every line | pass: 0.5 to 1.2 |
| No Relic is the best pick for more than half of the lines | pass: Veil leads or ties for 5 of 15, Heart leads for 4 (tied lines settled above) |

### 8.8 Ranger and Dragoon: the missing shield (2026-12-24)

The simulated Ranger (sword) and Dragoon (polearm) fought with an **empty offhand**; every other melee line
had a shield or a second blade. No rule keeps either class, or a polearm, from a shield. Reach without a
Legendary or Relics, 300 runs per tier:

| Hero | Reach |
|---|---|
| Ranger / Dragoon as in §8.1–§8.7, no shield | 4.1 / 4.2 |
| **Ranger / Dragoon with a shield** | **5.2 / 5.2** |
| Ranger / Dragoon with a shield and the Heavy Armor helm (the best Medium one is level 3) | 5.7 / 5.6 |
| Paladin / Berserker with their shield taken away | 4.4 / 4.4 (5.4 / 5.6 with it) |

The prepared fixture (`tests/boss_fixture.js`) now gives both lines a shield and half-level Shields skill. The
Ranger and Dragoon rows in §8.1–§8.7, and in boss grids of older specs, are from the hero without one.

**Corrected rows.** Clear rate (%), 300 runs, range over the Legendary choices:

| Line | T1 | T3 | T4 | T5 | T6 | T8 |
|---|---|---|---|---|---|---|
| Ranger | 100 | 99–100 | 88–97 | 55–92 | 22–68 | 0–7 |
| Dragoon | 100 | 99–100 | 93–97 | 60–87 | 20–64 | 1–6 |

Reach with rank V Relics (150 runs per tier; the Star does nothing for a weapon line, and 5 of the 15 pairs
that leave it out were run):

| Line | None | Edge | Heart | Plate | Veil | Coin | Lamp | Best pair |
|---|---|---|---|---|---|---|---|---|
| Ranger | 5.2 | 6.1 | 5.7 | 6.0 | **6.3** | 6.0 | 5.7 | 6.9 (four pairs) |
| Dragoon | 5.3 | 5.9 | 6.0 | 6.0 | **6.1** | 6.0 | 5.8 | Edge + Veil 7.0 |

The §8.7 criteria still pass; Veil still leads or ties for 5 of 15 lines.

**Before level 100, with the shield:**
- **Bosses** (all 11, every class option, `basic`/`techs`/`kit`, 150 trials): 100% wins. HP spent per win by the
  cheapest option is 39–68% at L10–L90 (floor 35%). At the final boss it is 50% Ranger and 51% Dragoon (floor 45%;
  64% and 67% without a shield). Most supplies used: 1.1 of 12.
- **Regular monsters** (`basic`, L10–L99, 100 trials): at-level 100%. Five levels up at most 12% in any cell
  (mean 0–2%); a Paladin's highest is 28%.

**What closing the gap by class buff alone would take.** Matching the other lines without a shield takes about +30% damage or +120 max HP. A hero
who then picks up a shield reaches 6.4 and pays only 41–43% of the HP bar at the final boss, under its 45% floor.

| Buff | Reach, no shield (Ranger / Dragoon) | Reach, shield | Final boss cost, shield |
|---|---|---|---|
| none | 4.1 / 4.2 | 5.2 / 5.2 | 49% / 52% |
| +30% damage | 5.3 / 5.1 | 6.4 / 6.4 | 41% / 43% |
| +120 max HP | 5.2 / 5.2 | 6.4 / 6.4 | 41% / 43% |

Final boss costs in this table: 300 trials, `basic` and `kit`. Buff reach: 200 runs per tier.

### 8.9 Ranger and Dragoon: +15% damage (2026-12-24)

[revised], user-directed after §8.8: Marksman's Eye and Dragon's Might go from +12% to **+27%** `damage_pct`. That is above
the usual step between class tiers, on purpose. Re-simulated on the changed code, 300 runs or fights per cell, with the
§8.8 shield; clear rates in %:

| Hero | Reach before | Reach now | T3 | T5 | T8 |
|---|---|---|---|---|---|
| Ranger, shield | 5.2 | **6.1** | 100 | 80 | 2 |
| Dragoon, shield | 5.2 | **5.9** | 99 | 78 | 2 |
| Ranger / Dragoon, no shield | 4.1 / 4.2 | 4.6 / 4.6 | 94 / 94 | 35 / 38 | 0 / 0 |
| Ranger with a Legendary | – | 6.6–7.1 | 100 | 92–93 | 9–20 |
| Dragoon with a Legendary | – | 6.5–6.8 | 100 | 87–93 | 11–17 |

The §8.6 limits hold (T3 ≥ 50%, T8 < 50%).

**Reach with rank V Relics, no Legendary** (300 runs per tier; all 15 pairs that leave out the Star, 150):

| Line | None | Edge | Heart | Plate | Veil | Coin | Lamp | Best pair |
|---|---|---|---|---|---|---|---|---|
| Ranger | 6.1 | 6.4 | 6.8 | 6.8 | **6.9** | 6.6 | 6.4 | Plate + Veil 7.6 |
| Dragoon | 5.9 | 6.4 | 6.7 | 6.6 | **6.8** | 6.5 | 6.3 | Plate + Veil 7.5 |

The best single Relic adds 0.8 (Ranger) and 0.9 (Dragoon), inside the 0.5 to 1.5 of §8.6. The T8 limit is set for heroes
without Relics, but both classes stay under it with them too: at most 13% with one Relic, 36% (Ranger) and 32% (Dragoon)
with two. Relics together with a Legendary remain unsimulated for every class.

**Below level 100** (it applies from level 60). Cheapest option, HP spent per win; 100% wins everywhere:

| Boss | L60 | L70 | L80 | L90 | L100 (floor 45%) |
|---|---|---|---|---|---|
| Ranger | 46 | 47 | 41 | 42 | 46 |
| Dragoon | 48 | 49 | 43 | 45 | 48 |

L100 is on 2,000 fights per cell for the Legendary options; the 300-fight run gave the Ranger 44.6, within its noise.

Regular monsters five levels up: at most 13% wins (mean 6–7%); at-level 100%.

### 8.10 Trials and Bounties (E3, E4; 2026-12-28)

Same method as §8.7 on the v1.23.0 engine: the prepared level 100 hero of `tests/boss_fixture.js` without a Legendary
or Relics, whole runs through `Game.Arena`, the best of three tool sets per cell (picked on 40 separate runs). A
Conjurer re-binds whenever it can pay, without trying other counts.

**First pass.** Plain champion affixes and halved healing cost 0.2 to 1.8 tiers: Vampiric 0.25, Frenzied 1.8, Venomous 0.2,
Warded 1.2, healing halved 0.4, patience 10 rounds 0.1, 6 supplies 1.6. For one flat bonus they must cost about the
same, so each got its own strength, and Venomous was dropped.

**Tiers of reach a Trial costs** (200–300 runs per tier; pairs 100; range over all 15 pairs):

| Line | Reach, no Trial | Blood | Wrath | Wards | Thirst | Haste | Want | Two Trials |
|---|---|---|---|---|---|---|---|---|
| Shadowknight | 5.6 | 1.2 | 1.0 | 0.9 | 0.4 | 0.9 | 1.1 | 1.0–2.4 |
| Berserker | 5.5 | 1.2 | 0.9 | 0.8 | 0.5 | 0.5 | 1.0 | 0.9–2.1 |
| Paladin | 5.4 | 1.2 | 1.0 | 0.9 | 0.6 | 0.9 | 1.0 | 1.1–2.9 |
| Warden | 5.5 | 1.3 | 1.1 | 0.7 | 0.8 | 1.5 | 1.1 | 1.6–3.7 |
| Magus | 5.8 | 1.1 | 1.0 | 1.4 | 0.7 | 0.3 | 1.3 | 1.1–3.0 |
| Conjurer (Fire) | 6.0 | 0.9 | 1.6 | 1.6 | 0.9 | 0.3 | 1.2 | 1.3–3.2 |
| Conjurer (Water) | 6.7 | 1.1 | 1.4 | 2.0 | 1.5 | 0.8 | 0.8 | 1.0–3.1 |
| Conjurer (Earth) | 5.8 | 0.6 | 0.9 | 1.2 | 0.4 | 0.7 | 0.3 | 0.6–2.0 |
| Conjurer (Wind) | 5.1 | 1.3 | 1.1 | 1.3 | 0.6 | 1.0 | 1.2 | 1.4–2.7 |
| Cleric | 6.0 | 1.0 | 1.0 | 1.7 | 1.2 | 0.5 | 1.3 | 1.3–3.2 |
| Seer | 5.4 | 0.8 | 0.9 | 1.7 | 0.8 | 0.3 | 1.0 | 1.1–3.0 |
| Gambit | 5.2 | 1.0 | 0.9 | 0.6 | 0.5 | 1.4 | 0.7 | 0.9–2.3 |
| Assassin | 5.7 | 0.5 | 1.3 | 0.7 | 0.6 | 0.7 | 0.4 | 0.7–1.8 |
| Ranger | 5.9 | 1.1 | 1.1 | 0.9 | 0.6 | 0.5 | 1.1 | 1.1–2.2 |
| Dragoon | 5.8 | 1.2 | 1.1 | 1.0 | 0.6 | 0.7 | 1.1 | 1.0–2.4 |
| **Mean** | 5.7 | 1.0 | 1.1 | 1.2 | 0.7 | 0.7 | 1.0 | 1.8 |

**Bounty conditions.** Share of all runs (%) that clear the tier and meet the condition, range over the 15 lines (mean), 150 runs.
The simulated hero doesn't try to meet a round or HP goal, so a player can do better:

| Condition | T3 | T4 | T5 |
|---|---|---|---|
| any clear | 93–100 (97) | 73–96 (88) | 48–82 (69) |
| with 4 supplies | 31–89 (55) | 7–63 (23) | 1–49 (8) |
| with none | 0–66 (8) | 0–57 (5) | 0–47 (3) |
| no fight over 12 rounds | 58–100 (85) | 31–95 (74) | 8–81 (56) |
| at least half HP at the end | 70–85 (79) | 51–75 (67) | 34–62 (48) |

**Codex.** With two rank V Relics every line clears tier 1 without supplies in 46–100% of runs. No fight over 8
rounds at tier 1: 38–100% with them, 33–98% without. Tier 9 with a Legendary and two Relics: 9–49% per run for the best Legendary (100 runs).

| Criterion | Result |
|---|---|
| Each Trial costs 0.6 to 1.3 tiers on average, and at least 0.2 for every line | pass |
| Every line still clears tier 1 at least half the time under any two Trials | pass: lowest reach 1.8 (Warden, Blood + Haste) |
| A Trial pays for Honor, not for Shards | pass: one tier lower × 1.5 is about 10–20% more Honor and a fifth fewer Shards |

Not simulated: Trials with Relics or a Legendary.

## 9. Phases

| Phase | Delivers |
|---|---|
| E1 | `js/core/arena.js` (`Game.Arena`, no DOM), `options.arena` in `Game.Battle.start`, the facility, tiers, Honor, best tier, save step |
| E2 | `js/core/relics.js`, the forge, the 7 Relics and their icons, then a re-run of §8 on the real code |
| E3 | Trials (v1.23.0) |
| E4 | Bounties, Codex (v1.23.0) |

E1 is playable by itself. E1 and E2 should ship together, since Relics are the reason to repeat a run.

**Implementation notes**
- `options.arena` = `{ scale }`, combined with `champion: true` for fights 1–3. Scale the monster *copy*
  before the first strike inside `start()`, never the shared definition.
- `onWin` needs an arena branch before the 5-level cutoff: `society_anima_horror` is 10 levels under the
  hero and would otherwise pay nothing. `onLoss` needs one before the death penalty.
- The Bind cost goes through `effectiveTechEnergyCost`, so every screen shows what is charged.
- `finishRound`, companion write-back and shrine ticks stay shared with normal battles.
- All rolls go through `Game.Battle._rng`.

### 9.1 As built (E1 + E2, v1.17.0)

Rules the design left open, all **[invented]**:

| # | Rule | Why |
|---|---|---|
| A1 | The run is `Game.state.arena`: transient, stripped by `save.js` like `battle`, and active only while its hero is the current character. | A reload, import or new game ends it |
| A2 | Between fights the won battle stays in `Game.state.battle`. | Every lock on travel, shops, equipment and techs already checks it |
| A3 | Supplies are never taken out of the pack. The run counts what may still be used, and `useItem` refuses the rest. | A reload in mid-run can't lose items |
| A4 | A save written during a run stores the hero with maximum and current HP as they are without Relics. | The Heart's bonus can't leak into the save |
| A5 | The rising Bind cost counts replacing a living companion too. A hero who enters without one pays the normal 30 for the first. | Binding over a wounded companion is the same fresh health bar |
| A6 | Monsters can't escape the arena when their Energy runs out; they go on with basic attacks. | Otherwise a run could stop without a result |
| A7 | A lost or left run changes neither Fury nor the Deaths counter. | D4: only the run is lost |
| A8 | After a won fight the hero may also leave, with the pay of a lost run. | Same as fleeing |
| A9 | Fights 1–3 draw three different Champions. | Variety |
| A10 | Recovery comes right after a won fight, before the next one is started, and Haunting doesn't halve it. | The hero sees what they go on with |
| A11 | Rewards use level 100 for AP, skill XP and class XP; Champions ×2 and bosses ×3 stay. Kills count for the kill counter and Fury. | §4 |
| A12 | Honor titles (§7) ship with E1 instead of E3. | Honor has no other use yet |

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

### 9.2 As built (E3 + E4, v1.23.0)

- **Data:** `js/data/trials.js`, `js/data/bounties.js`, `js/data/codex.js`. A Trial names the rule it changes; bounty and
  codex entries name a condition by `need`. No branch per entry in the engine.
- **Core:** Trials live in `js/core/arena.js` (`run.trials`). `js/core/bounties.js` (`Game.Bounties`) and
  `js/core/codex.js` (`Game.Codex`) are pure and called from `Arena.finish`. The run counts what they need in
  `run.facts`: `limitBreaks`, `suppliesUsed`, `longestFight`, `hpLeft`.
- **Order at the end of a run:** clear pay, then Bounties, then the Codex, then the title.
- **Trials reach battles** through `options.arena.affixes` (`{ vampiric: 1.5 }`), copied to `monster.trialAffixes`.
- All draws go through `Game.Battle._rng`, and only when a Bounty is drawn.
- **Save v14 → v15** adds `bounties` `{ active: [], done: 0, canSwap: true }`, `arenaRecord`
  `{ clears: 0, trials: {}, double: 0 }` (highest tier cleared under each Trial, and under two) and `codex` `[]` (ids of
  the deeds earned). Clears before v1.23.0 were never counted, so `clears` starts at 0.

## 10. Decisions

| # | Question | Decision | State |
|---|---|---|---|
| D1 | Progress after level 100: harder tiers plus Relics, or endless levels | Harder tiers plus Relics | approved 2026-12-24 |
| D2 | One or two Relic slots | Two | approved 2026-12-24 |
| D3 | Opens after the final boss quest, at level 100, or as practice from level 90 | After the final boss quest | approved 2026-12-24 |
| D4 | A lost run costs only the run, or the normal death penalty | Only the run | approved 2026-12-24 |
| D5 | Relics work only in the Colosseum, or everywhere | Only in the Colosseum | approved 2026-12-24 |
| D6 | A fallen companion stays down for the run, or summoning again stays possible | Possible, for more Energy each time; the simulation sets the amount (§8.7) | approved 2026-12-24 |
| D7 | Who picks the Trials: the player, chance, or the player picks how many | The player picks 0 to 2 at the gate | approved 2026-12-28 |

Settled without asking, because they are easy to change later: no daily Trial (§5), no Relic sets (§6),
Relics open to every class (§6) and no gold or drops in the arena (§4). The same goes for
the six Trials, the Bounty list, the swap rule and the Codex deeds with their Honor (§5.1–§5.3).

## 11. Out of scope

Levels past 100, PvP and online leaderboards, unlocking classes through Relics, new monsters. The
archived 2005–06 boss names Swamp Dragon, Beregard of the Trees, Coveter and Validor
[archived: `reference/site/homepage_2006.md`] are unused and would suit later arena-only bosses.
