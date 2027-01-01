// docs/SPEC-MATCHING-WEAPONS.md: a technique of a weapon skill needs that weapon in the main hand, and every screen says so.
// DOM checks run on tests/fakedom.js.

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');
var base = path.join(path.resolve(__dirname, '..'), 'js');

var document = new FakeDom.FakeDocument();
var maincontent = document.createElement('div');
document.registerId('maincontent', maincontent);
global.document = document;
global.window = { document: document, localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} },
  confirm: function () { return true; } };

// The suite must not pass by ending early.
var finished = false;
process.on('exit', function () {
  if (!finished) { console.error('FAIL: suite ended before its last check'); process.exitCode = 1; }
});

['balance.js', 'data/items.js', 'data/monsters.js', 'data/techs.js', 'data/areas.js',
  'data/changelog.js', 'data/recipes.js', 'data/quests.js', 'data/roadquests.js', 'data/curses.js', 'data/story.js', 'data/classes.js',
  'data/statinfo.js', 'data/companions.js', 'data/shrine.js', 'core/character.js',
  'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/classes.js', 'core/quests.js', 'core/curses.js',
  'core/world.js', 'core/trip.js', 'core/save.js', 'ui/icons.js'].concat(require('./screen_files.js'), ['ui/infobox.js'
]).forEach(function (rel) {
  vm.runInThisContext(fs.readFileSync(path.join(base, rel), 'utf8'), { filename: rel });
});

var Game = global.window.Game;
var toasts = [];
Game.UI.toast = function (m) { toasts.push(m); };
Game.persist = Game.renderNav = Game.renderStatusBars = function () {};
Game.Battle._rng = function () { return 0.5; };

var failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { console.log('PASS: ' + msg); }
}
function hero(points) {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = (points && points[s]) || 0; });
  var c = Game.Character.create({ race: 'Human', name: 'Tester', gender: 'Male', skillPoints: skillPoints });
  c.dexterity = 999; // always first
  Game.state = { character: c };
  return c;
}
function weaponOf(skill) { return Game.Data.items.filter(function (i) { return i.slot === 'weapon' && i.skill === skill; })[0].id; }
function tech(id) { return Game.Data.techs.filter(function (t) { return t.id === id; })[0]; }
function know(c, ids) { c.techs = ids.slice(); c.techSets[0] = ids.concat([null, null, null, null, null, null, null, null]).slice(0, 8); }
// Casts it in a new fight; returns {spent, last message}.
function cast(c, id) {
  Game.state.battle = null;
  c.energy = c.energyMax = 500;
  var b = Game.Battle.start('gares_shellback');
  b.monster.hp = b.monster.hpMax = 1e6;
  var hp = c.hitPoints;
  Game.Battle.useTech(id);
  return { spent: 500 - c.energy, hurt: hp - c.hitPoints, log: b.log.join('\n') };
}

// ---- The rule, for every technique in the game ----
var weaponSkills = Object.keys(BALANCE.TECH_WEAPON_NEEDED);
var itemSkills = {};
Game.Data.items.forEach(function (i) { if (i.slot === 'weapon') itemSkills[i.skill] = true; });
assert(Object.keys(itemSkills).sort().join() === weaponSkills.slice().sort().join(), 'every kind of weapon has its entry: ' + weaponSkills);
var c = hero();
var wrong = [];
var checked = 0;
Game.Data.techs.filter(function (t) { return !t.monsterOnly; }).forEach(function (t) {
  var bound = !t.classOnly && weaponSkills.indexOf(t.skill) !== -1;
  weaponSkills.forEach(function (held) {
    c.equipment = { weapon: weaponOf(held), offhand: null, body: null };
    var missing = Game.Battle.techGearMissing(c, t) || '';
    var refused = /main hand/.test(missing);
    if (refused !== (bound && held !== t.skill)) wrong.push(t.id + ' with ' + held + ': ' + missing);
    checked++;
  });
});
assert(!wrong.length && checked > 500, 'each weapon technique works with its own weapon only, every other technique with any: ' + wrong.slice(0, 3));

// ---- A refused cast costs nothing ----
c = hero();
know(c, ['tech_cleave_1', 'tech_sunder_guard_1', 'tech_crushing_blow', 'tech_vital_strike_1']);
c.equipment.weapon = weaponOf('Polearms');
var r = cast(c, 'tech_cleave_1');
assert(r.spent === 0 && r.hurt === 0 && /You need a sword in your main hand to use Cleave I\./.test(r.log), 'Cleave with a spear is refused, without Energy or a turn');
r = cast(c, 'tech_sunder_guard_1');
assert(r.spent === 0 && /You need a sword/.test(r.log), 'so is a technique that deals no damage');
c.equipment.weapon = weaponOf('Swords');
r = cast(c, 'tech_cleave_1');
assert(r.spent > 0 && /Cleave I/.test(r.log) && !/You need/.test(r.log), 'Cleave with a sword works');
c.equipment.offhand = Game.Data.items.filter(function (i) { return i.slot === 'offhand' && i.skill === 'Knives'; })[0].id;
assert(cast(c, 'tech_vital_strike_1').spent === 0, 'a knife in the offhand is not enough for a knife technique');
c.equipment.offhand = null;
c.equipment.weapon = null;
assert(Game.Battle.techGearMissing(c, tech('tech_crushing_blow')) === 'a weapon in your main hand', 'a class technique still needs some weapon');

// ---- A new hero can use what they start with ----
var unusable = [];
var two = BALANCE.SKILLS;
two.forEach(function (a) {
  two.forEach(function (b) {
    if (a === b) return;
    [[3, 2], [2, 2], [2, 3]].forEach(function (pts) {
      var points = {}; points[a] = pts[0]; points[b] = pts[1];
      var h = hero(points);
      h.techs.forEach(function (id) { if (Game.Battle.techGearMissing(h, tech(id))) unusable.push(a + ' ' + b + ': ' + id); });
      if (weaponSkills.indexOf(a) !== -1 && !h.techs.length) unusable.push(a + ' ' + b + ': nothing');
    });
  });
});
assert(!unusable.length, 'every starting technique fits the starting weapon: ' + unusable.slice(0, 3));

// ---- The screens ----
function find(node, cls) { return node.queryAllByClass ? node.queryAllByClass(cls) : []; }
c = hero({ Swords: 3, 'Heavy Armor': 2 });
know(c, ['tech_cleave_1', 'tech_sunder_guard_1', 'tech_crushing_blow']);
Game.Screens.navigate('techs');
assert(!/needs? a /.test(maincontent.textContent), 'the Techs screen says nothing while everything fits');
c.inventory.push(weaponOf('Polearms'));
c.inventory.push(weaponOf('Polearms'));
toasts = [];
Game.ScreenParts.withGearNotice(c, function () { return Game.Inventory.equip(c, weaponOf('Polearms')); });
assert(toasts.length === 1 && toasts[0] === 'Cleave I and Sunder Guard I need a sword in your main hand.', 'putting on a spear names the techniques that stop working: ' + toasts);
toasts = [];
Game.ScreenParts.withGearNotice(c, function () { return Game.Inventory.equip(c, weaponOf('Polearms')); });
assert(!toasts.length, 'and says it only once');
Game.Screens.navigate('techs');
var text = maincontent.textContent;
assert(/Cleave I and Sunder Guard I need a sword in your main hand\./.test(text), 'the Techs screen says it below the set');
assert((text.match(/needs a sword in your main hand/g) || []).length === 2, 'and on both rows, not on Crushing Blow');
Game.Battle.start('gares_shellback');
Game.Screens.navigate('battle');
var slots = maincontent.queryAllByTag('div').filter(function (d) { return / filled/.test(d.className || '') && /tech-slot/.test(d.className); });
var titles = slots.map(function (s) { return (s.title || s.attributes && s.attributes.title) + (/ castable/.test(s.className) ? ' [ready]' : ''); });
assert(slots.length === 3 && /Cleave I — needs a sword in your main hand$/.test(titles[0]) && /\[ready\]$/.test(titles[2]), 'in battle only Crushing Blow is ready: ' + titles);

finished = true;
console.log(failures ? failures + ' FAILURE(S)' : 'All weapon match tests passed.');
process.exit(failures ? 1 : 0);
