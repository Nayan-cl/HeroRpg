# SPEC — Weapon oils, weather and home elements (v1.28.0, save 17)

Approved by the user on 2026-12-28 ("Build both"). Everything here is [invented] unless a line says otherwise.
Elements ("Anima grades") and monster resistances are archived and unchanged (`docs/DESIGN.md` §4); the user kept every
monster's own weaknesses ("No need." to one fixed rule per element).

## 1. Hard rules

1. **No oil, weather or home element at a boss or in the Colosseum.** Simulated: an oil at a quarter of its strength
   already takes 11 of 96 boss cells below the cost floor.
2. Against a monster 5 or more levels above the hero (`Game.Battle.isOverwhelmed`) no oil can be used, and weather and
   home elements never raise the hero's or the companion's damage. They can still lower it.
3. **No new rng draw** except: the essence roll at the end of a drop table, and one roll per forage while there is
   weather. Weather is calculated, never drawn.
4. With an uncoated weapon and calm surroundings every damage number is exactly what it was.

## 2. State (save 17)

```
c.oils = { open: {}, auto: [] }   // open: oil id -> coatings left in the opened flask; auto: oil ids
c.weather = { period, left }      // since save 19 (docs/SPEC-HUNTING-TRIPS.md section 8)
```
Migration v16 -> v17 only adds these when missing. In a fight: `battle.coat` (oil id or null) and `battle.env`
(section 5, or null). Neither is saved.

## 3. Oils

Twelve items, `slot: 'none'`, `skill: null`, `weight: 1`, field `oil: { element, share }`. Not `combatUsable`: they have
their own line in the menu and are no Colosseum supplies.

| | id | name | levelReq | value | share |
|---|---|---|---|---|---|
| weak | `oil_<element>_weak` | Weak Fire Oil | 5 | `WEAK_OIL_PRICE` | `OIL_SHARE_WEAK` 0.5 |
| full | `oil_<element>` | Fire Oil | 10 | `FULL_OIL_VALUE` | `OIL_SHARE_FULL` 1 |

Elements in this order everywhere: Fire, Water, Earth, Star, Light, Dark. There is no Wind oil (one monster is weak to it).

- **Coating**: only in an active fight, before or between actions. Free, takes no turn, costs no Energy, uses no rng.
  Lasts until the fight ends. A flask holds `OIL_COATINGS` (5). The first coating takes the flask out of the pack and
  puts 4 in `oils.open`; coatings left = open + 5 x flasks in the pack. An `open` entry of 0 is removed.
- Another oil in the same fight replaces the first and uses a coating of its own. The same oil again is refused.
- The hero's level must reach the oil's `levelReq`.
- **Damage**: `(1 - share x resistance) x env(element)`, on the raw damage before armor, for basic attacks (both hands),
  weapon techniques without an element of their own (follow-up hits included) and Limit Breaks. A resisted element
  costs damage in the same way. Techniques with their own element, spells, bleeding, burning and companions ignore oil.
- **Automatic**: per oil, off by default. At the start of a fight the hero coats with the automatic oil that adds the
  most damage against this monster's own resistances (first in the order above, full before weak, on a tie), and only
  if the monster is weak to it.
- Weak oils are sold in every town shop. Full oils are only brewed: 2 essences of the element + `FULL_OIL_GOLD` gold at
  a Synthesis Shop.

## 4. Essences

`essence_<element>`, names Fire Essence and so on, `slot: 'none'`, weight 1, levelReq 0, value 10, sellable.

- A monster's **own element** is the element it resists most (`Game.Data.ownElement(def)`; first in its data on a tie;
  null without a resistance, and Wind has no essence). Every regular monster with such an element gets its essence as
  the LAST entry of its drop table, chance `ESSENCE_DROP_CHANCE` (0.15). No existing chance changes.
- Foraging in weather: after the normal finds one roll, `ESSENCE_FORAGE_CHANCE` (0.50), gives the weather's essence. Dry
  heat gives Fire for the lower half of that chance and Earth for the upper half.
- **Opposites**: at a Synthesis Shop two essences and `ESSENCE_CONVERT_GOLD` (10) gold become one essence of the
  opposite element: Fire and Water, Earth and Star, Light and Dark. Without this almost no essence would be of use
  where it drops: a monster resists its own element and is weak to another (section 9).

## 5. Weather and home elements

`js/data/elements.js` holds both tables.

| id | name | stronger | weaker | essence |
|---|---|---|---|---|
| `calm` | Calm | | | |
| `rain` | Rain | Water | Fire | Water |
| `storm` | Storm | Star, Wind | Earth | Star |
| `heat` | Dry heat | Fire, Earth | Water | Fire or Earth |
| `redmoon` | Red moon | Dark | Light | Dark |
| `golden` | Golden light | Light | Dark | Light |

| area | home up / down | weathers |
|---|---|---|
| kuraan_border_woods | Earth / Wind | rain, redmoon |
| gares_riverbanks | Star / Fire | rain, heat |
| northern_foothills | Water / Earth | storm, golden |
| isle_of_juneros | Light / Dark | rain, storm |
| kastengard_ruins | Earth / Star | storm, redmoon |
| kastengard_deep | Star / Light | redmoon, golden |
| kuraan_fringe_woods | Fire / Water | rain, heat |
| deep_kuraan | Dark / Light | redmoon, golden |
| first_circle | Light / Dark | storm, golden |
| majiku_border_steppe | Earth / Water | storm, heat |
| highland_war_camps | Fire / Water | heat, redmoon |
| glacial_approach | Water / Fire | rain (named Snow), golden |
| ukai_undercaverns | Earth / Light | storm, redmoon |
| estari_sublevels | Star / Water | storm, heat |
| anima_wellspring | Light / Earth | redmoon, golden |
| skyspire_lower_spans | Star / Earth | rain, storm |
| skyspire_upper_spans | Light / Dark | storm, golden |
| moon_bridge | Dark / Light | redmoon, golden |
| eidas_sanctum | Star / Dark | storm, redmoon |

Every other place (the three starting areas, towns, the Colosseum) has neither: always calm.

- **When**: a period lasts 5 to 12 turns since v1.39 (it was 8). A turn is one turn of a hunting trip or a camp, counted
  after it ends, so the weather on the screen is the weather it happened in. Every area
  changes at the same moment.
- **Which**: a hash of area id, hero name and period number. Half calm, a quarter each for the area's two weathers.
  Same save, same weather; the next period can be shown.
- **Effect**: weather +-`WEATHER_EFFECT` (0.15), home +-`HOME_EFFECT` (0.10), added and held within +-`ENV_CAP` (0.15).
  Multiplies the raw damage of everything with an element, before armor: the hero's techniques, burning and its
  detonation, coated weapons, companions, and monster techniques. Not healing, shields or damage without an element.
- **Encounters**: monsters whose own element the weather makes stronger are twice as likely in hunts and ambushes (they
  stand twice in the list the one existing roll picks from). A choice of prey never shows the same monster twice.
- `battle.env = { weather, home, mods: { Fire: -0.15, ... } }` is fixed when the fight starts.

## 6. API (`js/core/elements.js`, `Game.Elements`, no DOM)

```
areaElements(areaId)            // table row { up, down, weathers, names? } or null
weatherAt(c, areaId, ahead)     // weather object { id, name, up: [], down: [], essence: [] }; ahead = periods from now (0, 1)
                                // calm object for areas without weather; name respects the area's own name (Snow)
changing(c)                     // true during its last two turns
periodLength(c, period)         // 5..12, from the hash
tick(c)
envFor(c, areaId)               // { weather: id, name, home: {up, down}, mods } or null
modText(mods)                   // 'Water +15%, Fire −15%' (minus sign U+2212), strongest first; '' when empty
envMult(battle, grade, byHero)  // 1 without env or grade
huntPool(c, area, ids)          // ids with the doubled ones
oils(c)                         // [{ id, item, coatings, auto }] of every oil with coatings left, in the order of section 3
coatings(c, oilId)
coatEffect(battle, oilId)       // damage change as a fraction against this monster, env included: 0.25, -0.5, 0
canCoat(battle, oilId)          // { ok, message }
coat(battle, oilId)             // { ok, message }; logs 'You coat your weapon with Fire Oil.'
setAuto(c, oilId, on)
weaponMult(battle)              // factor of section 3, 1 without a coat
autoCoat(battle)                // called at the end of Game.Battle.start
oilsAllowed(battle)             // { ok, message }: false at bosses, in the Colosseum, when overwhelmed
```

## 7. Screens

- **Battle menu**: "Oils" opens a list like Items: icon, name, coatings left, what it does here ("+25%", "−50%", "no
  effect"), Coat, and an Automatic switch. The coat shows on the hero's window (an icon with "+25%"). The button is only
  there when the hero has coatings; at a boss or in the Colosseum it is disabled with the reason.
- **Battle scene**: weather is drawn in code between the backdrop and the figures (light over everything, rain and
  sparks in front). Underground areas (`under: true` in the table: kastengard_deep, ukai_undercaverns,
  estari_sublevels, anima_wellspring) show it as a glow and drifting lights of Anima without sky, rain or lightning.
  Snow falls slowly instead of rain. No flicker with reduced motion; fewer drops with Simple graphics. Never flashes the full screen.
- **A small sign** in the battle names the weather; its information lists what is stronger and weaker here.
- **Explore**: the current place shows weather, effect, whether the sky is changing and what comes next, plus its home
  element. Each wilds card shows "Now: Rain · Next: Calm" and the home element.
- **Item information, shop, wiki**: element, strength, coatings, sources. The wiki gets a Weather table.

## 8. Simulation (gate)

On v1.25.1 code patched in memory (`/balance-sim`), 88 monsters, every class line:

| what | result |
|---|---|
| Regular fights, no / weak / full right oil | 3.95 / 3.45 / 3.08 rounds; 22.9 / 19.7 / 17.3% of health per win |
| Champions, same | 52.9 / 44.8 / 39.2% of health |
| Fully resisted oil | 64.3% of health, 10.6 rounds |
| One oil for all fights, level 41+ | 18.3% at best, against 19.8% without: seeing the monster first is the point |
| Weather at 15% | lowest at-level win rate 95%; at 25% Firebolt casters fall to 45% against one monster |
| Doubled encounters | gold, experience and shards change 3% at most |
| Colosseum with full oils | 0.6 to 1.5 tiers further, hence rule 1 |

Results on the finished code: section 9.

## 9. Results on the finished code

**Prices and supply** (1,200 turns per hero, one forage per five hunts, four weapon lines, 13 areas from level 8 to 98):

| what | result |
|---|---|
| Fights against a monster with a weakness | 36 to 95 of 100 hunts, mostly about 65 |
| Coatings of the needed element from the hero's own essences, per 100 hunts | 0 to 30: 0 to 25 without the exchange of opposites |
| Health per win, no / weak / full oil | level 28: 22.1 / 18.6 / 15.9%; level 53: 19.1 / 16.2 / 14.4%; level 84: 12.3 / 9.9 / 8.9% |
| Gold per hunt | 27 at level 12, 66 at 28, 125 at 53, 294 at 84 |

This changed the first numbers. Drops of 6% and forages of 30% gave a full oil of the needed element for 0 to 12 fights
in 100, so they became 15% and 50%, and opposite elements can be exchanged. A coating saves healing worth 1 to 8 gold
and 10 to 25% of the rounds, so prices came down: weak 30 to 20 gold a flask, full 60 to 40 gold. The full oil's value (80) keeps its
sale (28 gold) under what brewing it costs.

**Weather and home elements** (12 lines, every monster of the 19 areas, each area's own two weathers, 12 fights per cell):
no at-level fight lost; health per win within 0.5 points of calm surroundings without a home element on average; five
levels down the average win rate moves by at most 1.4 points either way, within the noise of the sample.

**Bosses**: all 12 bosses with three lines give results identical to v1.26.0 with the same random numbers.
