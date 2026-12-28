// HeroRPG remake — Colosseum Trials (docs/SPEC-ENDGAME-LOOP.md section 5.1). Everything here is
// [invented]; the numbers are locked by the sim gate in section 8.10. A Trial changes one rule for a
// whole run: `affix` + `power` give every opponent a champion affix at that strength, `healing`
// multiplies every heal the hero receives, `patience` replaces BALANCE.ARENA_PATIENCE_ROUNDS and
// `supplies` replaces BALANCE.ARENA_SUPPLY_LIMIT. Read by js/core/arena.js.

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.trials = [
  {
    id: 'trial_blood',
    name: 'Trial of Blood',
    affix: 'vampiric', power: 1.5, // invented, sim: share of the damage dealt that heals the opponent
    desc: 'Every opponent heals itself for one and a half times the damage it deals to you.'
  },
  {
    id: 'trial_wrath',
    name: 'Trial of Wrath',
    affix: 'frenzied', power: 0.15, // invented, sim: replaces AFFIX_FRENZIED_CAP
    desc: 'Every opponent hits 5% harder with each action it takes, up to 15%.'
  },
  {
    id: 'trial_wards',
    name: 'Trial of Wards',
    affix: 'warded', power: 1, // on or off
    desc: 'The first hostile technique you use in every fight has no effect.'
  },
  {
    id: 'trial_thirst',
    name: 'Trial of Thirst',
    healing: 1 / 3, // invented, sim
    desc: 'Everything that heals you, the recovery between fights included, restores a third of the HP.'
  },
  {
    id: 'trial_haste',
    name: 'Trial of Haste',
    patience: 5, // invented, sim
    desc: 'The crowd loses patience after 5 rounds of a fight instead of 20.'
  },
  {
    id: 'trial_want',
    name: 'Trial of Want',
    supplies: 8, // invented, sim
    desc: 'You may bring only 8 supplies.'
  }
];

window.Game = Game;
