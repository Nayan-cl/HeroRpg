// The Codex (docs/SPEC-ENDGAME-LOOP.md section 5.3): js/core/codex.js, the clear record it reads, and
// where it is checked.

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var BossFixture = require('./boss_fixture.js');

var base = path.join(path.resolve(__dirname, '..'), 'js');
var store = {};
global.window = {
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  },
  btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
  atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); }
};

['balance.js', 'data/items.js', 'data/monsters.js', 'data/techs.js', 'data/areas.js', 'data/shrine.js',
  'data/recipes.js', 'data/quests.js', 'data/roadquests.js', 'data/classes.js', 'data/statinfo.js', 'data/companions.js',
  'data/relics.js', 'data/trials.js', 'data/bounties.js', 'data/codex.js', 'core/character.js',
  'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/world.js', 'core/trip.js', 'core/quests.js',
  'core/classes.js', 'core/relics.js', 'core/bounties.js', 'core/codex.js', 'core/arena.js', 'core/save.js'
].forEach(function (f) { vm.runInThisContext(fs.readFileSync(path.join(base, f), 'utf8'), { filename: f }); });

var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };

var failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else console.log('PASS: ' + msg);
}
function rngOf(v) { Game.Battle._rng = function () { return v; }; }
function B() { return Game.state.battle; }

var heal;
function hero() {
  store = {};
  var fx = BossFixture.build(Game, 100, {});
  var c = fx.character;
  heal = fx.healId;
  c.quests[BALANCE.ARENA_ENTRY_QUEST] = { status: 'completed', progress: {} };
  c.currentLocation = 'skyspire_landing';
  c.fury = 3;
  Game.state = { character: c, battle: null };
  rngOf(0.99);
  return c;
}
function top(c) { c.hitPoints = c.hitPointsMax; c.energy = c.energyMax; }
function win() {
  top(Game.state.character);
  B().monster.hp = 1;
  rngOf(0.5);
  Game.Battle.attack();
}
// Wins fights `from` to 5 of the run under way.
function finishRun(from) {
  for (var f = from || 1; f <= 5; f++) {
    win();
    if (f < 5) Game.Arena.nextFight();
  }
}

var list = Game.Data.codex;
function ids(entries) { return entries.map(function (d) { return d.id; }); }
function entry(id) { return list.filter(function (d) { return d.id === id; })[0]; }

console.log('=== data ===');
(function () {
  assert(list.length === 26 && ids(list).every(function (id, i, a) { return a.indexOf(id) === i; }), '26 deeds, unique ids');
  assert(list.reduce(function (sum, d) { return sum + d.honor; }, 0) === 1170, 'they pay 1,170 Honor in all');
  var groups = {};
  list.forEach(function (d) { groups[d.group] = (groups[d.group] || 0) + d.honor; });
  assert(JSON.stringify(groups) === '{"Ascension":450,"Trials":130,"Bounties":160,"Relics":250,"Feats":60,"The road here":120}',
    'per group: ' + JSON.stringify(groups));
  assert(Game.Data.trials.every(function (t) { return list.some(function (d) { return d.need === 'trial' && d.value === t.id; }); }), 'a deed per Trial');
})();

console.log('=== counted deeds ===');
(function () {
  var c = hero();
  assert(Game.Codex.check(c).length === 0 && c.honor === 0, 'a new challenger has none');
  c.ascensionHigh = 5;
  c.monsterKills = 999;
  var got = Game.Codex.check(c);
  assert(ids(got).join() === 'codex_tier_1,codex_tier_3,codex_tier_5' && c.honor === 90, 'deeds from before are paid');
  assert(Game.Codex.check(c).length === 0 && c.honor === 90 && Game.Codex.has(c, 'codex_tier_1'), 'each only once');
  assert(JSON.stringify(Game.Codex.progress(c, entry('codex_tier_7'))) === '{"have":5,"need":7}', 'progress');
  assert(JSON.stringify(Game.Codex.progress(c, entry('codex_kills_1000'))) === '{"have":999,"need":1000}', 'kills progress');
  assert(Game.Codex.progress(c, entry('codex_relic_1')) === null && Game.Codex.progress(c, entry('codex_legendary')) === null &&
    Game.Codex.progress(c, entry('codex_feat_swift')) === null, 'no count for a single thing');
  c.monsterKills = 5000; c.bounties.done = 10; c.arenaRecord.clears = 10;
  c.arenaRecord.trials.trial_want = 2; c.arenaRecord.double = 1;
  got = ids(Game.Codex.check(c)).join();
  assert(got === 'codex_clears_10,codex_trial_want,codex_trial_double,codex_bounty_1,codex_bounty_10,codex_kills_1000,codex_kills_5000', got);
  Game.Data.relics.forEach(function (r) { c.relics.owned[r.id] = 5; });
  got = ids(Game.Codex.check(c)).join();
  assert(got === 'codex_relic_1,codex_relic_all,codex_relic_rank_1,codex_relic_rank_all', got);
  var legend = Game.Data.classes.filter(function (d) { return d.legendary; })[0];
  c.classes[legend.id] = { classXp: 0, classLevelsEarned: 0, classLevelsSpent: 0, abilities: [] };
  assert(ids(Game.Codex.check(c)).join() === 'codex_legendary', 'a Legendary class');
})();

console.log('=== run deeds ===');
(function () {
  var c = hero();
  var facts = { suppliesUsed: 0, longestFight: 8 };
  assert(!ids(Game.Codex.check(c, { phase: 'lost', facts: facts })).length, 'not for a lost run');
  assert(!ids(Game.Codex.check(c, { phase: 'cleared', facts: { suppliesUsed: 1, longestFight: 9 } })).length, 'not when missed');
  assert(ids(Game.Codex.check(c, { phase: 'cleared', facts: facts })).join() === 'codex_feat_bare,codex_feat_swift', 'both feats');
})();

console.log('=== at the end of a run ===');
(function () {
  var c = hero();
  Game.Arena.start(1, {}, ['trial_haste', 'trial_want']);
  finishRun();
  var result = Game.Arena.run().result;
  var got = ids(result.codex).join();
  assert(got === 'codex_tier_1,codex_trial_haste,codex_trial_want,codex_trial_double,codex_feat_bare,codex_feat_swift', got);
  assert(result.honor === 20 && c.honor === 20 + 140, 'the clear pay stays apart from the deeds');
  assert(c.arenaRecord.clears === 1 && c.arenaRecord.double === 1, 'recorded before the check');
  assert(result.newTitle === 'Contender', 'the title counts Codex Honor');

  c = hero();
  c.monsterKills = 999;
  Game.Arena.start(1, {});
  win();
  Game.Arena.leave();
  result = Game.Arena.run().result;
  assert(ids(result.codex).join() === 'codex_kills_1000' && result.bounties.length === 0 && c.honor === 21,
    'a run not cleared still checks the Codex');
})();

console.log('=== forging ===');
(function () {
  var c = hero();
  c.relicShards = 20;
  var res = Game.Relics.forge('relic_victors_edge');
  assert(res.ok && res.message.indexOf(' New in your Codex: First Relic (+10 Honor).') !== -1 && c.honor === 10, res.message);
  assert(JSON.parse(store.herorpg_save).state.character.codex.join() === 'codex_relic_1', 'persisted');
  res = Game.Relics.forge('relic_victors_edge');
  assert(res.ok && res.message.indexOf('Codex') === -1 && c.honor === 10, 'no second pay');
})();

console.log(failures ? failures + ' FAILURE(S)' : 'All Codex tests passed.');
process.exit(failures ? 1 : 0);
