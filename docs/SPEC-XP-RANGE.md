# SPEC: the range in which monsters pay (v1.50.0)

Status: built. User-directed, 2027-01-01: "Can we increase that range a bit. Currently it is possible to outlvl monster
while still working on lair or boss monsters."

## Rule

A monster `BALANCE.XP_LOOT_CUTOFF_LEVELS` or more levels below the hero pays only Advantage Points and quest materials.
The value goes from 5 (`[archived]`, Recent_Updates.md 2007-04-06) to **8** (`[revised]`): up to 7 levels below pays in full.
Skill XP declines in a straight line over the same range, so at 4 levels below it is 50% instead of 20%.

Unchanged: everything about monsters above the hero (Fear, Overwhelmed, the companion), which has its own constants, and
Fury, which still counts only foes of the hero's level or higher.

## Why 8

A Lair opens 4 to 7 levels above the weakest monster of its area. In the Deep Vaults (levels 33 to 35, Lair at 40) no monster
paid any more at the moment the Lair opened. 8 is the smallest value at which every monster of every Lair area still pays then.

Simulated on the built code: real trips from the level the Lair opens, every fight won, until three clues are found ("found")
and the entrance is reached three times ("third visit", so two lost boss fights). 40 runs per cell. "nil" is the share of
fights that paid nothing.

```
estari_ruins          L8 | cutoff 5: nil 17% until found, 28% until third visit | cutoff 8: 0%, 0%
northern_foothills    L18 | cutoff 5: nil 26% until found, 37% until third visit | cutoff 8: 0%, 0%
isle_of_juneros       L25 | cutoff 5: nil 61% until found, 61% until third visit | cutoff 8: 0%, 1%
kastengard_ruins      L32 | cutoff 5: nil 57% until found, 60% until third visit | cutoff 8: 3%, 7%
kastengard_deep       L40 | cutoff 5: nil 100% until found, 100% until third visit | cutoff 8: 16%, 26%
deep_kuraan           L50 | cutoff 5: nil 14% until found, 22% until third visit | cutoff 8: 0%, 0%
first_circle          L55 | cutoff 5: nil 13% until found, 18% until third visit | cutoff 8: 0%, 0%
highland_war_camps    L60 | cutoff 5: nil 19% until found, 27% until third visit | cutoff 8: 1%, 1%
ukai_undercaverns     L70 | cutoff 5: nil 16% until found, 22% until third visit | cutoff 8: 0%, 0%
anima_wellspring      L80 | cutoff 5: nil 10% until found, 16% until third visit | cutoff 8: 0%, 0%
skyspire_upper_spans  L90 | cutoff 5: nil 16% until found, 29% until third visit | cutoff 8: 0%, 0%
eidas_sanctum         L100 | cutoff 5: nil 0% until found, 0% until third visit | cutoff 8: 0%, 0%
```

## Levelling speed and farming

Weaker monsters give less XP and gold per win and die faster. Per round of fighting, three lineages against regulars:

| Hero | XP per round at 0 / 4 / 7 levels below | Gold per round at 0 / 4 / 7 below |
|---|---|---|
| 15 | 29.9 / 26.5 / 28.6 | 4.3 / 3.5 / 3.5 |
| 40 | 103 / 127 / 126 | 14.0 / 20.0 / 19.1 |
| 60 | 192 / 212 / 201 | 31.7 / 33.7 / 32.1 |

Seven levels below pays no more than four levels below, which was already allowed, except for a little at level 15, where it
stays under the hero's own level. So there is no new best place to farm, and the fastest levelling stays as it was. A hero who
stays in one area for its Lair does level on there: about half a level to a level more by the third visit, 1.7 in the Deep Vaults.
