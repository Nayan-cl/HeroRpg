// HeroRPG remake — the Codex (docs/SPEC-ENDGAME-LOOP.md section 5.3). Everything here is [invented];
// the Honor is paid once per deed and totals 1,170. `need` + `value` name the condition.
// Read by js/core/codex.js.

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.codex = [
  { id: 'codex_tier_1', group: 'Ascension', name: 'Through the Gate', honor: 10, need: 'tier', value: 1,
    text: 'Clear tier 1 in the Colosseum.' },
  { id: 'codex_tier_3', group: 'Ascension', name: 'Crowd Favourite', honor: 30, need: 'tier', value: 3,
    text: 'Clear tier 3 in the Colosseum.' },
  { id: 'codex_tier_5', group: 'Ascension', name: 'Master of the Sands', honor: 50, need: 'tier', value: 5,
    text: 'Clear tier 5 in the Colosseum.' },
  { id: 'codex_tier_7', group: 'Ascension', name: 'Terror of the Sands', honor: 80, need: 'tier', value: 7,
    text: 'Clear tier 7 in the Colosseum.' },
  { id: 'codex_tier_9', group: 'Ascension', name: 'Beyond All Reason', honor: 150, need: 'tier', value: 9,
    text: 'Clear tier 9 in the Colosseum.' },
  { id: 'codex_clears_10', group: 'Ascension', name: 'Familiar Face', honor: 30, need: 'clears', value: 10,
    text: 'Clear 10 Colosseum runs.' },
  { id: 'codex_clears_50', group: 'Ascension', name: 'Part of the Sand', honor: 100, need: 'clears', value: 50,
    text: 'Clear 50 Colosseum runs.' },
  { id: 'codex_trial_blood', group: 'Trials', name: 'Blood Paid', honor: 15, need: 'trial', value: 'trial_blood',
    text: 'Clear a run under the Trial of Blood.' },
  { id: 'codex_trial_wrath', group: 'Trials', name: 'Wrath Weathered', honor: 15, need: 'trial', value: 'trial_wrath',
    text: 'Clear a run under the Trial of Wrath.' },
  { id: 'codex_trial_wards', group: 'Trials', name: 'Wards Broken', honor: 15, need: 'trial', value: 'trial_wards',
    text: 'Clear a run under the Trial of Wards.' },
  { id: 'codex_trial_thirst', group: 'Trials', name: 'Thirst Endured', honor: 15, need: 'trial', value: 'trial_thirst',
    text: 'Clear a run under the Trial of Thirst.' },
  { id: 'codex_trial_haste', group: 'Trials', name: 'Haste Outrun', honor: 15, need: 'trial', value: 'trial_haste',
    text: 'Clear a run under the Trial of Haste.' },
  { id: 'codex_trial_want', group: 'Trials', name: 'Want Overcome', honor: 15, need: 'trial', value: 'trial_want',
    text: 'Clear a run under the Trial of Want.' },
  { id: 'codex_trial_double', group: 'Trials', name: 'Twice Tried', honor: 40, need: 'trialDouble',
    text: 'Clear a run under two Trials.' },
  { id: 'codex_bounty_1', group: 'Bounties', name: 'Bounty Taker', honor: 10, need: 'bountiesDone', value: 1,
    text: 'Complete a Bounty.' },
  { id: 'codex_bounty_10', group: 'Bounties', name: 'Bounty Hunter', honor: 50, need: 'bountiesDone', value: 10,
    text: 'Complete 10 Bounties.' },
  { id: 'codex_bounty_30', group: 'Bounties', name: 'Bounty Master', honor: 100, need: 'bountiesDone', value: 30,
    text: 'Complete 30 Bounties.' },
  { id: 'codex_relic_1', group: 'Relics', name: 'First Relic', honor: 10, need: 'relicsOwned', value: 1,
    text: 'Forge a Relic.' },
  { id: 'codex_relic_all', group: 'Relics', name: 'Full Collection', honor: 50, need: 'relicsOwned', value: 7,
    text: 'Forge all seven Relics.' },
  { id: 'codex_relic_rank_1', group: 'Relics', name: 'Perfected Relic', honor: 40, need: 'relicsMaxed', value: 1,
    text: 'Raise a Relic to rank V.' },
  { id: 'codex_relic_rank_all', group: 'Relics', name: 'Seven Perfected', honor: 150, need: 'relicsMaxed', value: 7,
    text: 'Raise all seven Relics to rank V.' },
  { id: 'codex_feat_bare', group: 'Feats', name: 'Empty Hands', honor: 30, need: 'runNoSupplies',
    text: 'Clear a run without using a supply.' },
  { id: 'codex_feat_swift', group: 'Feats', name: 'Swift Victor', honor: 30, need: 'runMaxFightRounds', value: 8,
    text: 'Clear a run with no fight longer than 8 rounds.' },
  { id: 'codex_kills_1000', group: 'The road here', name: 'Seasoned Hunter', honor: 20, need: 'kills', value: 1000,
    text: 'Defeat 1,000 monsters.' },
  { id: 'codex_kills_5000', group: 'The road here', name: 'Scourge of Monsters', honor: 60, need: 'kills', value: 5000,
    text: 'Defeat 5,000 monsters.' },
  { id: 'codex_legendary', group: 'The road here', name: 'Living Legend', honor: 40, need: 'legendary',
    text: 'Earn a Legendary class.' }
];

window.Game = Game;
