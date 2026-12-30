// The Explore screen's pictures of places (docs/SPEC-EXPLORE-PREVIEWS.md), through fakedom.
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
global.confirm = global.window.confirm = function () { return true; };

['balance', 'data/items', 'data/monsters', 'data/techs', 'data/areas', 'data/shrine', 'data/recipes',
  'data/quests', 'data/roadquests', 'data/classes', 'data/statinfo', 'data/companions', 'data/relics', 'data/trials', 'data/bounties',
  'data/codex', 'data/eidolons', 'data/elements', 'data/battlescenes', 'core/character',
  'core/inventory', 'core/battle', 'core/companion', 'core/world', 'core/trip', 'core/quests', 'core/classes',
  'core/relics', 'core/bounties', 'core/codex', 'core/eidolons', 'core/elements', 'core/arena', 'core/save', 'ui/icons',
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

global.window.scrollTo = function () { scrolled++; };

var scrolled = 0, failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { console.log('PASS: ' + msg); }
}
function main() { return document.getElementById('maincontent'); }
function rows(cls) { return main().queryAllByClass(cls); }
function hero(level, at) {
  var c = Game.Character.create({ name: 'Mira', race: 'Human', gender: 'Female' });
  c.level = level;
  c.currentLocation = at;
  Game.state = { character: c, battle: null };
  Game.Screens.navigate('explore');
  return c;
}
function card(name) {
  return rows('dest-card').filter(function (n) { return n.textContent.indexOf(name) === 0; })[0];
}

// ---- Files ----
var data = Game.Data.battleScenes;
Game.Data.areas.forEach(function (area) {
  var art = data.areas[area.id] || data.towns[area.id];
  var file = path.join(repoRoot, 'assets', 'scenes', 'preview_' + area.id + '.webp');
  assert(art && fs.existsSync(file), 'preview exists (tools/cut_previews.py): ' + area.id);
  if (fs.existsSync(file)) assert(fs.statSync(file).size < 40000, 'and is small: ' + area.id);
});

// ---- Destination cards ----
var c = hero(12, 'gares_riverbanks');
assert(rows('dest-card').length === Game.Data.areas.length - 1, 'a card for every other place');
var woods = card('Kuraan Border Woods');
var img = woods.queryAllByClass('place-picture')[0];
assert(img.src === 'assets/scenes/preview_kuraan_border_woods.webp' && img.loading === 'lazy', 'the card loads the small picture near the screen');
assert(woods.queryAllByClass('dest-badge')[0].textContent === 'Lv 6–8', 'with the level range on it');
assert(card('Laik').queryAllByClass('dest-badge')[0].textContent === 'Town', 'a town says Town');
var story = Game.World.getArea('kuraan_border_woods').desc;
assert(main().textContent.indexOf(story) === -1 && main().textContent.indexOf(Game.World.getArea('gares_riverbanks').desc) === -1,
  'no story text on the page');

img.onload();
Game.Screens.navigate('explore');
assert(card('Kuraan Border Woods').queryAllByClass('place-picture')[0].loading !== 'lazy', 'a loaded picture is requested normally');

// ---- Information window ----
var opened = null, openPanel = Game.Infobox.openPanel;
Game.Infobox.openPanel = function (title, build) {
  opened = { title: title, body: document.createElement('div') };
  build(opened.body);
};
woods.queryAllByClass('place-info')[0].click();
assert(opened.title === 'Kuraan Border Woods' && opened.body.textContent.indexOf(story) !== -1, 'the button opens the story');
assert(opened.body.textContent.indexOf('Weather: ') !== -1 && opened.body.textContent.indexOf('Earth is stronger') !== -1, 'with weather and home element');
assert(opened.body.queryAllByClass('place-picture')[0].src === 'assets/scenes/kuraan_border_woods.webp', 'and the large picture');
assert(c.currentLocation === 'gares_riverbanks', 'reading does not travel');
card('Saratus').queryAllByClass('place-info')[0].click();
assert(opened.title === 'Saratus', 'a locked place can be read about');
rows('place-here')[0].queryAllByClass('place-info')[0].click();
assert(opened.title === 'Gares Riverbanks', 'so can the current place');
Game.Infobox.openPanel = openPanel;

// ---- Travel ----
var locked = card('Saratus');
assert(/dest-locked/.test(locked.className) && !locked.queryAllByClass('place-press').length && locked.textContent.indexOf('Requires Level 14') !== -1,
  'a locked place is grey, says why, and its picture does nothing');
card('Kuraan Border Woods').queryAllByClass('place-press')[0].click();
assert(c.currentLocation === 'kuraan_border_woods' && scrolled === 1, 'the picture travels and the page goes to the top');
card('Laik').queryAllByTag('button').filter(function (b) { return b.textContent === 'Explore'; })[0].click();
assert(c.currentLocation === 'laik' && scrolled === 2, 'so does the button');

// ---- Current place ----
var here = rows('place-here')[0];
assert(here.queryAllByClass('place-picture')[0].src === 'assets/scenes/town_laik.webp', 'the current place shows its large picture');
assert(!here.queryAllByClass('dest-badge').length && here.queryAllByTag('button').length === 1, 'a town has only the information button there');
here.queryAllByClass('place-press')[0].click();
assert(Game.Screens.getCurrentScreen() === 'town', 'its picture leads into the town');

// ---- Without art ----
delete data.areas.kuraan_border_woods;
hero(12, 'kuraan_border_woods');
assert(rows('place-here')[0].textContent.indexOf('Kuraan Border Woods') === 0 && !rows('place-here')[0].queryAllByClass('place-picture').length,
  'a place without art keeps its name');
var broken = card('Estari Ruins').queryAllByClass('place-picture')[0];
broken.onerror();
assert(broken.className === 'bscene-off' && card('Estari Ruins').textContent.indexOf('Estari Ruins') === 0, 'a picture that fails is hidden');

console.log(failures ? failures + ' FAILED' : 'All Explore picture tests passed');
process.exitCode = failures ? 1 : 0;
