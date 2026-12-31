// Charms (docs/SPEC-CHARMS.md): the goals, the 15 effects, wear() and the save. No screens (test_ui_charms.js).

var vm = require('vm');
var fs = require('fs');
var path = require('path');

var base = path.resolve(__dirname, '..', 'js');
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
  'data/recipes.js', 'data/quests.js', 'data/roadquests.js', 'data/knownground.js', 'data/hunternotes.js', 'data/classes.js',
  'data/statinfo.js', 'data/companions.js', 'data/relics.js', 'data/charms.js', 'data/trials.js', 'data/bounties.js', 'data/codex.js',
  'data/eidolons.js', 'data/elements.js', 'data/curses.js',
  'core/character.js', 'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/world.js', 'core/trip.js', 'core/notes.js',
  'core/quests.js', 'core/curses.js', 'core/classes.js', 'core/relics.js', 'core/charms.js', 'core/bounties.js', 'core/codex.js',
  'core/arena.js', 'core/eidolons.js', 'core/elements.js', 'core/save.js'
].forEach(function (f) { vm.runInThisContext(fs.readFileSync(path.join(base, f), 'utf8'), { filename: f }); });

var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
var Ch = Game.Charms;
var Bt = Game.Battle;

var failures = 0, passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else passes++;
}
function eq(got, want, msg) {
  assert(JSON.stringify(got) === JSON.stringify(want), msg + ': want ' + JSON.stringify(want) + ', got ' + JSON.stringify(got));
}
function group(name, fn) {
  try { fn(); } catch (e) { failures++; console.error('FAIL: ' + name + ' threw: ' + (e.stack || e.message).split('\n').slice(0, 4).join(' | ')); }
}

var NEUTRAL = 0.99; // no dodge, crit, technique, wind-up or second strike
var draws = 0, rngValue = NEUTRAL, queue = [], source = null;
Bt._rng = function () {
  draws++;
  if (queue.length) return queue.shift();
  return source ? source() : rngValue;
};
function seeded(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

var REGULAR = 'plains_wild_boar', BOSS = 'estari_ruin_warden';
var IDS = Game.Data.charms.map(function (ch) { return ch.id; });
var NO_BOSS = ['charm_wardstone', 'charm_silver_mirror', 'charm_soft_soles', 'charm_gamblers_die'];
var TECHS = ['tech_cleave_1', 'tech_cleave_2', 'tech_firebolt_1', 'tech_mend_wounds_1', 'tech_focus_1', 'tech_warcry_2', 'tech_summon_fire'];

function hero(charm) {
  var c = Game.Character.create({ race: 'Human', name: 'Keeper', gender: 'Male', skillPoints: { Swords: 3 } });
  Game.state = { character: c, battle: null };
  c.level = 20;
  c.strength = 100;
  c.intelligence = 100;
  c.dexterity = 100;
  c.hitPointsMax = c.hitPoints = 100000;
  c.energyMax = c.energy = 1000;
  c.animaShards = 100;
  c.currentLocation = 'plains_of_averast';
  Object.keys(c.skills).forEach(function (k) { c.skills[k].level = 10; });
  if (charm) { c.charms.owned[charm] = true; c.charms.worn = charm; }
  return c;
}
// mode: undefined | 'arena' | 'boss'. The monster is made a plain, tough one unless `keep`.
function start(mode, options, keep) {
  var o = Object.assign({}, options);
  if (mode === 'arena') o.arena = { scale: 1, affixes: {} };
  var b = Bt.start(mode === 'boss' ? BOSS : REGULAR, o);
  if (!keep) tame(b);
  return b;
}
function tame(b) {
  var m = b.monster;
  m.hp = m.hpMax = 100000;
  m.energy = m.energyMax = 100000;
  m.damage = 50;
  m.armor = 0;
  m.techs = [];
  m.script = [];
  m.resistances = {};
  m.curseChance = 0;
  delete m.behavior;
}
// A round in which the hero does nothing that matters: an escape that fails.
function wait(value) { queue = [0.9999]; if (value !== undefined) rngValue = value; Bt.flee(); rngValue = NEUTRAL; }
function learn(c) {
  TECHS.forEach(function (id) { if (c.techs.indexOf(id) === -1) c.techs.push(id); });
  c.techSets[0] = TECHS.concat([null]).slice(0, 8);
  ['magician', 'wizard', 'conjurer'].forEach(function (id) {
    Game.Classes.obtainClass(c, id);
    c.classes[id].classLevelsEarned = 99;
    Game.Classes.getClass(id).abilities.forEach(function (a) { Game.Classes.buyAbility(c, id, a.id); });
  });
  c.energy = c.energyMax = 1000;
  c.hitPoints = c.hitPointsMax = 100000;
}
// Casts and returns the Energy it took; fails the test if the cast was refused.
function cast(id) {
  var b = Game.state.battle, c = b.player, before = c.energy, n = b.facts.techs;
  Bt.useTech(id);
  assert(b.facts.techs === n + 1, id + ' was cast: ' + b.log.slice(-2).join(' / '));
  return before - c.energy;
}
function full(id) { return Bt.getTech(id).energyCost; }
function logged(b, re) { return re.test(b.log.join('\n')); }

// ---------------- Data ----------------

group('data', function () {
  eq(IDS.length, 15, 'fifteen Charms');
  eq(Game.Data.charms.filter(function (ch) { return ch.noBoss; }).map(function (ch) { return ch.id; }).sort(), NO_BOSS.slice().sort(), 'four without a boss effect');
  eq(Game.Inventory.EQUIP_SLOTS.indexOf('charm'), -1, 'not an armor slot');
  eq(hero().charms, { owned: {}, worn: null }, 'a new hero');
});

// ---------------- Goals ----------------

function reach(c, id, n) {
  var areas = Game.Data.areas, i, left = n;
  function skill(name) { c.skills[name] = { level: n, xp: 0 }; }
  if (/rabbits|shell|bell|notebook/.test(id)) {
    c.notes = { monsters: {}, paid: {} };
    Game.Notes.allPages().slice(0, n).forEach(function (m) { var e = Game.Notes.meet(c, m); e.wins = 30; e.champions = 3; });
  } else if (id === 'charm_pilgrims_pebble') {
    c.wilds.places = {};
    Object.keys(Game.Data.places).forEach(function (a) {
      var take = Math.min(left, Game.Data.places[a].length);
      left -= take;
      c.wilds.places[a] = Game.Data.places[a].slice(0, take).map(function (p, k) { return k; });
    });
  } else if (id === 'charm_slow_hourglass') {
    c.wilds.beasts = {};
    Game.Data.legends.slice(0, n).forEach(function (l) { c.wilds.beasts[l.areaId] = true; });
  } else if (id === 'charm_wardstone') {
    c.lairs = {};
    var lairs = areas.filter(function (a) { return a.lair; });
    lairs.slice(0, n).forEach(function (a) { c.lairs[a.id] = BALANCE.TRIP_LAIR_CLUES; });
    if (lairs[n]) c.lairs[lairs[n].id] = BALANCE.TRIP_LAIR_CLUES - 1;
  } else if (id === 'charm_last_candle') {
    c.eidolons.owned = {};
    for (i = 0; i < n; i++) c.eidolons.owned['e' + i] = { rank: 1 };
  } else if (id === 'charm_silver_mirror') {
    c.curses = { open: { done: false, progress: { kills: {}, touched: {} } } };
    for (i = 0; i < n; i++) c.curses['x' + i] = { done: true, progress: { kills: {}, touched: {} } };
  } else if (id === 'charm_twin_knot' || id === 'charm_threefold_braid') {
    var line = ['magician', 'wizard', 'conjurer'];
    c.classes = {};
    line.forEach(function (cls, k) {
      Game.Classes.obtainClass(c, cls);
      c.classes[cls].classLevelsEarned = k < n ? 99 : 0;
    });
    c.lineage = { tier1: line[0], tier2: line[1], tier3: line[2] };
  } else if (id === 'charm_worn_banner') {
    c.techs = [Game.Data.techs.filter(function (t) { return t.rank === (n ? 9 : 8); })[0].id];
  } else if (id === 'charm_soft_soles') skill('Tracking');
  else if (id === 'charm_quick_flask') skill('Herb Lore');
  else if (id === 'charm_gamblers_die') c.honor = n;
}

group('goals', function () {
  var total = Game.Notes.allPages().length;
  var needs = {
    charm_rabbits_foot: 10, charm_hollow_shell: 30, charm_cracked_bell: 60, charm_open_notebook: total, charm_pilgrims_pebble: 33,
    charm_slow_hourglass: 5, charm_wardstone: 3, charm_last_candle: 6, charm_silver_mirror: 3, charm_twin_knot: 1,
    charm_threefold_braid: 3, charm_worn_banner: 1, charm_soft_soles: 25, charm_quick_flask: 25, charm_gamblers_die: 100
  };
  IDS.forEach(function (id) {
    var c = hero(), charm = Ch.def(id), need = needs[id];
    reach(c, id, need - 1);
    eq(Ch.progress(c, charm), { have: need - 1, need: need }, id + ' one short');
    Ch.check(c);
    assert(!Ch.isOwned(c, id), id + ' not earned one short');
    reach(c, id, need);
    eq(Ch.progress(c, charm), { have: need, need: need }, id + ' reached');
    var got = Ch.check(c).map(function (ch) { return ch.id; });
    assert(got.indexOf(id) !== -1 && Ch.isOwned(c, id), id + ' earned');
    assert(Ch.check(c).length === 0, id + ' told once');
    reach(c, id, 0);
    Ch.check(c);
    assert(Ch.isOwned(c, id), id + ' stays earned');
  });
  var c = hero();
  c.honor = 500;
  eq(Ch.progress(c, Ch.def('charm_gamblers_die')), { have: 100, need: 100 }, 'progress never passes the goal');
  eq(Object.keys(Game.Data.places).reduce(function (n, a) { return n + Game.Data.places[a].length; }, 0), 66, '66 places');
  eq(Game.Data.legends.length, 10, '10 trophies');
  eq(Game.Data.areas.filter(function (a) { return a.lair; }).length, 12, '12 Lairs');
  eq(Game.Data.curses.length, 7, '7 curses');
});

// ---------------- wear() ----------------

group('wear', function () {
  var c = hero();
  assert(!Ch.wear(c, 'charm_rabbits_foot').ok && c.charms.worn === null, 'not owned');
  assert(!Ch.wear(c, 'nothing').ok, 'unknown');
  c.charms.owned.charm_rabbits_foot = c.charms.owned.charm_twin_knot = true;
  assert(Ch.wear(c, 'charm_rabbits_foot').ok && c.charms.worn === 'charm_rabbits_foot', 'worn');
  assert(Ch.wear(c, 'charm_twin_knot').ok && c.charms.worn === 'charm_twin_knot', 'one at a time');
  start();
  assert(!Ch.wear(c, 'charm_rabbits_foot').ok && !Ch.wear(c, null).ok && c.charms.worn === 'charm_twin_knot', 'no change in a fight');
  Game.state.battle = null;
  assert(Ch.wear(c, null).ok && c.charms.worn === null, 'taken off');
});

// ---------------- Every effect: normal, without it, Colosseum, boss ----------------

// Each returns true when the effect showed.
var EFFECTS = {
  charm_rabbits_foot: function (mode) {
    var b = start(mode);
    if (Bt.fleeChance(b) !== 1) return false;
    rngValue = 0.999;
    Bt.flee();
    return b.phase === 'fled';
  },
  charm_hollow_shell: function (mode) {
    var b = start(mode), c = b.player, hp = c.hitPoints;
    b.charge = { mult: 2 };
    wait();
    return c.hitPoints === hp && !!b.charge;
  },
  charm_cracked_bell: function (mode) {
    var b = start(mode), c = b.player;
    b.charge = { mult: 2 };
    b.monster.hpMax = 10;
    c.energy = 100;
    Bt.attack();
    return c.energy === 100 - BALANCE.ATTACK_ENERGY_COST + 150;
  },
  charm_open_notebook: function (mode) { return !!Bt.nextMove(start(mode)); },
  charm_pilgrims_pebble: function (mode) {
    var b = start(mode);
    b.monster.level = b.player.level + 3;
    return Bt.fearLevels(b) === 2;
  },
  charm_slow_hourglass: function (mode) {
    var b = start(mode), c = b.player;
    b.facts.rounds = 9;
    Bt.attack();
    return c.energy === 1000 - 3;
  },
  charm_wardstone: function (mode) {
    var b = start(mode), c = b.player, hp = c.hitPoints;
    Bt.defend();
    return c.hitPoints === hp;
  },
  charm_last_candle: function (mode) {
    Game.state.trip = { candleUsed: false };
    var b = start(mode, { trip: { kind: 'hunt', danger: 0, reward: 0 } }), c = b.player;
    if (mode === 'arena') return !!b.charm; // the Colosseum has no trip
    c.hitPoints = 1;
    wait();
    return b.phase === 'active' && c.hitPoints === 1;
  },
  charm_silver_mirror: function (mode) {
    var b = start(mode);
    b.monster.curseChance = 1;
    wait();
    return !b.playerStatuses.some(function (s) { return s.type === 'curse'; });
  },
  charm_twin_knot: function (mode) {
    learn(Game.state.character);
    var b = start(mode);
    return cast('tech_firebolt_1') === 0;
  },
  charm_threefold_braid: function (mode) {
    learn(Game.state.character);
    start(mode);
    cast('tech_cleave_1'); cast('tech_firebolt_1'); cast('tech_mend_wounds_1');
    return cast('tech_focus_1') === 0;
  },
  charm_worn_banner: function (mode) {
    var b = start(mode), c = b.player;
    if (mode === 'arena') return !!b.charm; // the Colosseum keeps Fury anyway
    c.fury = 7;
    rngValue = 0.001;
    Bt.flee();
    return c.fury === 3;
  },
  charm_soft_soles: function (mode) { return start(mode, { ambush: true }).playerFirst === true; },
  charm_quick_flask: function (mode) {
    var c = Game.state.character;
    c.inventory = ['potion_minor_healing'];
    var b = start(mode);
    c.hitPoints = 100;
    Bt.useItem('potion_minor_healing');
    return !c.inventory.length && b.monster.energy === 100000;
  },
  charm_gamblers_die: function (mode) {
    queue = [4 / 6 + 0.01]; // face 5
    var b = start(mode);
    queue = [];
    return Bt.actionCost(b, BALANCE.ATTACK_ENERGY_COST) === 0;
  }
};

group('effects', function () {
  eq(Object.keys(EFFECTS).sort(), IDS.slice().sort(), 'a scenario for every Charm');
  IDS.forEach(function (id) {
    function run(worn, mode) {
      var result = null;
      group(id + ' ' + (mode || 'fight') + (worn ? '' : ' without'), function () {
        rngValue = NEUTRAL; queue = [];
        hero(worn ? id : null);
        result = EFFECTS[id](mode);
      });
      rngValue = NEUTRAL;
      return result;
    }
    assert(run(true) === true, id + ': works');
    assert(run(false) === false, id + ': nothing without it');
    assert(run(true, 'arena') === false, id + ': nothing in the Colosseum');
    assert(run(true, 'boss') === (NO_BOSS.indexOf(id) === -1), id + (NO_BOSS.indexOf(id) === -1 ? ': works against a boss' : ': nothing against a boss'));
    hero(id);
    assert(!start('arena').charm, id + ': battle.charm stays empty in the Colosseum');
    if (NO_BOSS.indexOf(id) !== -1) { hero(id); var atBoss = start('boss'); assert(!atBoss.charm, id + ': no charm at a boss'); assert(atBoss.log.some(function (l) { return /^Your .+ does nothing against a boss\.$/.test(l); }), id + ': the log says so'); }
  });
});

// ---------------- Once, and the finer rules ----------------

group('rabbit', function () {
  hero('charm_rabbits_foot');
  var b = start();
  rngValue = 0.999; draws = 0;
  Bt.flee();
  eq(draws, 0, 'the sure escape takes no roll');
  rngValue = NEUTRAL;
  hero('charm_rabbits_foot');
  b = start();
  assert(Bt.fleeChance(b) === 1, 'a new fight, a new first attempt');
});

group('hollow shell', function () {
  hero('charm_hollow_shell');
  var b = start(), c = b.player;
  b.charge = { mult: 2 };
  wait();
  var hp = c.hitPoints;
  wait();
  assert(c.hitPoints < hp && !b.charge, 'the charge is released one round later');
  b.charge = { mult: 2 };
  hp = c.hitPoints;
  wait();
  assert(c.hitPoints < hp && !b.charge, 'once only');

  hero('charm_hollow_shell');
  b = start(); c = b.player;
  b.monster.behavior = 'relentless';
  b.charge = { mult: 2 };
  hp = c.hitPoints; var n = b.log.length;
  wait();
  assert(c.hitPoints < hp && !!b.charge && !/charged blow for|unleashes/.test(b.log.slice(n).join()), 'a relentless monster acts normally');
  wait();
  assert(!b.charge && /unleashes its charged blow/.test(b.log.join()), 'and releases the round after');

  hero('charm_hollow_shell');
  b = start(); c = b.player;
  b.monster.behavior = 'reactive';
  b.charge = { mult: 2 };
  Bt.defend(); // the monster would hold this charge anyway
  hp = c.hitPoints;
  wait();
  assert(c.hitPoints === hp && !!b.charge, 'a charge a reactive monster holds is not "about to be released": the shell is kept for the real release');
});

group('cracked bell', function () {
  hero('charm_cracked_bell');
  var b = start(), c = b.player;
  b.monster.hpMax = 10;
  c.energy = 100;
  b.charge = { mult: 2 }; Bt.attack();
  b.charge = { mult: 2 }; Bt.attack();
  eq(c.energy, 100 - 10 + 300, 'each interrupted charge');
  b.charge = { mult: 2 }; c.energy = c.energyMax; Bt.attack();
  eq(c.energy, c.energyMax, 'never above the maximum');
  b.monster.hpMax = b.monster.hp = 100000; c.energy = 500;
  b.charge = { mult: 2 }; Bt.attack();
  eq(c.energy, 495, 'nothing when the charge goes on');
});

group('pilgrim', function () {
  hero('charm_pilgrims_pebble');
  var b = start(), c = b.player;
  [[0, 0], [1, 1], [2, 1], [3, 2], [4, 3], [5, 5], [6, 6], [12, 12]].forEach(function (p) {
    b.monster.level = c.level + p[0];
    eq(Bt.fearLevels(b), p[1], 'Fear at ' + p[0] + ' levels above');
  });
});

group('hourglass', function () {
  hero('charm_slow_hourglass');
  var b = start(), c = b.player;
  for (var i = 1; i <= 11; i++) {
    var before = c.energy;
    Bt.attack();
    eq(before - c.energy, i < 5 ? 5 : 3, 'attack, action ' + i);
  }
  eq(Bt.actionCost(b, BALANCE.DEFEND_ENERGY_COST), 1, 'Defend rounded in the hero\'s favour');
  learn(c);
  var cost = full('tech_warcry_2');
  eq(cast('tech_warcry_2'), Math.floor(cost * 0.75), 'a technique');
  var summon = Bt.effectiveTechEnergyCost(c, Bt.getTech('tech_summon_fire'));
  eq(summon, Math.floor(full('tech_summon_fire') * 0.75), 'a Bind technique: every action is cheaper');
  c.inventory = ['potion_minor_healing'];
  var e = c.energy;
  Bt.useItem('potion_minor_healing');
  eq(e - c.energy, 3, 'an item');
});

group('wardstone', function () {
  hero('charm_wardstone');
  var b = start(), c = b.player, hp = c.hitPoints;
  b.monster.curseChance = 1;
  b.monster.affix = 'vampiric';
  b.monster.hp = 500;
  Bt.defend();
  eq([c.hitPoints, b.monster.hp, b.playerStatuses.length], [hp, 500, 0], 'no damage, no leech, no curse');
  wait();
  assert(c.hitPoints < hp, 'the next blow lands');
  hp = c.hitPoints;
  Bt.defend();
  assert(c.hitPoints < hp, 'a second Defend does nothing');

  hero('charm_wardstone');
  b = start(); c = b.player; hp = c.hitPoints;
  queue = []; rngValue = 0; // the hero dodges
  Bt.defend();
  rngValue = NEUTRAL;
  assert(b.facts.dodges === 1, 'dodged');
  b.monster.behavior = 'telegraph';
  wait(0); // winds up
  assert(!!b.charge, 'wound up');
  b.monster.behavior = undefined;
  wait();
  eq(c.hitPoints, hp, 'it waits through a dodge and a pause');
  wait();
  assert(c.hitPoints < hp, 'then it is spent');
});

group('last candle', function () {
  hero('charm_last_candle');
  Game.state.trip = { candleUsed: false };
  Game.state.character.level = Bt.getMonsterDef(REGULAR).level - 5;
  var far = start(null, { trip: { kind: 'hunt', danger: 0, reward: 0 } });
  far.player.hitPoints = 1;
  for (var n = 0; n < 60 && far.phase === 'active'; n++) Bt.attack();
  eq([far.phase, Game.state.trip.candleUsed], ['lost', false], 'not when overwhelmed');
  var trip = { candleUsed: false }, info = { trip: { kind: 'hunt', danger: 0, reward: 0 } };
  hero('charm_last_candle');
  Game.state.trip = trip;
  var b = start(null, info), c = b.player;
  c.hitPoints = 1; wait();
  eq([b.phase, c.hitPoints], ['active', 1], 'stays at 1');
  wait();
  eq(b.phase, 'lost', 'once per fight');
  c = hero('charm_last_candle');
  Game.state.trip = trip;
  b = start(null, info); b.player.hitPoints = 1; wait();
  eq(b.phase, 'lost', 'once per trip, not per fight');
  hero('charm_last_candle');
  Game.state.trip = { candleUsed: false };
  b = start(); b.player.hitPoints = 1; wait();
  eq(b.phase, 'lost', 'not outside a trip fight');
  hero('charm_last_candle');
  Game.state.trip = { candleUsed: false };
  b = start(null, info); b.player.hitPoints = 1;
  b.playerStatuses.push({ type: 'poison', name: 'Poison', turnsLeft: 3 });
  wait(0); // the hero dodges, the poison bites
  eq([b.phase, b.player.hitPoints, Game.state.trip.candleUsed], ['active', 1, true], 'poison is a deadly blow too');
});

group('silver mirror', function () {
  hero('charm_silver_mirror');
  var b = start();
  b.monster.curseChance = 1;
  wait(); wait();
  eq(b.playerStatuses.map(function (s) { return s.type; }), ['curse'], 'only the first');
  hero('charm_silver_mirror');
  b = start(); b.player.dexterity = 0;
  b.monster.affix = 'venomous';
  wait(0.2);
  assert(logged(b, /attacks|charged/) && !b.playerStatuses.length, 'the first poison: ' + b.log.slice(-3).join(' / '));
  wait(0.2);
  eq(b.playerStatuses.map(function (s) { return s.type; }), ['poison'], 'the second takes hold');
});

group('twin knot', function () {
  var c = hero('charm_twin_knot'); learn(c);
  var b = start();
  b.player.energy = 0; Bt.useTech('tech_firebolt_1');
  eq(b.facts.techs, 0, 'out of Energy the hero cannot act');
  c.energy = 1000; c.animaShards = 100;
  eq([cast('tech_warcry_2'), c.animaShards], [0, 90], 'the shard price stays');
  eq(cast('tech_firebolt_1') > 0, true, 'once');
  c = hero('charm_twin_knot'); learn(c); start();
  Bt.attack(); Bt.defend();
  eq(cast('tech_cleave_1'), 0, 'still the first technique after other actions');
  c = hero('charm_twin_knot'); learn(c); start();
  eq(Bt.effectiveTechEnergyCost(c, Bt.getTech('tech_summon_fire')), 0, 'a Bind technique is a technique');
  var log = Game.state.battle.log;
  cast('tech_summon_fire'); // the companion's own upkeep comes on top
  assert(!/costs no Energy/.test(log.join()) || c.energy > 1000 - full('tech_summon_fire'), 'no "costs no Energy" line for a Bind that was charged: ' + c.energy);
  c = hero('charm_twin_knot'); learn(c); b = start(); c.energy = 3;
  Bt.useTech('tech_firebolt_1');
  eq([b.facts.techs, c.energy], [1, 3], 'affordable although its listed price is higher');
});

group('braid', function () {
  var c = hero('charm_threefold_braid'); learn(c); start();
  assert(cast('tech_cleave_1') > 0 && cast('tech_cleave_2') > 0 && cast('tech_firebolt_1') > 0, 'paid');
  assert(cast('tech_mend_wounds_1') > 0, 'two ranks of Cleave are one technique, so this is only the third');
  eq(cast('tech_cleave_1'), 0, 'the next one is free');
  assert(cast('tech_firebolt_1') > 0 && cast('tech_cleave_1') > 0 && cast('tech_focus_1') > 0, 'the count starts again');
  eq(cast('tech_firebolt_1'), 0, 'and pays again');
});

group('banner', function () {
  [[7, 3], [1, 0], [10, 5], [0, 0]].forEach(function (p) {
    hero('charm_worn_banner');
    var b = start(), c = b.player;
    c.fury = p[0]; rngValue = 0.001; Bt.flee(); rngValue = NEUTRAL;
    eq(c.fury, p[1], 'escape with Fury ' + p[0]);
    hero('charm_worn_banner');
    b = start(); c = b.player;
    c.fury = p[0]; c.hitPoints = 1; wait();
    eq([b.phase, c.fury], ['lost', p[1]], 'defeat with Fury ' + p[0]);
  });
});

group('soft soles', function () {
  var c = hero('charm_soft_soles'); c.dexterity = 0;
  var b = start(null, { ambush: true });
  eq(c.hitPoints, c.hitPointsMax, 'no first blow in an ambush');
  assert(!logged(b, /ambushed|strikes first/), 'and none is told');
  c = hero('charm_soft_soles'); c.dexterity = 0;
  assert(start().playerFirst && c.hitPoints === c.hitPointsMax, 'against a faster monster');
});

group('quick flask', function () {
  var c = hero('charm_quick_flask');
  c.inventory = ['potion_minor_healing', 'potion_minor_healing'];
  var b = start();
  c.hitPoints = 100;
  Bt.useItem('potion_minor_healing');
  assert(c.hitPoints > 100, 'healed, and no counter');
  eq(c.energy, 995, 'the normal Energy');
  var hp = c.hitPoints, heal = Game.Inventory.getItem('potion_minor_healing').heal;
  Bt.useItem('potion_minor_healing');
  assert(b.monster.energy < 100000 && c.hitPoints < hp + heal, 'the second item ends the turn');
});

group('gambler', function () {
  function roll(face, set, options) {
    var c = hero('charm_gamblers_die');
    if (set) set(c);
    queue = [(face - 1) / 6 + 0.01];
    var b = start(null, options, false);
    queue = [];
    return b;
  }
  var b = roll(1);
  eq(b.player.energy, 900, '1: a tenth of the maximum');
  eq(roll(1, function (c) { c.energy = 5; }).player.energy, 1, '1: never below 1');
  eq(roll(1, function (c) { c.energy = 0; }).player.energy, 0, '1: a loss never gives Energy');
  b = roll(2);
  assert(!b.playerFirst && logged(b, /faster and strikes first|ambushed/), '2: the enemy acts first');
  b = roll(3);
  assert(b.playerFirst && b.player.energy === 1000 && Bt.actionCost(b, 5) === 5, '3: nothing');
  hero(); start();
  var plain = Bt.playerDodgeChance(Game.state.character);
  b = roll(4);
  assert(Math.abs(Bt.playerDodgeChance(b.player) - plain - 0.05) < 1e-9, '4: Dodge +5%: ' + plain + ' -> ' + Bt.playerDodgeChance(b.player));
  b = roll(4, function (c) { c.dexterity = 100000; c.skills.Dodge = { level: 500, xp: 0 }; });
  assert(Bt.playerDodgeChance(b.player) <= BALANCE.DODGE_CAP, '4: within the cap');
  b = roll(5);
  Bt.attack(); Bt.defend();
  eq(b.player.energy, 1000, '5: two free actions');
  Bt.attack();
  eq(b.player.energy, 995, '5: the third is paid');
  b = roll(6);
  Bt.attack();
  eq(b.facts.crits, 1, '6: the first hit is critical');
  Bt.attack();
  eq(b.facts.crits, 1, '6: only the first');
  b = roll(6);
  rngValue = 0; Bt.attack(); rngValue = NEUTRAL; // the monster dodges
  eq(b.facts.crits, 0, '6: a miss is no hit');
  Bt.attack();
  eq(b.facts.crits, 1, '6: the first hit after it');
});

// ---------------- Open Notebook ----------------

group('open notebook', function () {
  var wrong = [], kinds = {}, noisy = 0;
  Game.Data.monsters.forEach(function (def, k) {
    for (var seed = 1; seed <= 4; seed++) {
      var c = hero('charm_open_notebook');
      c.level = def.level; c.hitPoints = c.hitPointsMax = 1e9; c.dexterity = 0;
      source = seeded(seed * 1000 + k);
      var b = Bt.start(def.id);
      b.monster.hp = b.monster.hpMax = b.monster.energy = 1e9;
      for (var round = 0; round < 12 && b.phase === 'active'; round++) {
        var before = draws, next = Bt.nextMove(b), again = Bt.nextMove(b);
        if (draws !== before || JSON.stringify(next) !== JSON.stringify(again)) noisy++;
        var n = b.log.length;
        queue = [0.9999];
        Bt.flee();
        var did = b.log.slice(n).join('\n'), text = next && next.text;
        if (!text) { wrong.push(def.id + ': nothing shown'); continue; }
        var move = text.replace(/ while gathering force for a charged blow$/, ''), ok;
        if (move === 'charged blow') ok = /charged blow/.test(did);
        else if (move === 'raises its guard') ok = /raises its guard/.test(did);
        else if (move === 'gathers force for a charged blow') ok = /rears back/.test(did);
        else if (move === 'normal attack') ok = / attacks|'s attack/.test(did) && !/ uses /.test(did);
        else ok = did.indexOf(' uses ' + move) !== -1 || did.indexOf("'s " + move) !== -1;
        if (move !== text) ok = ok && /gathers force/.test(did);
        else if (move === 'normal attack') ok = ok && !/gathers force|rears back/.test(did);
        kinds[def.behavior || 'simple'] = true;
        if (!ok) wrong.push(def.id + ': shown "' + text + '", did ' + JSON.stringify(did));
      }
    }
  });
  source = null; queue = [];
  eq(wrong.slice(0, 5), [], 'the shown move is what the monster does (' + wrong.length + ' wrong)');
  eq(noisy, 0, 'reading it draws nothing and stays the same');
  ['simple', 'telegraph', 'caster', 'enrage', 'relentless'].forEach(function (k) { assert(kinds[k], 'covered: ' + k); });
  hero(); eq(Bt.nextMove(start()), null, 'nothing without the Charm');
});

// ---------------- No Charm, no change ----------------

group('rng without a Charm', function () {
  function fight(seed, options) {
    var c = hero();
    IDS.forEach(function (id) { c.charms.owned[id] = true; });
    learn(c);
    c.inventory = ['potion_minor_healing'];
    c.hitPoints = 5000; c.fury = 4;
    source = seeded(seed); draws = 0;
    var b = Bt.start(REGULAR, options);
    b.monster.hp = b.monster.hpMax = 5000;
    Bt.attack(); Bt.defend(); Bt.useTech('tech_cleave_1'); Bt.useItem('potion_minor_healing'); Bt.useTech('tech_firebolt_1');
    for (var i = 0; i < 6; i++) { Bt.attack(); Bt.flee(); }
    source = null;
    return { draws: draws, log: b.log, hp: c.hitPoints, energy: c.energy, fury: c.fury };
  }
  var hooks = Game.Charms;
  [[1], [2, { ambush: true }], [3, { champion: true }], [4], [5]].forEach(function (p) {
    var withHooks = fight(p[0], p[1]);
    Game.Charms = undefined;
    var plain;
    try { plain = fight(p[0], p[1]); } finally { Game.Charms = hooks; }
    eq(withHooks, plain, 'same fight, same draws, seed ' + p[0]);
  });
});

// ---------------- Saves ----------------

function load(version, character) {
  store = {};
  store.herorpg_save = JSON.stringify({ version: version, state: { character: character } });
  var state = Game.Save.load();
  return state && state.character;
}

group('saves', function () {
  var old = JSON.parse(JSON.stringify(hero()));
  delete old.charms;
  var none = { owned: {}, worn: null };
  eq(load(21, old).charms, none, 'v21 gets an empty set');
  Game.Save.save({ character: load(21, old) });
  eq(JSON.parse(store.herorpg_save).version, 22, 'resaves as 22');
  var kept = { owned: { charm_rabbits_foot: true, charm_twin_knot: true }, worn: 'charm_twin_knot' };
  old.charms = kept;
  eq(load(21, old).charms, kept, 'well formed charms are kept');
  eq(load(22, old).charms, kept, 'and in a new save');
  old.charms = { owned: { charm_rabbits_foot: 'yes', nothing: true, charm_twin_knot: true }, worn: 'charm_cracked_bell', extra: 1 };
  eq(load(21, old).charms, { owned: { charm_twin_knot: true }, worn: null }, 'malformed data is cleaned');
  ['broken', null, 5, [], { owned: 'x', worn: 'charm_twin_knot' }].forEach(function (bad) {
    old.charms = bad;
    eq(load(21, old).charms, none, 'cleaned: ' + JSON.stringify(bad));
  });
  var chain = load(1, { name: 'Old', race: 'Human', level: 3, gold: 0, skills: {}, monsterKills: 0 });
  eq(chain && chain.charms, none, 'full v1 -> v22 chain');
  Game.Save.save({ character: chain });
  eq(JSON.parse(store.herorpg_save).version, 22, 'the chain ends at 22');
});

console.log(passes + ' passed, ' + failures + ' failed');
process.exit(failures ? 1 : 0);
