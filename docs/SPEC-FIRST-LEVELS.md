# SPEC — Easier first levels

**Status:** APPROVED (D1, by the user 2026-12-24) and implemented in v1.17.0, not deployed. **No save change** (save version stays 13).

**Relationship to authority:** §2.1 is a `[revised]` exception to the archived Fear rule
(`reference/manual/Fear.md`, 10% of stats per level); the other rules narrow `[invented]` ones. Reported by the
user 2026-12-24: "The first few lvls are very hard due to fear. It can be impossible to kill the early
monsters at lvl1."

## 1. Problem

The at-level contract (≥ 85% wins against regulars) does not hold at levels 1 and 2 (§3.1). Three things add up:

- **Fear.** Both level 1 hunting grounds hold level 3 monsters: 20% off the hero's damage and armor. A new
  sword hero does about 3 damage a hit to a Vermin Swarm (56 HP) and has Energy for 20 attacks.
- **What you meet.** Three of the six Saratus monsters are level 3. The Saratus Wardframe (armor 4) is
  unbeatable at level 1 for every weapon hero: 0% wins, Energy gone. Champions (HP ×1.5, damage ×1.35) start at
  level 1; a champion Vermin Swarm is 0% for every weapon hero.
- **A wand without an attack spell.** A Rod halves weapon attacks, because its owner is meant to cast. A hero
  with a wand whose starter technique is a heal, a buff or nothing has neither.

The Overwhelmed rule (`docs/SPEC-FEAR-OVERWHELM.md`) is not involved: no hero below level 5 can reach a monster
5 levels up, and the simulation gives the same numbers on the code from before it.

## 2. Rules

| # | Rule | Constant |
|---|---|---|
| 2.1 | Heroes below level 5 feel no Fear from monsters 1–4 levels above them. At 5+ levels above, full Fear and Overwhelmed apply as before. | `FEAR_START_LEVEL: 5` |
| 2.2 | Below level 3, hunts and ambushes only bring monsters of level 2 or lower. If an area has none, its normal list is used. | `HUNT_NEWCOMER_LEVEL: 3`, `HUNT_NEWCOMER_MONSTER_LEVEL: 2` |
| 2.3 | Below level 3, a hunt never brings a Champion. The champion roll still happens, so the order of random rolls does not change. | `HUNT_NEWCOMER_LEVEL` |
| 2.4 | A new hero whose starting weapon is a Rod and whose starter technique is not an attack spell also knows Firebolt I, in the next free slot. | none |

Level 5 is where heroes get their first class, and no area open to a hero below it holds a monster above level 5.
From level 5 on nothing changes. Heroes that already exist get 2.1–2.3, not 2.4.

## 3. P0 sim gate (2026-12-24)

Real code, seeded mulberry32. Each trial plays a new hero from creation to level 5: starter kit, starter technique,
First Blood (Humans), hunting on the home plains, a rest below 60% HP or Energy (Inn when affordable, else camp with
its robbery and ambush risk), Buckler and Hood when affordable, stat points vit/end/main/main/main, potions below
40% HP, techniques only while the Energy lasts. No Academy techniques are bought. 150 heroes per row.

### 3.1 Wins %, at hero level 1 / 2 / 3 / 4

| Creation skills | Human now | Human, all rules | Arkan now | Arkan, all rules |
|---|---|---|---|---|
| Swords 3, Light Armor 2 | 55/89/99/99 | 94/99/98/99 | 38/64/88/98 | 94/96/89/98 |
| Polearms 3, Light Armor 2 | 50/89/97/99 | 96/98/98/99 | 40/67/92/98 | 96/97/92/98 |
| Knives 3, Dodge 2 | 32/72/95/99 | 87/94/96/99 | 28/52/85/98 | 87/94/91/98 |
| Hand to Hand 3, Dodge 2 | 73/93/99/100 | 99/100/99/100 | 57/81/96/100 | 99/98/96/100 |
| Evocation 3, Rods 2 | 96/99/100/100 | 100/100/100/100 | 82/97/99/100 | 100/100/100/100 |
| Conjuration 3, Rods 2 | 94/99/100/100 | 100/100/100/100 | 81/95/100/100 | 100/100/100/100 |
| Absorption 3, Rods 2 | 80/91/98/99 | 96/96/98/99 | 55/76/89/96 | 98/99/87/96 |
| Abjuration 3, Rods 2 | 13/53/90/98 | 100/100/100/100 | 11/56/87/97 | 100/100/99/100 |
| Abjuration 3, Swords 2 | 50/95/100/100 | 99/100/99/100 | 39/75/94/99 | 99/99/96/100 |
| Rods 3, Dodge 2 | 16/46/75/97 | 100/100/100/100 | 12/35/77/90 | 100/100/99/100 |
| Alteration 3, Rods 2 | 33/67/95/99 | 100/100/100/100 | 22/63/94/97 | 100/100/99/100 |
| Alteration 3, Swords 2 | 72/90/99/100 | 100/100/99/100 | 54/84/96/99 | 100/100/97/100 |
| Thievery 3, Dodge 2 | 62/89/98/99 | 100/100/100/100 | 43/62/93/99 | 100/100/98/99 |

Fights to reach level 5: 20–50 now, 21–24 with the rules. Deaths on the way: up to 21.6 now, at most 0.1.

The implemented code gives the same numbers as this gate, row for row.

### 3.2 Each part on its own (Human, level 1 wins %)

| Rules | Swords | Knives | Abjuration + Rods | Lowest of all rows |
|---|---|---|---|---|
| None | 55 | 32 | 13 | 13 |
| 2.1 only | 78 | 54 | 16 | 16 |
| 2.2 + 2.3 | 87 | 56 | 27 | 27 |
| 2.2 + 2.3 + 2.4 | 87 | 56 | 100 | 56 |
| 2.1 + 2.2 + 2.3 | 94 | 87 | 39 | 39 |
| **All** | **94** | **87** | **100** | **87** |

## 4. Tests

- Fear: level 4 hero against a level 5 monster has no Fear and full damage; a level 5 hero against a level 6
  monster has 10%; a level 1 hero against a level 6 monster has 50% and is overwhelmed.
- Hunts and ambushes: at level 2 only level 1–2 monsters on both plains, over the whole random range; at level 3 the
  full list; an area with only higher monsters still gives an encounter.
- Champions: a forced champion roll gives none at level 2 and one at level 3.
- Starter technique: Abjuration + Rods knows Mend Wounds and Firebolt; Rods + Dodge knows Firebolt; Evocation + Rods
  knows Firebolt once; Abjuration + Swords does not get it.
- Guard: every regular monster in an area that a hero below level 5 can enter is level 5 or lower.

## 5. Decisions

| # | Question | Recommendation |
|---|---|---|
| D1 | All four rules, only 2.1, or everything except 2.1 | All four: the only set that lifts every row above 85%. **Approved 2026-12-24** |
