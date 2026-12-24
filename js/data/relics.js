// HeroRPG remake — Relics (docs/SPEC-ENDGAME-LOOP.md section 6). [archived] name only
// (reference/manual/Classes.md: some classes "may be obtained by creating a Relic"); every relic
// and number is [invented]. `effects[].power` is the rank V value, locked by the E0 sim gate
// (section 8); rank r gives r / BALANCE.RELIC_MAX_RANK of it. Effect names are those of
// Game.Classes.classBonus, plus 'arena_recovery' (added to BALANCE.ARENA_RECOVERY).
// They only work inside a Colosseum run (js/core/relics.js relicBonus).

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.relics = [
  {
    id: 'relic_victors_edge',
    name: "Victor's Edge",
    effects: [{ effect: 'damage_pct', power: 0.15 }], // invented, E0
    desc: "A champion's broken blade tip, still sharp enough to teach the next one."
  },
  {
    id: 'relic_star_of_the_sands',
    name: 'Star of the Sands',
    effects: [{ effect: 'spell_power_flat', power: 22 }], // invented, E0
    desc: 'Glass fused from arena sand by one well-placed spell.'
  },
  {
    id: 'relic_heart_of_the_colossus',
    name: 'Heart of the Colossus',
    effects: [{ effect: 'hp_max_flat', power: 70 }], // invented, E0
    desc: 'It beats slowly, and only when you are losing.'
  },
  {
    id: 'relic_gatekeepers_plate',
    name: "Gatekeeper's Plate",
    effects: [{ effect: 'armor_flat', power: 40 }, { effect: 'magic_armor_flat', power: 20 }], // invented, E0
    desc: 'Cut from the gate that held back everything but you.'
  },
  {
    id: 'relic_moonless_veil',
    name: 'Moonless Veil',
    effects: [{ effect: 'magic_armor_flat', power: 50 }], // invented, E0
    desc: 'Spells lose their way in its folds.'
  },
  {
    id: 'relic_executioners_coin',
    name: "Executioner's Coin",
    effects: [{ effect: 'crit_chance_flat', power: 0.25 }], // invented, E0
    desc: 'One side shows a crown. The other has been worn smooth.'
  },
  {
    id: 'relic_everburning_lamp',
    name: 'Everburning Lamp',
    effects: [{ effect: 'arena_recovery', power: 0.25 }], // invented, E0: recovery 25% -> 50% at rank V
    desc: "Lit on the Colosseum's first night. Nobody has managed to put it out."
  }
];

window.Game = Game;
