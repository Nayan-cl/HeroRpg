// Messages, keyboard play and monster names in the battle log: boots the real index.html inline
// script on the fakedom shim.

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

// The info window removes itself through parentNode, which the shim does not model.
Object.defineProperty(FakeDom.FakeNode.prototype, 'parentNode', { get: function () { return this.parent; } });
function removeChild(child) {
  this.children.splice(this.children.indexOf(child), 1);
  child.parent = null;
}

var document = new FakeDom.FakeDocument();
var rawCreate = document.createElement;
document.createElement = function (tag) { var n = rawCreate.call(document, tag); n.style = {}; return n; };
['maincontent', 'navlist', 'statusbars', 'savepanel', 'toastbar'].forEach(function (id) {
  var node = document.createElement('div');
  node.style = {};
  document.registerId(id, node);
});
document.body = document.createElement('body');
var handlers = {};
document.addEventListener = function (type, fn) { handlers[type] = fn; };

// Timers are recorded, never run: the toast's duration is what is under test.
var timers = [];
global.setTimeout = function (fn, ms) { timers.push({ fn: fn, ms: ms }); return timers.length; };
global.clearTimeout = function () {};

var store = {};
var alerts = [];
global.document = document;
global.alert = function (m) { alerts.push(m); };
global.confirm = function () { return true; };
global.window = {
  document: document,
  alert: global.alert,
  confirm: global.confirm,
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  },
  btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
  atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); }
};

var srcs = (html.match(/<script src="[^"]+"/g) || []).map(function (tag) {
  return tag.replace(/^<script src="/, '').replace(/(\?[^"]*)?"$/, '');
});
srcs.forEach(function (src) {
  vm.runInThisContext(fs.readFileSync(path.join(repoRoot, src), 'utf8'), { filename: src });
});
var Game = global.window.Game;

// Run the boot script, with a hook so the test can re-boot with chosen load notes.
var boot = html.match(/<script>\n([\s\S]*?)<\/script>\s*<\/body>/)[1];
var realNotes = Game.Save.getLastLoadNotes;
function bootWithNotes(notes) {
  Game.Save.getLastLoadNotes = function () { return notes.slice(); };
  vm.runInThisContext(boot, { filename: 'index.html' });
  Game.Save.getLastLoadNotes = realNotes;
}
Game.renderNav = function () {};

var bar = document.getElementById('toastbar');
var main = document.getElementById('maincontent');
function visible() { return bar.className.indexOf('toastbar-visible') !== -1; }
function overlayNode() {
  return document.body.children.filter(function (n) { return n.id === 'infobox-overlay'; })[0] || null;
}

// ---------- Toast ----------
bootWithNotes([]);
assert(!visible(), 'no toast without load notes');
assert(bar.getAttribute('role') === 'status' && bar.getAttribute('aria-live') === 'polite',
  'toast is a polite live region');

Game.UI.toast('Short.');
assert(visible() && bar.textContent === 'Short.', 'toast shows its message');
assert(timers[timers.length - 1].ms === 4000, 'short message lasts 4s');
Game.UI.toast(new Array(101).join('x'));
assert(timers[timers.length - 1].ms === 6000, 'longer message lasts longer');
Game.UI.toast(new Array(401).join('x'));
assert(timers[timers.length - 1].ms === 8000, 'duration is capped at 8s');
Game.UI.toast('Second.');
assert(bar.textContent === 'Second.', 'a normal toast replaces the previous one');
timers[timers.length - 1].fn();
assert(!visible() && bar.textContent === '', 'the toast hides when its time is up');

// ---------- Load notices ----------
var before = timers.length;
bootWithNotes(['First notice.', 'Second notice.', 'Third notice.']);
assert(bar.textContent === 'First notice.\nSecond notice.\nThird notice.', 'all load notes show together, one per line');
assert(timers.length === before, 'load notes have no timeout');
Game.UI.toast('Later.');
assert(bar.textContent.indexOf('First notice.') === 0 && /Later\.$/.test(bar.textContent),
  'a later message does not push the load notes out');
timers[timers.length - 1].fn();
assert(bar.textContent === 'First notice.\nSecond notice.\nThird notice.', 'load notes remain after the later message expires');
bar.click();
assert(!visible() && bar.textContent === '', 'tapping dismisses the toast');

document.body.removeChild = removeChild;
var overlayById = null;
var realById = document.getElementById.bind(document);
document.getElementById = function (id) {
  if (id === 'infobox-overlay') return overlayNode();
  return realById(id);
};
bootWithNotes(['Note one.', 'Note two.', 'Note three.', 'Note four.']);
overlayById = overlayNode();
assert(overlayById && overlayById.textContent.indexOf('Note one.') !== -1 && overlayById.textContent.indexOf('Note four.') !== -1,
  'more than three load notes open in a window');
Game.Infobox.close();
assert(!overlayNode(), 'window closes');

// ---------- Quest turn-in ----------
var c = Game.Character.create({ name: 'Tess', race: 'Human', gender: 'Female', skillPoints: {} });
Game.state = { character: c };
var quest = Game.Data.quests.filter(function (q) { return !(q.rewards && q.rewards.classChoice) && q.completionText; })[0];
c.quests = {};
c.quests[quest.id] = { status: 'active', progress: {} };
c.currentLocation = quest.giver.areaId;
var realCan = Game.Quests.canTurnIn, realTurn = Game.Quests.turnIn;
Game.Quests.canTurnIn = function () { return true; };
Game.Quests.turnIn = function () { return { ok: true, message: 'Quest complete! You receive 5 gold.', followUps: [] }; };
function clickButton(root, label) {
  var btn = root.queryAllByTag('button').filter(function (b) { return b.textContent === label; })[0];
  if (btn) btn.click();
  return !!btn;
}

alerts.length = 0;
Game.Screens.navigate('journal');
assert(clickButton(main, 'Turn In'), 'Journal offers Turn In');
var win = overlayNode();
assert(win && win.textContent.indexOf(quest.name) !== -1 && win.textContent.indexOf(quest.completionText) !== -1 &&
  win.textContent.indexOf('You receive 5 gold.') !== -1, 'turn-in opens one window with story and reward');
assert(alerts.length === 0, 'turn-in raises no alert');
assert(win && clickButton(win, 'Continue') && !overlayNode(), 'Continue closes the window');

delete document.body.removeChild;
Game.Screens.navigate('journal');
clickButton(main, 'Turn In');
assert(bar.textContent.indexOf(quest.completionText) !== -1 && bar.textContent.indexOf('You receive 5 gold.') !== -1,
  'without a real page the turn-in text goes to the toast');
Game.Quests.canTurnIn = realCan;
Game.Quests.turnIn = realTurn;
bar.click();

// ---------- Keyboard ----------
var el = Game.Screens.el;
var clicks = 0;
function count() { clicks++; }
var row = el('div', { onclick: count });
assert(row.getAttribute('tabindex') === '0' && row.getAttribute('role') === 'button', 'clickable row is focusable and a button');
assert(el('button', { onclick: count }).getAttribute('tabindex') === null, 'native button is left alone');
assert(el('a', { onclick: count }).getAttribute('role') === null, 'link is left alone');
assert(el('div', {}).getAttribute('tabindex') === null, 'plain box is not focusable');
var custom = el('div', { tabindex: '-1', role: 'tab', onclick: count });
assert(custom.getAttribute('tabindex') === '-1' && custom.getAttribute('role') === 'tab', 'given tabindex and role are kept');

function press(key, target, extra) {
  var ev = { key: key, target: target, prevented: false, preventDefault: function () { this.prevented = true; } };
  for (var k in extra) ev[k] = extra[k];
  handlers.keydown(ev);
  return ev;
}
clicks = 0;
press('Enter', row);
var space = press(' ', row);
assert(clicks === 2, 'Enter and Space activate the row');
assert(space.prevented, 'Space does not scroll the page');
press('Enter', row, { repeat: true });
press('Enter', row, { ctrlKey: true });
var nativeButton = el('button', { onclick: count });
nativeButton.setAttribute('role', 'button');
assert(!press('Enter', nativeButton).prevented && clicks === 2, 'held keys, shortcuts and native buttons are left to the browser');

document.body.removeChild = removeChild;
Game.Infobox.openPanel('Keys', function () {});
var dialog = overlayNode().children[0];
assert(dialog.getAttribute('role') === 'dialog' && dialog.getAttribute('aria-modal') === 'true' &&
  dialog.getAttribute('aria-label') === 'Keys', 'info window is a named modal dialog');
var closer = dialog.queryAllByClass('infobox-close')[0];
assert(closer.getAttribute('tabindex') === '0', 'close mark is reachable with the keyboard');
press('Escape', document.body);
assert(!overlayNode(), 'Escape closes the info window');
assert(Game.Screens.closeBattleItems() === false, 'Escape does nothing with no window or item list');
delete document.body.removeChild;

// ---------- Monster names in the battle log ----------
var realRng = Game.Battle._rng;
function battleLog(monsterId, roll) {
  var hero = Game.Character.create({ name: 'Log', race: 'Human', gender: 'Male', skillPoints: {} });
  hero.level = 60;
  Game.state = { character: hero };
  Game.Battle._rng = function () { return roll; };
  Game.Battle.start(monsterId);
  Game.Battle.flee();   // mid-sentence use when it fails
  for (var i = 0; i < 20 && Game.Battle.getBattle().phase === 'active'; i++) Game.Battle.attack();
  var lines = Game.Battle.getBattle().log.join('\n');
  Game.Battle.endBattle();
  return lines;
}
var bosses = Game.Data.monsters.filter(function (m) { return m.name.indexOf('The ') === 0; });
assert(bosses.length === 10, 'ten monsters are named "The ..."');
var bossLines = bosses.map(function (m) {
  return [0.01, 0.5, 0.99].map(function (roll) { return battleLog(m.id, roll); }).join('\n');
}).join('\n');
assert(!/the the /i.test(bossLines) && !/\bA The /.test(bossLines), 'no doubled or clashing article for them');
assert(bossLines.indexOf(bosses[0].name + ' (Lv ') !== -1, 'their entrance line reads "The X (Lv n) appears!"');
var rat = Game.Battle.getMonsterDef('plains_field_rat');
var ratLines = [0.01, 0.5, 0.99].map(function (roll) { return battleLog(rat.id, roll); }).join('\n');
assert(ratLines.indexOf('A ' + rat.name + ' (Lv ') !== -1 && ratLines.indexOf('the ' + rat.name) !== -1 &&
  ratLines.indexOf('The ' + rat.name) !== -1, 'other monsters keep their article at the start and mid-sentence');
assert(Game.Battle.theName({ name: 'The Warden' }, true) === 'the Warden', 'mid-sentence article is lower case');

// The hero above is unarmed, so the strike lines need an armed one: weapon, offhand and Crosscut,
// against every monster in the game.
var CROSSCUT = 'tech_crosscut_1';
function armedLog(monsterId, roll) {
  var hero = Game.Character.create({ name: 'Armed', race: 'Human', gender: 'Male', skillPoints: {} });
  hero.level = 100;
  hero.equipment.weapon = hero.equipment.offhand = 'knife_offhand_twinfang';
  hero.techs = [CROSSCUT];
  hero.techSets[0][0] = CROSSCUT;
  hero.hitPoints = hero.hitPointsMax = 100000; // the monster may strike first
  Game.state = { character: hero };
  Game.Battle._rng = function () { return roll; };
  var b = Game.Battle.start(monsterId);
  b.monster.dodgeBonus = 0;
  function refill() {
    hero.hitPoints = hero.hitPointsMax = hero.energy = hero.energyMax = 100000;
    b.monster.hp = b.monster.hpMax = 100000;
  }
  refill(); Game.Battle.attack();
  refill(); Game.Battle.useTech(CROSSCUT);
  refill(); b.monster.hp = 1; Game.Battle.attack();
  var lines = b.log.join('\n');
  Game.Battle.endBattle();
  return lines;
}
var clash = /\b(the|an?) (the|an?|eidas)\b/i;
var wrongVowel = /\b[Aa] [AEIOU]|\b[Aa]n [^AEIOU]/;
var badNames = [];
var seen = { main: 0, crit: 0, offhand: 0 };
Game.Data.monsters.forEach(function (m) {
  [0.03, 0.12, 0.5, 0.99].forEach(function (roll) { // glancing, critical, plain, plain
    armedLog(m.id, roll).split('\n').forEach(function (l) {
      if (/^You strike /.test(l)) seen.main++;
      if (/^Critical strike!/.test(l)) seen.crit++;
      if (/offhand strikes/.test(l)) seen.offhand++;
      if (clash.test(l) || (/appears!$/.test(l) && wrongVowel.test(l))) badNames.push(l);
    });
  });
});
assert(seen.main && seen.crit && seen.offhand, 'the armed hero logs plain, critical and offhand strikes: ' + JSON.stringify(seen));
assert(badNames.length === 0, 'no monster gets a doubled or wrong article: ' + badNames.slice(0, 5).join(' | '));
assert(armedLog('kastengard_custodian', 0.5).indexOf('You strike the Kastengard Custodian') !== -1, 'the Custodian is struck as "the Kastengard Custodian"');

// Items and the shared helpers.
assert(Game.Battle.withThe("The Chieftain's Warpike", true) === "the Chieftain's Warpike", 'an item named "The ..." is looted without a second "the"');
assert(Game.Battle.withThe("Eidas' Echo") === "Eidas' Echo" && Game.Battle.withA('Eidas Ascendant') === 'Eidas Ascendant', 'Eidas takes no article');
assert(Game.Battle.withA('Oruk Ravager') === 'An Oruk Ravager' && Game.Battle.withA('Field Rat', true) === 'a Field Rat', 'a / an');
assert(Game.Battle.withA('E-Class Crystal II', true) === 'an E-Class Crystal II' && Game.Battle.withA('F-Class Crystal II', true) === 'an F-Class Crystal II' &&
  Game.Battle.withA('B-Class Crystal III', true) === 'a B-Class Crystal III', 'class letters read by their sound');
var looter = Game.Character.create({ name: 'Loot', race: 'Human', gender: 'Male', skillPoints: {} });
looter.strength = 1000;
Game.state = { character: looter };
var lootBattle = Game.Battle.start('plains_field_rat');
var pike = Game.Data.items.filter(function (i) { return i.name === "The Chieftain's Warpike"; })[0];
lootBattle.pendingLoot = lootBattle.pendingStolenLoot = pike.id;
Game.Battle.claimLoot();
assert(lootBattle.log.indexOf("You loot the Chieftain's Warpike.") !== -1 && lootBattle.log.indexOf("You loot the stolen Chieftain's Warpike.") !== -1, 'loot lines name it once');
Game.Battle.endBattle();

// Guard: an article typed in front of a monster's name brings the bug back.
['js/core/battle.js', 'js/core/world.js', 'js/core/trip.js', 'js/core/companion.js']
  .concat(require('./screen_files.js').map(function (f) { return 'js/' + f; })).forEach(function (f) {
  var src = fs.readFileSync(path.join(repoRoot, f), 'utf8');
  assert(!/\b(the|an?) '\)? ?(\+|,) ?\(?[^+\n]{0,20}monster(Def|Copy)?\.name/i.test(src), f + ' never types an article before a monster name');
});
Game.Battle._rng = realRng;

done = true;
if (failures) { console.error(failures + ' failure(s)'); process.exitCode = 1; }
else console.log('All UI input tests passed.');
