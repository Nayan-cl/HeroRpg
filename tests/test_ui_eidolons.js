// Eidolon screens (docs/SPEC-EIDOLONS.md section 9), through fakedom.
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
  'data/quests', 'data/curses', 'data/classes', 'data/statinfo', 'data/companions', 'data/relics', 'data/trials', 'data/bounties',
  'data/codex', 'data/eidolons', 'data/battlescenes', 'core/character',
  'core/inventory', 'core/battle', 'core/companion', 'core/world', 'core/quests', 'core/curses', 'core/classes',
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
  if (!finished) { console.error('FAIL: test_ui_eidolons ended early'); process.exitCode = 1; }
});

var mc = document.getElementById('maincontent');
function has(s) { return mc.textContent.indexOf(s) !== -1; }
function rows(cls) { return mc.queryAllByClass(cls); }
function button(label, node) {
  return (node || mc).queryAllByTag('button').filter(function (b) { return b.textContent === label; })[0] || null;
}
function cardFor(name) {
  return rows('eido-card').filter(function (r) { return r.textContent.indexOf(name) !== -1; })[0] || null;
}
function def(id) { return Game.Data.eidolons.filter(function (d) { return d.id === id; })[0]; }
function go(screen) { Game.Screens.navigate(screen); }

function hero(level, place) {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = 0; });
  skillPoints.Swords = 3;
  var c = Game.Character.create({ race: 'Human', name: 'Keeper', gender: 'Male', skillPoints: skillPoints });
  Game.state = { character: c };
  c.level = level;
  c.currentLocation = place || 'eldor';
  c.eidolons = { signs: {}, owned: {}, bound: [], walking: null, hauntWins: 0 };
  return c;
}
function own(c, id, rank, bound, name) {
  c.eidolons.owned[id] = { rank: rank, name: name || '', deed: 0, seen: [], memories: [] };
  if (bound) c.eidolons.bound.push(id);
}

// ---- The three groups, silhouettes, hidden areas ----
var c = hero(12);
own(c, 'eidolon_dryad', 3, true, '<b>Moss</b>');
own(c, 'eidolon_pearl_newt', 1, false);
c.eidolons.walking = 'eidolon_dryad';
go('eidolons');
assert(has('With you') && has('Resting') && has('Not found yet'), 'the three groups are shown');
assert(has('Slots used: 1 of 1') && has('level 30') && has('Spirit Shrine'), 'slot line names the next slot and the shrine');
assert(rows('eido-card').length === 12, 'all twelve have a card');
assert(cardFor('<b>Moss</b>') && cardFor('<b>Moss</b>').textContent.indexOf('(Dryad)') !== -1, 'a renamed one shows its species too');
assert(mc.queryAllByTag('b').some(function (b) { return b.textContent === '<b>Moss</b>'; }) &&
  mc.queryAllByTag('b').every(function (b) { return !b.innerHTML; }), 'the typed name is text, never markup');
assert(cardFor('<b>Moss</b>').textContent.indexOf('III Awakened') !== -1 && cardFor('<b>Moss</b>').textContent.indexOf(def('eidolon_dryad').second.text) !== -1,
  'rank III names the rank in words and shows the second gift');
assert(cardFor('Pearl Newt').textContent.indexOf('At rank III: ') !== -1, 'below rank III the second gift is announced');
assert(cardFor('Pearl Newt').textContent.indexOf('To reach rank II') !== -1, 'next steps are listed');
assert(rows('eido-silhouette').length === 10, 'ten silhouettes');
var lost = rows('eido-lost');
assert(lost.every(function (card) {
  return Game.Data.eidolons.every(function (d) { return card.textContent.indexOf(d.name) === -1; });
}), 'a card not found yet never names the Eidolon');
var foxHome = Game.World.getArea(def('eidolon_lantern_fox').home);
var foxShown = lost.some(function (card) { return card.textContent.indexOf(foxHome.name) !== -1; });
assert(foxShown === (c.level >= foxHome.minLevel), 'the area is named only once the hero may enter it');
var far = Game.World.getArea(def('eidolon_gale_falcon').home);
assert(has('Somewhere from level ' + far.minLevel) && !has(far.name), 'a far home stays hidden');
var minLevels = lost.map(function (card) {
  var m = card.textContent.match(/Somewhere from level (\d+)/);
  return m ? Number(m[1]) : 0;
}).filter(Boolean);
assert(minLevels.join() === minLevels.slice().sort(function (a, b) { return a - b; }).join(), 'others stand in home level order');

// ---- Walk with me and rename ----
assert(!button('Walk with me', cardFor('<b>Moss</b>')), 'the walking one has no walk button');
c.level = 30;
c.eidolons.bound.push('eidolon_pearl_newt');
go('eidolons');
button('Walk with me', cardFor('Pearl Newt')).click();
assert(c.eidolons.walking === 'eidolon_pearl_newt', 'Walk with me changes who walks');
var card = cardFor('Pearl Newt');
card.queryAllByTag('input')[0].value = '<i>Pip</i>';
button('Save', card).click();
assert(Game.Eidolons.nameOf(c, 'eidolon_pearl_newt') === '<i>Pip</i>' && cardFor('<i>Pip</i>'), 'the new name shows as typed');

// ---- Spirit Shrine ----
c = hero(12);
own(c, 'eidolon_dryad', 1, true);
own(c, 'eidolon_pearl_newt', 1, false);
Game.Screens.openTownFacility('shrine');
function shrineRow(name) { return rows('eido-shrine-row').filter(function (r) { return r.textContent.indexOf(name) !== -1; })[0]; }
assert(shrineRow('Dryad') && shrineRow('Pearl Newt'), 'the shrine lists every owned Eidolon');
assert(button('Bind', shrineRow('Pearl Newt')).disabled && shrineRow('Pearl Newt').queryAllByClass('why-not').length === 1,
  'a full set of slots is explained in words');
button('Unbind', shrineRow('Dryad')).click();
assert(!Game.Eidolons.isBound(c, 'eidolon_dryad'), 'Unbind works');
button('Bind', shrineRow('Pearl Newt')).click();
assert(Game.Eidolons.isBound(c, 'eidolon_pearl_newt'), 'Bind works');

// ---- News card ----
var queue = [{ id: 'eidolon_dryad', title: 'Dryad joins you', text: 'The moss gets to its feet.' }];
var realNews = Game.Eidolons.news, realClear = Game.Eidolons.clearNews;
Game.Eidolons.news = function () { return queue.slice(); };
Game.Eidolons.clearNews = function () { queue = []; };
['town', 'explore', 'eidolons'].forEach(function (screen) {
  go(screen);
  assert(has('Dryad joins you') && has('The moss gets to its feet.'), 'news card on ' + screen);
});
button('Continue').click();
assert(queue.length === 0 && !has('Dryad joins you'), 'Continue clears the news and redraws');
Game.Eidolons.news = realNews;
Game.Eidolons.clearNews = realClear;

// ---- Company picture ----
function company() { return rows('company'); }
function sprites(node) { return node.queryAllByClass('company-sprite'); }
c = hero(12);
own(c, 'eidolon_dryad', 1, true);
Game.Screens.openTownFacility(null); // earlier sections left the shrine open
var plain = rows('town-view');
assert(plain.length === 1 && plain[0].tagName === 'IMG' && company().length === 0, 'without a walking Eidolon the town picture is unchanged');
c.currentLocation = 'kuraan_border_woods';
go('explore');
assert(rows('town-view').length === 0, 'without a walking Eidolon Explore has no picture');
c.eidolons.walking = 'eidolon_dryad';
go('explore');
assert(company().length === 1 && sprites(company()[0]).length === 2, 'Explore shows hero and Eidolon');
assert(sprites(company()[0])[0].src.indexOf('eidolon_dryad.png') !== -1 && sprites(company()[0])[1].src.indexOf('hero_human_male') !== -1,
  'their pictures, the Eidolon first');
var group = rows('company-group')[0];
sprites(company()[0])[0].onerror();
assert(group.className === 'bscene-off', 'a missing picture hides the whole group');
delete Game.Data.battleScenes.towns.frosthold_waystation.map; // a map shows the company itself
c.currentLocation = 'frosthold_waystation';
go('town');
assert(company().length === 1 && rows('company-back')[0].src.indexOf('frosthold_waystation.webp') !== -1, 'town picture with company');
Game.Screens.openTownFacility('shrine');
assert(rows('town-view').length === 0, 'no picture above an open facility');

// ---- Hunt: choice and Champion, from Explore and from the Actions link ----
c = hero(12, 'kuraan_border_woods');
var monsters = Game.World.currentArea().monsters.filter(function (id) { return !Game.Battle.getMonsterDef(id).boss; });
var waiting = null, picked = [];
var real = { hunt: Game.World.hunt, pending: Game.World.pendingHunt, pick: Game.World.huntPick, champ: Game.World.huntChampion };
Game.World.pendingHunt = function () { return waiting; };
Game.World.huntPick = function (id) { picked.push(id); waiting = null; return { ok: true, encounter: false, message: 'picked' }; };
Game.World.huntChampion = function (yes) { picked.push(yes); waiting = null; return { ok: true, encounter: false, message: 'passed' }; };

Game.World.hunt = function () {
  waiting = { areaId: 'kuraan_border_woods', choice: monsters.slice(0, 2) };
  return { ok: true, encounter: false, choice: waiting.choice };
};
go('explore');
button('Hunt').click();
assert(rows('eido-choice').length === 2 && !button('Hunt'), 'a choice stands in place of the Hunt button');
assert(rows('eido-choice')[0].textContent.indexOf(Game.Battle.getMonsterDef(monsters[0]).name) !== -1, 'with name and level');
rows('eido-choice')[1].click();
assert(picked.pop() === monsters[1] && button('Hunt') && rows('eido-choice').length === 0, 'picking calls huntPick');

waiting = null;
go('status');
Game.Screens.performHunt(); // the sidebar Actions link
assert(Game.Screens.getCurrentScreen() === 'explore' && rows('eido-choice').length === 2, 'the Actions link leads to the choice on Explore');
go('status');
go('explore');
assert(rows('eido-choice').length === 2, 'a waiting hunt is shown again on entering Explore');
waiting = null;

Game.World.hunt = function () {
  waiting = { areaId: 'kuraan_border_woods', champion: { monsterId: monsters[0], affix: 'warded' } };
  return { ok: true, encounter: false, champion: waiting.champion };
};
['button', 'link'].forEach(function (way) {
  waiting = null;
  go(way === 'link' ? 'status' : 'explore');
  if (way === 'link') Game.Screens.performHunt(); else button('Hunt').click();
  assert(has('Champion ' + Game.Battle.getMonsterDef(monsters[0]).name) && has('Warded') && has('swallowed') &&
    button('Fight') && button('Let it pass'), 'Champion panel from the ' + way);
});
button('Let it pass').click();
assert(picked.pop() === false && button('Hunt'), 'Let it pass calls huntChampion(false)');
waiting = { areaId: 'kuraan_border_woods', champion: { monsterId: monsters[0], affix: 'warded' } };
go('explore');
button('Fight').click();
assert(picked.pop() === true, 'Fight calls huntChampion(true)');
Game.World.hunt = real.hunt; Game.World.pendingHunt = real.pending; Game.World.huntPick = real.pick; Game.World.huntChampion = real.champ;

// ---- Rival row ----
var realRival = Game.Eidolons.rivalHere, realFace = Game.Eidolons.faceRival, faced = null;
own(c, 'eidolon_dryad', 2, true);
Game.Eidolons.rivalHere = function () { return { def: def('eidolon_dryad'), monsterId: monsters[0] }; };
Game.Eidolons.faceRival = function (id) { faced = id; return null; };
go('explore');
assert(rows('eido-rival').length === 1 && has('Dryad’s old rival'), 'the rival is named');
assert(has('You need 7 more Anima Shards.') && button('Face').getAttribute('disabled'), 'without the shards Face is off');
c.animaShards = 7; go('explore');
assert(has('Winning costs 7 Anima Shards.') && !has('more Anima Shard'), 'the price is shown');
button('Face').click();
assert(faced === 'eidolon_dryad', 'Face calls faceRival');
Game.Eidolons.rivalHere = realRival; Game.Eidolons.faceRival = realFace;

// ---- What can drop, and texts that state changed numbers ----
var realGift = Game.Eidolons.gift;
var gifts = {};
Game.Eidolons.gift = function (ch, effect) { return gifts[effect] || 0; };
go('explore');
assert(rows('eido-drops').length === 0 && has('Foraging never restores'), 'no drops and the usual texts without gifts');
assert(button('Hunt').title === '95% chance to find a monster', 'usual Hunt tooltip');
gifts = { lootSeen: 1, lootMore: 0.25, huntSure: 1, campMore: 0.5, campEnergy: 1, forageHeal: 0.025 };
go('explore');
var target = Game.Battle.getMonsterDef(monsters[0]);
var drop = target.drops.filter(function (d) { return d.itemId.indexOf('quest_') !== 0; })[0];
c.level = target.level;
go('explore');
assert(rows('eido-drops').length === monsters.length, 'each monster lists its drops');
assert(!drop || rows('eido-drops')[0].textContent.indexOf(
  Game.Inventory.getItem(drop.itemId).name + ' ' + Math.round(Math.min(0.95, drop.chance * 1.25) * 1000) / 10 + '%') !== -1,
  'drop chances include the gift');
assert(button('Hunt').title.indexOf('95%') === -1, 'Hunt tooltip drops the 95%');
assert(has('all your Energy') && has(Math.round(Game.World.bestTentQuality(c) * 150) + '% of your max HP'), 'camp line follows the gifts');
assert(has('Foraging restores 2.5% of your max HP') && !has('never restores'), 'forage line follows the gift');
c.currentLocation = 'eldor';
gifts = { freeInn: 1 };
Game.Screens.openTownFacility('inn');
assert(has('Free — full HP/Energy restore'), 'a free Inn says so');
Game.Eidolons.gift = realGift;

// ---- Wiki ----
var wikiRoot = document.createElement('div');
Game.Wiki.render(wikiRoot);
var section = wikiRoot.queryAllByClass('wiki-section').filter(function (s) { return s.id === 'wiki-eidolons' || s.getAttribute('id') === 'wiki-eidolons'; })[0];
assert(section && section.queryAllByTag('tr').length === 13, 'the wiki lists the twelve');
assert(section && section.textContent.indexOf('{n}') === -1, 'every number is filled in');
assert(section && section.textContent.indexOf('Coral Warden in Isle of Juneros') !== -1, 'with their rivals');

finished = true;
if (failures) process.exit(1);
console.log('All Eidolon screen tests passed.');
