// HeroRPG remake — Colosseum Bounties (docs/SPEC-ENDGAME-LOOP.md section 5.2). Everything here is
// [invented]. `need` + `value` name the condition, `offset` sets the tier from the highest one cleared,
// `weight` multiplies the Honor, and `trial` marks the Trial Bounties (one on the board at most).
// Shown as "Clear tier N or higher " + text + ".". Read by js/core/bounties.js.

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.bounties = [
  { id: 'bounty_limit', name: 'Steady Hand', need: 'noLimitBreak', offset: 0, weight: 1,
    text: 'without a Limit Break' },
  { id: 'bounty_bare', name: 'The Bare Champion', need: 'noRelic', offset: -1, weight: 2,
    text: 'without wearing a Relic' },
  { id: 'bounty_frugal', name: "Beggar's Satchel", need: 'maxSupplies', value: 4, offset: -2, weight: 2,
    text: 'using at most 4 supplies' },
  { id: 'bounty_unbowed', name: 'Unbowed Head', need: 'minHpLeft', value: 0.5, offset: -1, weight: 1,
    text: 'and end the last fight with at least half your HP' },
  { id: 'bounty_swift', name: 'Swift Sand', need: 'maxFightRounds', value: 12, offset: -2, weight: 1,
    text: 'with no fight longer than 12 rounds' },
  { id: 'bounty_blood', name: 'Red Sand', need: 'trial', value: 'trial_blood', offset: -1, weight: 2, trial: true,
    text: 'under the Trial of Blood' },
  { id: 'bounty_wrath', name: 'Rising Tempers', need: 'trial', value: 'trial_wrath', offset: -1, weight: 2, trial: true,
    text: 'under the Trial of Wrath' },
  { id: 'bounty_wards', name: 'Shattered Ward', need: 'trial', value: 'trial_wards', offset: -1, weight: 2, trial: true,
    text: 'under the Trial of Wards' },
  { id: 'bounty_thirst', name: 'The Dry Well', need: 'trial', value: 'trial_thirst', offset: -1, weight: 2, trial: true,
    text: 'under the Trial of Thirst' },
  { id: 'bounty_haste', name: 'Restless Crowd', need: 'trial', value: 'trial_haste', offset: -1, weight: 2, trial: true,
    text: 'under the Trial of Haste' },
  { id: 'bounty_want', name: 'Empty Shelves', need: 'trial', value: 'trial_want', offset: -1, weight: 2, trial: true,
    text: 'under the Trial of Want' },
  { id: 'bounty_double', name: 'Twin Burdens', need: 'trialCount', value: 2, offset: -2, weight: 2, trial: true,
    text: 'under two Trials' }
];

window.Game = Game;
