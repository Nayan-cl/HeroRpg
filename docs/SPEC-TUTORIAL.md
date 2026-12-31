# SPEC — Tutorial

**Status:** user-directed 2026-12-26 ("Add a tutorial with the basics. Needs to be optional/skippable"). Ships as
v1.21.0. **Save version 13 → 14.** All rules here are `[invented]`; the original game planned a tutorial
(`docs/SPEC-V1.4-GAMEPLAY.md`, Deferred), no text survived. No balance number changes, so no sim gate.

## 1. Rules

- T1. Learning by playing: short tips appear one at a time, at the moment they matter, beside the command they are
  about. No wall of text, no separate zone, no scripted fight. The Plains stay the beginner zone.
- T2. A new hero gets one question on the Status screen: "Show me the basics" or "No thanks". Starting a fight without
  answering counts as no.
- T3. Tips never block anything. Every tip has "Got it" (hides this tip for good) and "Stop tips" (ends the tutorial).
  Doing what the tip says also completes it.
- T4. Existing heroes get nothing after the update. Everyone can start (again) or stop with one button in the side panel
  that also holds Export and New Game; that panel is renamed from "Save" to "Game".
- T5. A tip points at a command by name, never at a place on the screen. A command that isn't on the screen gets no tip.
- T6. No tips during a Colosseum run, on the creation wizard or on the recovery screen.
- T7. The tutorial ends by itself when every tip has been seen, or from level 5 on when the core tips have been seen
  (`hunt`, `attack`, `defend`, `rest`). It then says so in one normal message.

## 2. State

`character.tutorial = { status: 'offered' | 'on' | 'off', seen: { <tipId>: true } }`

- `create()`: `{ status: 'offered', seen: {} }`.
- Migration v13 → v14: adds `{ status: 'off', seen: {} }` when missing or not an object.
- Starting again clears `seen`.

## 3. Parts

| File | Holds |
|---|---|
| `js/data/tutorial.js` | `Game.Data.tutorial`: the tips in priority order: `id, title, text, targets, doneBy` |
| `js/core/tutorial.js` | `Game.Tutorial`, no DOM: `status()`, `start()`, `stop()`, `gotIt(id)`, `commandUsed(name)`, `candidates()`, `text(tip)`, `checkEnd()`. A condition per tip id |
| `js/ui/tutorial.js` | `Game.UI.Tutorial.refresh()`: picks the first candidate with a visible target, draws the card, marks the target |

**Commands** are marked in the page with `data-tip="<name>"` (several names separated by spaces). `targets` lists names in
order of preference; the first one visible on the screen is used. `doneBy` lists the names whose click completes the tip.
A redesign of a screen only has to keep the names on its commands.

**Refresh.** `Game.renderStatusBars` runs at the end of every render, so it schedules `Game.UI.Tutorial.refresh()`
(one pending `setTimeout(0)` at most, so the whole screen is there first).

**The card** is fixed to the window, at most 300px wide, above the target when there is room, else below, always inside
the window and clear of the phone's tab bar and of a message (toast), with a small arrow to the target. It follows on scroll and resize. A target
outside the window is scrolled into view once, when its tip first appears. The offer has no target and sits at the bottom.
The target gets the class `tip-target` (gold outline; pulse only without `prefers-reduced-motion`).

## 4. Tips

First match wins, in this order. "Fight" means an active battle outside the Colosseum; "world" means no battle.

| id | When | targets → doneBy | Text |
|---|---|---|---|
| `heal` | Fight, HP under 50%, a healing item in the pack | `use-heal`, `item` → `use-heal` | **You are getting hurt.** Open Item and use a healing potion. It takes your turn, so don't wait until the last moment. |
| `escape` | Fight, HP under 25%, no healing item | `escape` → same | **This may go wrong.** You can try to escape. It can fail and it ends your trip, but dying costs some of the gold you carry. |
| `wand` | Fight, wand equipped | `tech-attack`, else `tech-menu` → `tech-attack` | **Cast your spell.** Your wand is made for spells and hits weakly by itself. Tap a spell to cast it. |
| `attack` | Fight | `attack` → same | **Watch your Energy.** Attack hits with your weapon for {attackCost} Energy. Energy doesn't refill during a fight, and at 0 you can only try to escape. |
| `defend` | Fight, once the monster has acted or is charging | `defend` → same | **Block a heavy blow.** Defend halves the next hit and costs only {defendCost} Energy. Use it when a monster gathers strength for a big attack. |
| `tech` | Fight, no wand equipped | `tech`, else `tech-menu` → `tech` | **Use a technique.** It does more than a plain attack, but costs more Energy. The ⓘ shows what it does. |
| `loot` | Fight won, loot unclaimed | `loot` → same | **The monster dropped something.** Take it before you continue, or it is lost. |
| `turnin` | World, a quest can be handed in | `turn-in`, `journal` → `turn-in` | **Quest done.** Go back to {giver} in {town}, open your Journal and hand it in for the reward. |
| `levelup` | World, Stat Points to spend | `stat-plus`, `status` → `stat-plus` | **You have Stat Points.** Spend them on the Status screen with +. Vitality gives HP, {damageStat} makes you hit harder. |
| `equip` | World, wearable gear in the pack for an empty slot | `equip`, `inventory` → `equip` | **You found gear you can wear.** Put it on in your Inventory. It does nothing in your pack. |
| `rest` | World, hunting area, HP or Energy under 50% | `camp`, `explore` → `camp` | **Time to rest.** Camp restores {campPct}% of your HP and Energy for free, but thieves or monsters may come. The Inn in town is safe. |
| `inn` | World, town with an Inn, HP or Energy under 50%, gold for it | `inn-rest`, `inn`, `town` → `inn-rest` | **Rest at the Inn.** For {innFee} gold it restores all your HP and Energy. |
| `academy` | World, town, a technique can be learned here now | `academy`, `town` → `academy` | **Learn something new.** Training Points buy techniques at the Academy. Then put them in a slot on the Techs screen to use them in a fight. |
| `shop` | World, town, gold for a wearable shop item for an empty slot | `shop`, `town` → `shop` | **You can afford better gear.** The Shop sells armor for your empty slots, and healing potions. |
| `quest` | World, town, no active quest, one on offer | `quest-accept`, `tavern`, `town` → `quest-accept` | **Start with a quest.** People in the Tavern pay gold and experience. Open it and accept one. |
| `travel` | World, town, `hunt` not seen | `travel-home` (below level 5), `explore` → `travel-home` below level 5, else `explore` | **Monsters live outside town.** Open Explore and go to the {area}. (From level 5: "…and pick an area that fits your level.") |
| `hunt` | World, hunting area, HP and Energy at least 50% | `hunt`, `explore` → `hunt` | **Find a monster.** Set out, and every few seconds you find something or meet a monster. You can go back at any time. |

`{area}` and `travel-home` are the home plains: `plains_of_averast` for Humans, `saratus_plains` for Arkans.
`{damageStat}` follows the equipped weapon (the same table as the damage formula).

## 5. Tests

`tests/test_tutorial.js`: state and migration; offer, decline, silent decline; start and stop; each tip's condition and
text without leftover `{}`; `doneBy`; order; T6; T7; and, on the real screens, that every name in `targets` is present in
the situation its tip is for. That last test is what stops a redesigned screen from silently losing its tips.
