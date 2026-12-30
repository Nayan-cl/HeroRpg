// Relics (docs/SPEC-ENDGAME-LOOP.md section 6): forge, wear, and effects that exist only in a run.

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var BossFixture = require('./boss_fixture.js');

var base = path.join(path.resolve(__dirname, '..'), 'js');
global.window = {};
['balance.js', 'data/items.js', 'data/monsters.js', 'data/techs.js', 'data/areas.js', 'data/shrine.js',
  'data/recipes.js', 'data/quests.js', 'data/roadquests.js', 'data/classes.js', 'data/statinfo.js', 'data/companions.js',
  'data/relics.js', 'core/character.js', 'core/inventory.js', 'core/battle.js', 'core/companion.js',
  'core/world.js', 'core/trip.js', 'core/quests.js', 'core/classes.js', 'core/relics.js', 'core/arena.js'
].forEach(function (f) { vm.runInThisContext(fs.readFileSync(path.join(base, f), 'utf8'), { filename: f }); });

var Game = global.window.Game;
Game.state = { character: null };

var failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else console.log('PASS: ' + msg);
}

function hero(opts) {
  var c = BossFixture.build(Game, 100, opts).character;
  c.quests[BALANCE.ARENA_ENTRY_QUEST] = { status: 'completed', progress: {} };
  c.currentLocation = 'skyspire_landing';
  Game.state = { character: c, battle: null };
  Game.Battle._rng = function () { return 0.99; };
  return c;
}

console.log('=== forge and wear ===');
(function () {
  var c = hero();
  var id = 'relic_victors_edge';
  assert(Game.Relics.getRelic(id).name === "Victor's Edge" && Game.Relics.getRelic('nope') === null, 'getRelic');
  assert(!Game.Relics.forge(id).ok && !Game.Relics.wear(0, id).ok, 'no shards, and not owned');
  c.relicShards = 80;
  for (var r = 1; r <= BALANCE.RELIC_MAX_RANK; r++) {
    assert(Game.Relics.nextCost(c, id) === 5 * r && Game.Relics.forge(id).ok && Game.Relics.rankOf(c, id) === r, 'rank ' + r + ' costs ' + 5 * r);
  }
  assert(c.relicShards === 5 && Game.Relics.nextCost(c, id) === null && !Game.Relics.forge(id).ok && c.relicShards === 5, '75 in all, then max rank');
  assert(!Game.Relics.forge('nope').ok, 'unknown relic');
  assert(Game.Relics.wear(0, id).ok && Game.Relics.wear(1, id).ok && c.relics.slots[0] === null && c.relics.slots[1] === id, 'no duplicates: it moves');
  assert(!Game.Relics.wear(2, id).ok && !Game.Relics.wear(-1, id).ok, 'two slots');
  assert(Game.Relics.wear(1, null).ok && c.relics.slots[1] === null, 'set aside');
  var v = Game.Relics.valueAt;
  assert(v({ power: 22 }, 1) === 4 && v({ power: 22 }, 5) === 22 && v({ power: 70 }, 3) === 42 && Math.abs(v({ power: 0.15 }, 2) - 0.06) < 1e-9, 'rank values');
  c.relicShards = 50;
  c.currentLocation = 'eldor';
  assert(!Game.Relics.forge('relic_moonless_veil').ok && !Game.Relics.wear(0, id).ok, 'only at the Colosseum');
  c.currentLocation = 'skyspire_landing';
  Game.Battle.start('plains_field_rat');
  assert(!Game.Relics.forge('relic_moonless_veil').ok && !Game.Relics.wear(0, id).ok, 'not in battle');
  Game.state.battle = null;
  Game.state.arena = { hero: c, phase: 'lost' };
  assert(!Game.Relics.forge('relic_moonless_veil').ok && !Game.Relics.wear(0, id).ok, 'not during a run');
  assert(c.relicShards === 50, 'refusals spend nothing');
})();

console.log('=== icons ===');
Game.Data.relics.forEach(function (r) {
  assert(fs.existsSync(path.join(base, '..', 'assets', 'icons', r.id + '.png')), r.id + ' has an icon');
});

console.log('=== effects only inside a run ===');
(function () {
  var stats = {
    relic_victors_edge: [['damage', function (c) { return Game.Character.getDamage(c); }]],
    relic_star_of_the_sands: [['spell power', function (c) { return Game.Character.getSecondaryStat(c, 'spellPower'); }, 22]],
    relic_heart_of_the_colossus: [['max HP', function (c) { return c.hitPointsMax; }, 70]],
    relic_gatekeepers_plate: [['armor', function (c) { return Game.Character.getArmor(c); }, 40],
      ['magic armor', function (c) { return Game.Character.getMagicArmor(c); }, 20]],
    relic_moonless_veil: [['magic armor', function (c) { return Game.Character.getMagicArmor(c); }, 50]],
    relic_executioners_coin: [['crit', function (c) { return Game.Character.getSecondaryStat(c, 'critChance'); }]],
    relic_everburning_lamp: [['recovery', function (c) { return Game.Relics.relicBonus(c, 'arena_recovery'); }, 0.25]]
  };
  assert(Object.keys(stats).length === Game.Data.relics.length, 'every relic is covered');
  Object.keys(stats).forEach(function (id) {
    var c = hero();
    c.relics.owned[id] = 5;
    c.relics.slots[0] = id;
    Game.Character.recalcDerived(c);
    var before = stats[id].map(function (s) { return s[1](c); });
    Game.Arena.start(1, {});
    Game.state.battle.player = c;
    stats[id].forEach(function (s, i) {
      var inside = s[1](c);
      assert(inside > before[i] && (s[2] === undefined || Math.abs(inside - before[i] - s[2]) < 1e-9), id + ': ' + s[0] + ' ' + before[i] + ' -> ' + inside);
    });
    Game.Arena.onFlee();
    Game.state.battle = null;
    stats[id].forEach(function (s, i) { assert(Math.abs(s[1](c) - before[i]) < 1e-9, id + ': ' + s[0] + ' back to normal outside'); });
  });
  var c = hero();
  c.relics.owned.relic_everburning_lamp = 5;
  c.relics.slots[1] = 'relic_everburning_lamp';
  delete c.classes;
  Game.state.arena = { hero: c, phase: 'active' };
  assert(Game.Classes.classBonus(c, 'arena_recovery') === 0.25, 'counts without any class');
  Game.state.character = {};
  assert(Game.Relics.relicBonus(c, 'arena_recovery') === 0, 'another current hero: nothing');
})();

console.log('=== recovery with the Lamp ===');
(function () {
  var c = hero();
  c.relics.owned.relic_everburning_lamp = 5;
  c.relics.slots[0] = 'relic_everburning_lamp';
  c.fury = 0;
  assert(Game.Arena.recoveryFraction(c) === 0.5, 'the gate already shows it');
  Game.Arena.start(1, {});
  c.hitPoints = 10;
  Game.state.battle.monster.hp = 1;
  Game.Battle._rng = function () { return 0.5; };
  Game.Battle.attack();
  assert(Game.state.battle.arenaRecovery.hp === Math.round(0.5 * c.hitPointsMax) && c.hitPoints === 10 + Math.round(0.5 * c.hitPointsMax), 'the Lamp recovers 50%');
})();

console.log(failures ? failures + ' FAILURE(S)' : 'All Relic tests passed.');
process.exit(failures ? 1 : 0);
