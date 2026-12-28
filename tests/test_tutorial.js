// The tutorial (docs/SPEC-TUTORIAL.md): state, save v14, each tip, and the real screens from
// index.html's scripts on the fakedom shim, so a redesign can't silently lose a data-tip name.

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');
var html = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8').replace(/\r\n/g, '\n');

var failures = 0;
var done = false;
process.on('exit', function () {
  if (!done) { console.error('FAIL: test ended early'); process.exitCode = 1; }
});
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { console.log('PASS: ' + msg); }
}

// ---------- A page: just enough to find data-tip commands and place the card ----------
var proto = FakeDom.FakeNode.prototype;
Object.defineProperty(proto, 'parentNode', { get: function () { return this.parent; } });
proto.removeChild = function (child) { this.children.splice(this.children.indexOf(child), 1); child.parent = null; };
proto.getClientRects = function () {
  for (var n = this; n; n = n.parent) if (n.style && n.style.display === 'none') return [];
  return [1];
};
proto.getBoundingClientRect = function () { return { left: 100, top: 300, right: 160, bottom: 320, width: 60, height: 20 }; };

var document = new FakeDom.FakeDocument();
var rawCreate = document.createElement;
document.createElement = function (tag) { var n = rawCreate.call(document, tag); n.style = {}; return n; };
var containers = ['maincontent', 'navlist', 'mobiletabs', 'statusbars', 'actionswrap', 'actionspanel', 'savepanel', 'toastbar']
  .map(function (id) {
    var node = document.createElement('div');
    document.registerId(id, node);
    return node;
  });
document.body = document.createElement('body');
var clickHandlers = [];
document.addEventListener = function (type, fn) { if (type === 'click') clickHandlers.push(fn); };
function walk(node, out) {
  out.push(node);
  node.children.forEach(function (child) { walk(child, out); });
  return out;
}
function allNodes() {
  return containers.concat([document.body]).reduce(function (out, root) { return walk(root, out); }, []);
}
function namesOf(node) { return (node.getAttribute('data-tip') || '').split(' ').filter(Boolean); }
document.querySelectorAll = function (selector) {
  var name = selector.match(/^\[data-tip~="(.+)"\]$/)[1];
  return allNodes().filter(function (n) { return namesOf(n).indexOf(name) !== -1; });
};

var timers = [];
global.setTimeout = function (fn) { timers.push(fn); return timers.length; };
global.clearTimeout = function () {};
function flush() { while (timers.length) timers.shift()(); }

var store = {};
global.document = document;
global.alert = function () {};
global.window = {
  document: document,
  alert: global.alert,
  confirm: function () { return true; },
  innerWidth: 1000,
  innerHeight: 700,
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  },
  btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
  atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); }
};
global.confirm = global.window.confirm;

(html.match(/<script src="[^"]+"/g) || []).forEach(function (tag) {
  var src = tag.replace(/^<script src="/, '').replace(/(\?[^"]*)?"$/, '');
  vm.runInThisContext(fs.readFileSync(path.join(repoRoot, src), 'utf8'), { filename: src });
});
var Game = global.window.Game;
var boot = html.match(/<script>\n([\s\S]*?)<\/script>\s*<\/body>/)[1];
vm.runInThisContext(boot, { filename: 'index.html' });
flush();

var T = Game.Tutorial;
var main = document.getElementById('maincontent');
var panel = document.getElementById('savepanel');
Game.Battle._rng = function () { return 0.99; };

function card() { return document.body.children.filter(function (n) { return n.id === 'tutorial-tip'; })[0] || null; }
function cardText() { return card() ? card().textContent : ''; }
function buttons(root) { return walk(root, []).filter(function (n) { return n.tagName === 'BUTTON'; }); }
function button(root, label) { return buttons(root).filter(function (b) { return b.textContent === label; })[0]; }
function panelButton() { return buttons(panel).filter(function (b) { return /Tutorial$/.test(b.textContent); })[0]; }
document.registerId('tutorialbtn', panelButton()); // the shim only finds registered ids
function tip(id) { return Game.Data.tutorial.filter(function (t) { return t.id === id; })[0]; }
function ids() { return T.candidates().map(function (t) { return t.id; }); }
function has(id) { return ids().indexOf(id) !== -1; }
function show(screen) { Game.Screens.navigate(screen); flush(); }
// A real click: the capture listeners first, then the command itself.
function click(node) {
  node.closest = function (selector) {
    for (var n = this; n; n = n.parent) {
      if (selector === '.info-btn' ? n.className.split(' ').indexOf('info-btn') !== -1 : n.getAttribute('data-tip') !== null) return n;
    }
    return null;
  };
  clickHandlers.forEach(function (fn) { fn({ target: node, detail: 1, preventDefault: function () {} }); });
  node.click();
  flush();
}
function command(name) { return document.querySelectorAll('[data-tip~="' + name + '"]')[0]; }

function hero(race, opts) {
  Game.state = { character: Game.Character.create({ name: 'Tess', race: race || 'Human', gender: 'Female', skillPoints: opts || {} }) };
  return Game.state.character;
}
// A started hero with nothing to say about him yet, standing at `where`.
function on(where, race) {
  var c = hero(race);
  c.tutorial = { status: 'on', seen: {} };
  c.currentLocation = where;
  return c;
}
function fight(race) {
  var c = on('plains_of_averast', race);
  Game.Battle.start(Game.World.currentArea().monsters[0]);
  return c;
}
var healId = Game.Data.items.filter(function (i) { return i.combatUsable && i.heal > 0; })[0].id;
var headId = Game.Data.items.filter(function (i) { return i.slot === 'head' && !(i.levelReq > 1) && !i.statReqs; })[0].id;

// ---------- State and migration ----------
assert(JSON.stringify(hero().tutorial) === '{"status":"offered","seen":{}}', 'a new hero is offered the tutorial');
var old = JSON.parse(JSON.stringify(hero()));
delete old.tutorial;
store.herorpg_save = JSON.stringify({ version: 13, state: { character: old } });
var loaded = Game.Save.load().character;
assert(JSON.stringify(loaded.tutorial) === '{"status":"off","seen":{}}', 'a v13 hero gets no tips');
delete loaded.tutorial;
assert(JSON.stringify(loaded) === JSON.stringify(old), 'and nothing else changes');
old.tutorial = 'junk';
store.herorpg_save = JSON.stringify({ version: 13, state: { character: old } });
assert(Game.Save.load().character.tutorial.status === 'off', 'a non-object tutorial is replaced');
var v1 = { race: 'Human', name: 'Old', gender: 'Male', level: 3, hitPoints: 20, hitPointsMax: 30, skills: old.skills };
store.herorpg_save = JSON.stringify({ version: 1, state: { character: v1 } });
var chain = Game.Save.load();
assert(chain && chain.character.tutorial.status === 'off' && chain.character.honor === 0 && chain.character.companion === null &&
  chain.character.ap === 0, 'full v1 -> v15 chain');
Game.state = chain;
Game.persist();
assert(JSON.parse(store.herorpg_save).version === 18, 'resaves as 18');
store = {};

// ---------- Offer ----------
hero();
show('status');
assert(card() && /New to HeroRPG\?/.test(cardText()) && /You can stop them at any time/.test(cardText()), 'offer on the Status screen');
assert(card().getAttribute('role') === 'region' && card().getAttribute('aria-label') === 'Tutorial', 'the card is a named region');
assert(panelButton().textContent === 'Start Tutorial', 'panel button reads Start');
show('inventory');
assert(!card() && T.status() === 'offered', 'the offer only shows on Status');
show('status');
click(button(card(), 'No thanks'));
assert(T.status() === 'off' && !card(), 'No thanks ends it');
assert(JSON.parse(store.herorpg_save).state.character.tutorial.status === 'off', 'and is saved');
hero();
show('status');
click(button(card(), 'Show me the basics'));
assert(T.status() === 'on' && card(), 'Show me the basics shows the first tip');
assert(panelButton().textContent === 'Stop Tutorial', 'panel button reads Stop');
var c = hero();
c.currentLocation = 'plains_of_averast';
show('explore');
Game.Battle.start(Game.World.currentArea().monsters[0]);
show('battle');
assert(T.status() === 'off' && !card(), 'a fight without an answer counts as no');

// ---------- Start and stop ----------
c = on('eldor');
T.stop();
show('town');
c.tutorial.seen.attack = true;
click(panelButton());
assert(T.status() === 'on' && !c.tutorial.seen.attack, 'starting again clears what was seen');
assert(card() && panelButton().textContent === 'Stop Tutorial', 'and the first tip shows at once');
click(button(card(), 'Stop tips'));
assert(T.status() === 'off' && !card() && ids().length === 0, 'Stop tips ends it');
click(panelButton());
click(panelButton());
assert(T.status() === 'off' && !card(), 'the panel button stops too');
T.start();
show('town');
var first = ids()[0];
click(button(card(), 'Got it'));
assert(c.tutorial.seen[first] && !has(first), 'Got it hides that tip for good');

// ---------- Each tip on the real screen ----------
var covered = {};
// Renders each view, checks the condition and the text, and that every target name is on a view.
function tipCase(id, views, expected) {
  var found = {};
  var t = tip(id);
  Game.state.character.tutorial.seen = {};
  Game.Data.tutorial.forEach(function (other) { if (other !== t) Game.state.character.tutorial.seen[other.id] = true; });
  if (id === 'travel') delete Game.state.character.tutorial.seen.hunt;
  var shown = false;
  views.forEach(function (view) {
    view();
    flush();
    assert(has(id), id + ': condition holds');
    if (card() && cardText().indexOf(t.title) !== -1) shown = true;
    allNodes().forEach(function (n) {
      if (n.getClientRects().length) namesOf(n).forEach(function (name) { found[name] = true; });
    });
  });
  var text = T.text(t);
  assert(shown && !/[{}]/.test(text) && (!expected || expected.test(text)), id + ': card and text (' + text + ')');
  assert(T.targets(t).every(function (name) { return found[name]; }), id + ': every target is on the screen (' + T.targets(t) + ')');
  covered[id] = true;
}
function view(screen) { return function () { Game.Screens.navigate(screen); }; }
function facility(type) { return function () { Game.Screens.openTownFacility(type); }; }
// The town directory, with no facility open.
function directory() {
  Game.Screens.navigate('town');
  var back = walk(main, []).filter(function (n) { return /back to all facilities/.test(n.textContent) && n._listeners.click; })[0];
  if (back) back.click();
}

c = fight();
c.hitPoints = Math.floor(c.hitPointsMax * 0.4);
c.inventory.push(healId);
tipCase('heal', [view('battle'), function () { button(main, 'Items').click(); }]);
assert(!has('escape'), 'no escape tip while a potion is left');
command('use-heal').click();
c.hitPoints = c.hitPointsMax;
assert(!has('heal'), 'no heal tip at full HP');

c = fight();
c.hitPoints = Math.floor(c.hitPointsMax * 0.2);
c.inventory = [];
tipCase('escape', [view('battle')]);
assert(!has('heal'), 'no heal tip without a potion');

c = fight();
c.equipment.weapon = Game.Data.items.filter(function (i) { return i.skill === 'Rods'; })[0].id;
c.techs = ['tech_firebolt_1'];
c.techSets[0][0] = 'tech_firebolt_1';
var openTechs = function () { button(main, 'Techniques').click(); };
tipCase('wand', [view('battle'), openTechs]);
assert(command('tech-attack') === command('tech'), 'a damage spell slot carries both names');

c = fight();
c.techs = ['tech_firebolt_1'];
c.techSets[0][0] = 'tech_firebolt_1';
tipCase('attack', [view('battle')], /for 5 Energy/);
tipCase('tech', [view('battle'), openTechs]);
assert(!has('defend'), 'no defend tip before the monster acts');
Game.state.battle.charge = { mult: 2 };
tipCase('defend', [view('battle')], /only 2 Energy/);
Game.state.battle.charge = null;
Game.state.battle.monsterActionsTaken = 1;
c.tutorial.seen = {};
assert(has('defend'), 'defend once the monster has acted');
assert(ids().join() === 'attack,defend,tech', 'fight tips in order: ' + ids());
c.energy = 0;
show('battle');
assert(!card(), 'no card for disabled commands');

c = fight();
Game.state.battle.phase = 'won';
Game.state.battle.pendingLoot = healId;
tipCase('loot', [view('battle')]);
assert(ids().join() === 'loot', 'only loot after a win');
click(command('loot'));
assert(c.tutorial.seen.loot, 'taking the loot completes the tip');

var quest = Game.Data.quests.filter(function (q) {
  return q.giver.areaId === 'eldor' && !(q.rewards && q.rewards.classChoice) && q.steps.length === 1 && q.steps[0].kind === 'kill';
})[0];
c = on('plains_of_averast');
c.quests[quest.id] = { status: 'active', progress: { kills: {}, touched: {}, visited: {} } };
c.quests[quest.id].progress.kills[quest.steps[0].monsterId] = quest.steps[0].count;
tipCase('turnin', [view('journal'), function () { c.currentLocation = 'eldor'; Game.Screens.navigate('journal'); }],
  new RegExp(quest.giver.npc + ' in ' + Game.World.getArea('eldor').name));

c = on('eldor');
c.statPoints = 3;
tipCase('levelup', [view('status')], /Strength/);
c.equippedWeaponSkill = 'Knives';
assert(/Dexterity/.test(T.text(tip('levelup'))), 'the damage stat follows the weapon');

c = on('eldor');
c.equipment.head = null;
c.inventory = [headId];
tipCase('equip', [view('inventory')]);
assert(command('equip').textContent === 'Equip', 'on the Equip button');
c.equipment.head = headId;
assert(!has('equip'), 'no equip tip for a filled slot');
show('inventory');
assert(!command('equip'), 'and no target');

c = on('plains_of_averast');
c.energy = 1;
tipCase('rest', [view('explore')], /restores \d+%/);
assert(!has('hunt'), 'no hunt tip while tired');

c = on('eldor');
c.hitPoints = 1;
c.gold = 100;
tipCase('inn', [directory, facility('inn')], new RegExp('For ' + Game.World.innFee(c) + ' gold'));
c.gold = 0;
assert(!has('inn'), 'no inn tip without the fee');

c = on('eldor');
assert(!has('academy'), 'no academy tip without Training Points');
c.trainingPoints = 20;
c.skills.Evocation.level = 5;
tipCase('academy', [directory]);

c = on('eldor');
assert(!has('shop'), 'no shop tip without gold');
c.gold = 5000;
c.equipment.head = c.equipment.body = c.equipment.legs = c.equipment.feet = null;
tipCase('shop', [directory]);

c = on('eldor');
tipCase('quest', [directory, facility('tavern')]);
assert(T.canAccept(c, { requiresRace: 'Arkan' }) === false, 'a quest for another race does not count');

c = on('eldor');
tipCase('travel', [view('explore')], /go to /);
assert(T.text(tip('travel')).indexOf(Game.World.getArea('plains_of_averast').name) !== -1, 'names the home plains');
assert(T.doneBy(tip('travel')).join() === 'travel-home', 'done by going there');
c.level = 5;
assert(!/go to /.test(T.text(tip('travel'))) && /fits your level/.test(T.text(tip('travel'))), 'from level 5 no area is named');
assert(T.targets(tip('travel')).join() === 'explore' && T.doneBy(tip('travel')).join() === 'explore', 'and Explore is enough');
c = on('saratus', 'Arkan');
show('explore');
assert(T.text(tip('travel')).indexOf(Game.World.getArea('saratus_plains').name) !== -1, 'Arkan home plains');
c.currentLocation = 'eldor';
show('explore');
assert(command('travel-home') && /Saratus|Plains/.test(command('travel-home').parent.parent.textContent), 'Arkan travel-home button');

c = on('plains_of_averast');
tipCase('hunt', [view('explore')]);
assert(Game.Data.tutorial.every(function (t) { return covered[t.id]; }), 'every tip was checked on screen');

// ---------- doneBy ----------
c = fight();
show('battle');
assert(T.commandUsed('item') === false && !c.tutorial.seen.heal, 'an unrelated command completes nothing');
click(command('attack'));
assert(c.tutorial.seen.attack, 'attacking completes the attack tip');
c = on('eldor');
directory();
click(command('tavern'));
assert(!c.tutorial.seen.quest, 'opening the Tavern is not accepting');
click(command('quest-accept'));
assert(c.tutorial.seen.quest, 'accepting is');
c = on('eldor');
T.stop();
assert(T.commandUsed('explore') === false, 'nothing is marked when off');

// ---------- T6: Colosseum, wizard, recovery ----------
c = on('eldor');
var realRun = Game.Arena.run;
Game.Arena.run = function () { return { phase: 'active' }; };
assert(ids().length === 0, 'no tips during a Colosseum run');
Game.Arena.run = realRun;
show('town');
assert(!!card(), 'card in town');
Game.state = { character: null };
show('creation');
assert(!card() && ids().length === 0, 'no card on the wizard');
assert(panelButton().style.display === 'none', 'no button without a hero');

// ---------- T7: the end ----------
c = on('eldor');
['hunt', 'attack', 'defend', 'rest'].forEach(function (id) { c.tutorial.seen[id] = true; });
assert(!T.checkEnd(), 'core tips alone do not end it below level 5');
c.level = 5;
var said = [];
var realToast = Game.UI.toast;
Game.UI.toast = function (m) { said.push(m); };
show('status');
assert(T.status() === 'off' && !card(), 'from level 5 the core tips end it');
assert(said.length === 1 && /That was the last of the basics/.test(said[0]), 'and it says so');
show('status');
assert(said.length === 1, 'once');
Game.UI.toast = realToast;
assert(!T.checkEnd(), 'only once');
c = on('eldor');
Game.Data.tutorial.forEach(function (t) { c.tutorial.seen[t.id] = true; });
assert(T.checkEnd() && T.status() === 'off', 'every tip seen ends it');

// ---------- Defeat screen ----------
fight();
Game.state.battle.phase = 'lost';
show('battle');
assert(main.textContent.indexOf('lose ' + Math.round(BALANCE.DEATH_GOLD_FRACTION * 100) + '% of the gold you carry') !== -1 &&
  !/don't lose anything/.test(main.textContent), 'the defeat screen names what dying costs');

done = true;
console.log(failures ? failures + ' FAILURE(S)' : 'All tutorial tests passed.');
process.exit(failures ? 1 : 0);
