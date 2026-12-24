# SPEC — Open balance decisions (B5–B10, B14)

**Status:** B5, B8 and B9 closed unchanged by the user, 2026-12-24. B6, B7 and B10 APPROVED by the
user the same day and implemented; not yet merged or released. B14 is a display fix.
Sources: `docs/REVIEW-2026-07-11.md` (core 6, m1, m4, m6), `docs/SPEC-NONDEX-DEFENSE.md` D3,
`docs/SPEC-MELEE-CLASS-TECHS.md` D5.

**Baseline for every simulation:** `v1.11-hero-tree` (`ee5103e`) merged with the pending item-data,
interface, overwhelmed-rule (`docs/SPEC-FEAR-OVERWHELM.md`) and boss-charge
(`docs/SPEC-BOSS-CHARGED-ATTACKS.md`) branches. Real engine in node vm, seeded RNG,
`tests/boss_fixture.js`. No save change.

## 1. Changes

### B6 — Boss uniques drop at their listed chance

Drop tables stop at the first hit, and each boss unique was last. Its real chance was therefore the
listed chance times the chance that everything before it missed:

| Boss | Listed | Real, before | Real, now |
|---|---|---|---|
| L10 Ruin Warden | 4% | 0.40% (2.48% once its quests are done) | 4% |
| L18 Matriarch / L25 Leviathan | 4% | 1.27% / 1.30% | 4% |
| L40 Eidas' Echo | 5% | 1.09% | 5% |
| L50–L100 (six bosses) | 5% | 1.80% | 5% |

**Change:** the unique is the FIRST entry on all ten bosses that have one. `[invented]` Every other
entry keeps 95–96% of its old chance (a 54% quest item becomes 51.3%). Raising the listed number
instead was rejected: it would need 14% on L50+ bosses and 40% on the Ruin Warden, whose real chance
also moves when its quests finish. Regular monsters' uniques stay last. Boss contracts exclude
uniques, so no fight result changes.

### B7 — Energy Crystals cost what Energy Stones cost

Per point of Energy, Crystals cost 2.1–2.5 gold and Stones 1.2–1.46. **Change** `[invented]`:
`value = energyRestore × (gold per Energy of the same-band Stone)`, rounded to 5.

| Crystal | Energy | Was | Now | | Crystal | Energy | Was | Now |
|---|---|---|---|---|---|---|---|---|
| Pure Anima | 90 | 220 | 110 | | E-Class I / II | 460 / 500 | 970 / 1170 | 650 / 705 |
| B-Class I / II | 80 / 120 | 200 / 300 | 95 / 145 | | F-Class I / II | 540 / 580 | 1130 / 1365 | 780 / 835 |
| B-Class III / IV | 170 / 230 | 420 / 560 | 205 / 285 | | G-Class I / II | 620 / 660 | 1290 / 1560 | 910 / 965 |
| C-Class I / II | 300 / 340 | 650 / 780 | 395 / 445 | | H-Class I / II | 700 / 740 | 1450 / 1755 | 1005 / 1065 |
| D-Class I / II | 380 / 420 | 810 / 975 | 520 / 575 | | | | | |

Found Crystals sell for less by the same share. Advantage Point prices, Light/Dark Crystals (not
sold) and Spheres are unchanged. The Provisions rule (`docs/DESIGN.md` §6: worse Energy per gold than
any Crystal or Stone) still holds. The Crystal II recipes already cost more than buying; they still do.

### B10 — Shadowstep Strike and Dice Throw

A twinblade's basic attack includes the offhand swing, which these techs don't. Damage of one action
÷ a basic attack (400 seeded openings, at-level regular / boss):

| Tech (Energy) | L25 | L40 | L60 | L100 |
|---|---|---|---|---|
| Quick Stab (14), unchanged | 0.87 / 0.79 | 0.82 / 0.70 | 0.85 / 0.74 | 0.86 / 0.74 |
| Shadowstep (18), ×0.65 per hit | — | 0.81 / 0.71 | 0.83 / 0.75 | 0.85 / 0.75 |
| **Shadowstep, ×0.8 per hit** | — | 0.99 / 0.88 | 1.03 / 0.92 | 1.05 / 0.93 |
| Dice Throw (18), ×1.3 | — | — | 0.85 / 0.74 | 0.86 / 0.74 |
| **Dice Throw, ×1.9** | — | — | 1.24 / 1.08 | 1.25 / 1.08 |
| Lethal Strike (30), for comparison | — | — | 1.12 / 0.99 | 1.13 / 0.99 |

Quick Stab hits 1.20× at L5 and 1.08× at L10, so it does its job as a first tech and is outgrown.
Shadowstep stays under Lethal Strike, so an Assassin's own T3 tech keeps its place.

**Boss contract**, cheapest option's HP spent %, best of the `basic` and `techs` policies, 200 trials;
weakest option wins 100% in every cell. Floors: 35%, finale 45%:

| Boss | L32 | L40 | L50 | L60 | L70 | L80 | L90 | L100 |
|---|---|---|---|---|---|---|---|---|
| Gambit before | 46 | 47 | 58 | 50 | 55 | 54 | 55 | 62 |
| **Gambit now** | 46 | 47 | 58 | 47 | 50 | 46 | 48 | 62 |
| Assassin, before and now | 46 | 47 | 58 | 46 | 49 | 46 | 49 | 57 |

With the full kit (60 trials) nothing moves for either line, including the Assassin's accepted
finale cell (41% here). Monsters 5 levels up: at most 4% wins (before: at most 6%). At level: 100%.
Rejected: an offhand swing on all three techs (still 0.93–0.96× at bosses), and Shadowstep ×0.95
(hits harder than Lethal Strike for less Energy).

### B14 — Heals and Damage buffs show one number

Only damage rolls the ±20% variance (`useTech`, `js/core/battle.js`). The info window printed a range
for heals and flat Damage buffs too. It now prints the exact amount.

## 2. Closed unchanged (user, 2026-12-24)

- **B5, two Energy rules.** An attack or item works on 1–4 Energy; techs and Defend need full cost.
  Hunting runs on one Energy bar (300 per cell, four builds, L5–L95): the partial action happens at
  most once per bar and is worth 0–0.27 wins. Requiring full cost matches the archived wording better
  (`reference/manual/Energy.md`), but leaves a hero on 1–4 Energy unable to use a Crystal.
- **B8, quest swords.** Six quests from L41 to L91 give a sword that needs 4 levels more. All shop gear
  of those bands has the same requirement. Lowering only the swords raises a Paladin's wins against
  monsters 5 levels up from 0–24% to 10–30% (L41: 2% → 21%), for sword users only.
- **B9, caster compensation.** With Academy techs, Magus, Conjurer, Cleric and Seer win 100% in every
  cell run (Conjurer with the Fire and Water pacts), L10 included. The Magus pays 42–76% HP.
  With class techs only, L10 is 74–76%, the known cost of skipping the Academy.
