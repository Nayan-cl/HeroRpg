# SPEC: techniques need a matching weapon (v1.52.0)

Status: built. User-directed, 2027-01-01: "Require a matching weapon", after asking whether weapon techniques work with a
weapon of another type. They did: any weapon was enough.

## 1. Rule [revised]

- A technique governed by a weapon skill (Swords, Polearms, Knives, Rods, Hand to Hand) needs a weapon of that skill in the
  **main hand** (`BALANCE.TECH_WEAPON_NEEDED`). This includes the ones that deal no damage: Sunder Guard, Crippling Thrust,
  Grave Wound and Steel Resolve.
- Only the main hand counts. The strike uses the damage of the main weapon, so a knife in the offhand would let a sword
  strike with a knife technique.
- Class techniques belong to no weapon skill and work with any weapon. Crosscut belongs to Dual Wield and needs two weapons of
  any kind, as before. Shield and armor techniques are unchanged.
- A refused cast costs no Energy and no turn, like the other gear requirements. Nothing is removed from a save: known
  techniques and sets stay, and work again with the right weapon.
- The weapon technique a new hero starts with is the one of the starting weapon. Before, points in Rods and in another weapon
  skill could give a rod and a technique for the other weapon; that hero now gets an attack spell, as every rod hero does.

## 2. What the player sees

`Game.Battle.techGearMissing(c, tech)` returns what is missing, for weapon, shield, second weapon and armor alike. It is the
check a cast itself uses.

- Techs screen: "needs a sword in your main hand" on the row, and below a set one line per missing piece of gear. Slots of
  unusable techniques are dimmed.
- Battle: the technique is dimmed in the list with the same words. Pressing it gives the reason as a message.
- Inventory: a change of gear names the techniques in the sets that stop working.
- Information window and wiki: a "Requires" line.

## 3. Simulation

`tests/boss_fixture.js`, policy `kit`, 200 fights per cell, seeded. "Any weapon" is the old rule for a hero who also trained the
other weapon skills to the same level.

- Old and new code give **identical** results for the boss grid's fixtures, for 9 lineages at levels 10, 40 and 100: these
  heroes always used the techniques of their own weapon, so the boss contract stands as it was measured.
- Under the old rule Flurry was the best technique for swords and polearms too. HP spent per win, own weapon against any weapon:

| Boss | Berserker | Paladin | Ranger | Dragoon | Gambit | Assassin |
|---|---|---|---|---|---|---|
| L10 | 34.9 / 28.9 | 34.9 / 28.9 | 37.4 / 30.8 | 43.4 / 40.9 | 33.2 / 30.3 | 33.2 / 30.3 |
| L40 | 63.3 / 57.1 | 61.2 / 54.0 | 70.8 / 63.0 | 70.1 / 62.7 | 59.8 / 50.6 | 59.8 / 50.6 |
| L100 | 61.2 / 56.8 | 61.7 / 56.4 | 59.9 / 55.4 | 62.7 / 58.2 | 61.2 / 58.2 | 51.3 / 50.2 |

  So a hero who used another weapon's technique pays up to 9 points of the HP bar more per boss win, and still wins 99 to 100%.
- Casters (Magus, Seer, Conjurer) chose no other weapon's technique at levels 10 and 40, so nothing changes for them.

Held by `tests/test_weapon_match.js`.
