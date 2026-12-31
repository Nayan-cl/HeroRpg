// Charms on screen (docs/SPEC-CHARMS.md section 4): the Inventory tab, the news, the wiki and the fight screen.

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
global.window.scrollTo = function () {};

['balance', 'data/items', 'data/monsters', 'data/techs', 'data/areas', 'data/shrine', 'data/recipes',
  'data/quests', 'data/roadquests', 'data/knownground', 'data/hunternotes', 'data/classes', 'data/statinfo', 'data/companions',
  'data/relics', 'data/charms', 'data/trials', 'data/bounties', 'data/codex', 'data/eidolons', 'data/elements', 'data/battlescenes',
  'data/curses',
  'core/character', 'core/inventory', 'core/battle', 'core/companion', 'core/world', 'core/trip', 'core/notes', 'core/quests',
  'core/curses', 'core/classes', 'core/relics', 'core/charms', 'core/bounties', 'core/codex', 'core/eidolons', 'core/elements',
  'core/arena', 'core/save', 'ui/icons', 'ui/battlescene', 'ui/dragdrop'
].concat(require('./screen_files.js').map(function (f) { return f.slice(0, -3); }), ['ui/infobox']).forEach(function (name) {
  vm.runInThisContext(fs.readFileSync(path.join(base, name + '.js'), 'utf8'), { filename: name + '.js' });
});

var Game = global.window.Game;
var toasts = [];
Game.state = { character: null };
// As in index.html.
Game.persist = function () { if (Game.UI.charmNews) Game.UI.charmNews(); Game.Save.save(Game.state); };
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};
Game.UI.toast = function (m) { toasts.push(String(m)); };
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
function clean() { assert(!/undefined|NaN/.test(main().textContent), 'no stray words'); }
function button(label, within) {
  return (within || main()).queryAllByTag('button').filter(function (b) { return b.textContent === label; })[0];
}
function def(id) { return Game.Charms.def(id); }
function card(id) {
  return rows('charm-card').filter(function (n) { return n.textContent.indexOf(def(id).name) === 0; })[0];
}
function hero(more) {
  var c = Game.Character.create({ name: 'Mira', race: 'Human', gender: 'Female', skillPoints: { Swords: 3 } });
  c.level = 3;
  c.currentLocation = 'plains_of_averast';
  Object.assign(c, more || {});
  Game.state = { character: c, battle: null };
  toasts = [];
  return c;
}
var ALL = Game.Data.charms;

// ---- The tabs ----
var c = hero();
Game.Screens.openFromMenu('inventory');
var tabs = Game.Screens.menuTabs('inventory');
assert(tabs && tabs.list.map(function (p) { return p[1]; }).join() === 'Items,Charms', 'Items and Charms, also in the wide menu');
var shown = rows('infobox-tab').map(function (t) { return t.textContent; });
assert(shown.join() === 'Items,Charms' && has('Weight') && rows('charm-card').length === 0, 'opens on the items');
rows('infobox-tab')[1].click();
assert(rows('charm-card').length === 15 && !has('Weight'), 'the Charms page');
assert(tabs.get() === 'charms' && rows('infobox-tab')[1].className.indexOf('active') !== -1, 'the menu mark follows');
assert(has('0 of 15 Charms.'), 'the count');
Game.Screens.openFromMenu('inventory');
assert(rows('charm-card').length === 0, 'the menu button opens the items');
Game.Screens.openTab('inventory', 'charms');
assert(rows('charm-card').length === 15, 'the menu entry opens the Charms');

// ---- Locked cards ----
ALL.forEach(function (charm) {
  var n = card(charm.id), p = Game.Charms.progress(c, charm);
  var ok = n && n.textContent.indexOf(charm.goalText) !== -1 && n.textContent.indexOf(p.have + ' of ' + p.need) !== -1 &&
    main().textContent.indexOf(charm.effect) === -1 && n.queryAllByTag('button').length === 0 &&
    n.queryAllByClass('charm-unknown').length === 1;
  if (!ok) assert(false, 'locked card of ' + charm.id + ': ' + (n && n.textContent));
});
assert(true, 'locked cards: goal and progress, no effect, a dark shape, no button');
clean();

// ---- Owned, worn ----
c.charms.owned.charm_twin_knot = true;
Game.Screens.navigate('inventory');
var knot = card('charm_twin_knot');
assert(rows('charm-card')[0] === knot, 'earned ones first');
assert(knot.textContent.indexOf(def('charm_twin_knot').effect) !== -1 && knot.queryAllByClass('charm-unknown').length === 0, 'the effect of an earned one');
assert(button('Wear', knot) && has('1 of 15 Charms.'), 'Wear');
button('Wear', knot).click();
assert(c.charms.worn === 'charm_twin_knot' && card('charm_twin_knot').textContent.indexOf('(worn)') !== -1, 'worn');
assert(JSON.parse(store.herorpg_save).state.character.charms.worn === 'charm_twin_knot', 'and saved');
button('Take Off', card('charm_twin_knot')).click();
assert(c.charms.worn === null && button('Wear', card('charm_twin_knot')), 'taken off');
assert(JSON.parse(store.herorpg_save).state.character.charms.worn === null, 'saved too');

// ---- The Equipment row ----
function charmRow() {
  return rows('equip-row').filter(function (r) { return r.children[0].textContent === 'Charm'; })[0];
}
Game.Screens.openTab('inventory', 'items');
var list = rows('equip-row');
assert(list[list.length - 1] === charmRow() && charmRow().textContent.indexOf('empty') !== -1 && button('Choose', charmRow()),
  'the Equipment list ends with the Charm\'s row');
button('Choose', charmRow()).click();
assert(rows('charm-card').length === 15, 'Choose opens the Charms');
button('Wear', card('charm_twin_knot')).click();
Game.Screens.openTab('inventory', 'items');
assert(charmRow().textContent.indexOf('Twin Knot') !== -1 && button('Change', charmRow()), 'the worn one and Change');
clean();

// ---- The news ----
c = hero({ honor: 100 });
Game.Screens.navigate('status'); // an older hero's first screen
assert(toasts.length === 1 && toasts[0].indexOf('New Charm: Gambler\'s Die. ' + def('charm_gamblers_die').effect) !== -1,
  'news at the first screen: ' + toasts.join(' | '));
assert(c.charms.owned.charm_gamblers_die && JSON.parse(store.herorpg_save).state.character.charms.owned.charm_gamblers_die, 'given and saved');
Game.Screens.navigate('status');
assert(toasts.length === 1, 'told once');
c.skills.Tracking = { level: 25, xp: 0 };
Game.persist();
assert(toasts.length === 2 && toasts[1].indexOf('New Charm: Soft Soles.') === 0, 'news at a save');
function many(n) {
  var more = { honor: 100, skills: { Tracking: { level: 25, xp: 0 }, 'Herb Lore': { level: 25, xp: 0 } } };
  if (n > 3) more.eidolons = { signs: {}, owned: { a: {}, b: {}, c: {}, d: {}, e: {}, f: {} }, bound: [], walking: null, hauntWins: 0 };
  hero(more);
  Game.persist();
  return toasts.join(' | ');
}
var three = many(3);
assert(toasts.length === 1 && three.split('New Charm:').length === 4, 'three are named: ' + three);
var four = many(4);
assert(four === 'You have earned 4 Charms. See Charms in your Inventory.', 'more than three are summed up: ' + four);

// A save that cannot be shown stays as it is (docs/SPEC-UNREADABLE-SAVES.md U8).
hero({ honor: 100 });
store.herorpg_save = 'the old text';
var render = Game.ScreenParts.renderStatus;
Game.ScreenParts.renderStatus = function () { throw new Error('cannot show'); };
try { Game.Screens.navigate('status'); } catch (e) { /* boot() catches this */ }
Game.ScreenParts.renderStatus = render;
assert(store.herorpg_save === 'the old text', 'nothing is saved before the screen could be shown');

// ---- The fight screen ----
var rng = 0.99;
Game.Battle._rng = function () { return rng; };
function fight(charm) {
  var h = hero({ level: 20, dexterity: 100, hitPointsMax: 9999, hitPoints: 9999, energyMax: 1000, energy: 1000 });
  if (charm) { h.charms.owned[charm] = true; h.charms.worn = charm; }
  var b = Game.Battle.start('plains_wild_boar');
  b.monster.hp = b.monster.hpMax = 99999;
  Game.Screens.navigate('battle');
  return b;
}
function titled(start) {
  return main().queryAllByTag('button').filter(function (x) { return String(x.title || x.getAttribute('title')).indexOf(start) === 0; })[0];
}
function title(start) { var x = titled(start); return x ? String(x.title || x.getAttribute('title')) : 'no button ' + start; }

var b = fight('charm_rabbits_foot');
assert(title('Escape') === 'Escape (100%)' && titled('Escape').textContent.indexOf('(100%)') !== -1, 'Escape says 100%: ' + title('Escape'));
Game.Screens.navigate('inventory');
assert(rows('charm-card').length === 0 && has('Wild Boar'), 'no change of Charm during a fight');
fight();
assert(title('Escape').indexOf('100%') === -1, 'not without it');

b = fight('charm_slow_hourglass');
assert(title('Attack with') === 'Attack with your equipped weapon (5 Energy)', 'full price at first: ' + title('Attack with'));
b.facts.rounds = 9;
b.player.energy = 1;
Game.Screens.navigate('battle');
assert(title('Attack with') === 'Attack with your equipped weapon (3 Energy)', 'the price really paid: ' + title('Attack with'));
var defend = main().queryAllByTag('button').filter(function (x) { return x.textContent.indexOf('Defend') !== -1; })[0];
assert(defend && !defend.disabled, 'Defend is open with 1 Energy when it costs 1');

b = fight('charm_twin_knot');
var tech = 'tech_firebolt_1';
b.player.techs.push(tech);
b.player.techSets[0][0] = tech;
b.player.energy = 2;
Game.Screens.navigate('battle');
var open = main().queryAllByTag('button').filter(function (x) { return /Tech/.test(x.textContent); })[0];
if (open) open.click();
var slot = rows('tech-slot')[0];
assert(slot && slot.className.indexOf('castable') !== -1 && String(slot.title || slot.getAttribute('title')).indexOf('(0 energy)') !== -1,
  'the free technique shows 0 and can be cast: ' + (slot && (slot.title || slot.getAttribute('title'))));

b = fight('charm_open_notebook');
assert(rows('next-move').length === 1 && rows('next-move')[0].textContent === 'Next: normal attack', 'the next move: ' + (rows('next-move')[0] || {}).textContent);
b.charge = { mult: 2 };
Game.Screens.navigate('battle');
assert(rows('next-move')[0].textContent === 'Next: charged blow', 'a charge');
clean();
b.phase = 'fled';
Game.Screens.navigate('battle');
assert(rows('next-move').length === 0, 'none after the fight');
fight();
assert(rows('next-move').length === 0, 'none without the Charm');

fight('charm_wardstone');
main().queryAllByTag('button').filter(function (x) { return x.textContent.indexOf('Defend') !== -1; })[0].click();
assert(has('Wardstone: the blow stops'), 'what the Charm did is in the log');

// ---- The wiki ----
vm.runInThisContext(fs.readFileSync(path.join(base, 'ui/wiki.js'), 'utf8'), { filename: 'wiki.js' });
var root = document.createElement('div');
Game.Wiki.render(root);
var links = root.queryAllByTag('a').map(function (a) { return a.getAttribute('href'); });
assert(links.indexOf('#wiki-charms') !== -1, 'the jump list links the Charms');
var whole = root.textContent;
assert(ALL.every(function (ch) { return whole.indexOf(ch.name) !== -1 && whole.indexOf(ch.goalText) !== -1; }), 'every Charm and its goal');
var told = ALL.filter(function (ch) { return whole.indexOf(ch.effect) !== -1; });
assert(told.length === 0, 'no effect text in the wiki: ' + told.map(function (ch) { return ch.id; }));

if (failures) { console.error(failures + ' failed'); process.exit(1); }
process.exit(0);
