// Interface pass over creation, techs, shrine, synthesis, class-tech labels and data text
// (docs/REVIEW-2026-07-11.md UX #12, #16, #18, #19, #21). DOM checks run on tests/fakedom.js.

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');
var base = path.join(repoRoot, 'js');

var document = new FakeDom.FakeDocument();
var maincontent = document.createElement('div');
document.registerId('maincontent', maincontent);
global.document = document;

var store = {};
var confirms = [];
var confirmAnswer = true;
global.window = {
  document: document,
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  },
  confirm: function (m) { confirms.push(m); return confirmAnswer; }
};

// The suite must not pass by ending early.
var finished = false;
process.on('exit', function () {
  if (!finished) { console.error('FAIL: suite ended before its last check'); process.exitCode = 1; }
});

['balance.js', 'data/items.js', 'data/monsters.js', 'data/techs.js', 'data/areas.js',
  'data/changelog.js', 'data/recipes.js', 'data/quests.js', 'data/story.js', 'data/classes.js',
  'data/statinfo.js', 'data/companions.js', 'data/shrine.js', 'core/character.js',
  'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/classes.js', 'core/quests.js',
  'core/world.js', 'core/save.js', 'ui/icons.js', 'ui/screens.js', 'ui/infobox.js', 'ui/wiki.js'
].forEach(function (rel) {
  vm.runInThisContext(fs.readFileSync(path.join(base, rel), 'utf8'), { filename: rel });
});

var Game = global.window.Game;
var toasts = [];
Game.UI.toast = function (m) { toasts.push(m); };
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};

var failures = 0;
var passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { passes++; console.log('PASS: ' + msg); }
}
function buttons(label, node) {
  return (node || maincontent).queryAllByTag('button').filter(function (b) { return b.textContent === label; });
}
function text() { return maincontent.textContent; }

// ---------------------------------------------------------------------------
console.log('\n=== Creation: skills explained ===');

BALANCE.SKILLS.forEach(function (skill) {
  var info = Game.Data.skillInfo[skill];
  var group = info && Game.Data.skillGroups.filter(function (g) { return g.name === info.group; })[0];
  assert(!!(info && info.summary && group), 'skillInfo has a summary and a known group for ' + skill);
});

Game.Screens.navigate('creation');
maincontent.queryAllByClass('race-choice')[0].click();
buttons('Next')[0].click();

function skillRow(skill) {
  return maincontent.queryAllByClass('skillpoint-row').filter(function (r) {
    return r.queryAllByClass('sp-name')[0].textContent === skill;
  })[0];
}
function plus(skill) { buttons('+', skillRow(skill))[0].click(); }
function starter() { return maincontent.queryAllByClass('starter-weapon')[0].textContent; }

assert(maincontent.queryAllByClass('skillpoint-row').length === BALANCE.SKILLS.length, 'one row per skill');
assert(skillRow('Heavy Armor').textContent.indexOf(Game.Data.skillInfo['Heavy Armor'].summary) !== -1,
  'summary is in the row, not behind a tap');
assert(starter() === 'Starting weapon: Rusty Shortblade', 'no weapon points: sword, got ' + starter());
assert(text().indexOf('Spend 5 more points to continue.') !== -1, 'says why Next is disabled');
plus('Knives'); plus('Knives');
assert(starter().indexOf(Game.Inventory.getItem('knife_worn_dagger').name) !== -1, 'starter weapon follows the points');
plus('Rods'); plus('Rods'); plus('Rods');
assert(starter().indexOf(Game.Inventory.getItem('rod_apprentice_wand').name) !== -1, 'highest weapon skill wins');
assert(text().indexOf('All points spent.') !== -1 && !buttons('Next')[0].disabled, 'Next enabled when spent');

// The helper and grantStarterKit agree, including ties and the no-weapon fallback.
[{}, { 'Dodge': 3 }, { 'Polearms': 2, 'Knives': 2 }, { 'Hand to Hand': 3, 'Swords': 2 }, { 'Rods': 1 }].forEach(function (points) {
  var c = Game.Character.create({ race: 'Human', name: 'T', gender: 'Male', skillPoints: points });
  if (!c.equipment.weapon) Game.Inventory.grantStarterKit(c);
  assert(c.equipment.weapon === Game.Inventory.starterWeaponId(points),
    'kit weapon matches helper for ' + JSON.stringify(points) + ': ' + c.equipment.weapon);
});

// ---------------------------------------------------------------------------
finished = true;
console.log('\n' + passes + ' passed, ' + failures + ' failed');
if (failures) process.exit(1);
