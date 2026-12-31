// Hunter's Notes on screen (docs/SPEC-HUNTERS-NOTES.md): the three views, the victory panel and the Status row.

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var base = path.resolve(__dirname, '..', 'js');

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
global.alert = global.window.alert = function () {};
var scrolled = 0;
global.window.scrollTo = function () { scrolled++; };

['balance', 'data/items', 'data/monsters', 'data/techs', 'data/areas', 'data/shrine', 'data/recipes',
  'data/quests', 'data/roadquests', 'data/knownground', 'data/hunternotes', 'data/classes', 'data/statinfo', 'data/companions',
  'data/relics', 'data/trials', 'data/bounties', 'data/codex', 'data/eidolons', 'data/elements', 'data/battlescenes',
  'core/character', 'core/inventory', 'core/battle', 'core/companion', 'core/world', 'core/trip', 'core/notes', 'core/quests',
  'core/classes', 'core/relics', 'core/bounties', 'core/codex', 'core/eidolons', 'core/elements', 'core/arena', 'core/save',
  'ui/icons', 'ui/battlescene'
].concat(require('./screen_files.js').map(function (f) { return f.slice(0, -3); }), ['ui/infobox']).forEach(function (name) {
  vm.runInThisContext(fs.readFileSync(path.join(base, name + '.js'), 'utf8'), { filename: name + '.js' });
});

var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};
Game.UI.toast = function () {};
Game.UI.BattleScene.preload = function () {};

var failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { console.log('PASS: ' + msg); }
}
var plainElement = document.createElement;
document.createElement = function (tag) { var n = plainElement.call(document, tag); n.style = n.style || {}; return n; };

function main() { return document.getElementById('maincontent'); }
function rows(cls) { return main().queryAllByClass(cls); }
function has(s) { return main().textContent.indexOf(s) !== -1; }
function cell(name) { return rows('notes-cell').filter(function (b) { return b.textContent.indexOf(name) !== -1; })[0]; }
function clean() { assert(!/undefined|NaN/.test(main().textContent), 'no stray words'); }
function N() { return Game.Notes; }

var c = Game.Character.create({ name: 'Mira', race: 'Human', gender: 'Female' });
c.level = 3;
c.currentLocation = 'plains_of_averast';
Game.state = { character: c, battle: null };

// ---- Chapters ----
Game.Screens.openTab('journal', 'notes');
assert(rows('notes-chapter').length > 0 && rows('notes-chapter')[0].tagName === 'BUTTON', 'chapters are buttons');
assert(has('No hunter rank yet.') && has('Tracker at 10.'), 'the rank line');
assert(has('Pages full: 0 of 6. Mastered: 0'), 'progress of a chapter');
var chapters = N().chapters();
var shut = chapters.filter(function (ch) { return ch.areaId && Game.World.getArea(ch.areaId).minLevel > c.level; }).length;
assert(has(shut + ' more chapters open as you travel.') && rows('notes-chapter').length === chapters.length - shut, 'areas ahead are only counted');
assert(Game.Screens.menuTabs('journal').list.some(function (p) { return p[0] === 'notes' && p[1] === 'Hunter\'s Notes'; }), 'the menu label');
clean();

// ---- A chapter ----
var rat = Game.Battle.getMonsterDef('plains_field_rat');
N().meet(c, rat.id).wins = 1;
rows('notes-chapter')[0].click();
assert(rows('notes-cell').length === 6 && rows('notes-cell')[0].tagName === 'BUTTON', 'a cell for every monster');
assert(cell(rat.name) && cell(rat.name).textContent.indexOf('1 win') !== -1, 'the met monster');
assert(rows('notes-unmet').length === 5 && cell('A legend') && cell('Level '), 'silhouettes');
assert(rows('notes-figure').length === 6 && rows('notes-back').length === 6, 'figures on backdrops');
clean();

// ---- A page ----
var scrolls = scrolled;
cell(rat.name).click();
assert(scrolled === scrolls + 1, 'a page opens at the top');
assert(has(rat.name) && has('Level ' + rat.level) && has(rat.desc) && has('Weak to: ') && has('Resists: '), 'what a meeting shows');
assert(has('How it fights') && !has('not seen enough'), 'how it fights after one win');
assert(has('What it drops') && has('Common item') && has('Your record') && has('Wins: 1') && has('Champions beaten: 0'), 'drops and record');
assert(has('At 2 wins: common drops.'), 'what comes next');
assert(rows('notes-stamp').length === 0 && !has('Your own note'), 'no stamp yet');
clean();
var e = N().entry(c, rat.id);
e.wins = 25;
Game.Screens.navigate('journal');
assert(has('To master it: 25 wins, 3 of them against a Champion.'), 'what mastering takes');
e.champions = 3;
Game.Screens.navigate('journal');
assert(rows('notes-stamp').length === 1 && has('Your own note') && has(Game.Data.hunterNotes[rat.id]), 'mastered: stamp and note');
assert(!has('Common item') && has('%'), 'every drop known');
clean();

// Every page renders, unmet and full.
chapters.forEach(function (ch) {
  ch.monsters.forEach(function (id) {
    c.level = 100;
    delete c.notes.monsters[id];
    Game.Screens.openTab('journal', 'notes');
    var open = rows('notes-chapter').filter(function (b) { return b.textContent.indexOf(ch.name) === 0; })[0];
    open.click();
    rows('notes-cell')[ch.monsters.indexOf(id)].click();
    var unmet = has('Not met yet');
    N().meet(c, id).wins = 30;
    N().entry(c, id).champions = 3;
    Game.Screens.navigate('journal');
    var bad = /undefined|NaN/.test(main().textContent);
    if (!unmet || bad || rows('notes-stamp').length !== 1) assert(false, 'page of ' + id + ' in ' + ch.id);
  });
});
assert(true, 'every page renders');

// ---- Opening from the menu starts at the chapter list ----
Game.Screens.openFromMenu('journal');
assert(rows('notes-chapter').length > 0 && rows('notes-cell').length === 0, 'back at the chapters');

// ---- Status ----
c.notes = { monsters: {}, paid: {} };
Game.Screens.navigate('status');
assert(!has('Hunter rank'), 'no row without a rank');
N().allPages().slice(0, 10).forEach(function (id) { var x = N().meet(c, id); x.wins = 30; x.champions = 3; });
Game.Screens.navigate('status');
assert(has('Hunter rank') && has('Tracker'), 'the rank beside the kills');

// ---- The victory panel ----
function fight(level) {
  c.level = level;
  c.notes = { monsters: {}, paid: {} };
  c.dexterity = 999;
  c.strength = 999;
  c.hitPoints = c.hitPointsMax = 9999;
  Game.Battle._rng = function () { return 0.99; };
  Game.state.battle = null;
  var b = Game.Battle.start(rat.id);
  b.monster.hp = 1;
  b.monster.dexterity = 0;
  Game.Battle._rng = function () { return 0.5; };
  Game.Battle.attack();
  Game.Screens.navigate('battle');
  return b;
}
[3, 90].forEach(function (level) {
  fight(level);
  var news = rows('notes-news')[0];
  assert(news && news.textContent.indexOf('Hunter\'s Notes') === 0 && news.textContent.indexOf(rat.name + ': how it fights.') !== -1,
    'the news on the victory panel at level ' + level);
  clean();
  Game.Battle.endBattle();
});

if (failures) { console.error(failures + ' failed'); process.exit(1); }
