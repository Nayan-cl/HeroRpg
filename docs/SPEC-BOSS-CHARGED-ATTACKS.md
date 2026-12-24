# SPEC — Charged attacks for the script-only bosses (`relentless`)

**Status:** APPROVED by the user 2026-12-24 (×1.5), implemented on its own branch on top of
`v1.11-hero-tree` (v1.15.0). In v1.16.0, not deployed. Authored 2026-12-24.

**Relationship to authority:** [archived intent] `reference/site/homepage_2006.md` (Hero 6.5 plan: "Strategic
boss battles", "Intelligent reactions based on hero actions"); specifics [invented]. Closes the boss pass deferred
in `docs/SPEC-V1.5-MONSTER-AI.md` §6 (P3 boss finding). Boss contract: `docs/SPEC-BOSS-COST-BAND.md` §2 as amended
by `docs/SPEC-BOSS-COST-RETUNE.md`. **No save change** (save version stays 12).

## 1. Problem

8 of the 11 bosses never charge. v1.5 gave them the shipped charge (×2.0) and win rates fell to 5–30%, so it was
taken back, with the note that a lower multiplier was needed.

**That finding is out of date.** Since v1.12 a boss's basic attack, which the charged blow is built on, is only
0.55 × its damage. Re-measured on v1.15.0 (§3.1), the shipped charge now makes bosses **easier**: the wind-up costs the boss
a whole turn, and 54–74% of wind-ups at L40+ are broken by an ordinary strong hit. At ×1.5 and ×2.0, 19–20 of 60
cells fall under the cost floor. At ×3.0 the old problem is back: blows of up to 121% of the HP bar.

## 2. Change

New behavior archetype **`relentless`** [invented], in the one interpreter in `monsterAct`:

- Same wind-up chance as the other archetypes (`TELEGRAPH_CHARGE_CHANCE`, 0.15), same 50% tech inclination.
- **The boss does not lose its turn while it gathers force:** it announces the charge and still takes its normal action.
- On its next turn it releases a basic attack at `RELENTLESS_CHARGED_MULT` × its power. **[invented] 1.5.**
- The hero's answers are unchanged: Defend halves the blow; a hit of 15% of the boss's max HP, or any Limit Break,
  breaks the charge.

Carriers: the seven L40–L100 bosses (`eidas_echo`, `majiku_warlord`, `majiku_ridge_chieftain`, `ukai_deep_dweller`,
`estari_warden_prime`, `society_anima_horror`, `eidas_ascendant`). Boss stats, techs and scripts don't change.

Unchanged: Matriarch, Leviathan and Custodian (L18–L32) keep their v1.5 behavior and the ×2.0 charge. The L10 Ruin
Warden stays `simple`: monsters up to L10 don't charge, so new players learn the basics first
(`docs/SPEC-V1.5-MONSTER-AI.md` §5, asserted by Test 74).

## 3. P0 sim gate (2026-12-24)

Real game code, sim-only patch for `relentless`; prepared fixture (`tests/boss_fixture.js`); every lineage × class option ×
`basic`/`techs`/`kit`; seeded mulberry32 from 7000. Each cell takes the player's best policy per option.

### 3.1 The shipped charge on these bosses (100 trials; L10, L40, L60, L80, L100)

| Version | Cells failing the contract (of 60) | Largest blow | Deaths from ≥ 40% HP |
|---|---|---|---|
| ×1.5, boss loses its turn | 20 | 37% | 0 |
| ×2.0, boss loses its turn (shipped charge) | 19 | 65% | 41 |
| ×3.0, boss loses its turn | 13 | 121% | 1,445 |

The same 60 cells on v1.15.0: 3 fail (the accepted ones, §3.2).

### 3.2 `relentless` ×1.5 against v1.15.0 (300 trials)

Cheapest option, HP spent per win %, before → after. The weakest option wins 99–100% in every cell.

| Boss | SK | Bers | Pal | Ward | Magus | Conj | Cleric | Seer | Gambit | Assn | Ranger | Drag |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L40 | 51 → 50 | 51 → 50 | 49 → 49 | 49 → 49 | 59 → 60 | 59 → 60 | 55 → 54 | 55 → 54 | 47 → 46 | 47 → 46 | 60 → 61 | 61 → 61 |
| L50 | 62 → 60 | 62 → 60 | 58 → 57 | 58 → 57 | 43 → 43 | 43 → 43 | 41 → 41 | 41 → 41 | 56 → 54 | 56 → 54 | 81 → 81 | 83 → 80 |
| L60 | 47 → 46 | 49 → 47 | 47 → 46 | 45 → 44 | 42 → 42 | 40 → 40 | 38 → 38 | 42 → 42 | 47 → 46 | 45 → 45 | 62 → 62 | 64 → 62 |
| L70 | 48 → 47 | 49 → 48 | 49 → 47 | 47 → 46 | 47 → 47 | 43 → 42 | 44 → 44 | 47 → 48 | 50 → 50 | 48 → 48 | 65 → 65 | 67 → 66 |
| L80 | 43 → 41 | 44 → 42 | 42 → 41 | 41 → 40 | 45 → 44 | 40 → 40 | 42 → 42 | 45 → 46 | 43 → 41 | 41 → 39 | 57 → 57 | 61 → 58 |
| L90 | 45 → 42 | 46 → 43 | 44 → 42 | 42 → 41 | 47 → 47 | 41 → 40 | 47 → 45 | 51 → 48 | 45 → 45 | 42 → 41 | 60 → 60 | 65 → 62 |
| L100 | 48 → 47 | 48 → 48 | 49 → 49 | 48 → 49 | 59 → 58 | 46 → 45 | 53 → 52 | 57 → 57 | 47 → 49 | 44 → 43 | 67 → 64 | 68 → 66 |

- **Contract:** no cell newly fails. The only one under its floor is the Assassin at the finale, already accepted there;
  on 1,500 trials its cheapest option goes from 42.0% to 41.6%. (The other two accepted cells are the twinblades at the
  L10 boss, which doesn't change.)
- **Blow size:** 10–16% of the HP bar on average per boss. Largest: 25–37%, except 42% at L50 and 48% at L90 on light
  armor.
- **Killed from ≥ 40% HP** (above the healing threshold), L40–L100, all policies: 30 of 356,400 fights before, 26 after. One of
  the 26 was a charged blow; the rest are the techs these bosses already have.
- **Frequency:** 0.7–1.0 wind-ups per fight; 49–72% are broken.
- **Defend** is kept by the tool choice in 8 of 396 kit cells: breaking the charge is usually the better answer.
- **×1.75** (60 trials; L60, L80, L100): the same costs within a point, but blows of up to 50% at L80 and 5 charged deaths. ×1.5 is
  the safer number for the same fight.

### 3.3 With the open Radiant Smite proposal (`docs/SPEC-FEAR-OVERWHELM.md`, not merged)

Paladin and Warden, 300 trials, Smite with Strength cast before potions when kept: every cell passes with and without
that change. Cheapest cost with both: 39.8–56.8% (Smite alone: 41.2–58.4%). 100% wins.

### 3.4 Five levels too low (60 trials; L40, L60, L80, L100 bosses)

The accepted limitation does not widen: mean win rate over all options, `kit` policy, 55–82% before and 49–78% after. With the Overwhelmed
proposal on top, 0% (highest cell 2%).

## 4. Decisions

The user approved the proposal on 2026-12-24.

| # | Question | Decision |
|---|---|---|
| D1 | Boss keeps attacking while it charges, or loses the turn like other monsters | Keeps attacking: otherwise the charge makes bosses easier |
| D2 | Charged blow ×1.5 or ×1.75 | ×1.5 |
| D3 | The L10 boss charges too, or stays simple | Stays simple |

## 5. Tests

Stubbed RNG: wind-up sets the charge at ×1.5 and the boss still deals its normal damage that turn; the release is ×1.5 a
normal basic; Defend halves it; a hit over the threshold breaks it. Data: exactly the seven bosses carry `relentless`.

## 6. Implementation

`js/core/battle.js` `monsterAct`, `js/balance.js` `RELENTLESS_CHARGED_MULT`, `behavior` on seven bosses in
`js/data/monsters.js`; Test 113 and the updated Tests 74 and 74b in `tests/test_p3_battle.js`. All 16 suites pass. Re-simmed on the
implemented code without patches (L40, L60, L100; 300 trials): every cell is identical to §3.2. Changelog and version number
belong to the release that includes this.
