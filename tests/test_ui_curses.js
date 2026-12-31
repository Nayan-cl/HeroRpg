// Cursed item screens (docs/SPEC-CURSED-QUESTS.md section 5), through fakedom.
var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');
var base = path.join(repoRoot, 'js');

var document = new FakeDom.FakeDocument();
['maincontent', 'navlist', 'statusbars', 'savepanel'].forEach(function (id) {
  var node = document.createElement('div');
  node.style = {};
  document.registerId(id, node);
});
document.body = document.createElement('body');

var store = {};
global.document = document;
global.window = {
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  },
  btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
  atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); }
};
global.window.document = document;
var toasts = [];
global.alert = global.window.alert = function (m) { toasts.push(m); };
var asked = [];
var answer = true;
global.confirm = global.window.confirm = function (m) { asked.push(m); return answer; };

['balance', 'data/items', 'data/monsters', 'data/techs', 'data/areas', 'data/shrine', 'data/recipes',
  'data/quests', 'data/roadquests', 'data/curses', 'data/classes', 'data/statinfo', 'data/companions', 'data/relics', 'data/trials', 'data/bounties',
  'data/codex', 'data/eidolons', 'data/battlescenes', 'core/character',
  'core/inventory', 'core/battle', 'core/companion', 'core/world', 'core/trip', 'core/quests', 'core/curses', 'core/classes',
  'core/relics', 'core/bounties', 'core/codex', 'core/eidolons', 'core/arena', 'core/save', 'ui/icons',
  'ui/battlescene'
].concat(require('./screen_files.js').map(function (f) { return f.slice(0, -3); }), [
  'ui/eidolons', 'ui/dragdrop', 'ui/infobox', 'ui/wiki'
]).forEach(function (name) {
  vm.runInThisContext(fs.readFileSync(path.join(base, name + '.js'), 'utf8'), { filename: name + '.js' });
});

var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};
Game.UI.toast = function (m) { toasts.push(m); };
Game.UI.BattleScene.preload = function () {};

var failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { console.log('PASS: ' + msg); }
}
var finished = false;
process.on('exit', function () {
  if (!finished) { console.error('FAIL: test_ui_curses ended early'); process.exitCode = 1; }
});

var mc = document.getElementById('maincontent');
function has(s) { return mc.textContent.indexOf(s) !== -1; }
function buttons(label, node) {
  return (node || mc).queryAllByTag('button').filter(function (b) { return b.textContent === label; });
}
function button(label, node) { return buttons(label, node)[0] || null; }
function go(screen) { Game.Screens.navigate(screen); }
function tab(name) {
  mc.queryAllByClass('infobox-tab').filter(function (t) { return t.textContent.indexOf(name) === 0; })[0].click();
}

var CIRCLET = 'ring_of_the_hollow_king', QUIET = 'light_head_quiet_king_circlet', NAME = 'Circlet of the Hollow King';

function hero(place) {
  var c = Game.Character.create({ race: 'Human', name: 'Keeper', gender: 'Male', skillPoints: { Swords: 3 } });
  c.level = 50;
  c.tutorial.status = 'off';
  c.inventory = [];
  c.currentLocation = place || 'eldor';
  Game.Character.recalcDerived(c);
  c.hitPoints = c.hitPointsMax;
  Game.state.character = c;
  Game.state.battle = null;
  return c;
}

// ---------------- Inventory: the question ----------------

var c = hero();
var full = c.hitPointsMax;
c.inventory.push(CIRCLET);
go('inventory');
answer = false;
button('Equip').click();
assert(asked.length === 1 && asked[0] === 'Circlet of the Hollow King is cursed. Once it is on, it stays on until you break its curse ' +
  'or pay a Spirit Shrine 210 gold to take it off. While you wear it, your maximum HP is 5% lower. Put it on?', 'the question: ' + asked[0]);
assert(c.equipment.head === null && !c.curses[CIRCLET], 'no: nothing happens');
answer = true;
toasts.length = 0;
button('Equip').click();
assert(c.equipment.head === CIRCLET && c.hitPointsMax < full, 'yes: it goes on');
assert(toasts.indexOf('Quest started: A Crown Without a House. See your Journal.') !== -1, 'quest started is said');

asked.length = 0;
c.inventory.push(CIRCLET);
go('inventory');
toasts.length = 0;
button('Equip').click();
assert(asked.length === 0 && /Cannot equip/.test(toasts.join()), 'a locked slot is refused without a question');

c = hero();
c.level = 1;
c.inventory.push(CIRCLET);
go('inventory');
asked.length = 0;
button('Equip').click();
assert(asked.length === 0 && c.equipment.head === null, 'no question when the level is too low');

// ---------------- Journal ----------------

c = hero();
go('journal');
tab('Active');
assert(has('No active quests.'), 'empty Journal');
c.inventory.push(CIRCLET);
Game.Inventory.equip(c, CIRCLET);
go('journal');
assert(!has('No active quests.') && has('Cursed items') && has('A Crown Without a House') && has(NAME), 'a cursed block');
assert(has('Active (0/4)'), 'not counted');
assert(has('Ridge Hounds slain: 0/5') || has('slain: 0/5'), 'kill line');
assert(has('[ ] Kneeling Stone of the Guard') && has('(after the rest)'), 'waiting touch lines');
assert(!button('Cancel'), 'no Cancel');
for (var i = 0; i < 5; i++) Game.Curses.recordKill('foothills_ridge_hound');
go('journal');
assert(has('slain: 5/5') && !has('(after the rest)'), 'open touch lines');

// ---------------- Explore ----------------

c.currentLocation = 'estari_ruins';
Game.Battle._rng = function () { return 0.99; }; // only finds
Game.Trip.start();
for (var turn = 0; turn < 8 && Game.Trip.get().phase === 'walk'; turn++) Game.Trip.advance(4000);
go('explore');
assert(has('Kneeling Stone of the Mason') && has('Your quest speaks of this place: A Crown Without a House'), 'the place turns up on a trip');
button('Touch it').click();
assert(c.curses[CIRCLET].progress.touched.estari_ruins && !button('Touch it'), 'touched and gone');
Game.Trip.stop();

go('journal');
assert(has('[x] Kneeling Stone of the Mason'), 'ticked');
c.equipment.head = null;
c.inventory.push(CIRCLET);
go('journal');
assert(has('Put the ' + NAME + ' on to go on with this quest.'), 'hint when not worn');
c.inventory.pop();
go('journal');
assert(has('No active quests.'), 'hidden without a copy');
c.equipment.head = CIRCLET;

// ---------------- Shrine ----------------

function openShrine() {
  c.currentLocation = 'eldor';
  Game.Screens.openTownFacility('shrine');
}
c = hero();
openShrine();
assert(has('Cursed Items') && has('No cursed items.'), 'empty state');
c.inventory.push(CIRCLET);
Game.Inventory.equip(c, CIRCLET);
openShrine();
assert(button('Take off').getAttribute('disabled') && has('Need 210g more.'), 'too poor');
Game.Character.addGold(c, 1000);
openShrine();
assert(has('210 gold') && has('Your quest progress is kept.'), 'fee and note');
button('Take off').click();
assert(c.equipment.head === null && has('No cursed items.'), 'taken off');

Game.Inventory.equip(c, CIRCLET);
for (var k = 0; k < 5; k++) Game.Curses.recordKill('foothills_ridge_hound');
c.curses[CIRCLET].progress.touched = { northern_foothills: true, estari_ruins: true, plains_of_averast: true };
go('journal');
assert(has('Go to a Spirit Shrine to break the curse: Royal City of Eldor'), 'ready hint');
openShrine();
assert(!button('Take off') && !button('Purify'), 'only Break when ready');
toasts.length = 0;
button('Break the curse').click();
assert(c.equipment.head === QUIET, 'broken');
var win = document.body.textContent + toasts.join();
assert(win.indexOf('Three stones crack') !== -1 && win.indexOf('Circlet of the Quiet King') !== -1, 'completion shown');
if (Game.Infobox.close) Game.Infobox.close();

go('journal');
tab('Completed');
assert(has('A Crown Without a House') && has('Three stones crack'), 'Completed tab');
tab('Active');

c.inventory.push(CIRCLET);
openShrine();
assert(has(NAME + ' (in your pack)') && button('Purify'), 'carried copy can be purified');
button('Purify').click();
assert(c.inventory.indexOf(CIRCLET) === -1 && c.inventory.indexOf(QUIET) !== -1, 'purified in the pack');
c.inventory.push(CIRCLET);
Game.Inventory.equip(c, CIRCLET);
openShrine();
assert(button('Purify') && !button('Take off'), 'worn later copy: Purify');
button('Purify').click();
assert(c.equipment.head === QUIET, 'purified in the slot');

// ---------------- Item window ----------------

Game.Infobox.open(Game.Inventory.getItem(CIRCLET), c);
var text = document.body.textContent;
assert(text.indexOf('Cursed: stays on, maximum HP -5% while worn') !== -1, 'cursed line');
assert(text.indexOf('PurifiedCirclet of the Quiet King') !== -1, 'purified name');
Game.Infobox.close();
Game.Infobox.open(Game.Inventory.getItem('hth_matriarchs_fang_wraps'), c);
assert(document.body.textContent.indexOf('maximum HP -10% while worn') !== -1, 'weapon share');
Game.Infobox.close();

finished = true;
console.log(failures ? failures + ' FAILURE(S)' : 'All cursed item screen tests passed.');
process.exit(failures ? 1 : 0);
