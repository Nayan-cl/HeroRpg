// The hunting trip on screen (docs/SPEC-HUNTING-TRIPS.md section 12): js/ui/trip.js, with a clock the test turns.

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');
var base = path.join(repoRoot, 'js');

var document = new FakeDom.FakeDocument();
['maincontent', 'navlist', 'statusbars', 'savepanel', 'tripcall'].forEach(function (id) {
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
var confirms = [], confirmAnswer = true;
global.confirm = global.window.confirm = function (m) { confirms.push(m); return confirmAnswer; };

['balance', 'data/items', 'data/monsters', 'data/techs', 'data/areas', 'data/shrine', 'data/recipes',
  'data/quests', 'data/roadquests', 'data/knownground', 'data/classes', 'data/statinfo', 'data/companions', 'data/relics', 'data/trials', 'data/bounties',
  'data/codex', 'data/eidolons', 'data/elements', 'data/battlescenes', 'core/character',
  'core/inventory', 'core/battle', 'core/companion', 'core/world', 'core/trip', 'core/notes', 'core/quests', 'core/classes',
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
Game.UI.toast = function (m) { toasts.push(m); };
Game.UI.BattleScene.preload = function () {};

global.window.scrollTo = function () { scrolled++; };

var scrolled = 0, failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { console.log('PASS: ' + msg); }
}

function main() { return document.getElementById('maincontent'); }
function call() { return document.getElementById('tripcall'); }
function rows(cls) { return main().queryAllByClass(cls); }
function has(s) { return main().textContent.indexOf(s) !== -1; }
function button(label, node) {
  return (node || main()).queryAllByTag('button').filter(function (b) { return b.textContent.indexOf(label) === 0; })[0] || null;
}
function go(screen) { Game.Screens.navigate(screen); }

// ---- A clock and timers of our own ----
var now = 1000;
Date.now = function () { return now; };
var timers = [];
function add(fn, ms, again) { timers.push({ fn: fn, ms: ms, again: again }); return timers[timers.length - 1]; }
global.setTimeout = function (fn, ms) { return add(fn, ms, false); };
global.setInterval = function (fn, ms) { return add(fn, ms, true); };
global.clearTimeout = global.clearInterval = function (t) { timers = timers.filter(function (x) { return x !== t; }); };
function pass(ms) { now += ms; Game.UI.Trip.tick(); }
function meet() { // the short wait before a fight opens
  var due = timers.filter(function (t) { return !t.again; });
  timers = timers.filter(function (t) { return t.again; });
  due.forEach(function (t) { t.fn(); });
}
var plainElement = document.createElement;
document.createElement = function (tag) { var n = plainElement.call(document, tag); n.style = n.style || {}; return n; };
function rng(v) {
  var q = Array.isArray(v) ? v.slice() : [];
  Game.Battle._rng = function () { return Array.isArray(v) ? (q.length ? q.shift() : 0.99) : v; };
}
function hero(level, at) {
  var c = Game.Character.create({ name: 'Mira', race: 'Human', gender: 'Female' });
  c.level = level;
  c.currentLocation = at || 'kuraan_border_woods';
  c.hitPoints = c.hitPointsMax = 9999;
  // Road events are opened by the test itself below.
  Game.Data.quests.forEach(function (q) {
    if (q.road) c.quests[q.id] = { status: 'completed', progress: {} };
  });
  Game.state = { character: c, battle: null };
  Game.UI.Trip.forgetEnded();
  go('explore');
  return c;
}
function waitFor(w) {
  Game.Trip.get().phase = 'choice';
  Game.Trip.get().waiting = w;
  go('explore');
}
document.title = 'HeroRPG';
document.hidden = false;

// ---- Before a trip ----
rng(0.99);
var c = hero(12);
assert(button('Set out') && button('Stalk') && button('Balanced') && button('Gather') && button('Sneak'), 'Set out and four stances');
var chance = Game.World.currentArea().fightChance;
assert(has('Fight ' + Math.round(chance * 100) + '%') && has('Find ' + Math.round((1 - chance) * 100) + '%'), 'the area\'s own chances');
button('Stalk').click();
assert(has('Fight ' + Math.round((chance + 0.15) * 100) + '%') && button('Stalk').getAttribute('aria-pressed') === 'true', 'a stance changes them');
button('Balanced').click();
assert(has('0 of 3 clues') || !Game.World.currentArea().lair, 'the Lair is hidden');

// ---- Time ----
button('Set out').click();
assert(Game.Trip.get() && rows('trip-panel').length === 1 && !button('Set out'), 'the trip replaces the panel');
pass(3000);
assert(Game.Trip.get().turns === 0 && rows('trip-bar-fill')[0].style.width === '75%', 'the bar fills');
pass(1000);
assert(Game.Trip.get().turns === 1 && has('You find: ') && has('+2%'), 'a turn, its find and the rewards');
assert(has('This trip:'), 'the finds of the trip');
button('Pause').click();
pass(60000);
assert(Game.Trip.get().turns === 1 && button('Continue'), 'a pause');
button('Continue').click();
pass(1);
go('inventory');
Game.Trip.get().sinceEvent = -9;
pass(8000);
assert(Game.Trip.get().turns === 3 && call().className === '', 'it goes on behind other screens, without a call');

// ---- A fight while the player looks elsewhere ----
Game.Trip.get().sinceEvent = -9;
rng([0, 0, 0.99]);
pass(4000);
var foe = Game.Battle.getMonsterDef(Game.Trip.get().waiting.monsterId).name;
assert(call().className === 'tripcall-on' && call().textContent.indexOf('Fight! ' + foe) !== -1, 'the popup calls');
meet();
assert(!Game.state.battle, 'but no fight starts by itself');
assert(document.title === 'HeroRPG', 'the tab only calls when hidden');
document.hidden = true;
Game.UI.Trip.sync();
assert(document.title === 'Fight! ' + foe, 'then it does');
document.hidden = false;
Game.UI.Trip.sync();
assert(document.title === 'HeroRPG', 'and stops when the page is seen');
call().queryAllByTag('button')[0].click();
assert(Game.Screens.getCurrentScreen() === 'explore' && call().className === '' && button('Fight'), 'Go there leads to the trip');
assert(rows('trip-foe').length === 1, 'the foe is in the picture');
rng(0.99);
meet();
assert(Game.state.battle && Game.Screens.getCurrentScreen() === 'battle', 'there the fight opens after a moment');
Game.state.battle.phase = 'monsterFled';
Game.Battle.endBattle();
go('explore');
assert(Game.Trip.get().phase === 'walk' && rows('trip-panel').length === 1, 'and the trip goes on');

// ---- A hidden page makes up for its time, up to the first fight ----
document.hidden = true;
Game.Trip.get().sinceEvent = -99;
pass(0);
rng([0.99, 0.99, 0.99, 0, 0, 0.99]); // per find: fight, item, second item
var before = Game.Trip.get().turns;
pass(3600 * 1000);
assert(Game.Trip.get().turns === before + 2 && Game.Trip.get().waiting.kind === 'fight', 'an hour away: up to the fight');
meet();
assert(!Game.state.battle, 'which waits for the player');
document.hidden = false;
Game.UI.Trip.sync();
rng(0.99);
meet();
assert(!!Game.state.battle, 'and opens when they are back');
Game.state.battle.phase = 'monsterFled';
Game.Battle.endBattle();
go('explore');

// ---- Choices ----
function answers(w) {
  waitFor(w);
  return document.getElementById('maincontent').queryAllByClass('trip-choice')[0].queryAllByTag('button').map(function (b) { return b.textContent; });
}
var beast = Game.Trip.beastId(Game.World.currentArea());
assert(answers({ kind: 'track', title: 'Fresh tracks', monsterId: beast, above: 2 }).join('|') === 'Follow the tracks|Leave them' && has('2 levels above you'), 'tracks');
button('Follow the tracks').click();
assert(has('Following tracks') && rows('trip-choice').length === 0, 'followed');
confirmAnswer = false;
button('Go back').click();
assert(confirms.length === 1 && Game.Trip.get(), 'going back asks before losing the tracks');
Game.Screens.performCamp();
assert(confirms.length === 2 && Game.Trip.get(), 'so does camping');
Game.Trip.get().track = null;
assert(answers({ kind: 'thief', title: 'Someone is following you', stolen: 0, toll: 5, loss: 15 }).join('|') ===
  'Confront the thief|Drop 5 gold and get away|Ignore it (half the time you lose 15 gold)', 'a thief');
assert(rows('trip-foe').length === 1, 'who is in the picture');
assert(answers({ kind: 'thief', title: 'The thief again', stolen: 15 }).join('|') === 'Confront the thief|Let it go', 'the same thief');
assert(answers({ kind: 'touch', title: 'Stone', touch: { label: 'Stone', name: 'A Quest' } }).join('|') === 'Touch it|Walk on', 'a quest place');
assert(answers({ kind: 'found', title: 'x', monsterId: 'estari_ruin_warden', lair: 'The Den' }).join('|') === 'Go there now|Later', 'a Lair found');
assert(answers({ kind: 'lair', title: 'The Den', monsterId: 'estari_ruin_warden', rested: false }).join('|') ===
  'Rest: restore all HP and Energy|Fight the boss|Turn away', 'the entrance');
assert(answers({ kind: 'lair', title: 'The Den', monsterId: 'estari_ruin_warden', rested: true }).length === 2, 'one rest');
button('Turn away').click();

// ---- Items ----
assert(button("Hunter's Bait") || button('Hunter’s Bait'), 'Bait has a button');
var bait = button("Hunter's Bait") || button('Hunter’s Bait');
assert(bait.getAttribute('disabled') !== null, 'which is off without one');
c = Game.state.character;
c.inventory.push('hunters_bait');
go('explore');
(button("Hunter's Bait") || button('Hunter’s Bait')).click();
assert(Game.Trip.get().bait === 3 && has('3 fights left'), 'and shows what is left');

// ---- Quest trails, road events and Marked Bait (docs/SPEC-TRIP-EXPANSION.md) ----
var woods = Game.World.nonBossPool(Game.World.currentArea());
var prey = Game.Battle.getMonsterDef(woods[0]);
c = Game.state.character;
Game.Data.quests.unshift({ id: 't_kill', name: 'A Quest', giver: { areaId: 'eldor', npc: 'x' }, rewards: {}, steps: [{ kind: 'kill', monsterId: prey.id, count: 2 }] });
c.quests.t_kill = { status: 'active', progress: { kills: {}, touched: {}, visited: {} } };
assert(answers({ kind: 'trail', title: 'A sign for your quest', monsterId: prey.id, name: 'A Quest' }).join('|') === 'Follow the trail|Leave it', 'a sign for a quest');
button('Follow the trail').click();
go('explore');
assert(has('On the trail of ' + Game.Battle.withA(prey.name, true)) && has('●○'), 'the trail row');
Game.Trip.get().trail.signs = 2;
Game.Trip.get().track = { monsterId: beast, signs: 1 };
go('explore');
assert(rows('trip-track').length === 2 && has('Hunting ground of the ' + prey.name), 'trail and tracks side by side');
Game.Trip.get().track = null;
Game.Trip.get().trail = null;
Game.Data.quests.shift();
delete c.quests.t_kill;

delete c.quests.road_letter_deliver;
delete c.quests.road_letter_read;
assert(answers({ kind: 'road', eventId: 'torn_letter', title: 'A torn letter' }).join('|') === 'Deliver it unread|Read it|Walk on', 'a road event');
assert(has('Half a letter'), 'with its story');
button('Read it').click();
assert(c.quests.road_letter_read.status === 'active' && has('Quest accepted: The Torn Letter. It is in your Journal.'), 'it says so');
assert(rows('trip-choice')[0].textContent.indexOf(Game.Quests.getQuest('road_letter_read').intro) !== -1, 'and the story stays on screen');
go('inventory');
Game.UI.Trip.sync();
assert(document.getElementById('tripcall').textContent.indexOf('The Torn Letter') === 0, 'the popup calls for it');
go('explore');
button('Walk on').click();
assert(rows('trip-choice').length === 0 && has(Game.Quests.getQuest('road_letter_read').intro), 'read, and still in the log');
go('journal');
assert(has('The Torn Letter') && has('Militia Captain Dorwen'), 'in the Journal');
confirms.length = 0;
confirmAnswer = false;
button('Cancel').click();
assert(confirms.length === 1 && confirms[0] === 'Cancel "The Torn Letter"? All progress will be lost.', 'a plain warning, no stones');
confirmAnswer = true;
button('Cancel').click();
assert(has('Some quests begin on hunting trips'), 'the empty Journal tells of them');
go('explore');
c.inventory = [];
assert(answers({ kind: 'road', eventId: 'wounded_trader', title: 'A wounded trader' })[0] === 'Give a healing potion', 'a choice that needs an item');
assert(button('Give a healing potion').getAttribute('disabled') !== null && has('You carry no healing potion.'), 'cannot be chosen without it');
c.inventory = ['potion_minor_healing'];
go('explore');
assert(button('Give a healing potion (hand over ' + Game.Inventory.getItem('potion_minor_healing').name + ')'), 'names what is handed over');
button('Walk on').click();
assert(answers({ kind: 'touch', title: 'Stone', touch: { label: 'Stone', name: 'A Quest', verb: 'Open it' } }).join('|') === 'Open it|Walk on', 'a place with its own verb');
button('Walk on').click();

assert(button('Marked Bait').getAttribute('disabled') !== null, 'and not while the other bait works');
Game.Trip.get().bait = 0;
c.inventory = [];
go('explore');
assert(button('Marked Bait').getAttribute('disabled') !== null, 'Marked Bait is off without one');
c.inventory = ['marked_bait'];
go('explore');
button('Marked Bait').click();
assert(rows('trip-marks').length === 1 && button(prey.name, rows('trip-marks')[0]), 'the monsters of the area');
button(prey.name, rows('trip-marks')[0]).click();
assert(rows('trip-marks').length === 0 && has(prey.name + ', 3 fights left') && c.inventory.length === 0, 'and what is left');
Game.Trip.get().marked = null;
c.inventory = [];
go('explore');

// ---- Unlocks, hideout, brew and the merchant (docs/SPEC-TRIP-EXPANSION.md sections 5-8) ----
function buttons() { return rows('trip-choice')[0].queryAllByTag('button').map(function (b) { return b.textContent; }); }
assert(!button('Traveller’s Brew'), 'no brew button without one');
c.inventory = ['travellers_brew'];
go('explore');
assert(button('Traveller’s Brew') && has('Next 5: calm turns'), 'there with one');
button('Traveller’s Brew').click();
assert(Game.Trip.get().brew === 5 && has('5 calm turns left') && button('Traveller’s Brew'), 'and while it works');
Game.Trip.get().brew = 0;
go('explore');
assert(!button('Traveller’s Brew'), 'gone again');
c.skills['Herb Lore'].level = 50;
c.inventory = ['herb_pouch'];
go('explore');
assert(has('Next 5: double finds'), 'a longer pouch');
c.skills['Herb Lore'].level = 0;

var pool = Game.World.nonBossPool(Game.World.currentArea()).filter(function (id, i, all) { return all.indexOf(id) === i; });
assert(answers({ kind: 'track', title: 'Fresh tracks', monsterId: beast, above: 0, choice: pool, affix: 'warded' }).length === pool.length + 1,
  'a button for every beast, and leaving');
assert(rows('trip-marks').length === 1 && has('Champion trait: Warded.'), 'with the trait');
button(Game.Battle.getMonsterDef(pool[pool.length - 1]).name, rows('trip-marks')[0]).click();
assert(Game.Trip.get().track.monsterId === pool[pool.length - 1] && has('Champion trait: Warded.'), 'the trait stays with the tracks');
Game.Trip.get().track = null;

assert(answers({ kind: 'thief', title: 'Someone is following you', stolen: 0, toll: 5, loss: 15 }).length === 3, 'no pocket yet');
c.skills.Thievery.level = 10;
go('explore');
assert(buttons()[1] === 'Pick their pocket (60%, or you fight)', 'pocket from Thievery 10');
assert(answers({ kind: 'thief', title: 'The thief again', stolen: 15 }).join('|') ===
  'Confront the thief|Pick their pocket (60%, or you fight)|Let it go', 'also for the returning one');

Game.Trip.get().thief = { stolen: 40 };
assert(answers({ kind: 'robbed', title: 'The thief runs', stolen: 40 }).join('|') === 'Follow the trail|Let them go', 'the thief ran');
button('Follow the trail').click();
assert(has('After the thief with your 40 gold'), 'the chase is shown');
confirms.length = 0;
confirmAnswer = false;
button('Go back').click();
assert(confirms.length === 1 && /stolen gold is lost/.test(confirms[0]) && Game.Trip.get(), 'leaving asks first');
confirmAnswer = true;
answers({ kind: 'fight', fight: 'leader', title: 'Thief Leader', monsterId: 'road_thief_leader' });
assert(has('The leader of the thieves') && has('Lv ' + Game.Trip.thiefStats(Game.World.currentArea()).level) && rows('trip-foe').length === 1,
  'the leader, with the level of the area and a picture');
Game.Trip.get().hideout = null;
Game.Trip.get().thief = null;
Game.Trip.get().phase = 'walk';
Game.Trip.get().waiting = null;
go('explore');

// a fight that can be slipped past waits longer
meet(); // clears what is left of earlier fights
Game.Trip.get().phase = 'choice';
Game.Trip.get().waiting = { kind: 'fight', fight: 'monster', title: 'Foe', monsterId: pool[0], slip: true };
go('explore');
var waits = timers.filter(function (x) { return !x.again; }).map(function (x) { return x.ms; });
assert(waits.join() === '2500' && buttons().join('|') === 'Fight|Slip past', 'two and a half seconds to slip past');
button('Slip past').click();
assert(Game.Trip.get().phase === 'walk' && !Game.state.battle && !timers.some(function (x) { return !x.again; }), 'and no fight comes');
assert(has('You slip past the Foe.'), 'the log says so');

c.gold = 100; c.platinum = 0;
c.inventory = ['herb_ember_thistle'];
Game.Trip.get().finds = { herb_ember_thistle: 1 };
var wares = [{ itemId: 'marked_bait', price: 90 }, { itemId: 'herb_pouch', price: 550 }, { rumour: true, about: 'place', price: 30 }];
answers({ kind: 'merchant', title: 'A travelling merchant', friend: false, wares: wares, note: '' });
assert(has('Buying or selling?') && has('100 gold') && rows('trip-foe').length === 1, 'the merchant, with a picture');
assert(button('Herb Pouch').getAttribute('disabled') !== null && has('550 gold. You cannot afford it.'), 'too dear');
assert(button('A rumour about a hidden place') && button('Sell Ember Thistle') && button('Say goodbye'), 'wares, finds and goodbye');
button('Marked Bait', rows('trip-choice')[0]).click();
assert(has('You buy Marked Bait for 90 gold.') && has('You have 10 gold') && button('Marked Bait', rows('trip-choice')[0]).getAttribute('disabled') !== null,
  'bought: the panel shows it');
button('Sell Ember Thistle').click();
assert(has('You sold Ember Thistle') && !button('Sell Ember Thistle') && c.gold > 10, 'sold');
button('Say goodbye').click();
assert(Game.Trip.get().phase === 'walk' && rows('trip-choice').length === 0, 'goodbye');
c.inventory = [];
go('explore');

// the skills tell what they unlock
c.skills.Tracking.level = 25;
go('status');
var glyph = main().queryAllByClass('info-btn').filter(function (n) { return n.getAttribute('title') === 'About Tracking'; })[0];
assert(!!glyph, 'an information button beside the skill');
glyph.click();
var shown = document.body.textContent;
assert(shown.indexOf('Level 10 (reached)') !== -1 && shown.indexOf('Level 25 (reached)') !== -1 && shown.indexOf('Level 50: ') !== -1,
  'the skill lists its unlocks');
Game.Infobox.close();
go('explore');
c.skills.Tracking.level = 0;

// ---- Going back ----
confirms.length = 0;
button('Go back').click();
assert(confirms.length === 0 && !Game.Trip.get() && has('Back from the hunt') && button('Set out'), 'back, with what was found');

// ---- The Lair on this page ----
var lairArea = Game.Data.areas.filter(function (a) { return a.lair; })[0];
hero(lairArea.lair.minLevel - 1, lairArea.id);
assert(has('A hidden Lair') && has('Requires Level ' + lairArea.lair.minLevel), 'too low for the Lair');
c = hero(lairArea.lair.minLevel, lairArea.id);
assert(has('0 of 3 clues') && !button('Head for the Lair'), 'not found yet');
c.lairs[lairArea.id] = 3;
go('explore');
assert(has(lairArea.lair.name), 'known by name');
button('Head for the Lair').click();
assert(Game.Trip.get().lairWalk === 5 && has('5 turns to go'), 'on the way');
Game.state.trip = null;

// ---- Notifications of the browser: only offered where they can work ----
c = hero(12);
Game.UI.Trip.setOut(false);
assert(!button('Notifications'), 'not in the single file or an old browser');
var asked = 0, sent = [];
function FakeNote(title, options) { sent.push([title, options.body]); this.close = function () { sent.push('closed'); }; }
FakeNote.permission = 'default';
FakeNote.requestPermission = function () { asked++; FakeNote.permission = 'granted'; return { then: function (fn) { fn('granted'); } }; };
global.window.Notification = FakeNote;
global.window.isSecureContext = true;
global.window.location = { protocol: 'https:' };
go('explore');
assert(asked === 0 && button('Notifications: off'), 'off until asked for');
button('Notifications: off').click();
assert(asked === 1 && Game.UI.Trip.notifyOn() && button('Notifications: on'), 'switched on by the button');
document.hidden = true;
Game.Trip.get().phase = 'choice';
Game.Trip.get().waiting = { kind: 'track', title: 'Fresh tracks', monsterId: beast, above: 0 };
Game.UI.Trip.sync();
Game.UI.Trip.sync();

Promise.resolve().then(function () {}).then(function () {}).then(function () {
  assert(sent.length === 1 && sent[0][0] === 'Fresh tracks', 'one notification: ' + JSON.stringify(sent));
  document.hidden = false;
  Game.UI.Trip.sync();
  assert(sent[1] === 'closed', 'closed when the player is back');
  Game.Trip.answer('leave');
  go('explore');
  button('Notifications: on').click();
  assert(!Game.UI.Trip.notifyOn(), 'switched off again');

  // ---- Places, legends and known ground (docs/SPEC-TRIP-EXPANSION.md sections 9 to 11) ----
  Game.state.trip = null;
  c = hero(30, 'plains_of_averast');
  assert(!has('You start with'), 'no start bonus yet');
  button('Set out').click();
  Game.Trip.get().paused = true;
  var legend = Game.Trip.legendOf('plains_of_averast');
  var old = Game.Data.places.plains_of_averast[0];
  waitFor({ kind: 'place', title: old.name, text: old.text, found: 'You find 12 gold.' });
  assert(has(old.name) && has(old.text) && has('You find 12 gold.') && rows('trip-choice')[0].queryAllByTag('button').length === 1, 'the place panel');
  button('Walk on').click();
  assert(Game.Trip.get().phase === 'walk', 'walked on');
  waitFor({ kind: 'track', title: 'Tracks of a legend', monsterId: legend.monsterId, legend: true, above: 0 });
  assert(has('Old Greytusk has passed here') && button('Follow the tracks') && button('Leave them'), 'the legend\'s tracks');
  button('Follow the tracks').click();
  assert(has('Following Old Greytusk'), 'the track row names it');
  waitFor({ kind: 'fight', fight: 'legend', title: 'Old Greytusk', monsterId: legend.monsterId });
  assert(has('The tracks end here. Old Greytusk, Lv 3'), 'the fight');
  Game.Trip.get().phase = 'walk';
  Game.Trip.get().waiting = null;
  c.gold = 1000;
  waitFor({ kind: 'merchant', title: 'A travelling merchant', friend: false, note: '',
    wares: [{ rumour: true, about: 'legend', price: 30 }, { rumour: true, about: 'place', price: 30 }] });
  assert(button('A rumour about a legend') && button('A rumour about a hidden place'), 'rumours say what about');
  button('Say goodbye').click();
  Game.state.trip = null;

  c.wilds = { signs: { plains_of_averast: 2 }, beasts: { gares_riverbanks: true }, places: { plains_of_averast: [0, 1, 2], estari_ruins: [1] } };
  c.lairs = { estari_ruins: 1 };
  go('explore');
  assert(has('You start with +7% rewards: 1 trophy, known ground.'), 'the start bonus before a trip');

  // The Journal's Notes: places, legends and Lairs stand in the chapter of their area
  go('journal');
  assert(!rows('infobox-tab').some(function (t) { return t.textContent === 'Wilds'; }), 'one tab for both');
  rows('infobox-tab').filter(function (t) { return t.textContent === 'Notes'; })[0].click();
  var all = Game.Data.areas.filter(function (a) { return a.type === 'hunting'; });
  var open = all.filter(function (a) { return a.minLevel <= 30; });
  function row(name) { return rows('notes-chapter').filter(function (r) { return r.textContent.indexOf(name) === 0; })[0]; }
  assert(rows('notes-chapter').length === open.length + 1, 'one chapter for each area from the hero\'s level down, and The Road');
  var levels = rows('notes-chapter').slice(0, -1).map(function (r) {
    return all.filter(function (a) { return r.textContent.indexOf(a.name) === 0; })[0].minLevel;
  });
  assert(levels.every(function (l, i) { return !i || levels[i - 1] >= l; }), 'highest first: ' + levels.join(' '));
  assert(rows('notes-chapter')[open.length].textContent.indexOf('The Road') === 0 && row('The Road').textContent.indexOf('Places') === -1, 'The Road last, without places');
  assert(has((all.length - open.length) + ' more chapters open as you travel.'), 'and a count of the rest');
  assert(has('Places found: 4 of 66. Trophies: 1 of 10.') && has('adds 1%'), 'the totals');
  assert(row('Plains of Averast').textContent.indexOf('Known ground') !== -1 &&
    row('Plains of Averast').textContent.indexOf('Places: 3 of 3. Legend: signs 2 of 3.') !== -1, 'known ground and signs in the list');
  assert(row('Estari Ruins').textContent.indexOf('Places: 1 of 3. Lair: clues 1 of 3.') !== -1, 'a Lair in the list');
  assert(row('Gares Riverbanks').textContent.indexOf('Trophy won.') !== -1, 'a trophy in the list');

  var opened = [];
  var openPanel = Game.Infobox.openPanel;
  Game.Infobox.openPanel = function (title, build) { var box = document.createElement('div'); build(box, function () {}); opened.push([title, box.textContent]); };
  row('Plains of Averast').click();
  assert(has('Known ground: trips here start with 6% more rewards.') && has('Signs found: 2 of 3.') && !has('Greytusk'), 'known ground, and a legend without its name');
  button(old.name).click();
  button('Read them').click();
  Game.Infobox.openPanel = openPanel;
  assert(opened.length === 2 && opened[0][0] === old.name && opened[0][1] === old.text, 'a found place opens its text');
  var signs = Game.Trip.legendOf('plains_of_averast').signs;
  assert(opened[1][1] === signs[0] + signs[1], 'the found signs can be read again');
  c.wilds.signs.plains_of_averast = 3;
  go('journal');
  assert(has('You know its track.'), 'the known track');

  function chapter(name) { Game.Screens.openTab('journal', 'notes'); row(name).click(); }
  chapter('Estari Ruins');
  assert(has('Not found yet') && has('Find all three') && has('Clues found: 1 of 3.'), 'places and a Lair');
  c.lairs.estari_ruins = 3;
  go('journal');
  assert(has('You know the way: Ruin Warden'), 'the known Lair');
  chapter('Gares Riverbanks');
  var gares = Game.Trip.legendOf('gares_riverbanks');
  assert(has(gares.trophy) && has(gares.trophyText) && has('Mother of the Reeds'), 'a trophy with name and text');
  Game.Screens.openTab('journal', 'notes');
  assert(row('Plains of Averast').textContent.indexOf('Legend: track known.') !== -1 && row('Estari Ruins').textContent.indexOf('Lair known.') !== -1, 'both in the list');

  // ---- The new skills on the Status screen ----
  Game.state.trip = null;
  c.skills.Tracking.level = 50;
  go('status');
  assert(has('Tracking') && has('+30% fights with Stalk') && has('Herb Lore') && has('+15% finds with Gather'), 'skills and what they do');
  finished = true;
  console.log(failures ? failures + ' failed' : 'All trip screen tests passed.');
  process.exit(failures ? 1 : 0);
});
var finished = false;
process.on('exit', function () { if (!finished) { console.error('FAIL: test_ui_trip ended early'); process.exitCode = 1; } });
