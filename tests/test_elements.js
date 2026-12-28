// Weapon oils, weather and home elements (docs/SPEC-OILS-WEATHER.md): js/data/elements.js, js/core/elements.js
// and the places in the other core modules where they act. No screens (test_ui_elements.js).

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
  'data/recipes.js', 'data/quests.js', 'data/classes.js', 'data/statinfo.js', 'data/companions.js',
  'data/relics.js', 'data/trials.js', 'data/bounties.js', 'data/codex.js', 'data/eidolons.js', 'data/elements.js',
  'core/character.js', 'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/world.js',
  'core/quests.js', 'core/classes.js', 'core/relics.js', 'core/bounties.js', 'core/codex.js', 'core/arena.js',
  'core/eidolons.js', 'core/elements.js', 'core/save.js'
].forEach(function (f) { vm.runInThisContext(fs.readFileSync(path.join(base, f), 'utf8'), { filename: f }); });

var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
var El = Game.Elements;
var W = Game.World;
var Bt = Game.Battle;

var failures = 0, passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else passes++;
}
function eq(got, want, msg) {
  assert(JSON.stringify(got) === JSON.stringify(want), msg + ': want ' + JSON.stringify(want) + ', got ' + JSON.stringify(got));
}

var draws = 0;
var rngFn = function () { return 0.5; };
function rng(v) {
  var queue = Array.isArray(v) ? v.slice() : null;
  rngFn = queue ? function () { return queue.length ? queue.shift() : 0.99; } : function () { return v; };
}
Bt._rng = function () { draws++; return rngFn(); };
function seeded(seed) {
  var s = seed;
  rngFn = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

var PLAIN = 'plains_of_averast'; // no elements
var WOODS = 'kuraan_border_woods';

function hero(level) {
  var c = Game.Character.create({ name: 'Elle', race: 'Human', gender: 'Male', attributes: {}, skills: { Swords: 3 } });
  c.level = level || 30;
  c.strength = 100;
  c.intelligence = 200;
  c.dexterity = 30;
  c.hitPointsMax = 5000; c.hitPoints = 5000;
  c.energyMax = 1000; c.energy = 1000;
  c.equipment.weapon = 'sword_rusty_shortblade';
  c.inventory = [];
  c.currentLocation = PLAIN;
  Game.state = { character: c, battle: null };
  rng(0.5);
  return c;
}

// A fight against a dummy with the given resistances that neither dodges much nor dies.
function fight(res, monsterId, options) {
  Game.state.battle = null;
  var c = Game.state.character;
  c.energy = c.energyMax; c.hitPoints = c.hitPointsMax;
  var b = Bt.start(monsterId || 'plains_wild_boar', options);
  b.monster.resistances = res || {};
  b.monster.armor = 10; b.monster.magicArmor = 6;
  b.monster.hp = b.monster.hpMax = 100000;
  b.monster.energy = 100000;
  b.monster.techs = [];
  b.monster.behavior = undefined;
  return b;
}

function damageOf(b, act) {
  var before = b.monster.hp;
  act();
  return before - b.monster.hp;
}

function logged(b, re) {
  for (var i = b.log.length - 1; i >= 0; i--) {
    var m = re.exec(b.log[i]);
    if (m) return Number(m[1]);
  }
  return null;
}

function weather(c, areaId, id) {
  for (var p = 0; p < 500; p++) {
    c.weatherTurn = p * BALANCE.WEATHER_PERIOD;
    if (El.weatherAt(c, areaId).id === id) return;
  }
  throw new Error('no ' + id + ' weather in ' + areaId);
}

function give(c, id, n) { for (var i = 0; i < (n || 1); i++) c.inventory.push(id); }

function equipTech(c, id) { c.techs.push(id); c.techSets[0][0] = id; }

var GRADES = Game.Data.elements.grades;

// ---------------- Data ----------------

(function data() {
  eq(GRADES, ['Fire', 'Water', 'Earth', 'Star', 'Light', 'Dark'], 'element order');
  GRADES.forEach(function (g) {
    var low = g.toLowerCase();
    var weak = Game.Inventory.getItem('oil_' + low + '_weak');
    var full = Game.Inventory.getItem('oil_' + low);
    assert(weak && weak.name === 'Weak ' + g + ' Oil' && weak.levelReq === 5 && weak.value === 20 && weak.oil.share === 0.5 && weak.oil.element === g, g + ': weak oil');
    assert(full && full.name === g + ' Oil' && full.levelReq === 10 && full.value === 80 && full.oil.share === 1, g + ': full oil');
    assert(weak.slot === 'none' && weak.skill === null && weak.weight === 1 && !weak.combatUsable, g + ': oil shape');
    var ess = Game.Inventory.getItem('essence_' + low);
    assert(ess && ess.name === g + ' Essence' && ess.value === 10 && ess.levelReq === 0, g + ': essence');
    var r = Game.Data.recipes.filter(function (x) { return x.output === 'oil_' + low; })[0];
    assert(r && r.gold === 40 && r.inputs.join() === 'essence_' + low + ',essence_' + low, g + ': recipe');
    var opposite = { fire: 'water', water: 'fire', earth: 'star', star: 'earth', light: 'dark', dark: 'light' }[low];
    var turn = Game.Data.recipes.filter(function (x) { return x.output === 'essence_' + low; })[0];
    assert(turn && turn.gold === 10 && turn.inputs.join() === 'essence_' + opposite + ',essence_' + opposite, g + ': from its opposite');
  });
  Game.Data.areas.forEach(function (a) {
    (a.facilities || []).forEach(function (f) {
      if (f.type !== 'shop') return;
      var weak = f.stock.filter(function (id) { return /^oil_.*_weak$/.test(id); });
      assert(weak.length === 6, a.id + ': the shop sells six weak oils');
      assert(!f.stock.some(function (id) { return /^oil_[a-z]+$/.test(id); }), a.id + ': no full oil for sale');
    });
  });
  var starting = [PLAIN, 'estari_ruins', 'saratus_plains'];
  Game.Data.areas.forEach(function (a) {
    if (a.monsters && a.monsters.length) {
      assert(!!El.areaElements(a.id) !== (starting.indexOf(a.id) !== -1), a.id + ': in the table or a starting area');
    }
  });
  Object.keys(Game.Data.elements.areas).forEach(function (id) {
    assert(W.getArea(id) && W.getArea(id).type === 'hunting', id + ': a hunting area');
  });
})();

(function essenceDrops() {
  var seen = 0;
  Game.Data.monsters.forEach(function (m) {
    var drops = m.drops || [];
    var essence = drops.filter(function (d) { return d.itemId.indexOf('essence_') === 0; });
    var own = Game.Data.ownElement(m);
    if (m.boss || !own || own === 'Wind') {
      assert(essence.length === 0, m.id + ': no essence');
      return;
    }
    seen++;
    var last = drops[drops.length - 1];
    assert(essence.length === 1 && last.itemId === 'essence_' + own.toLowerCase() && last.chance === 0.15, m.id + ': essence last');
    assert(drops.every(function (d) { return d.chance < 1; }), m.id + ': nothing hides the essence behind a sure drop');
  });
  assert(seen > 40, 'most regular monsters give an essence');
  eq(Game.Data.ownElement({ resistances: { Dark: 0.3, Fire: 0.3 } }), 'Dark', 'first on a tie');
  eq(Game.Data.ownElement({ resistances: { Fire: -0.3 } }), null, 'a weakness is no own element');
  eq(Game.Data.ownElement({}), null, 'no resistances');
})();

// ---------------- Exact damage ----------------

function pen(c) { return Math.min(BALANCE.ARMOR_PEN_TOTAL_CAP, Game.Character.getSecondaryStat(c, 'armorPen')); }

(function mainAndOffhand() {
  var c = hero();
  c.equipment.offhand = 'knife_offhand_twinfang';
  var b = fight({ Fire: -0.3 });
  var main = Game.Character.getDamage(c), off = Game.Character.getOffhandDamage(c);
  var dw = Math.min(BALANCE.DUAL_WIELD_OFFHAND_MULT_BASE, BALANCE.DUAL_WIELD_OFFHAND_MULT_CAP);
  function hit(raw) { return Math.max(1, Math.round(raw - 10 * (1 - pen(c)))); }
  eq(damageOf(b, Bt.attack), hit(main) + hit(off * dw), 'uncoated attack');
  c.skills['Dual Wield'] = { level: 0, xp: 0 };
  give(c, 'oil_fire');
  assert(El.coat(b, 'oil_fire').ok, 'coating works');
  eq(damageOf(b, Bt.attack), hit(main * 1.3) + hit(off * dw * 1.3), 'full oil on both hands, before armor');
  eq(El.coatEffect(b, 'oil_fire'), 0.3, 'coatEffect of a weakness');
})();

(function weaponTechAndFollowup() {
  var c = hero();
  var tech = Game.Data.techs.filter(function (t) { return t.weaponTech && !t.classOnly && !t.grade && !t.offhandFollowup && !t.requiresShield && !t.requiresOffhandWeapon && !t.requiresArmorClass && !t.hits && t.effect === 'damage'; })[0];
  equipTech(c, tech.id);
  give(c, 'oil_water');
  var b = fight({ Water: -0.5 });
  El.coat(b, 'oil_water');
  var pierce = Math.min(BALANCE.ARMOR_PEN_TOTAL_CAP, (tech.armorPierce || 0) + pen(c));
  eq(damageOf(b, function () { Bt.useTech(tech.id); }),
    Math.max(1, Math.round((Game.Character.getDamage(c) * 1.5 - 10 * (1 - pierce)) * (tech.powerMult || 1))), 'weapon technique');

  c.equipment.offhand = 'knife_offhand_twinfang';
  equipTech(c, 'tech_crosscut_1');
  c.techSets[0][0] = 'tech_crosscut_1';
  b = fight({ Water: -0.5 });
  El.coat(b, 'oil_water');
  b.log.length = 0;
  Bt.useTech('tech_crosscut_1');
  var dw = BALANCE.DUAL_WIELD_OFFHAND_MULT_BASE + BALANCE.DUAL_WIELD_OFFHAND_MULT_PER_LEVEL * ((c.skills['Dual Wield'] || {}).level || 0);
  eq(logged(b, /Your offhand strikes .* for (\d+) damage/),
    Math.max(1, Math.round(Game.Character.getOffhandDamage(c) * Math.min(dw, BALANCE.DUAL_WIELD_OFFHAND_MULT_CAP) * 1.5 - 10 * (1 - pen(c)))), 'follow-up hit');
})();

(function limitBreak() {
  var c = hero();
  Game.Classes.obtainClass(c, 'warrior');
  c.fury = BALANCE.LB_FURY_MIN;
  give(c, 'oil_dark_weak');
  var b = fight({ Dark: -0.4 });
  El.coat(b, 'oil_dark_weak');
  eq(damageOf(b, Bt.limitBreak),
    Math.max(1, Math.round(Game.Character.getDamage(c) * BALANCE.LB_DAMAGE_MULT * 1.2 - 10 * (1 - pen(c)))), 'Limit Break with a weak oil');
})();

(function gradedTechIgnoresCoat() {
  var c = hero();
  equipTech(c, 'tech_firebolt_1');
  var b = fight({ Water: -0.5 });
  var plain = damageOf(b, function () { Bt.useTech('tech_firebolt_1'); });
  assert(plain > 0, 'the spell lands');
  give(c, 'oil_water');
  El.coat(b, 'oil_water');
  eq(damageOf(b, function () { Bt.useTech('tech_firebolt_1'); }), plain, 'a spell ignores the oil');
})();

(function resisted() {
  var c = hero();
  give(c, 'oil_fire');
  give(c, 'oil_fire_weak');
  var b = fight({ Fire: 0.5 });
  eq(El.coatEffect(b, 'oil_fire'), -0.5, 'full oil against a resistance');
  eq(El.coatEffect(b, 'oil_fire_weak'), -0.25, 'weak oil against a resistance');
  eq(El.coatEffect(b, 'oil_water'), 0, 'an element the monster does not care about');
  El.coat(b, 'oil_fire');
  eq(damageOf(b, Bt.attack), Math.max(1, Math.round(Game.Character.getDamage(c) * 0.5 - 10 * (1 - pen(c)))), 'a resisted oil costs damage');
})();

// ---------------- Refusals ----------------

(function refused() {
  var c = hero(30);
  give(c, 'oil_fire');
  c.currentLocation = WOODS;
  var boss = Game.Data.monsters.filter(function (m) { return m.boss; })[0];
  c.dexterity = 9999;
  var b = Bt.start(boss.id);
  assert(b.env === null && b.coat === null, 'no weather at a boss');
  assert(!El.oilsAllowed(b).ok && !El.canCoat(b, 'oil_fire').ok && !El.coat(b, 'oil_fire').ok, 'no oil at a boss');

  Game.state.battle = null;
  b = Bt.start('plains_wild_boar', { arena: { scale: 1, affixes: {} } });
  assert(b.env === null && !El.coat(b, 'oil_fire').ok, 'none in the Colosseum');

  var low = hero(10);
  give(low, 'oil_fire');
  var strong = fight({ Fire: -0.5 });
  strong.monster.level = 40;
  assert(!El.coat(strong, 'oil_fire').ok && El.coatings(low, 'oil_fire') === 5, 'no oil when overwhelmed');
  strong.env = { weather: 'heat', mods: { Fire: 0.15, Water: -0.15 } };
  eq(El.envMult(strong, 'Fire', true), 1, 'overwhelmed: no bonus for the hero');
  eq(El.envMult(strong, 'Fire', false), 1.15, 'overwhelmed: the monster keeps it');
  eq(El.envMult(strong, 'Water', true), 0.85, 'overwhelmed: the penalty stays');
  eq(El.envMult(strong, null, true), 1, 'no element, no change');

  var young = hero(7);
  give(young, 'oil_fire');
  var f = fight({});
  assert(!El.canCoat(f, 'oil_fire').ok, 'level requirement');
  assert(!El.canCoat(f, 'oil_water').ok, 'no oil in the pack');
  f.phase = 'won';
  young.level = 20;
  assert(!El.coat(f, 'oil_fire').ok, 'not after the fight');
})();

// ---------------- Flasks ----------------

(function flasks() {
  var c = hero();
  give(c, 'oil_fire', 2);
  give(c, 'oil_water_weak');
  eq(El.coatings(c, 'oil_fire'), 10, 'two flasks');
  eq(El.oils(c).map(function (o) { return [o.id, o.coatings, o.auto]; }), [['oil_fire', 10, false], ['oil_water_weak', 5, false]], 'the list, in order');
  var b = fight({});
  var draw = draws, energy = c.energy, turns = b.facts.rounds;
  eq(El.coat(b, 'oil_fire'), { ok: true, message: 'You coat your weapon with Fire Oil.' }, 'coat');
  assert(draws === draw && c.energy === energy && b.facts.rounds === turns, 'free, takes no turn, no rng');
  assert(b.log[b.log.length - 1] === 'You coat your weapon with Fire Oil.', 'logged');
  eq([c.oils.open.oil_fire, El.coatings(c, 'oil_fire'), c.inventory.join()], [4, 9, 'oil_fire,oil_water_weak'], 'flask opened');
  assert(!El.coat(b, 'oil_fire').ok && El.coatings(c, 'oil_fire') === 9, 'the same oil again is refused');
  assert(El.coat(b, 'oil_water_weak').ok && b.coat === 'oil_water_weak', 'another oil replaces it');
  assert(El.coat(b, 'oil_fire').ok && El.coatings(c, 'oil_fire') === 8, 'and each costs a coating');
  for (var i = 0; i < 3; i++) { b = fight({}); El.coat(b, 'oil_fire'); }
  eq([c.oils.open.oil_fire, El.coatings(c, 'oil_fire')], [undefined, 5], 'an emptied flask leaves no entry');
})();

(function automatic() {
  var c = hero();
  function coatFor(res, autos) {
    c.inventory = [];
    ['oil_fire_weak', 'oil_fire', 'oil_water', 'oil_water_weak'].forEach(function (id) { give(c, id); });
    c.oils = { open: {}, auto: [] };
    autos.forEach(function (id) { El.setAuto(c, id, true); });
    Game.state.battle = null;
    var def = Game.Battle.getMonsterDef('plains_wild_boar');
    var kept = def.resistances;
    def.resistances = res;
    var b = Bt.start('plains_wild_boar');
    def.resistances = kept;
    return b.coat;
  }
  eq(coatFor({ Fire: -0.3 }, []), null, 'off by default');
  eq(coatFor({ Fire: -0.3 }, ['oil_fire']), 'oil_fire', 'automatic on a weakness');
  eq(coatFor({ Fire: 0.3 }, ['oil_fire']), null, 'never without a weakness');
  eq(coatFor({ Fire: -0.2, Water: -0.3 }, ['oil_fire', 'oil_water']), 'oil_water', 'the most damage');
  eq(coatFor({ Fire: -0.2, Water: -0.3 }, ['oil_fire', 'oil_water_weak']), 'oil_fire', 'strength counts');
  eq(coatFor({ Fire: -0.2, Water: -0.2 }, ['oil_water', 'oil_fire']), 'oil_fire', 'element order on a tie');
  eq(coatFor({ Fire: -0.2 }, ['oil_fire_weak', 'oil_fire']), 'oil_fire', 'full before weak');
  El.setAuto(c, 'oil_fire', false);
  eq(c.oils.auto, ['oil_fire_weak'], 'switching off');
})();

// ---------------- Weather ----------------

(function weatherRules() {
  var c = hero();
  Object.keys(Game.Data.elements.areas).forEach(function (areaId) {
    var row = El.areaElements(areaId);
    var count = {};
    for (var p = 0; p < 2000; p++) {
      c.weatherTurn = p * 8;
      var w = El.weatherAt(c, areaId);
      count[w.id] = (count[w.id] || 0) + 1;
      if (p < 20) {
        assert(El.weatherAt(c, areaId, 1).id === (c.weatherTurn += 8, El.weatherAt(c, areaId).id), areaId + ': next period is shown ahead');
      }
    }
    assert(Object.keys(count).every(function (id) { return id === 'calm' || row.weathers.indexOf(id) !== -1; }), areaId + ': only its own two');
    assert(count.calm > 880 && count.calm < 1120, areaId + ': about half calm, got ' + count.calm);
    row.weathers.forEach(function (id) { assert(count[id] > 400, areaId + ': ' + id + ' about a quarter, got ' + count[id]); });
  });
  c.weatherTurn = 3;
  var a = El.weatherAt(c, WOODS).id;
  eq(El.weatherAt(c, WOODS).id, a, 'deterministic');
  c.weatherTurn = 7;
  eq([El.weatherAt(c, WOODS).id, El.turnsLeft(c)], [a, 1], 'one period, one weather');
  c.weatherTurn = 8;
  eq(El.turnsLeft(c), 8, 'a full period');
  eq(El.weatherAt(c, PLAIN).id, 'calm', 'calm without elements');
  weather(c, 'glacial_approach', 'rain');
  eq(El.weatherAt(c, 'glacial_approach').name, 'Snow', 'its own name');
})();

(function environment() {
  var c = hero();
  assert(El.envFor(c, PLAIN) === null && El.envFor(c, 'eldor') === null, 'no env elsewhere');
  weather(c, 'kuraan_fringe_woods', 'heat');
  var env = El.envFor(c, 'kuraan_fringe_woods');
  eq(env.home, { up: 'Fire', down: 'Water' }, 'home');
  eq(env.mods, { Fire: 0.15, Earth: 0.15, Water: -0.15 }, 'held within the cap');
  weather(c, 'gares_riverbanks', 'heat');
  eq(El.envFor(c, 'gares_riverbanks').mods.Fire, 0.05, 'weather and home add up');
  weather(c, WOODS, 'calm');
  eq(El.envFor(c, WOODS).mods, { Earth: 0.1, Wind: -0.1 }, 'home alone');
  eq(El.modText({ Fire: -0.15, Water: 0.15, Earth: 0.05 }), 'Water +15%, Fire −15%, Earth +5%', 'text');
  eq(El.modText({}), '', 'empty text');
})();

(function environmentInBattle() {
  var c = hero();
  c.currentLocation = WOODS;
  weather(c, WOODS, 'calm');
  eq(fight({}).env.mods, { Earth: 0.1, Wind: -0.1 }, 'fixed at the start of the fight');

  // hero spell, burn, detonation, monster technique, companion
  equipTech(c, 'tech_firebolt_1');
  c.currentLocation = PLAIN;
  function spell(mods) {
    var b = fight({});
    b.env = mods && { mods: mods };
    return damageOf(b, function () { Bt.useTech('tech_firebolt_1'); });
  }
  var mitigation = 6 + BALANCE.TECH_PHYSICAL_DEFENSE_SHARE * 10;
  var power = Bt.techEffectivePower(c, Bt.getTech('tech_firebolt_1'));
  eq(spell(null), Math.round(power - mitigation), 'spell without env is unchanged');
  eq(spell({ Fire: 0.15 }), Math.round(power * 1.15 - mitigation), 'spell stronger, before armor');
  eq(spell({ Fire: -0.15 }), Math.round(power * 0.85 - mitigation), 'spell weaker');

  function burn(mods) {
    var b = fight({});
    b.env = mods && { mods: mods };
    b.monster.statuses = [{ type: 'debuff', debuffKind: 'burn', name: 'Burn', power: 100, turnsLeft: 2 }];
    Bt.defend();
    return logged(b, /burns for (\d+)/);
  }
  eq([burn(null), burn({ Fire: 0.15 })], [100, 115], 'burning');

  equipTech(c, 'tech_cmd_conflagration');
  c.techSets[0][0] = 'tech_cmd_conflagration';
  Game.Classes.obtainClass(c, 'conjurer');
  c.lineage = { tier1: 'magician', tier2: null, tier3: null };
  var usable = Game.Classes.isClassTechUsable;
  Game.Classes.isClassTechUsable = function () { return true; };
  Game.Companion.summon(c, 'comp_fire');
  function detonate(mods) {
    var b = fight({});
    b.env = mods && { mods: mods };
    b.monster.statuses = [{ type: 'debuff', debuffKind: 'burn', name: 'Burn', power: 100, turnsLeft: 2 }];
    Bt.useTech('tech_cmd_conflagration');
    return [logged(b, /detonating for (\d+)/), logged(b, /uses Ember Lash on .* for (\d+)/)];
  }
  var plain = detonate(null), strong = detonate({ Fire: 0.15 });
  eq([plain[0], strong[0]], [200, 230], 'detonation');
  assert(plain[1] > 0 && strong[1] > plain[1], 'companion attack stronger: ' + plain[1] + ' -> ' + strong[1]);
  Game.Classes.isClassTechUsable = usable;
  c.companion = null;

  var fireTech = Game.Data.techs.filter(function (t) { return t.monsterOnly && t.grade === 'Fire' && !t.vsCompanion; })[0]
    || Game.Data.techs.filter(function (t) { return t.monsterOnly && t.grade; })[0];
  function monsterHit(mods) {
    var b = fight({});
    b.env = mods && { mods: mods };
    b.monster.techs = [fireTech.id];
    b.monster.damage = 400;
    rng(0.4);
    var before = c.hitPoints;
    Bt.defend();
    rng(0.5);
    return before - c.hitPoints;
  }
  var mods = {};
  mods[fireTech.grade] = 0.15;
  var normal = monsterHit(null);
  assert(monsterHit(mods) > normal, 'a monster technique is strengthened');
  mods[fireTech.grade] = -0.15;
  assert(monsterHit(mods) < normal, 'and weakened');
})();

(function calmChangesNothing() {
  function run(areaId) {
    var c = hero();
    if (areaId !== PLAIN) weather(c, areaId, 'calm');
    else c.weatherTurn = 0;
    c.currentLocation = areaId;
    seeded(11);
    Game.state.battle = null;
    var start = draws;
    var b = Bt.start('plains_wild_boar');
    b.monster.hp = b.monster.hpMax = 100000;
    b.monster.energy = 100000;
    for (var i = 0; i < 12; i++) Bt.attack();
    return { draws: draws - start, hp: b.monster.hp, hero: c.hitPoints };
  }
  eq(run(WOODS), run(PLAIN), 'uncoated in calm: same draws and damage');
})();

// ---------------- Turns ----------------

(function turns() {
  var c = hero(30);
  c.currentLocation = WOODS;
  function turnsAfter(fn) {
    var before = c.weatherTurn;
    Game.state.battle = null;
    fn();
    return c.weatherTurn - before;
  }
  rng(0.99);
  eq(turnsAfter(function () { W.hunt(); }), 1, 'a hunt that finds nothing');
  rng(0.5);
  eq(turnsAfter(function () { W.hunt(); }), 1, 'a hunt with a fight');
  eq(c.weatherTurn > 0 && JSON.parse(store.herorpg_save).state.character.weatherTurn, c.weatherTurn, 'and it is saved');
  var before = c.weatherTurn;
  W.hunt(); W.camp(); W.forage();
  eq(c.weatherTurn, before, 'refused during a battle');
  rng(0.99);
  eq(turnsAfter(function () { W.forage(); }), 1, 'forage');
  eq(turnsAfter(function () { W.camp(); }), 1, 'camp');
  rng(0);
  eq(turnsAfter(function () { W.camp(); }), 1, 'a camp with an ambush, counted once');
  Game.state.battle = null;
  c.currentLocation = 'eldor';
  eq(turnsAfter(function () { W.hunt(); W.camp(); W.forage(); }), 0, 'refused in town');

  // the fight starts in the weather that was shown
  c = hero(30);
  c.currentLocation = WOODS;
  weather(c, WOODS, 'rain');
  c.weatherTurn += 7;
  var shown = El.weatherAt(c, WOODS).id;
  rng(0.5);
  var r = W.hunt();
  eq(r.battle.env.weather, shown, 'the battle has the weather of the screen');
})();

function eidolonWith(effect) {
  return Game.Data.eidolons.filter(function (d) { return d.gift.effect === effect || d.second.effect === effect; })[0].id;
}

(function waitingHunts() {
  var c = hero(30);
  c.currentLocation = WOODS;
  var id = eidolonWith('huntChoice');
  c.eidolons.owned[id] = { rank: 3, name: '', deed: 0, seen: [], memories: [] };
  c.eidolons.bound = [id];
  for (var p = 0; p < 40; p++) {
    c.weatherTurn = p * 8;
    seeded(p + 1);
    Game.state.battle = null;
    W.dropPendingHunt();
    var r = W.hunt();
    if (r.choice) {
      eq(r.choice.length, r.choice.filter(function (m, i) { return r.choice.indexOf(m) === i; }).length, 'never the same monster twice');
      eq(c.weatherTurn, p * 8, 'a choice does not tick');
      W.hunt();
      eq(c.weatherTurn, p * 8, 'nor asking again');
      rng(0.99);
      W.huntPick(r.choice[0]);
      eq(c.weatherTurn, p * 8 + 1, 'ticks when settled');
    }
  }

  var seer = eidolonWith('championSeen');
  c.eidolons.owned[seer] = { rank: 3, name: '', deed: 0, seen: [], memories: [] };
  c.eidolons.bound = [seer];
  c.weatherTurn = 0;
  Game.state.battle = null;
  rng([0.1, 0, 0, 0]);
  var seen = W.hunt();
  assert(!!seen.champion, 'a Champion waits');
  eq(c.weatherTurn, 0, 'a waiting Champion does not tick');
  W.huntChampion(false);
  eq(c.weatherTurn, 1, 'declining ticks');
})();

// ---------------- Encounters and foraging ----------------

(function encounters() {
  var c = hero(30);
  var area = W.getArea(WOODS);
  var ids = area.monsters.filter(function (m) { return !Game.Battle.getMonsterDef(m).boss; });
  weather(c, WOODS, 'calm');
  eq(El.huntPool(c, area, ids), ids, 'calm: the same list');
  var found = 0;
  Object.keys(Game.Data.elements.areas).forEach(function (areaId) {
    var a = W.getArea(areaId);
    var pool = a.monsters.filter(function (m) { return !Game.Battle.getMonsterDef(m).boss; });
    El.areaElements(areaId).weathers.forEach(function (w) {
      weather(c, areaId, w);
      var got = El.huntPool(c, a, pool);
      pool.forEach(function (m) {
        var double = Game.Data.elements.weathers[w].up.indexOf(Game.Data.ownElement(Game.Battle.getMonsterDef(m))) !== -1;
        if (double) found++;
        assert(got.filter(function (x) { return x === m; }).length === (double ? 2 : 1), areaId + ' ' + w + ': ' + m);
      });
    });
  });
  assert(found > 0, 'some monsters are drawn out');
})();

(function forageEssence() {
  var c = hero(50);
  var areaId = 'kuraan_fringe_woods';
  c.currentLocation = areaId;
  function forage(w, essenceRoll) {
    weather(c, areaId, w);
    c.inventory = [];
    Game.state.battle = null;
    rng(essenceRoll === null ? [0.99, 0.99] : [0.99, essenceRoll, 0.99]);
    var start = draws;
    var r = W.forage();
    return { draws: draws - start, items: c.inventory.slice(), message: r.message };
  }
  var calm = forage('calm', null);
  eq([calm.draws, calm.items], [2, []], 'calm: no extra roll');
  var fire = forage('heat', 0.1);
  eq([fire.draws, fire.items], [3, ['essence_fire']], 'dry heat, lower half');
  eq(fire.message, 'You forage and find: Fire Essence.', 'named like other finds');
  eq(forage('heat', 0.3).items, ['essence_earth'], 'dry heat, upper half');
  eq(forage('heat', 0.5).items, [], 'above the chance');
  eq(forage('rain', 0.49).items, ['essence_water'], 'rain');
  c.strength = -1000;
  eq(forage('rain', 0.1).message.indexOf('left behind') !== -1, true, 'overflow is reported');
})();

// ---------------- Save ----------------

(function save() {
  var c = hero();
  eq([c.oils, c.weatherTurn], [{ open: {}, auto: [] }, 0], 'create() has the fields');
  var old = JSON.parse(JSON.stringify(c));
  delete old.oils;
  delete old.weatherTurn;
  old.someLaterField = 7;
  store = { herorpg_save: JSON.stringify({ version: 16, state: { character: old } }) };
  var loaded = Game.Save.load().character;
  eq([loaded.oils, loaded.weatherTurn, loaded.someLaterField], [{ open: {}, auto: [] }, 0, 7], 'v16 gains the fields');
  delete loaded.oils;
  delete loaded.weatherTurn;
  eq(loaded, old, 'and nothing else changes');
  var v1 = { race: 'Human', name: 'Old', gender: 'Male', level: 3, hitPoints: 20, hitPointsMax: 30, skills: c.skills };
  store = { herorpg_save: JSON.stringify({ version: 1, state: { character: v1 } }) };
  var chain = Game.Save.load();
  eq(chain && [chain.character.oils, chain.character.weatherTurn], [{ open: {}, auto: [] }, 0], 'full v1 -> v18 chain');
  chain.character.oils = { open: { oil_fire: 2 }, auto: ['oil_fire'] };
  chain.character.weatherTurn = 41;
  Game.Save.save(chain);
  eq(JSON.parse(store.herorpg_save).version, 18, 'resaves as 18');
  var back = Game.Save.load().character;
  eq([back.oils, back.weatherTurn], [{ open: { oil_fire: 2 }, auto: ['oil_fire'] }, 41], 'round trip');
})();

console.log(passes + ' passed, ' + failures + ' failed');
process.exit(failures ? 1 : 0);
