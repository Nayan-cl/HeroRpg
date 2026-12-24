# SPEC — Fear overwhelms (fights 5+ levels up) and Radiant Smite for melee

**Status:** PROPOSED, implemented on its own branch on top of `v1.11-hero-tree` (v1.15.0). D1 approved by
the user 2026-12-24 (×2 at every level); D2 waits for approval. Nothing here is released. Authored 2026-12-24.

**Relationship to authority:** §1 adds one `[invented]` rule next to the archived Fear rule
(`reference/manual/Fear.md`, 10% of stats per level, unchanged) and continues the `[invented]` 5-level
threshold of `SECONDARY_FEAR_SUPPRESS_LEVELS` and `COMPANION_FEAR_SUPPRESS_LEVELS`. §2 changes how one
`[invented]` class tech scales. **No save change** (save version stays 12).

Closes two follow-ups: `docs/SPEC-CONTRACT-FIXES-V19-QUEUE.md` §6 (melee) with
`docs/SPEC-TECH-CHAIN-COMPLETION.md` F2 (casters), and `docs/SPEC-MELEE-CLASS-TECHS.md` D8/F3.

---

## 1. Overwhelmed: enemies 5+ levels up hit twice as hard

**Problem.** The contract says a fight 5 levels up is certain death. Re-measured on v1.15.0 (§3.1), it
is not, and the hole is wider than the notes said: it runs from L14 without a gap into the accepted
L29+ limitation, for melee and casters. These wins are not strong heroes: they take 16–47 rounds and
150–430% of the HP bar in potions. Fear halves the hero's damage and armor but (archived) not healing,
and a prepared hero's potion heals the whole bar. Per-monster armor would only move the hole.

**Change.** `[invented]` When the hero is `FEAR_OVERWHELM_LEVELS` or more levels below the monster, the
base power of every monster action (basic, tech, charged release) is multiplied by
`FEAR_OVERWHELM_DAMAGE_MULT`, before variance, dodge, armor, Bracing, Block and Defend. It applies to
the companion's share of the action too. A boss's Banish backlash (a share of max HP) is unchanged.

| Constant | Value |
|---|---|
| `FEAR_OVERWHELM_LEVELS` | 5 |
| `FEAR_OVERWHELM_DAMAGE_MULT` | 2.0 |

- 0–4 levels up is untouched by construction, so at-level and boss contract cells cannot move.
- No area holds a monster more than 3 levels above its entry level, and no quest asks for one more than
  4 above its own level: nobody is sent into an overwhelmed fight.
- **Player-facing:** at battle start the Fear line becomes, at 5+ levels up, "Fear overwhelms you — this
  foe is far above your level, and its blows land twice as hard." The Fear bar's label adds
  "overwhelmed".

## 2. Radiant Smite heals with Strength

**Problem.** `tech_radiant_smite` (Crusader, 24 Energy) heals `48 × (1 + Int × 1%)`. The Crusader line
raises Strength, so it heals 50 at every level: 21% of the HP bar at L30, 9% at L100. At a L90 boss,
using it instead of ignoring it lowers the win rate (§3.3).

**Change.** `[invented]` New optional tech field `healStat`: a heal scales with the higher of
Intelligence and that stat, same 1% per point. `tech_radiant_smite` gets `healStat: 'strength'`.
Power (48) and Energy (24) stay. The tech description and the "Scales with" row of the info window name
both stats.

| Hero | Before | After | Sage's Greater Mending, for comparison |
|---|---|---|---|
| L30 (235 HP) | 50 | 93 (39%) | 140 (61%) |
| L60 (385 HP) | 50 | 136 (35%) | 212 (50%) |
| L100 (585 HP) | 50 | 193 (33%) | 318 (51%) |

## 3. P0 sim gate (2026-12-24)

Real code with sim-only patches, seeded mulberry32 (trials from seed 7000), prepared fixture
(`tests/boss_fixture.js`).

### 3.1 Baseline, win % five levels up, `basic` policy, 300 trials

| Monster | Paladin | Gambit | Ranger | Dragoon | Caster (Firebolt only) |
|---|---|---|---|---|---|
| Barrier Wolf L14 | 0 | 65 | 0 | 0 | 0 |
| Gale Harrier L14 | 0 | 84 | 0 | 2 | 0 |
| Ridge Hound L15 | 100 | 100 | 100 | 74 | 1 |
| Tidewalker L19 | 74 | 29 | 40 | 0 | 0 |
| Reefstalker L20 | 96 | 73 | 24 | 24 | 0 |
| Riptide Hunter L20 | 100 | 100 | 100 | 100 | 0 |
| Coral Warden L21 | 100 | 88 | 87 | 87 | 74 |
| Drowned Settler L22 | 99 | 99 | 94 | 94 | 0 |
| Wardframe L26 | 74 | 51 | 1 | 1 | 41 |
| Anima Wraith L27 | 68 | 60 | 7 | 7 | 0 |
| Earthbound Sentinel L28 | 1 | 0 | 0 | 0 | 84 |
| Society Remnant L29 | 98 | 100 | 45 | 45 | 100 |

Every regular monster below L14 is 0–3%, except Torrent Naga L12 (Gambit 21%).

### 3.2 The multiplier, all regular monsters L8–L32, `basic`, 300 trials

| Mult | Cells over 25% (of 138) | Highest cell |
|---|---|---|
| ×1 (v1.15.0) | 39 | 100% |
| ×1.75 | 1 | 85% (Paladin) |
| **×2** | **0** | **14% (Paladin)** |

- **Full kit** (Academy techs, shrine, Defend; 60 trials; Paladin, Gambit, Dragoon, Magus): cells over
  25% fall from 50 of 92 to 1 (Paladin 43%).
- **L33–L99** (the accepted limitation) mostly closes too: mean win rate Paladin 99 → 6%, Gambit 94 →
  9%, Ranger 93 → 1%, Dragoon 93 → 1% (100 trials), Magus 87 → 25%. Casters still win some fights
  there (Firebolt-only Magus up to 73%; Cleric and Seer with class techs up to 90%), so the limitation
  stays recorded for casters.
- Raising the armor penetration floor instead needs a floor of 100% (armor ignored) for the same result.

### 3.3 Radiant Smite, Paladin / Warden, all bosses L32–L100, class techs, 40 trials

| Policy | Win % (range over bosses) | Heal potions + Crystals per win |
|---|---|---|
| Never cast Smite, potions | 100 | 0.8–1.4 |
| Smite today, before potions | 53–100 | 0–1.1 |
| **Smite with Strength, before potions** | **100** | **0–0.1** |
| No potions, never cast Smite | 35–93 | 0 |
| No potions, Smite today | 40–100 | 0–0.6 |
| **No potions, Smite with Strength** | **100** | **0** |

HP spent per win stays 71–106%, the same as with potions, so the boss cost contract (≥ 35%) holds: the
new Smite replaces about one potion per boss fight. Powers 60 and 70 measure the same; 48 is the
smallest change that works. With §1, a Paladin using it five levels up wins 0% at every level tested.

## 4. Decisions

| # | Question | Recommendation |
|---|---|---|
| D1 | Overwhelmed at 5+ levels up: ×2 everywhere, or only against monsters up to L29 (keeps the accepted high-level limit as is) | ×2 everywhere: one rule at every level. **Approved 2026-12-24** |
| D2 | Radiant Smite scales with the higher of Strength and Intelligence, power unchanged | Yes |

## 5. Tests

- Overwhelmed (stubbed RNG): the same monster hits for its normal damage 4 levels up and for the doubled
  base 5 levels up; a graded tech too; the log line appears only at 5+.
- Radiant Smite: heals `round(48 × (1 + Str × 1%))` with Str > Int, the Int value with Int > Str; other
  heal techs ignore Strength.

## 6. Implementation and gate (2026-12-24)

- `js/core/battle.js`: `isOverwhelmed(battle)`, the multiplier in `monsterAct`, the battle-start line,
  `healStat` in `techEffectivePower`. `js/data/techs.js` / `classes.js`: Radiant Smite. `js/ui/`: Fear bar
  label and the "Scales with" row, checked in a real browser at phone width.
- Tests 111 and 112 in `tests/test_p3_battle.js`. Test 51 (Frenzied) fights a level-50 boss with a level-1
  hero, so its expected damage now includes the ×2. All 16 suites pass.
- **Re-sim on the implemented code, no patches:** five levels up, L8–L32, `basic`, 300 trials: 0 of 138
  cells over 25%, highest 14% (Paladin, Riptide Hunter). Full kit, 60 trials: 1 of 92 over 25% (Paladin
  43%, Riptide Hunter). At-level 100% in every cell; four levels up identical to v1.15.0 (means
  66/73/60/61/50%). Radiant Smite at every boss L32–L100, Paladin and Warden, 150 trials: 100% wins with
  and without heal potions, 71–107% HP spent, under 0.1 consumables per win.
