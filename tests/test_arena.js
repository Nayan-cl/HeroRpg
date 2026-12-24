// The Colosseum run (docs/SPEC-ENDGAME-LOOP.md sections 3-5, 9.1): js/core/arena.js, the arena
// branches of js/core/battle.js, and the v12 -> v13 save step. All rolls through Game.Battle._rng.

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
  'data/recipes.js', 'data/quests.js', 'data/classes.js', 'data/statinfo.js', 'data/companions.js',
  'data/relics.js', 'core/character.js', 'core/inventory.js', 'core/battle.js', 'core/companion.js',
  'core/world.js', 'core/quests.js', 'core/classes.js', 'core/relics.js', 'core/arena.js', 'core/save.js'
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
function logged(text) { return B().log.join('\n').indexOf(text) !== -1; }
function def(id) { return Game.Battle.getMonsterDef(id); }

var heal, crystal;
function hero(opts) {
  opts = opts || {};
  store = {};
  var fx = BossFixture.build(Game, 100, opts);
  var c = fx.character;
  heal = fx.healId; crystal = fx.crystalId;
  c.quests[BALANCE.ARENA_ENTRY_QUEST] = { status: 'completed', progress: {} };
  c.currentLocation = 'skyspire_landing';
  c.gold = 500; c.fury = 3;
  Game.state = { character: c, battle: null };
  rngOf(0.99); // no procs
  return c;
}
function supplies(n) { var s = {}; s[heal] = n; return s; }
function top(c) { c.hitPoints = c.hitPointsMax; c.energy = c.energyMax; }
// Wins the current fight with one attack.
function win() {
  var c = Game.state.character;
  top(c);
  B().monster.hp = 1;
  rngOf(0.5);
  Game.Battle.attack();
}
// One player action that leaves both sides standing.
function round() {
  var c = Game.state.character;
  top(c);
  B().monster.hp = B().monster.hpMax;
  rngOf(0.99);
  Game.Battle.defend();
}
function die() {
  var c = Game.state.character;
  c.hitPoints = 1; c.energy = c.energyMax;
  B().monster.damage = 100000;
  rngOf(0.99);
  Game.Battle.defend();
}

console.log('=== access and tiers ===');
(function () {
  var c = hero();
  c.level = 99;
  assert(!Game.Arena.access(c).ok && /Level 100/.test(Game.Arena.access(c).message), 'level 99 is refused');
  assert(!Game.Arena.start(1, {}).ok && !B(), 'start refused below level 100');
  c.level = 100;
  delete c.quests[BALANCE.ARENA_ENTRY_QUEST];
  assert(/The Ascendant's Fall/.test(Game.Arena.access(c).message), 'the missing quest is named');
  assert(!Game.Arena.start(1, {}).ok, 'start refused without the quest');
  c = hero();
  assert(Game.Arena.access(c).ok, 'level 100 with the quest passes');
  c.currentLocation = 'eldor';
  assert(!Game.Arena.start(1, {}).ok, 'no Colosseum in Eldor');
  c.currentLocation = 'skyspire_landing';
  assert(Game.Arena.highestOpenTier(c) === 1, 'only tier 1 open at first');
  [0, 2, 1.5, '1'].forEach(function (t) { assert(!Game.Arena.start(t, {}).ok, 'tier ' + JSON.stringify(t) + ' refused'); });
  c.hitPoints = 0;
  assert(!Game.Arena.start(1, {}).ok, 'no start at 0 HP');
  top(c); c.energy = 0;
  assert(!Game.Arena.start(1, {}).ok, 'no start at 0 Energy');
  top(c); c.ascensionHigh = 2;
  assert(Game.Arena.highestOpenTier(c) === 3 && !Game.Arena.start(4, {}).ok, 'tiers cannot be skipped');
  assert(Game.Arena.tierMult(1) === 1 && Math.abs(Game.Arena.tierMult(3) - 1.2) < 1e-9, 'tier multiplier');
})();

console.log('=== scaling, opponents, supplies ===');
(function () {
  var c = hero();
  var bad = [{ x: 1 }, supplies(0), supplies(1.5), supplies(-1), supplies(7)];
  bad.forEach(function (s) { assert(!Game.Arena.start(1, s).ok && !Game.state.arena, 'supplies refused: ' + JSON.stringify(s)); });
  for (var i = 0; i < 20; i++) c.inventory.push(heal);
  assert(!Game.Arena.start(1, supplies(BALANCE.ARENA_SUPPLY_LIMIT + 1)).ok, 'more than the limit refused');
  c.ascensionHigh = 4;
  var pack = c.inventory.slice();
  var res = Game.Arena.start(5, supplies(2));
  var run = Game.Arena.activeRun();
  assert(res.ok && res.battle === B() && run.tier === 5 && run.fight === 1 && run.hero === c, 'run started');
  assert(JSON.stringify(c.inventory) === JSON.stringify(pack), 'choosing supplies leaves the pack');
  assert(run.champions.length === 3 && run.champions.every(function (id, n) {
    return BALANCE.ARENA_CHAMPION_POOL.indexOf(id) !== -1 && run.champions.indexOf(id) === n;
  }), 'three different champions');
  assert(Game.Arena.opponents(run).slice(3).join() === BALANCE.ARENA_BOSSES.join(), 'then the two bosses');
  var d = def(run.champions[0]), m = B().monster;
  var hp = Math.round(Math.round(d.hp * BALANCE.CHAMPION_HP_MULT) * 1.4);
  assert(m.champion && m.hp === hp && m.hpMax === hp &&
    m.damage === Math.round(Math.round(d.damage * BALANCE.CHAMPION_DAMAGE_MULT) * 1.4), 'champion copy scaled');
  assert(m.armor === d.armor && m.level === d.level && def(run.champions[0]).hp === d.hp, 'armor, level and shared def untouched');
  assert(Game.Arena.suppliesLeft(heal) === 2 && Game.Arena.suppliesTotal() === 2, 'supply count');
  c.hitPoints = 1;
  var owned = c.inventory.filter(function (x) { return x === heal; }).length;
  rngOf(0.99); Game.Battle.useItem(heal);
  top(c); c.hitPoints = 1; Game.Battle.useItem(heal);
  assert(Game.Arena.suppliesLeft(heal) === 0 && c.inventory.filter(function (x) { return x === heal; }).length === owned - 2, 'supplies count down');
  top(c);
  var energy = c.energy, round = B().round;
  Game.Battle.useItem(heal);
  assert(c.energy === energy && B().round === round && logged('brought no more'), 'spent supply refused before Energy');
  Game.Battle.useItem(crystal);
  assert(c.energy === energy && B().round === round, 'an item not brought is refused');
  assert(!Game.Arena.start(1, {}).ok, 'no second run');
})();

console.log('=== full clear, recovery, rewards ===');
(function () {
  var c = hero();
  c.ap = 0;
  var before = { gold: c.gold, shards: c.animaShards, kills: c.monsterKills, deaths: c.deaths, xp: c.xp, inv: c.inventory.length };
  var questJson = JSON.stringify(c.quests);
  var recordKill = Game.Quests.recordKill, addClassXp = Game.Classes.addClassXp, recorded = 0, classXp = [];
  Game.Quests.recordKill = function () { recorded++; };
  Game.Classes.addClassXp = function (x, n) { classXp.push(n); return addClassXp(x, n); };
  Game.Arena.start(1, {});
  assert(!Game.Arena.nextFight().ok && !Game.Arena.leave().ok, 'no next/leave mid-fight');
  Game.Battle.endBattle();
  assert(B() && B().phase === 'active', 'endBattle cannot end an active run (mid-fight)');
  var expectAp = 0;
  for (var f = 1; f <= 5; f++) {
    var m = B().monster;
    var mult = m.champion ? BALANCE.AP_CHAMPION_MULT : BALANCE.AP_BOSS_MULT;
    var fury = c.fury;
    top(c);
    c.hitPoints = 10; B().monster.hp = 1; B().player.energy = 100;
    rngOf(0.5); Game.Battle.attack();
    var rw = B().rewards;
    expectAp += BALANCE.AP_PER_WIN(100) * mult;
    var premium = m.champion ? BALANCE.CHAMPION_REWARD_MULT : 3;
    var luck = 1 + Game.Character.getSecondaryStat(c, 'luck') * BALANCE.LUCK_XP_PER_POINT;
    var want = Math.round(BALANCE.MONSTER_XP(100) * premium * (1 + fury * BALANCE.FURY_XP_PER_TICK) * luck);
    assert(B().phase === 'won' && rw.arena && rw.ap === BALANCE.AP_PER_WIN(100) * mult && rw.classXp === want &&
      classXp[classXp.length - 1] === want && c.fury === fury + 1, 'fight ' + f + ': AP, class XP, Fury');
    assert(!rw.xp && !rw.gold && !rw.shards && !rw.loot && !B().pendingLoot && !B().pendingStolenLoot, 'fight ' + f + ': nothing else');
    assert(rw.skillXp.Swords === Math.round(100 * BALANCE.SKILL_XP_PER_MON_LEVEL * (1 + Math.min(fury * BALANCE.FURY_XP_PER_TICK, BALANCE.FURY_XP_CAP))), 'fight ' + f + ': skill XP at level 100');
    if (f < 5) {
      var rec = B().arenaRecovery;
      assert(rec.hp === Math.round(0.25 * c.hitPointsMax) && c.hitPoints === 10 + rec.hp && rec.energy > 0 && c.energy <= c.energyMax, 'fight ' + f + ': recovers 25%');
      Game.Battle.endBattle();
      assert(B() && Game.Arena.activeRun(), 'endBattle cannot end an active run (between fights)');
      assert(Game.Arena.nextFight().ok && B().phase === 'active', 'next fight');
    }
  }
  Game.Quests.recordKill = recordKill;
  Game.Classes.addClassXp = addClassXp;
  var run = Game.Arena.run();
  assert(!Game.Arena.activeRun() && run && run.result.outcome === 'cleared', 'run cleared, held until closed');
  assert(run.result.honor === 10 && run.result.relicShards === 1 && run.result.fightsWon === 5 && run.result.newBest && run.result.newTitle === null, 'clear pays 10T honor, T shards');
  assert(c.honor === 10 && c.relicShards === 1 && c.ascensionHigh === 1 && Game.Arena.highestOpenTier(c) === 2, 'next tier open');
  assert(c.ap === expectAp && c.monsterKills === before.kills + 5 && recorded === 0, 'AP total, kills counted, no quest kill');
  assert(c.gold === before.gold && c.animaShards === before.shards && c.xp === before.xp && c.inventory.length === before.inv &&
    c.deaths === before.deaths && JSON.stringify(c.quests) === questJson, 'no gold, shard, XP, item or quest change');
  assert(Game.Arena.close().ok && !B() && !Game.state.arena, 'close ends it');

  c.ascensionHigh = 2; c.honor = 90; c.relicShards = 0;
  top(c);
  Game.Arena.start(3, {});
  for (f = 1; f <= 5; f++) { win(); if (f < 5) Game.Arena.nextFight(); }
  var r = Game.Arena.run().result;
  assert(r.honor === 30 && r.relicShards === 3 && c.ascensionHigh === 3 && r.newTitle === 'Contender', 'tier 3 clear and new title');
  assert(Game.Arena.title(c) === 'Contender' && Game.Arena.nextRank(c).honor === 400, 'title helpers');
  c.honor = 3000;
  assert(Game.Arena.title(c) === 'Victor Eternal' && Game.Arena.nextRank(c) === null, 'top rank');
})();

console.log('=== no quest, legendary or drop from the horror ===');
(function () {
  var c = hero();
  var list = Game.Data.classes, probe = { id: 'probe_legend', legendary: true, obtain: { kind: 'boss_kill', monsterId: 'society_anima_horror', minLevel: 1 } };
  list.push(probe);
  Game.Arena.start(1, {});
  for (var f = 1; f <= 3; f++) { win(); Game.Arena.nextFight(); }
  assert(B().monster.id === 'society_anima_horror', 'fight 4 is the horror');
  c.ap = 0;
  win();
  assert(c.ap > 0 && B().rewards.classXp > 0, 'it pays although 10 levels under the hero');
  assert(!Game.Classes.isObtained(c, 'probe_legend'), 'no Legendary unlock');
  list.pop();
})();

console.log('=== loss, flee, leave ===');
(function () {
  ['lost', 'fled', 'left'].forEach(function (outcome) {
    var c = hero();
    c.ascensionHigh = 1;
    c.afflictions = [];
    Game.Arena.start(2, {});
    win(); Game.Arena.nextFight(); win();
    if (outcome !== 'left') Game.Arena.nextFight();
    var before = { gold: c.gold, deaths: c.deaths, fury: c.fury, aff: c.afflictions.length, inv: c.inventory.length };
    if (outcome === 'lost') die();
    if (outcome === 'fled') { rngOf(0); Game.Battle.flee(); }
    if (outcome === 'left') assert(Game.Arena.leave().ok, 'leave between fights');
    var r = Game.Arena.run().result;
    assert(r.outcome === outcome && r.honor === 4 && r.relicShards === 0 && r.fightsWon === 2 && !r.newBest, outcome + ': T per fight won, no shards');
    assert(c.gold === before.gold && c.deaths === before.deaths && c.fury === before.fury && c.afflictions.length === before.aff &&
      c.inventory.length === before.inv && c.ascensionHigh === 1, outcome + ': only the run is lost');
    assert(!Game.Arena.nextFight().ok, outcome + ': no further fight');
    Game.Arena.close();
    assert(!B() && !Game.state.arena && c.hitPoints > 0, outcome + ': closed, hero standing');
  });
})();

console.log('=== impatience and energy escape ===');
(function () {
  hero();
  Game.Arena.start(1, {});
  assert(Game.Arena.impatience({ arena: true, round: 20 }) === 1 && Math.abs(Game.Arena.impatience({ arena: true, round: 21 }) - 1.1) < 1e-9 &&
    Math.abs(Game.Arena.impatience({ arena: true, round: 22 }) - 1.2) < 1e-9 && Game.Arena.impatience({ round: 50 }) === 1, 'impatience multiplier');
  var c = Game.state.character;
  function hitAt(r) {
    B().round = r - 1;
    B().monster.techs = []; B().monster.behavior = 'simple'; B().monster.affix = null; B().monster.damage = 1000; B().monster.script = null;
    top(c); c.hitPointsMax = c.hitPoints = 100000;
    rngOf(0.99);
    Game.Battle.attack();
    B().monster.hp = B().monster.hpMax;
    return 100000 - c.hitPoints;
  }
  var h20 = hitAt(20);
  assert(B().round === 20 && !logged('loses patience'), 'round 20: patient');
  var h21 = hitAt(21);
  assert(h21 > h20 && logged('loses patience'), 'round 21: harder and announced');
  assert(hitAt(22) > h21, 'round 22: harder still');
  assert(B().log.filter(function (l) { return l.indexOf('loses patience') !== -1; }).length === 1, 'announced once');
  top(c);
  B().monster.energy = 0;
  round();
  assert(B().phase === 'active' && B().monster.energy === 0, 'no energy escape in the arena');
  hero();
  Game.Battle.start(BALANCE.ARENA_CHAMPION_POOL[0]);
  B().monster.energy = 0;
  round();
  assert(B().phase === 'monsterFled' && !B().arena && B().round === undefined, 'still escapes outside it');
})();

console.log('=== companion: each new Bind in a run costs more ===');
(function () {
  function conjurer(bound) {
    var c = hero({ lineage: 'conjurer', pact: 'comp_earth', techs: true });
    if (!bound) c.companion = null;
    Game.Arena.start(1, {});
    c.energyMax = 2000; // room for a third Bind, whatever the step is
    return c;
  }
  var bind = Game.Data.techs.filter(function (t) { return t.summonKind === 'comp_earth'; })[0];
  var step = BALANCE.ARENA_REBIND_COST_STEP;
  function cost(c) { return Game.Battle.effectiveTechEnergyCost(c, bind); }
  // Casts Bind and returns the Energy it took; the round's other Energy use is switched off.
  function cast(c) {
    top(c); rngOf(0.99);
    var energy = c.energy, act = Game.Companion.act;
    Game.Companion.act = function () {};
    Game.Battle.useTech(bind.id);
    Game.Companion.act = act;
    return energy - c.energy;
  }
  function fall() { B().companion.hp = 0; B().companionDispersed = true; }

  var c = conjurer(true);
  assert(B().companion && B().companion.hp > 0, 'enters with a companion');
  assert(cost(c) === bind.energyCost + step, 'the companion brought along counts');
  fall();
  assert(cast(c) === bind.energyCost + step && B().companion.hp === B().companion.hpMax, 'summons again in the same battle, at the higher cost');
  assert(cost(c) === bind.energyCost + 2 * step, 'and the next one costs more again');
  assert(cast(c) === bind.energyCost + 2 * step, 'also when it replaces a living companion');
  c.energy = cost(c) - 1;
  var energy = c.energy, round = B().round;
  Game.Battle.useTech(bind.id);
  assert(c.energy === energy && B().round === round && logged('costs ' + cost(c)), 'too little Energy: refused, says the cost, no turn lost');
  win(); Game.Arena.nextFight();
  assert(cost(c) === bind.energyCost + 3 * step, 'the count carries into the next fight');
  win(); Game.Arena.leave(); Game.Arena.close();
  assert(cost(c) === bind.energyCost, 'normal cost after the run');

  c = conjurer(false);
  assert(!B().companion && cast(c) === bind.energyCost, 'entering without one, the first costs the normal amount');
  assert(cost(c) === bind.energyCost + step, 'the second costs more');
})();

console.log('=== saving mid-run ===');
(function () {
  var c = hero();
  c.relics.owned.relic_heart_of_the_colossus = 5;
  c.relics.slots[0] = 'relic_heart_of_the_colossus';
  c.dexterity = 1000; // nothing strikes first
  var max = c.hitPointsMax, inv = c.inventory.slice();
  Game.Arena.start(1, supplies(2));
  assert(c.hitPointsMax === max + 70 && c.hitPoints === max + 70, 'Heart adds max and current HP in the run');
  c.energy = c.energyMax; c.hitPoints = 5; Game.Battle.useItem(heal);
  c.hitPoints = c.hitPointsMax;
  Game.persist();
  var saved = JSON.parse(store.herorpg_save);
  assert(saved.version === 13 && !('arena' in saved.state) && !('battle' in saved.state), 'no arena in the save');
  assert(saved.state.character.hitPointsMax === max && saved.state.character.hitPoints === max, 'saved HP without the Heart');
  assert(c.hitPointsMax === max + 70 && c.hitPoints === max + 70, 'live hero untouched');
  assert(saved.state.character.inventory.length === inv.length - 1, 'unused supplies are all there');
  var exported = JSON.parse(Buffer.from(Game.Save.exportString(Game.state), 'base64').toString());
  assert(exported.state.character.hitPointsMax === max, 'export too');
  var loaded = Game.Save.load();
  Game.state.character = loaded.character;
  assert(Game.Arena.run() === null && Game.Arena.activeRun() === null && Game.Relics.relicBonus(loaded.character, 'hp_max_flat') === 0, 'replacing the hero ends the run');
  Game.Battle.endBattle();
  assert(!B(), 'and endBattle works again');

  c = hero();
  c.relics.owned.relic_heart_of_the_colossus = 5;
  c.relics.slots[0] = 'relic_heart_of_the_colossus';
  max = c.hitPointsMax;
  Game.Arena.start(1, {});
  die();
  assert(c.hitPointsMax === max && Game.Relics.relicBonus(c, 'hp_max_flat') === 0, 'the bonus ends with the run');
  Game.Arena.close();
  assert(c.hitPoints === 1 && c.hitPointsMax === max, '1 HP after a lost run');
})();

console.log('=== arena only: goldSteal, hoarder, a first strike that kills ===');
(function () {
  var c = hero();
  var steal = { id: 'tech_test_steal', name: 'Test Steal', chain: 'TestSteal', effect: 'damage', power: 1, physicalRoll: true, goldSteal: 7, energyCost: 1 };
  Game.Data.techs.push(steal);
  c.techs.push(steal.id); c.techSets[2][7] = steal.id;
  Game.Arena.start(1, {});
  top(c); rngOf(0.5);
  Game.Battle.useTech(steal.id);
  assert(!B().goldStealBanked, 'goldSteal banks nothing');
  Game.Data.techs.pop();
  hero();
  // champion draws 0,0,0, then the last affix (hoarder)
  var seq = [0, 0, 0, 0.99];
  Game.Battle._rng = function () { return seq.length ? seq.shift() : 0.99; };
  Game.Arena.start(1, {});
  assert(B().monster.affix === 'hoarder' && logged('no plunder') && !logged('richer plunder'), 'hoarder line');
  c = hero();
  c.dexterity = 1; c.hitPoints = 1;
  var res = Game.Arena.start(1, {});
  if (res.battle.phase === 'lost') assert(Game.Arena.run().result.outcome === 'lost' && Game.Arena.run().result.fightsWon === 0, 'death on the first strike ends the run');
  else assert(false, 'expected the first strike to kill');
})();

console.log('=== a normal battle is unchanged ===');
(function () {
  hero();
  var calls = 0;
  Game.Battle._rng = function () { calls++; return 0.99; };
  var d = def('society_anima_horror');
  Game.Battle.start(d.id);
  assert(!B().arena && B().monster.hp === d.hp && B().monster.damage === d.damage, 'no scale, no arena flag');
  Game.Battle.attack();
  var log = B().log.join('|'), n = calls;
  hero(); calls = 0;
  Game.Battle._rng = function () { calls++; return 0.99; };
  Game.Battle.start(d.id, {});
  Game.Battle.attack();
  assert(calls === n && B().log.join('|') === log, 'same rolls and log without an arena option');
})();

console.log('=== migration ===');
(function () {
  var c = hero();
  var old = JSON.parse(JSON.stringify(c));
  delete old.honor; delete old.relicShards; delete old.relics; delete old.ascensionHigh;
  store.herorpg_save = JSON.stringify({ version: 12, state: { character: old } });
  var loaded = Game.Save.load().character;
  assert(loaded.honor === 0 && loaded.relicShards === 0 && loaded.ascensionHigh === 0 &&
    JSON.stringify(loaded.relics) === '{"owned":{},"slots":[null,null]}', 'v12 gains the four fields');
  var rest = JSON.parse(JSON.stringify(loaded));
  delete rest.honor; delete rest.relicShards; delete rest.relics; delete rest.ascensionHigh;
  assert(JSON.stringify(rest) === JSON.stringify(old), 'and nothing else changes');
  var v1 = { race: 'Human', name: 'Old', gender: 'Male', level: 3, hitPoints: 20, hitPointsMax: 30, skills: c.skills };
  store.herorpg_save = JSON.stringify({ version: 1, state: { character: v1 } });
  var chain = Game.Save.load();
  assert(chain && chain.character.honor === 0 && chain.character.relics.slots.length === 2 && chain.character.ascensionHigh === 0 &&
    chain.character.lineage && chain.character.companion === null && chain.character.ap === 0, 'full v1 -> v13 chain');
  Game.persist = function () { Game.Save.save(Game.state); };
  Game.state = chain; Game.persist();
  assert(JSON.parse(store.herorpg_save).version === 13, 'resaves as 13');
  var fresh = hero();
  assert(fresh.honor === 0 && fresh.relicShards === 0 && fresh.ascensionHigh === 0 && fresh.relics.slots.join() === ',', 'create() has the fields');
})();

console.log(failures ? failures + ' FAILURE(S)' : 'All Colosseum tests passed.');
process.exit(failures ? 1 : 0);
