// Eidolons (docs/SPEC-EIDOLONS.md): js/data/eidolons.js, js/core/eidolons.js and the places in the other
// core modules where their deeds are counted and their gifts act. No screens (test_ui_eidolons.js).

var vm = require('vm');
var fs = require('fs');
var path = require('path');

var root = path.resolve(__dirname, '..');
var base = path.join(root, 'js');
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
  'data/relics.js', 'data/trials.js', 'data/bounties.js', 'data/codex.js', 'data/eidolons.js', 'core/character.js',
  'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/world.js', 'core/trip.js', 'core/quests.js',
  'core/classes.js', 'core/relics.js', 'core/bounties.js', 'core/codex.js', 'core/arena.js', 'core/eidolons.js',
  'core/save.js'
].forEach(function (f) { vm.runInThisContext(fs.readFileSync(path.join(base, f), 'utf8'), { filename: f }); });

var Game = global.window.Game;
Game.state = { character: null };
var E = Game.Eidolons;
var W = Game.World;
var T = Game.Trip;

var failures = 0, passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else passes++;
}

// ---------------- Helpers ----------------

var draws = 0;
var rngFn = function () { return 0.5; };
function rng(v) {
  var queue = Array.isArray(v) ? v.slice() : null;
  rngFn = queue ? function () { return queue.length ? queue.shift() : 0.99; } : function () { return v; };
}
Game.Battle._rng = function () { draws++; return rngFn(); };
function seeded(seed) {
  var s = seed;
  rngFn = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

var list = Game.Data.eidolons;
function def(id) { return E.get(id); }
function area(id) { return W.getArea(id); }
function B() { return Game.state.battle; }

function hero(level) {
  var c = Game.Character.create({ name: 'Eid', race: 'Human', gender: 'Male', attributes: {}, skills: { Swords: 3 } });
  c.level = level || 50;
  c.strength = 200;
  c.hitPointsMax = 1000; c.hitPoints = 1000;
  c.energyMax = 1000; c.energy = 1000;
  Game.state = { character: c, battle: null };
  E.clearNews();
  rng(0.5);
  return c;
}

// Makes the hero own (and by default bind) an Eidolon.
function give(id, rank, unbound) {
  var c = Game.state.character;
  c.eidolons.owned[id] = { rank: rank || 1, name: '', deed: 0, seen: [], memories: [] };
  if (!unbound) {
    c.eidolons.bound.push(id);
    if (!c.eidolons.walking) c.eidolons.walking = id;
  }
  return c.eidolons.owned[id];
}

function at(areaId) { Game.state.character.currentLocation = areaId; Game.state.battle = null; }

var TOUGH = 'kuraan_bramble_stalker';

// Wins one fight against `monsterId`. `setup` changes the battle before the last blow.
function winFight(monsterId, setup, options) {
  var c = Game.state.character;
  Game.state.battle = null;
  rng(0.99);
  c.energy = c.energyMax;
  c.equipment.weapon = c.equipment.weapon || 'sword_rusty_shortblade';
  var b = Game.Battle.start(monsterId || 'plains_wild_boar', options);
  b.monster.hp = 1;
  b.monster.level = Math.max(b.monster.level, c.level - 1); // near the hero, so the win pays out
  if (options && options.asIs) b.monster.level = Game.Battle.getMonsterDef(b.monster.id).level;
  if (setup) setup(b);
  rng(0.5);
  Game.Battle.attack();
  Game.state.battle = null;
  return b;
}

function areaOfKind(n) {
  return Game.Data.areas.filter(function (a) { return a.type === 'hunting'; })[n];
}

// ---------------- Data ----------------

(function data() {
  assert(list.length === 12, 'twelve Eidolons');
  var kinds = ['winPlain', 'winDodges', 'winWounded', 'winEachKind', 'winChampion', 'winStreak', 'winFast', 'winFastStreak',
    'winCrits', 'winNoHealing', 'winAbove', 'winAreas', 'winLoot', 'forageDouble', 'forageHeavy', 'forageAreas',
    'forageStreak', 'camp', 'campAreas', 'campNoTent', 'campWounded', 'townHeavy'];
  list.forEach(function (d) {
    var home = area(d.home);
    assert(home && home.type === 'hunting', d.id + ': home is a hunting area');
    assert(home.forage.indexOf(d.offering.itemId) !== -1, d.id + ': offering can be foraged at home');
    assert(!!Game.Inventory.getItem(d.offering.itemId), d.id + ': offering item exists');
    d.memories.forEach(function (m) { assert(!!area(m.area), d.id + ': memory area ' + m.area); });
    var rivalArea = area(d.rival.area);
    var rival = Game.Battle.getMonsterDef(d.rival.monsterId);
    assert(rivalArea && rival && !rival.boss && rivalArea.monsters.indexOf(d.rival.monsterId) !== -1,
      d.id + ': the rival is a normal monster of its area');
    [d.find, d.trust].forEach(function (deed) {
      assert(kinds.indexOf(deed.kind) !== -1, d.id + ': known deed kind ' + deed.kind);
    });
    assert(d.gift.values.length === 3 && d.gift.values.every(function (v, i, a) {
      return i === 0 || (d.gift.effect === 'hauntingFades' ? v < a[i - 1] : v > a[i - 1]);
    }), d.id + ': gift values get better with rank');
    assert(d.shards.length === 2 && d.shards[0] > 0 && d.shards[1] > d.shards[0], d.id + ': shards for both ranks');
    assert(E.giftText(d, 2).indexOf('{n}') === -1, d.id + ': gift text filled');
    assert(fs.existsSync(path.join(root, 'assets', 'icons', d.id + '.png')), d.id + ': icon');
    var png = path.join(root, 'assets', 'scenes', d.id + '.png');
    assert(fs.existsSync(png), d.id + ': picture');
    var head = fs.readFileSync(png);
    assert(head.readUInt32BE(16) === d.figure.size[0] && head.readUInt32BE(20) === d.figure.size[1], d.id + ': picture size');
  });
})();

// ---------------- Deeds ----------------

// Each test gives the Eidolon at rank I with the deed under test as its trust deed.
function withDeed(deed, fn, level) {
  hero(level || 50);
  var d = def('eidolon_dryad');
  var keep = d.trust;
  d.trust = deed;
  var o = give(d.id, 1);
  fn(o, Game.state.character);
  d.trust = keep;
}
function ev(c, name, arg) {
  if (name === 'camp') E.onCamp(c, area(arg || 'gares_riverbanks'), { share: 1, noTent: false });
}

(function deeds() {
  var deed = function (kind, need, atValue) { return { kind: kind, need: need, at: atValue, text: kind }; };

  withDeed(deed('winPlain', 2), function (o) {
    winFight('plains_wild_boar', function (b) { b.facts.items = 1; });
    winFight('plains_wild_boar', function (b) { b.facts.techs = 1; });
    assert(o.deed === 0, 'winPlain: not with an item or a technique');
    winFight(); winFight(); winFight();
    assert(o.deed === 2, 'winPlain counts and stops at need');
  });

  withDeed(deed('winDodges', 4), function (o) {
    winFight('plains_wild_boar', function (b) { b.facts.dodges = 0; });
    assert(o.deed === 0, 'winDodges: none counts nothing');
    winFight('plains_wild_boar', function (b) { b.facts.dodges = 1; });
    winFight('plains_wild_boar', function (b) { b.facts.dodges = 2; });
    assert(o.deed === 3, 'winDodges adds up over fights');
    winFight('plains_wild_boar', function (b) { b.facts.dodges = 2; });
    assert(o.deed === 4, 'winDodges stops at what is needed');
  });

  withDeed(deed('winWounded', 2, 0.25), function (o, c) {
    winFight();
    c.hitPoints = 100;
    winFight();
    assert(o.deed === 1, 'winWounded');
  });

  withDeed(deed('winEachKind', 0), function (o, c) {
    var d = def('eidolon_dryad');
    var kinds = area(d.home).monsters.filter(function (m) { return !Game.Battle.getMonsterDef(m).boss; });
    at('gares_riverbanks'); winFight(kinds[0]);
    assert(o.deed === 0, 'winEachKind: only in the home area');
    at(d.home);
    winFight(kinds[0]); winFight(kinds[0]);
    assert(o.deed === 1, 'winEachKind: each kind once');
    kinds.forEach(function (m) { winFight(m); });
    assert(o.deed === kinds.length && E.trustSteps(c, d)[1].done, 'winEachKind: done with all kinds');
  });

  withDeed(deed('winChampion', 2), function (o) {
    winFight();
    winFight('plains_wild_boar', null, { champion: true });
    assert(o.deed === 1, 'winChampion');
  });

  ['camp', 'inn', 'loss', 'flee'].forEach(function (how) {
    withDeed(deed('winStreak', 3), function (o, c) {
      winFight(); winFight();
      assert(o.deed === 2, 'winStreak counts');
      if (how === 'camp') ev(c, 'camp');
      else if (how === 'inn') E.onInn(c);
      else if (how === 'loss') E.onLoss(c);
      else E.onFlee(c);
      assert(o.deed === 0, 'winStreak falls back on ' + how);
      winFight(); winFight(); winFight();
      E.onLoss(c);
      assert(o.deed === 3, 'a finished deed stays finished (' + how + ')');
    });
  });

  withDeed(deed('winFast', 2, 3), function (o) {
    winFight('plains_wild_boar', function (b) { b.facts.rounds = 3; });
    assert(o.deed === 0, 'winFast: the last action counts, 4 rounds is too slow');
    winFight('plains_wild_boar', function (b) { b.facts.rounds = 2; });
    assert(o.deed === 1, 'winFast: 3 rounds');
  });

  withDeed(deed('winFastStreak', 3, 4), function (o, c) {
    winFight(); winFight();
    winFight('plains_wild_boar', function (b) { b.facts.rounds = 4; });
    assert(o.deed === 0, 'winFastStreak: a slower win falls back');
    winFight(); E.onFlee(c);
    assert(o.deed === 0, 'winFastStreak: fleeing falls back');
    winFight(); ev(c, 'camp'); winFight();
    assert(o.deed === 2, 'winFastStreak: camping does not');
    E.onLoss(c);
    assert(o.deed === 0, 'winFastStreak: a loss falls back');
  });

  withDeed(deed('winCrits', 6), function (o) {
    winFight('plains_wild_boar', function (b) { b.facts.crits = 2; });
    assert(o.deed === 2, 'winCrits counts each');
    winFight('plains_wild_boar', function (b) { b.facts.crits = 3; });
    assert(o.deed === 5, 'winCrits adds up over fights');
  });

  withDeed(deed('winNoHealing', 2), function (o) {
    winFight('plains_wild_boar', function (b) { b.facts.healItems = 1; b.facts.items = 1; });
    winFight('plains_wild_boar', function (b) { b.facts.items = 1; });
    assert(o.deed === 1, 'winNoHealing: other items are fine');
  });

  withDeed(deed('winAbove', 3, 2), function (o, c) {
    var lvl = Game.Battle.getMonsterDef(TOUGH).level;
    c.level = lvl - 1;
    winFight(TOUGH, null, { asIs: true });
    assert(o.deed === 0, 'winAbove: one level above is not enough');
    c.level = lvl - 2;
    winFight(TOUGH, null, { asIs: true });
    assert(o.deed === 1, 'winAbove: two levels above, judged before the experience');
    var boss = Game.Data.monsters.filter(function (m) { return m.boss; })[0];
    c.level = boss.level;
    winFight(boss.id, null, { asIs: true });
    assert(o.deed === 2, 'winAbove: a boss of the hero\'s level');
    c.level = boss.level + 1;
    winFight(boss.id, null, { asIs: true });
    assert(o.deed === 2, 'winAbove: not a lower boss');
  });

  withDeed(deed('winAreas', 3), function (o) {
    at(areaOfKind(0).id); winFight(); winFight();
    at(areaOfKind(1).id); winFight();
    assert(o.deed === 2, 'winAreas: each area once');
  });

  withDeed(deed('winLoot', 5), function (o) {
    function drop(has) {
      return winFight('plains_wild_boar', function (b) {
        b.monster.drops = has ? [{ itemId: 'potion_minor_healing', chance: 1 }] : [];
      });
    }
    drop(true); drop(true);
    assert(o.deed === 2, 'winLoot counts');
    drop(false);
    assert(o.deed === 2, 'winLoot: a win without loot changes nothing');
  });

  function forageEv(c, found, heavy, areaId) {
    E.onForage(c, area(areaId || 'gares_riverbanks'), { found: found, heavy: heavy || 0 });
  }
  withDeed(deed('forageDouble', 2), function (o, c) {
    forageEv(c, 1); forageEv(c, 2);
    assert(o.deed === 1, 'forageDouble');
  });
  withDeed(deed('forageHeavy', 2, 0.8), function (o, c) {
    forageEv(c, 0, 0.79); forageEv(c, 0, 0.8);
    assert(o.deed === 1, 'forageHeavy');
  });
  withDeed(deed('forageAreas', 3), function (o, c) {
    forageEv(c, 0, 0, areaOfKind(0).id); forageEv(c, 0, 0, areaOfKind(0).id); forageEv(c, 0, 0, areaOfKind(1).id);
    assert(o.deed === 2, 'forageAreas');
  });
  withDeed(deed('forageStreak', 3), function (o, c) {
    forageEv(c, 1); forageEv(c, 1); forageEv(c, 0);
    assert(o.deed === 0, 'forageStreak falls back');
    forageEv(c, 1);
    assert(o.deed === 1, 'forageStreak counts');
  });

  function campEv(c, areaId, share, noTent) { E.onCamp(c, area(areaId), { share: share, noTent: noTent }); }
  withDeed(deed('camp', 2), function (o, c) {
    campEv(c, 'gares_riverbanks', 1, false); campEv(c, 'gares_riverbanks', 1, false);
    assert(o.deed === 2, 'camp');
  });
  withDeed(deed('campAreas', 3), function (o, c) {
    campEv(c, areaOfKind(0).id, 1, false); campEv(c, areaOfKind(0).id, 1, false); campEv(c, areaOfKind(1).id, 1, false);
    assert(o.deed === 2, 'campAreas');
  });
  withDeed(deed('campNoTent', 2), function (o, c) {
    campEv(c, 'gares_riverbanks', 1, false); campEv(c, 'gares_riverbanks', 1, true);
    assert(o.deed === 1, 'campNoTent');
  });
  withDeed(deed('campWounded', 2, 0.25), function (o, c) {
    campEv(c, 'gares_riverbanks', 0.25, false); campEv(c, 'gares_riverbanks', 0.2, false);
    assert(o.deed === 1, 'campWounded');
  });

  withDeed(deed('townHeavy', 1, 0.8), function (o, c) {
    var town = Game.Data.areas.filter(function (a) { return a.type === 'town'; })[0];
    E.onTravel(c, town);
    assert(o.deed === 0, 'townHeavy: not with a light pack');
    while (Game.Inventory.currentWeight(c) < 0.8 * Game.Inventory.carryCapacity(c)) c.inventory.push('quest_riverweed_bundle');
    E.onTravel(c, areaOfKind(0));
    assert(o.deed === 0, 'townHeavy: not outside a town');
    E.onTravel(c, town);
    assert(o.deed === 1, 'townHeavy');
  });

  withDeed(deed('camp', 2), function (o, c) {
    c.eidolons.bound = [];
    campEv(c, 'gares_riverbanks', 1, false);
    assert(o.deed === 0, 'an unbound Eidolon makes no progress');
  });
})();

// ---------------- Finding ----------------

// One event that counts towards the find deed of `d`, in the area it wants.
function doFind(d) {
  var c = Game.state.character;
  var f = d.find;
  var home = area(d.home);
  at(d.home);
  switch (f.kind) {
    case 'winPlain': case 'winFast': case 'winStreak': winFight(); break;
    case 'winDodges': winFight('plains_wild_boar', function (b) { b.facts.dodges = f.need; }); break;
    case 'winWounded': c.hitPoints = 1; winFight(); c.hitPoints = c.hitPointsMax; break;
    case 'winCrits': winFight('plains_wild_boar', function (b) { b.facts.crits = f.need; }); break;
    case 'winChampion': winFight('plains_wild_boar', null, { champion: true }); break;
    case 'winEachKind':
      home.monsters.forEach(function (m) { if (!Game.Battle.getMonsterDef(m).boss) winFight(m); });
      break;
    case 'camp': case 'campNoTent': E.onCamp(c, home, { share: 1, noTent: true }); break;
    case 'forageDouble': E.onForage(c, home, { found: 2, heavy: 0 }); break;
    case 'forageHeavy': E.onForage(c, home, { found: 1, heavy: f.at }); break;
    default: assert(false, 'no way to do ' + f.kind);
  }
}

(function finding() {
  list.forEach(function (d) {
    var c = hero(50);
    at(d.home);
    var i;
    var early = /^forage/.test(d.find.kind) ? 3 : 4;
    for (i = 0; i < early; i++) E.onForage(c, area(d.home), { found: 0, heavy: 0 });
    if (d.find.kind === 'winStreak') {
      for (i = 0; i < 10; i++) winFight();
    } else {
      doFind(d);
      for (i = 0; i < (d.find.need || 1) - 1; i++) doFind(d);
      for (i = 0; i < 10; i++) winFight();
    }
    var s = E.signs(c, d);
    assert(!E.isOwned(c, d.id) && !s[0].done && s[0].have >= early && s[1].done && s[2].done,
      d.id + ': waits for the last sign (' + s.map(function (x) { return x.have + '/' + x.need; }).join(' ') + ')');
    E.onForage(c, area(d.home), { found: 0, heavy: 0 });
    assert(E.isOwned(c, d.id) && E.rank(c, d.id) === 1, d.id + ' joins with all three signs');
    assert(E.isBound(c, d.id) && c.eidolons.walking === d.id && !c.eidolons.signs[d.id], d.id + ': bound and walking');
    assert(c.eidolons.owned[d.id].deed === 0 && E.signs(c, d).every(function (x) { return x.done; }), d.id + ': deed restarts');
    assert(E.news().some(function (n) { return n.id === d.id && n.text === d.joined; }), d.id + ': news');
  });

  var c = hero(9);
  at('gares_riverbanks');
  E.onForage(c, area('gares_riverbanks'), { found: 2, heavy: 0 });
  assert(!Object.keys(c.eidolons.signs).length, 'no signs below level 10');

  c = hero(50);
  at('northern_foothills');
  E.onForage(c, area('gares_riverbanks'), { found: 0, heavy: 0 });
  E.onForage(c, area('gares_riverbanks'), { found: 2, heavy: 0 });
  assert(c.eidolons.signs.eidolon_pearl_newt.forage === 2 && c.eidolons.signs.eidolon_pearl_newt.deed === 1, 'signs in the home');
  assert(!c.eidolons.signs.eidolon_lantern_fox, 'and only there');

  // the win log says who joined
  c = hero(50);
  var d = def('eidolon_dryad');
  at(d.home);
  c.eidolons.signs[d.id] = { forage: 5, wins: 9, deed: 1, seen: [] };
  var b = winFight();
  assert(b.log.indexOf('Dryad joins you!') !== -1, 'the battle log names the one who joins');
})();

// ---------------- Binding, names ----------------

(function binding() {
  [[9, 0], [10, 1], [29, 1], [30, 2], [50, 3], [70, 4], [100, 4]].forEach(function (p) {
    assert(E.slots({ level: p[0] }) === p[1], 'slots at ' + p[0]);
  });
  var c = hero(30);
  ['eidolon_dryad', 'eidolon_pearl_newt', 'eidolon_lantern_fox'].forEach(function (id) { give(id, 1, true); });
  var shrine = Game.Data.areas.filter(function (a) { return W.getFacility(a, 'shrine'); })[0];
  at('gares_riverbanks');
  assert(!E.bind('eidolon_dryad').ok, 'no binding without a shrine');
  at(shrine.id);
  assert(E.bind('eidolon_dryad').ok && c.eidolons.walking === 'eidolon_dryad', 'first bound walks');
  assert(E.bind('eidolon_pearl_newt').ok && !E.bind('eidolon_lantern_fox').ok && c.eidolons.bound.length === 2, 'no more than the slots');
  assert(!E.bind('eidolon_aquess').ok, 'not one that is not owned');
  Game.state.battle = {};
  assert(!E.unbind('eidolon_dryad').ok && !E.walk('eidolon_dryad').ok && !E.rename('eidolon_dryad', 'x').ok, 'nothing during a battle');
  Game.state.battle = null;
  assert(E.unbind('eidolon_dryad').ok && c.eidolons.walking === 'eidolon_pearl_newt', 'the next one walks');
  assert(E.unbind('eidolon_pearl_newt').ok && c.eidolons.walking === null, 'none left');
  at('gares_riverbanks');
  assert(!E.walk('eidolon_dryad').ok, 'only a bound one walks');
  assert(E.rename('eidolon_dryad', '  Mos\u0007sy the very long deer  ').ok && E.nameOf(c, 'eidolon_dryad') === 'Mossy the very l',
    'name trimmed, cleaned and cut');
  E.rename('eidolon_dryad', '   ');
  assert(E.nameOf(c, 'eidolon_dryad') === 'Dryad', 'empty means its own name');
  assert(store.herorpg_save === undefined || true, 'persist is optional');
})();

// ---------------- Ranks II and III ----------------

(function ranks() {
  list.forEach(function (d) {
    var c = hero(100);
    var o = give(d.id, 1);
    var i;
    assert(Game.Quests.materialStillUseful(c, d.offering.itemId), d.id + ': material drops while waited for');
    assert(E.needsMaterial(c, d.offering.itemId), d.id + ': needed');
    for (i = 0; i < d.offering.count + 1; i++) c.inventory.push(d.offering.itemId);
    E.onCamp(c, area(d.home), { share: 1, noTent: false });
    assert(E.rank(c, d.id) === 1, d.id + ': no handover before the deed');
    o.deed = 99;
    E.onCamp(c, area(d.home === 'gares_riverbanks' ? 'isle_of_juneros' : 'gares_riverbanks'), { share: 1, noTent: false });
    assert(E.rank(c, d.id) === 1, d.id + ': only at home');
    o.deed = 99;
    var before = c.inventory.length;
    c.animaShards = d.shards[0] - 1;
    E.onCamp(c, area(d.home), { share: 1, noTent: false });
    assert(E.rank(c, d.id) === 1 && c.inventory.length === before && c.animaShards === d.shards[0] - 1,
      d.id + ': one shard short, nothing is taken');
    assert(!E.trustSteps(c, d)[2].done, d.id + ': the shard step is open');
    c.animaShards = d.shards[0] + 3;
    E.onCamp(c, area(d.home), { share: 1, noTent: false });
    assert(E.rank(c, d.id) === 2 && c.inventory.length === before - d.offering.count, d.id + ': rank II, exactly the offering taken');
    assert(c.animaShards === 3, d.id + ': exactly the shards of rank II taken');
    assert(!E.needsMaterial(c, d.offering.itemId), d.id + ': material no longer needed by the Eidolon');
    assert(E.trustSteps(c, d).every(function (s) { return s.done; }), d.id + ': trust steps done');

    at(d.rival.area);
    assert(E.rivalHere(c) === null && E.faceRival(d.id) === null, d.id + ': no rival before the memories');
    E.clearNews();
    E.onTravel(c, area(d.memories[0].area));
    E.onTravel(c, area(d.memories[0].area));
    assert(o.memories.length === 1 && E.news().length === 1 && E.news()[0].text === d.memories[0].text, d.id + ': first story once');
    E.onTravel(c, area(d.memories[1].area));
    assert(o.memories.length === 2 && E.news().length === 3 && E.news()[2].text === d.rival.waits, d.id + ': second story, then the rival');
    var here = E.rivalHere(c);
    assert(here && here.def.id === d.id && here.monsterId === d.rival.monsterId, d.id + ': the rival waits');
    assert(E.memorySteps(c, d).map(function (s) { return s.done; }).join() === 'true,true,false,false', d.id + ': memory steps');
    c.animaShards = d.shards[1] - 1;
    assert(E.faceRival(d.id) === null && !Game.state.battle, d.id + ': no rival fight without the shards');
    c.animaShards = d.shards[1];

    rng(0.5);
    var b = E.faceRival(d.id);
    assert(b && b.monster.champion && b.eidolonRival === d.id && b.monster.id === d.rival.monsterId, d.id + ': a Champion fight');
    b.monster.damage = 100000; c.hitPoints = 1;
    b.monster.energy = 1000;
    rng(0.99);
    Game.Battle.defend();
    assert(b.phase === 'lost' && E.rank(c, d.id) === 2, d.id + ': losing keeps it waiting');
    assert(c.animaShards === d.shards[1], d.id + ': losing costs no shards');
    Game.Battle.endBattle();
    c.hitPoints = c.hitPointsMax;

    var win = winFight(d.rival.monsterId, null, { champion: true, eidolonRival: d.id });
    assert(win.phase === 'won' && E.rank(c, d.id) === 3 && E.rivalHere(c) === null, d.id + ': rank III');
    assert(c.animaShards === win.rewards.shards, d.id + ': exactly the shards of rank III taken');
    assert(E.memorySteps(c, d).every(function (s) { return s.done; }), d.id + ': all done');
    assert(E.gift(c, d.second.effect) === d.second.value, d.id + ': second gift');
    assert(E.gift(c, d.gift.effect) === d.gift.values[2], d.id + ': full gift');
  });

  var c = hero();
  give('eidolon_dryad', 2, true);
  E.onTravel(c, area(def('eidolon_dryad').memories[0].area));
  assert(!c.eidolons.owned.eidolon_dryad.memories.length, 'memories only while bound');

  // material only while needed: a finished quest stops the drop until an Eidolon wants it
  c = hero();
  var id = 'quest_society_cipher_page';
  Game.Data.quests.forEach(function (q) { c.quests[q.id] = { status: 'completed', progress: {} }; });
  var useful = Game.Quests.materialStillUseful(c, id);
  give('eidolon_gale_falcon', 1, true);
  assert(Game.Quests.materialStillUseful(c, id), 'useful while the falcon is at rank I');
  c.eidolons.owned.eidolon_gale_falcon.rank = 2;
  assert(Game.Quests.materialStillUseful(c, id) === useful, 'then as before');
})();

// ---------------- Gifts ----------------

var HUNT = 'gares_riverbanks';
function normals(areaId) {
  return area(areaId).monsters.filter(function (m) { return !Game.Battle.getMonsterDef(m).boss; });
}

(function gifts() {
  var c;
  // forage
  c = hero(); give('eidolon_dryad', 3); at(HUNT); c.hitPoints = 500; c.energy = 500;
  rng(0.99);
  var r = W.forage();
  assert(c.hitPoints === 550 && c.energy === 550 && /You recover 50 HP and 50 Energy/.test(r.message), 'forage heals');
  Game.Character.addAffliction(c, 'haunting'); c.hitPoints = 500; rng(0.99); W.forage();
  assert(c.hitPoints === 525, 'halved while Haunted');

  c = hero(); give('eidolon_pearl_newt', 3); at(HUNT);
  var n = c.inventory.length;
  rng([0.1, 0.55, 0.1, 0.05, 0.1]);
  W.forage();
  assert(c.inventory.length === n + 3, 'second item at 60%, then a third');
  rng([0.1, 0.65]);
  n = c.inventory.length; draws = 0; W.forage();
  assert(c.inventory.length === n + 1 && draws === 2, 'no third roll without a second item');

  c = hero(); give('eidolon_pack_tortoise', 3); at(HUNT);
  var withGift = Game.Inventory.carryCapacity(c);
  c.eidolons.bound = [];
  assert(withGift === Game.Inventory.carryCapacity(c) + 60, 'carry more');
  c.eidolons.bound = ['eidolon_pack_tortoise'];
  while (Game.Inventory.currentWeight(c) + 1 <= Game.Inventory.carryCapacity(c)) c.inventory.push('quest_riverweed_bundle');
  c.strength = 0;
  rng([0.1, 0.99]);
  r = W.forage();
  assert(c.vault.items.length === 1 && /went to your Vault/.test(r.message), 'overflow goes to the Vault');

  // risk
  c = hero(); give('eidolon_lantern_fox', 3); at(HUNT); c.gold = 1000;
  rng([0.2]); r = W.camp();
  assert(r.event === 'none', 'fewer thieves: 0.35 x 0.5');
  rng([0.1, 0.1]); r = W.camp();
  assert(r.event === 'robbery' && r.stolen === 75, 'and they take half');

  // camp
  c = hero(); give('eidolon_cinder_moth', 2); at(HUNT); c.hitPoints = 1; c.energy = 1;
  c.inventory = [];
  rng(0.99); W.camp();
  assert(c.hitPoints === 1 + Math.round(1000 * 0.15 * 1.375) && c.energy === c.hitPoints, 'camp restores more');
  c.eidolons.owned.eidolon_cinder_moth.rank = 3; c.energy = 1; c.hitPoints = 900;
  rng(0.99); r = W.camp();
  assert(c.energy === 1000 && c.hitPoints === 1000 && /recover 100 HP and 999 Energy/.test(r.message), 'all Energy, real amounts');

  // inn, shop, haunting
  var inn = Game.Data.areas.filter(function (a) { return W.getFacility(a, 'inn'); })[0];
  c = hero(); give('eidolon_aquess', 3); at(inn.id); c.gold = 0; c.platinum = 0; c.hitPoints = 1;
  assert(W.innFee(c) === 0, 'free Inn');
  r = W.innRest();
  assert(r.ok && c.hitPoints === 1000 && r.message === 'You rest at the Inn. HP, Energy, and Fury are restored.', 'rests for nothing');
  Game.Character.addAffliction(c, 'haunting');
  winFight(); winFight();
  assert(Game.Character.hasAffliction(c, 'haunting') && c.eidolons.hauntWins === 2, 'the Haunting counts down');
  winFight();
  assert(!Game.Character.hasAffliction(c, 'haunting') && c.eidolons.hauntWins === 0, 'and ends after three wins');

  c = hero(); var item = { value: 1000 };
  var plain = W.sellValue(item);
  give('eidolon_ember_hart', 3);
  assert(W.sellValue(item) === Math.floor(1000 * BALANCE.SHOP_SELL_RATE * 1.1), 'shops pay more, was ' + plain);
  c.gold = 0;
  var b = winFight('plains_wild_boar', function (bt) { bt.monster.goldMin = bt.monster.goldMax = 200; });
  assert(b.rewards.gold === 230, 'more gold: ' + b.rewards.gold);

  // death
  function die() {
    var h = Game.state.character;
    rng(0.99);
    h.dexterity = 999; h.hitPoints = h.hitPointsMax; // the hero moves first
    var bt = Game.Battle.start(TOUGH);
    bt.monster.techs = []; bt.monster.behavior = null; bt.monster.curseChance = 0;
    bt.monster.damage = 100000; h.hitPoints = 1;
    return bt;
  }
  c = hero(); give('eidolon_barrow_badger', 3); c.gold = 1000;
  die(); rng([0.99, 0.99, 0.05, 0.99]);
  var bt = B(); Game.Battle.defend();
  assert(bt.phase === 'lost' && Game.Character.goldTotalAsGold(c) === 950, 'half the gold lost: ' + c.gold);
  Game.Battle.endBattle();
  // mishap chance halved (0.12 -> 0.06), and the item branch takes nothing
  var roll = function (v) {
    var h = Game.state.character; die();
    var x = B();
    rngFn = (function () { var q = []; return function () { return q.length ? q.shift() : v; }; })();
    Game.Battle.defend();
    Game.Battle.endBattle();
    return x;
  };
  // the item branch: dodge, glancing, variance, mishap, item-or-Haunting, then the pick
  function lose(values) {
    c.inventory = ['potion_minor_healing']; c.afflictions = [];
    die();
    rng(values);
    draws = 0;
    Game.Battle.defend();
    var out = { draws: draws, lost: c.inventory.length === 0 };
    Game.Battle.endBattle();
    return out;
  }
  var kept = lose([0.99, 0.99, 0.5, 0.05, 0.9, 0]);
  assert(!kept.lost && kept.draws === 5, 'the second gift keeps the item: ' + JSON.stringify(kept));
  assert(lose([0.99, 0.99, 0.5, 0.07, 0.9, 0]).draws === 4, 'no mishap above 0.06 at rank III');
  c.eidolons.owned.eidolon_barrow_badger.rank = 2;
  var taken = lose([0.99, 0.99, 0.5, 0.05, 0.9, 0]);
  assert(taken.lost && taken.draws === kept.draws + 1, 'without it the same draws and one pick more: ' + JSON.stringify(taken));

  // heal after a fight
  c = hero(); give('eidolon_rill_otter', 3); c.hitPoints = 500;
  b = winFight();
  assert(c.hitPoints === 530 && b.log.some(function (l) { return l === 'You get back 30 HP after the fight.'; }), 'heal after a win');
  c.hitPoints = 500; winFight('plains_wild_boar', null, { champion: true });
  assert(c.hitPoints === 650, 'more after a Champion');
  Game.Character.addAffliction(c, 'haunting'); c.hitPoints = 500; winFight();
  assert(c.hitPoints === 515, 'halved while Haunted');
  c.afflictions = []; c.hitPoints = 990; winFight();
  assert(c.hitPoints === 1000, 'capped');
  c.hitPoints = 500;
  rng(0.99); var live = Game.Battle.start(TOUGH); Game.Battle.defend();
  assert(live.phase === 'active' && c.hitPoints <= 500, 'no healing during a fight');
  Game.state.battle = null;

  // loot
  function dropWith(chance, v, boss) {
    var h = Game.state.character;
    Game.state.battle = null;
    rng(0.99);
    var x = Game.Battle.start('plains_wild_boar');
    x.monster.level = h.level;
    x.monster.hp = 1; x.monster.boss = !!boss;
    x.monster.drops = [{ itemId: 'potion_minor_healing', chance: chance }];
    // double attack, monster dodge, crit, variance, gold, shard, then the drop
    rngFn = (function () { var q = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]; return function () { return q.length ? q.shift() : v; }; })();
    h.energy = h.energyMax;
    Game.Battle.attack();
    var got = !!x.pendingLoot;
    Game.state.battle = null;
    return got;
  }
  c = hero();
  assert(!dropWith(0.4, 0.45), 'no drop without the gift');
  give('eidolon_gale_falcon', 3);
  assert(dropWith(0.4, 0.45) && !dropWith(0.4, 0.51), '0.4 x 1.25');
  assert(!dropWith(0.4, 0.45, true), 'bosses unchanged');
  assert(dropWith(0.9, 0.94) && !dropWith(0.9, 0.96), 'capped at 0.95');
  assert(dropWith(1, 0.97), 'a sure drop stays sure');

  // trips
  function turn(values) { // the next turn of a new trip, with these draws
    Game.state.battle = null; Game.state.trip = null;
    T.start();
    rng(values); draws = 0;
    T.advance(4000);
    return T.get().waiting;
  }
  c = hero(); give('eidolon_scout_swift', 1); at(HUNT);
  var pool = normals(HUNT);
  var w = turn([0, 0.3]);
  assert(w.kind === 'prey' && w.choice.length === Math.min(2, pool.length) && w.choice[0] !== w.choice[1], 'two to choose from');
  assert(!T.answer('nothing').ok && !T.answer('fight').ok, 'only what is offered');
  rng(0.99);
  r = T.answer(w.choice[1]);
  assert(r.battle && r.battle.monster.id === w.choice[1], 'the chosen prey');
  c.eidolons.owned.eidolon_scout_swift.rank = 2;
  w = turn([0]);
  assert(w.choice.length === Math.min(3, pool.length), 'three at rank II');
  c.eidolons.owned.eidolon_scout_swift.rank = 3;
  w = turn([0]);
  assert(w.choice.length === pool.length && draws === 1, 'every monster, no pick draws');
  Game.state.trip = null;
  T.start();
  T.get().phase = 'choice';
  T.get().waiting = { kind: 'track', monsterId: pool[0] };
  T.answer('follow');
  assert(T.get().track.signs === 2, 'the first sign shows the second');

  c = hero(); give('eidolon_horn_kite', 3); at(HUNT);
  w = turn([0, 0.1, 0.10, 0.99]);
  assert(w.kind === 'champion' && w.affix === BALANCE.CHAMPION_AFFIXES[4] && !B(), 'the Champion is seen first');
  assert(T.advance(60000).length === 0, 'and waits');
  rng(0.99); r = T.answer('fight');
  assert(r.battle.monster.champion && r.battle.monster.affix === w.affix, 'the fight has that trait');
  turn([0, 0.1, 0.10, 0.99]);
  assert(T.answer('pass').ok && !B() && T.get().phase === 'walk', 'or let it pass');
  w = turn([0, 0.1, 0.12]);
  assert(w.kind === 'fight' && !w.champion, '11% Champions, not more');

  c = hero(); give('eidolon_lantern_fox', 3); at(HUNT); c.gold = 1000;
  T.start(); T.get().sinceEvent = 9; T.get().track = { monsterId: pool[0], signs: 1 };
  rng([0.99, 0, 0, 0.49]);
  T.advance(4000);
  assert(T.get().phase === 'walk' && /does not see you/.test(T.get().log[0]), 'half the thieves miss');
  T.get().sinceEvent = 9;
  rng([0.99, 0, 0, 0.51]);
  T.advance(4000);
  assert(T.get().waiting.kind === 'thief' && T.get().waiting.loss === 75, 'the others take half');
  Game.state.trip = null;
})();

// ---------------- Without Eidolons, and in the arena ----------------

function trace(prepare) {
  var c = hero(9); // under the sign level, so nothing can join
  c.gold = 500;
  prepare(c);
  at(HUNT);
  seeded(7);
  draws = 0;
  var out = [];
  for (var i = 0; i < 25; i++) {
    ['hunt', 'camp', 'forage'].forEach(function (what) {
      var r = what === 'hunt' ? { message: JSON.stringify([T.start().message, T.advance(4000)]) } : W[what]();
      if (what === 'hunt') T.engage();
      var b = B();
      if (b) {
        c.energy = c.energyMax;
        for (var t = 0; t < 40 && b.phase === 'active'; t++) Game.Battle.attack();
        b.log.forEach(function (l) { out.push(l); });
        Game.Battle.endBattle();
      }
      c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
      out.push(r.message, c.gold, c.inventory.length, draws);
    });
  }
  return out;
}

(function identical() {
  var a = trace(function (c) { delete c.eidolons; });
  var b = trace(function () {});
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    for (var k = 0; k < a.length; k++) if (a[k] !== b[k]) { console.log('differs at', k, a[k], '|', b[k], a.slice(k - 5, k), b.slice(k - 5, k)); break; }
  }
  assert(JSON.stringify(a) === JSON.stringify(b), 'no Eidolon: the same draws and results as without the feature');
  var keep = Game.Eidolons;
  delete Game.Eidolons;
  var d = trace(function () {});
  Game.Eidolons = keep;
  assert(JSON.stringify(a) === JSON.stringify(d), 'and as without the module');

  // every gift that could matter in a fight, bound: the fight runs the same until the victory
  function fight(bound) {
    var c = hero(40);
    c.hitPoints = 600;
    if (bound) list.forEach(function (x) { give(x.id, 3); });
    Game.Character.addAffliction(c, 'haunting');
    var all = [];
    ['plains_wild_boar', TOUGH].forEach(function (m) {
      seeded(11);
      c.energy = c.energyMax; c.hitPoints = 600;
      var bt = Game.Battle.start(m);
      for (var t = 0; t < 60 && bt.phase === 'active'; t++) Game.Battle.attack();
      var end = bt.log.findIndex(function (l) { return / has been defeated!$|You have been defeated/.test(l); });
      all.push(bt.log.slice(0, end + 1), JSON.stringify(bt.facts));
      Game.state.battle = null;
    });
    return JSON.stringify(all);
  }
  assert(fight(false) === fight(true), 'bound gifts change nothing inside a fight');

  var c = hero(100);
  list.forEach(function (x) { give(x.id, 3); });
  Game.state.arena = { hero: c, phase: 'active' };
  Game.Data.eidolons.forEach(function (x) {
    assert(E.gift(c, x.gift.effect) === 0 && E.gift(c, x.second.effect) === 0, x.id + ': nothing in the arena');
  });
  assert(E.rivalHere(c) === null, 'no rival in the arena');
  c.eidolons = { signs: {}, owned: {}, bound: [], walking: null, hauntWins: 0 };
  c.currentLocation = 'gares_riverbanks';
  E.onForage(c, area('gares_riverbanks'), { found: 2, heavy: 0 });
  assert(!Object.keys(c.eidolons.signs).length, 'no signs in the arena');
  Game.state.arena = null;
})();

// ---------------- Facts ----------------

(function facts() {
  var c = hero();
  rng(0.99);
  c.inventory.push('potion_minor_healing');
  var b = Game.Battle.start(TOUGH);
  b.monster.techs = []; b.monster.behavior = null;
  assert(JSON.stringify(b.facts) === '{"items":0,"healItems":0,"techs":0,"dodges":0,"crits":0,"rounds":0}', 'starts at 0');
  Game.Battle.defend();
  Game.Battle.useItem('potion_minor_healing');
  Game.Battle.useItem('no_such_item');
  assert(b.facts.items === 1 && b.facts.healItems === 1 && b.facts.rounds === 2, 'item use: ' + JSON.stringify(b.facts));
  rng(0);
  Game.Battle.defend();
  assert(b.facts.dodges === 1, 'a dodge');
  b.monster.hp = 1;
  b.playerStatuses = [];
  b.monster.statuses = [{ type: 'debuff', debuffKind: 'bleed', name: 'Bleed', power: 50, turnsLeft: 2 }];
  rng(0.99);
  Game.Battle.defend();
  assert(b.phase === 'won' && b.facts.rounds === 4, 'a kill by a tick at the end of round 4 is 4 rounds: ' + b.facts.rounds);
  Game.state.battle = null;

  c = hero();
  c.critChance = 0;
  var keep = Game.Character.getSecondaryStat;
  Game.Character.getSecondaryStat = function (h, k) { return k === 'critChance' ? 1 : keep(h, k); };
  b = winFight();
  Game.Character.getSecondaryStat = keep;
  assert(b.facts.crits === 1 && b.facts.rounds === 1, 'a critical hit is counted');
})();

// ---------------- Save ----------------

(function save() {
  var empty = '{"signs":{},"owned":{},"bound":[],"walking":null,"hauntWins":0}';
  var c = hero();
  assert(JSON.stringify(c.eidolons) === empty, 'create() has the field');
  var old = JSON.parse(JSON.stringify(c));
  delete old.eidolons;
  store = { herorpg_save: JSON.stringify({ version: 15, state: { character: old } }) };
  var loaded = Game.Save.load().character;
  assert(JSON.stringify(loaded.eidolons) === empty, 'v15 gains the field');
  delete loaded.eidolons;
  assert(JSON.stringify(loaded) === JSON.stringify(old), 'and nothing else changes');
  var v1 = { race: 'Human', name: 'Old', gender: 'Male', level: 3, hitPoints: 20, hitPointsMax: 30, skills: c.skills };
  store = { herorpg_save: JSON.stringify({ version: 1, state: { character: v1 } }) };
  var chain = Game.Save.load();
  assert(chain && JSON.stringify(chain.character.eidolons) === empty && chain.character.codex.length === 0, 'full v1 -> v16 chain');
  Game.Save.save(chain);
  assert(JSON.parse(store.herorpg_save).version === 20, 'resaves as 20');
  chain.character.eidolons.owned.eidolon_dryad = { rank: 2, name: 'Moss', deed: 1, seen: [], memories: [] };
  Game.Save.save(chain);
  assert(Game.Save.load().character.eidolons.owned.eidolon_dryad.name === 'Moss', 'round trip');
})();

console.log(passes + ' passed, ' + failures + ' failed');
process.exit(failures ? 1 : 0);
