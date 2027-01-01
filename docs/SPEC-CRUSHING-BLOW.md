# SPEC: Crushing Blow builds up (v1.51.0)

Status: built. User-directed, 2027-01-01: Crushing Blow "is currently weaker than the rank 1 weapon skills and cost more energy".
Of five ideas the user chose the build-up ("I like 3 best"). Everything here is `[invented]`; the archive has no data on single techniques.

## Problem

×1.3 for 14 Energy and no effect of its own, against Cleave I ×1.5 for 12. Measured: 13% less damage than Cleave I at every
level from 5 to 33. It has no ranks, so it never caught up.

## Rules

- Every **normal attack** adds one step of build-up, at most `BALANCE.BUILD_UP_MAX` (3). One attack is one step, also with a
  Double Attack, a second weapon or a dodge.
- Crushing Blow does ×1.3 plus **0.6 per step** (`buildUp` in `js/data/techs.js`): ×1.3, ×1.9, ×2.5, ×3.1. It costs **12** Energy.
- The build-up is used when the blow **hits**. A dodged blow, a ward, Defend, an item or another technique keeps it. A new
  fight starts without it.
- Only a hero who has the technique in a set, with the Warrior class active, builds up.
- **Fear** weakens the steps with its multiplier and removes them from 5 levels up, the rule of the secondary stats
  (`docs/SPEC-SECONDARY-STATS.md`, D8).
- It works with every weapon. It adds no `rng()` call and nothing to the save.

On the screen: an icon at the hero's health bar with the steps ("2/3") and what the blow does now; the battle log names the steps
used; the information window has a Build-up line and the damage as it is at that moment.

## Simulation (real battle code, 300 fights per cell)

Prepared warrior of `tests/boss_fixture.js`, no shrine buffs, regular monsters at level. Rounds / HP spent / Energy spent per win.
"Crush" strikes at two steps, or sooner when that wins the fight.

| Monster | Normal attacks | Best Cleave | Crush, step 0.5 | **Crush, step 0.6** | Crush, step 0.7 |
|---|---|---|---|---|---|
| Anima Scavenger, L5 | 4.8 / 21% / 24 | 3.4 / 13% / 40 | 3.6 / 15% / 25 | **3.4 / 14% / 24** | 3.3 / 13% / 24 |
| Construct Sentinel, L5 | 6.0 / 28% / 30 | 4.2 / 18% / 51 | 4.6 / 20% / 31 | **4.4 / 19% / 30** | 4.2 / 17% / 29 |
| Majiku Raider, L10 | 5.1 / 33% / 26 | 3.8 / 25% / 45 | 4.0 / 26% / 28 | **3.8 / 24% / 27** | 3.7 / 24% / 26 |
| Ridge Hound, L15 | 4.4 / 29% / 22 | 3.2 / 21% / 51 | 3.3 / 22% / 24 | **3.2 / 21% / 23** | 3.2 / 21% / 23 |
| Reefstalker, L20 | 5.6 / 37% / 28 | 4.1 / 26% / 65 | 4.6 / 30% / 32 | **4.4 / 29% / 31** | 4.3 / 28% / 30 |
| Anima Construct, L33 | 5.0 / 27% / 25 | 3.6 / 20% / 79 | 4.0 / 22% / 28 | **3.9 / 21% / 28** | 3.7 / 21% / 27 |

0.6 is about as fast as the best Cleave of that level for roughly half the Energy. 0.7 would beat Cleave on speed too.

**Bosses.** All bosses, every warrior lineage and class option, policy `kit` of the fixture (200 to 300 fights per cell). The fixture
lets the blow wait for three steps. Besides the normal tool choice each cell was also fought with the blow as its only damage
technique. In all 113 cells the Cleave kit stays the cheapest, so no verdict of the boss contract moves. The blow alone costs
1 to 15 points more HP (L10: 36.5% against 35.2%; finale, cheapest option: 61.0% against 49.9%) and wins every fight.

**Warriors with two knives** (no fixture lineage) do profit, because their normal attack strikes twice. Cheapest kit before and
after: L10 31.9% → 31.5%, L18 51.5% → 48.8%, L25 59.1% → 52.1%, L32 67.1% → 57.4%. L10 was below the 35% line already, as it
is for twinblades (accepted).

**Five levels up.** Without the Fear rule a level 10 hero won 16% against a level 15 Ridge Hound, was 1.7%. With it: 1.7% again,
and 0% in the other three cells.

## Not changed

The Thief's Quick Stab has the numbers Crushing Blow had (×1.3 for 14).
