# SPEC: Status effects on the battle screen

User-directed 2026-12-31: "Can we make status effects visible in battle? For both the enemy and player". v1.49.0.
Presentation only: **no combat rule, number, `rng()` call or save field changes.** `[invented]`

Before this, poison, curses, bleeding, burning, boosts and reductions were only in the log. Now both sides show an icon for each.

## 1. What the player sees

- A row of icons in the enemy's window and in the hero's window, only while something is in effect.
- On the icon: the turns left, or a short text (how much a weapon coat or Frenzy does, `!` for a charged blow). An icon
  without either lasts until something ends it.
- The frame is green when it helps the side that has it and red when it hurts that side.
- The whole row is one button. It opens a window with every effect of that side: name, what it does in numbers, how long.
- At most eight places; with more effects the last one says "+N". On a low sideways phone (340 px high or less) three, so the row stays one line. The window
  always has all of them.
- After the fight the rows are gone. The plain battle page (no scene) has the same rows.

| Side | Shown, in this order |
|---|---|
| Enemy | gathering force, raised guard, unused ward; bleeding, burning, Armor lowered, Damage lowered; lost footing (Dragon Kick); enraged, Frenzy, fortified |
| Hero | Poison, Curse; boosts of techniques and Rage; Crushing Blow's build-up; guarded by the companion; weapon coat; a Charm that has something ready; Haunted; blessings |

- Fear keeps its own bar and gets no icon. The window explains it.
- The text lines for the weapon coat, for Haunted, and for a guarding companion (over a scene) are icons now, which saves their lines.
- The weather stands beside the enemy's icons when both fit.
- The charge warning never covers a window: upright it stands above the hero's window, and on a sideways phone whose windows
  leave no room between them it moves beside the enemy's plate (`.bscene-tight`).

## 2. Rules for the code

- `js/core/effects.js` (`Game.Effects.list(battle)`) is the only place that decides what is in effect and says it in words. It
  only reads: no `rng()`, no writes. The screen draws what it gets (`effectRow` in `js/ui/screen-battle.js`).
- Every number in a text comes from the battle, `js/balance.js` or the function the fight itself uses
  (`Game.Battle.statusTick`, `Game.Battle.frenzyMult`, `Game.Elements.coatEffect`).
- The same status twice is one icon: poisons and untyped boosts add up, curses don't. The longest one's turns are on the icon.
- **A new status, monster state or waiting Charm needs an entry in `effects.js`** and an icon, or the player can't see it.
- Pictures: `assets/icons/status_<name>.png`, drawn on a 24×24 grid (`docs/SPEC-ICONS.md`).

## 3. Tests

`tests/test_effects.js`: each effect played with the real functions, the numbers in the texts against what the fight does, every
boss script, both layouts. `tests/browser/effects.spec.js`: a technique counting down, and a fight with everything in effect
on four screen sizes, where no window may cover another.
