// Colosseum Bounties (docs/SPEC-ENDGAME-LOOP.md section 5.2): js/core/bounties.js and the run facts
// it reads. All draws through Game.Battle._rng.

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

var list = Game.Data.bounties;
function def(id) { return Game.Bounties.getBounty(id); }
function board(c) { return c.bounties.active.map(function (e) { return e.id; }); }
function trialsOn(c) { return board(c).filter(function (id) { return def(id).trial; }).length; }
function put(c, ids, tier) { c.bounties.active = ids.map(function (id) { return { id: id, tier: tier || 1 }; }); }

console.log('=== data ===');
(function () {
  assert(list.length === 12 && list.every(function (b, i) { return list.indexOf(def(b.id)) === i; }), 'twelve Bounties, unique ids');
  assert(list.filter(function (b) { return b.trial; }).length === 7, 'seven Trial Bounties');
  assert(list.every(function (b) { return b.need !== 'trial' || Game.Arena.getTrial(b.value); }), 'Trial Bounties name real Trials');
  var table = {
    bounty_limit: [0, 1], bounty_bare: [-1, 2], bounty_frugal: [-2, 2], bounty_unbowed: [-1, 1], bounty_swift: [-2, 1],
    bounty_blood: [-1, 2], bounty_wrath: [-1, 2], bounty_wards: [-1, 2], bounty_thirst: [-1, 2], bounty_haste: [-1, 2],
    bounty_want: [-1, 2], bounty_double: [-2, 2]
  };
  assert(list.every(function (b) { return table[b.id] && b.offset === table[b.id][0] && b.weight === table[b.id][1]; }),
    'tier offsets and weights as specified');
})();

console.log('=== tiers, fill, reward ===');
(function () {
  var c = hero();
  assert(Game.Bounties.tierFor(c, def('bounty_frugal')) === 1, 'never below tier 1');
  c.ascensionHigh = 6;
  assert(Game.Bounties.tierFor(c, def('bounty_frugal')) === 4 && Game.Bounties.tierFor(c, def('bounty_limit')) === 6, 'highest cleared + offset');
  var draws = 0, real = Math.random;
  Math.random = function () { throw new Error('Math.random used'); };
  Game.Battle._rng = function () { draws++; return 0; };
  assert(Game.Bounties.fill(c) === true && draws === 3, 'three draws fill an empty board');
  Math.random = real;
  assert(board(c).join() === 'bounty_limit,bounty_bare,bounty_frugal' && c.bounties.active[2].tier === 4, 'drawn evenly from what is left, tier fixed');
  draws = 0;
  assert(Game.Bounties.fill(c) === false && draws === 0, 'a full board stays, without rolling');
  c.ascensionHigh = 9;
  Game.Bounties.fill(c);
  assert(c.bounties.active[2].tier === 4, 'the tier does not move');
  [0, 0.3, 0.6, 0.999].forEach(function (v) {
    var h = hero();
    rngOf(v);
    Game.Bounties.fill(h);
    assert(h.bounties.active.length === 3 && trialsOn(h) <= 1 && board(h).every(function (id, i, a) { return a.indexOf(id) === i; }),
      'no duplicates and one Trial Bounty at most, rng ' + v + ': ' + board(h).join());
  });
  c = hero();
  c.bounties.active = [{ id: 'bounty_gone', tier: 2 }, { id: 'bounty_swift', tier: 2 }];
  rngOf(0);
  assert(Game.Bounties.fill(c) && board(c)[0] === 'bounty_swift' && board(c).length === 3, 'an unknown id is dropped');
  assert(Game.Bounties.reward({ id: 'bounty_bare', tier: 3 }) === 30 && Game.Bounties.reward({ id: 'bounty_limit', tier: 3 }) === 15, '5 x tier x weight');
})();

console.log('=== conditions ===');
(function () {
  var c = hero();
  function run(facts, trials) {
    var f = { limitBreaks: 0, suppliesUsed: 0, longestFight: 1, hpLeft: 1 };
    for (var k in facts) f[k] = facts[k];
    return { hero: c, tier: 3, trials: trials || [], facts: f };
  }
  function met(id, facts, trials, tier) { return Game.Bounties.met({ id: id, tier: tier || 3 }, run(facts, trials)); }
  assert(met('bounty_limit') && !met('bounty_limit', { limitBreaks: 1 }), 'Limit Break');
  assert(met('bounty_limit', {}, [], 2) && !met('bounty_limit', {}, [], 4), 'the tier or higher');
  assert(met('bounty_frugal', { suppliesUsed: 4 }) && !met('bounty_frugal', { suppliesUsed: 5 }), 'at most 4 supplies');
  assert(met('bounty_unbowed', { hpLeft: 0.5 }) && !met('bounty_unbowed', { hpLeft: 0.49 }), 'half the HP');
  assert(met('bounty_swift', { longestFight: 12 }) && !met('bounty_swift', { longestFight: 13 }), '12 rounds');
  assert(met('bounty_bare'), 'no Relic worn');
  c.relics.slots[1] = 'relic_victors_edge';
  assert(!met('bounty_bare'), 'a worn Relic spoils it');
  assert(met('bounty_haste', {}, ['trial_haste']) && !met('bounty_haste', {}, ['trial_want']), 'its own Trial');
  assert(met('bounty_double', {}, ['trial_haste', 'trial_want']) && !met('bounty_double', {}, ['trial_haste']), 'two Trials');
  assert(!Game.Bounties.met({ id: 'bounty_gone', tier: 1 }, run()), 'an unknown id is never met');
})();

console.log('=== a cleared run ===');
(function () {
  var c = hero();
  c.codex = Game.Data.codex.map(function (d) { return d.id; });
  put(c, ['bounty_limit', 'bounty_frugal', 'bounty_haste']);
  c.bounties.canSwap = false;
  Game.Arena.start(1, {});
  rngOf(0);
  for (var f = 1; f <= 5; f++) {
    top(c); B().monster.hp = 1; rngOf(0.5); Game.Battle.attack();
    if (f < 5) Game.Arena.nextFight();
    if (f === 4) rngOf(0);
  }
  var result = Game.Arena.run().result;
  assert(result.bounties.map(function (b) { return b.id; }).join() === 'bounty_limit,bounty_frugal', 'two completed in one run');
  assert(result.bounties[0].honor === 5 && result.bounties[1].honor === 10 && result.bounties[0].tier === 1 && !!result.bounties[0].name, 'their pay');
  assert(result.honor === 10 && c.honor === 25 && c.bounties.done === 2, 'on top of the clear');
  assert(board(c)[2] === 'bounty_haste' && board(c).length === 3, 'the unmet one stays in place');
  assert(board(c).indexOf('bounty_limit') === -1 && board(c).indexOf('bounty_frugal') === -1 && trialsOn(c) === 1,
    'replaced by others, no second Trial: ' + board(c).join());
  assert(c.bounties.active[0].tier === Game.Bounties.tierFor(c, def(board(c)[0])) && c.ascensionHigh === 1, 'tiers from the new best');
  assert(c.bounties.canSwap === true, 'a new swap');
})();

console.log('=== nothing completed, lost runs ===');
(function () {
  var c = hero();
  put(c, ['bounty_haste', 'bounty_bare', 'bounty_limit'], 9);
  c.bounties.canSwap = false;
  Game.Arena.start(1, {});
  finishRun();
  assert(Game.Arena.run().result.bounties.length === 0 && c.bounties.canSwap, 'a clear allows a swap even with nothing completed');
  c = hero();
  put(c, ['bounty_limit', 'bounty_bare', 'bounty_frugal']);
  c.bounties.canSwap = false;
  Game.Arena.start(1, {});
  win();
  Game.Arena.leave();
  assert(Game.Arena.run().result.bounties.length === 0 && !c.bounties.canSwap && c.bounties.done === 0, 'a run not cleared does nothing');
})();

console.log('=== run facts ===');
(function () {
  var c = hero();
  c.inventory = [heal, heal];
  var s = {}; s[heal] = 2;
  c.relics.owned.relic_heart_of_the_colossus = 5;
  c.relics.slots[0] = 'relic_heart_of_the_colossus';
  Game.Arena.start(1, s);
  var run = Game.Arena.run();
  assert(JSON.stringify(run.facts) === '{"limitBreaks":0,"suppliesUsed":0,"longestFight":0,"hpLeft":0}', 'facts start empty');
  c.fury = 0;
  Game.Battle.limitBreak();
  assert(run.facts.limitBreaks === 0, 'a refused Limit Break does not count');
  top(c); c.fury = 50; B().monster.hp = B().monster.hpMax = 1000000; B().monster.damage = 0; rngOf(0.99);
  Game.Battle.limitBreak();
  assert(run.facts.limitBreaks === 1, 'a used one does');
  Game.Battle.useItem(heal);
  assert(run.facts.suppliesUsed === 1, 'a used supply counts');
  win();
  assert(run.facts.longestFight === 3, 'the winning round counts, got ' + run.facts.longestFight);
  Game.Arena.nextFight();
  finishRun(2);
  assert(run.facts.longestFight === 3, 'the longest fight is kept');
  assert(run.facts.hpLeft === 1, 'full HP at the last win, Relic HP included, got ' + run.facts.hpLeft);
})();

console.log('=== swap ===');
(function () {
  var c = hero();
  c.ascensionHigh = 4;
  put(c, ['bounty_limit', 'bounty_blood', 'bounty_swift']);
  assert(!Game.Bounties.swap(3).ok, 'no such slot');
  c.currentLocation = 'eldor';
  assert(!Game.Bounties.swap(0).ok, 'only at the Colosseum');
  c.currentLocation = 'skyspire_landing';
  Game.Arena.start(1, {});
  assert(!Game.Bounties.swap(0).ok, 'not during a battle');
  win();
  Game.state.battle = null;
  assert(!Game.Bounties.swap(0).ok, 'not during a run');
  delete Game.state.arena;
  assert(board(c).join() === 'bounty_limit,bounty_blood,bounty_swift', 'refusals change nothing');
  rngOf(0);
  var res = Game.Bounties.swap(0);
  assert(res.ok && board(c)[0] === 'bounty_bare' && c.bounties.active[0].tier === 3, 'a new draw, never the swapped one: ' + board(c).join());
  assert(!c.bounties.canSwap && !Game.Bounties.swap(1).ok && board(c)[1] === 'bounty_blood', 'one swap until the next clear');
  assert(JSON.parse(store.herorpg_save).state.character.bounties.canSwap === false, 'persisted');
  c.bounties.canSwap = true;
  rngOf(0.999);
  Game.Bounties.swap(2);
  assert(trialsOn(c) === 1 && board(c)[2] !== 'bounty_swift', 'a swap keeps to one Trial Bounty');
})();

console.log(failures ? failures + ' FAILURE(S)' : 'All Bounty tests passed.');
process.exit(failures ? 1 : 0);
