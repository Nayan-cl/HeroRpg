// Colosseum and Relic screens (docs/SPEC-ENDGAME-LOOP.md sections 3-7), through fakedom.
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
var confirmAnswer = true;
var toasts = [];
global.alert = global.window.alert = function (m) { toasts.push(m); };
global.confirm = global.window.confirm = function () { return confirmAnswer; };

['balance', 'data/items', 'data/monsters', 'data/techs', 'data/areas', 'data/shrine', 'data/recipes',
  'data/quests', 'data/classes', 'data/statinfo', 'data/companions', 'data/relics', 'core/character',
  'core/inventory', 'core/battle', 'core/companion', 'core/world', 'core/quests', 'core/classes',
  'core/relics', 'core/arena', 'core/save', 'ui/icons', 'ui/screens', 'ui/dragdrop', 'ui/infobox', 'ui/wiki'
].forEach(function (name) {
  vm.runInThisContext(fs.readFileSync(path.join(base, name + '.js'), 'utf8'), { filename: name + '.js' });
});

var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};
Game.UI.toast = function (m) { toasts.push(m); };

var failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { console.log('PASS: ' + msg); }
}
var finished = false;
process.on('exit', function () {
  if (!finished) { console.error('FAIL: test_ui_arena ended early'); process.exitCode = 1; }
});

var mc = document.getElementById('maincontent');
function text() { return mc.textContent; }
function has(s) { return text().indexOf(s) !== -1; }
function buttons(node) { return (node || mc).queryAllByTag('button'); }
function button(label, node) {
  return buttons(node).filter(function (b) { return b.textContent === label; })[0] || null;
}
function buttonStarting(prefix, node) {
  return buttons(node).filter(function (b) { return b.textContent.indexOf(prefix) === 0; })[0] || null;
}
function byAria(label) {
  return buttons().filter(function (b) { return b.getAttribute('aria-label') === label; })[0] || null;
}
function rows(cls) { return mc.queryAllByClass(cls); }
function rowWith(cls, name) {
  return rows(cls).filter(function (r) { return r.textContent.indexOf(name) !== -1; })[0] || null;
}
function copies(id, n) { var out = []; while (n--) out.push(id); return out; }
function chosen() { return rows('arena-chosen')[0].textContent; }

var HEAL = 'potion_vault_reserve';
var HEAL2 = 'potion_healing';
var ENERGY = 'stone_energy_moonbridge';

function hero() {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = 0; });
  skillPoints.Swords = 3;
  var c = Game.Character.create({ race: 'Human', name: 'Champ', gender: 'Male', skillPoints: skillPoints });
  Game.state = { character: c };
  c.level = BALANCE.ARENA_MIN_LEVEL;
  c.strength = 5000;
  c.vitality = 2000;
  Game.Character.recalcDerived(c);
  c.hitPoints = c.hitPointsMax;
  c.energy = c.energyMax;
  c.currentLocation = 'skyspire_landing';
  c.quests[BALANCE.ARENA_ENTRY_QUEST] = { status: 'completed', progress: {} };
  c.inventory = copies(HEAL2, 4).concat(copies(HEAL, 9), copies(ENERGY, 3), ['quest_frostram_hide']);
  return c;
}

function openPanel() { Game.Screens.openTownFacility('colosseum'); }

// Ends the current fight in the hero's favour.
function winFight() {
  var battle = Game.state.battle;
  Game.Battle._rng = function () { return 0.99; };
  battle.monster.hp = 1;
  for (var i = 0; i < 20 && battle.phase === 'active'; i++) {
    battle.player.energy = battle.player.energyMax;
    battle.player.hitPoints = battle.player.hitPointsMax;
    buttonStarting('🗡').click();
  }
  assert(battle.phase === 'won', 'the fight was won, got ' + battle.phase);
}

// ---------- Locked panel ----------
var c = hero();
c.level = 90;
openPanel();
assert(has('Colosseum') && has('five fights in a row'), 'locked panel says what the Colosseum is');
assert(has(Game.Arena.access(c).message), 'locked panel shows why');
assert(!button('Enter the Colosseum') && !rows('arena-relic').length, 'locked panel offers nothing');

// ---------- Tier chooser ----------
c = hero();
openPanel();
assert(has('No title yet') && has('Highest tier cleared: none'), 'header for a new challenger');
assert(has('Tier 1') && has('normal strength'), 'tier 1 adds nothing');
assert(byAria('Less tier').disabled && byAria('More tier').disabled, 'only tier 1 is open');
c.ascensionHigh = 4;
openPanel();
assert(has('Tier 5') && has('+40% health and damage'), 'defaults to the highest open tier');
assert(byAria('More tier').disabled && !byAria('Less tier').disabled, 'cannot go past the highest open tier');
assert(has((BALANCE.HONOR_PER_CLEAR * 5) + ' Honor and 5 Relic Shards'), 'reward for a clear');
byAria('Less tier').click();
assert(has('Tier 4') && has('+30%'), 'the chooser steps down');

// ---------- Supplies ----------
c = hero();
openPanel();
assert(chosen() === '9 of 12 chosen', 'six healing and the three energy items preselected, got ' + chosen());
function count(name) {
  return rows('item-row').filter(function (r) { return r.textContent.indexOf(name) !== -1; })[0]
    .queryAllByClass('arena-count')[0].textContent;
}
var healName = Game.Inventory.getItem(HEAL).name;
var heal2Name = Game.Inventory.getItem(HEAL2).name;
assert(count(healName) === '6' && count(heal2Name) === '0', 'the strongest healing comes first');
assert(!rowWith('item-row', Game.Inventory.getItem('quest_frostram_hide').name), 'only usable items are listed');
for (var i = 0; i < 3; i++) byAria('More ' + healName).click();
assert(chosen() === '12 of 12 chosen' && count(healName) === '9', 'the player adds up to the limit');
assert(byAria('More ' + heal2Name).disabled, 'no more than the limit');
byAria('Less ' + healName).click();
openPanel();
assert(count(healName) === '8', 'the choice survives a re-render');
c.inventory = copies(HEAL, 2);
openPanel();
assert(count(healName) === '2' && chosen() === '2 of 12 chosen', 'clamped to what is carried');
assert(!rows('arena-warning').length, 'no warning at full health');
c.hitPoints -= 1;
openPanel();
assert(has('Rest at the Inn'), 'warns when not rested');

// ---------- A run ----------
c = hero();
openPanel();
button('Enter the Colosseum').click();
assert(Game.Screens.getCurrentScreen() === 'battle' && !!Game.Arena.activeRun(), 'entering starts a run');
assert(has('Colosseum — Tier 1, fight 1 of 5') && has('Round 1'), 'title and round');
assert(has('ends run') && !has('lost patience'), 'escape is marked, no impatience yet');
Game.state.battle.round = BALANCE.ARENA_PATIENCE_ROUNDS - 1; // finished rounds, so round 20 is next
Game.Screens.navigate('battle');
assert(has('Round 20') && !has('lost patience'), 'still patient in round 20');
Game.state.battle.round = BALANCE.ARENA_PATIENCE_ROUNDS;
Game.Screens.navigate('battle');
assert(has('Round 21') && has('lost patience: +10% damage'), 'round 21 shows what its hit will be');
Game.state.battle.round = 0;
buttonStarting('👜').click();
assert(has(healName + ' x6') && has(Game.Inventory.getItem(ENERGY).name + ' x3'), 'supplies with counts');
assert(!has(heal2Name), 'items left at the gate are not listed');
assert(buttons().filter(function (b) { return b.textContent === 'Use'; }).length === 2, 'one row per item');
buttonStarting('👜').click();

winFight();
assert(has('Fight won!') && has('Class XP') && has('Next: '), 'between-fights panel');
assert(has('fight 1 of 5'), 'the title keeps the won fight number');
assert(!button('Continue'), 'no normal Continue button');
assert(!!button('Leave with 1 Honor'), 'leaving pays for the fight won');
button('Next Fight').click();
assert(has('fight 2 of 5') && Game.state.battle.phase === 'active', 'Next Fight starts fight 2');

winFight();
confirmAnswer = false;
button('Leave with 2 Honor').click();
assert(!!Game.Arena.activeRun(), 'declining keeps the run');
confirmAnswer = true;
button('Leave with 2 Honor').click();
assert(has('Your run is over') && has('Fights won: 2 of 5') && has('Honor: +2'), 'result after leaving');
assert(!has('Nothing else was lost') && !button('Next Fight'), 'leaving is not shown as a loss');
button('Back to the Colosseum').click();
assert(Game.Screens.getCurrentScreen() === 'town' && !Game.state.battle && !Game.Arena.run(), 'back in town');
assert(!!button('Enter the Colosseum'), 'on the Colosseum panel');

// ---------- Escaping ----------
button('Enter the Colosseum').click();
Game.Battle._rng = function () { return 0; };
buttonStarting('🌪').click();
assert(has('Your run is over') && has('Nothing else was lost.'), 'escape ends the run');
assert(!has('You live to fight another day') && !button('Continue'), 'no normal fled text');
button('Back to the Colosseum').click();

// ---------- A clear ----------
c = hero();
openPanel();
button('Enter the Colosseum').click();
for (var f = 1; f <= 5; f++) {
  winFight();
  if (f < 5) button('Next Fight').click();
}
assert(has('Tier 1 cleared!') && has('New personal best!') && has('Honor: +10, Relic Shards: +1'), 'clear panel');
button('Back to the Colosseum').click();
assert(has('Highest tier cleared: 1') && has('Relic Shards: 1'), 'the panel shows the new totals');

// ---------- Relics ----------
c = hero();
openPanel();
var relics = Game.Data.relics;
assert(rows('arena-relic').length === 7 && rows('arena-slot').length === 2, 'seven Relics, two slots');
var first = rowWith('arena-relic', relics[0].name);
assert(first.textContent.indexOf('Not forged') !== -1 && first.textContent.indexOf('At rank I: +3% weapon Damage') !== -1,
  'an unforged Relic shows rank I');
assert(buttonStarting('Forge', first).disabled && first.textContent.indexOf('Need 5 more Shards') !== -1,
  'short of Shards is said in words');
c.relicShards = 100;
[0, 1, 2].forEach(function (n) {
  openPanel();
  buttonStarting('Forge', rowWith('arena-relic', relics[n].name)).click();
});
assert(Game.Relics.rankOf(c, relics[2].id) === 1 && c.relicShards === 85, 'forging from the panel');
button('Wear', rowWith('arena-relic', relics[0].name)).click();
button('Wear', rowWith('arena-relic', relics[1].name)).click();
assert(c.relics.slots[0] === relics[0].id && c.relics.slots[1] === relics[1].id, 'wearing fills free slots');
assert(rows('arena-slot')[0].textContent.indexOf(relics[0].name + ' I') !== -1, 'slot shows name and rank');
button('Wear instead of ' + relics[1].name, rowWith('arena-relic', relics[2].name)).click();
assert(c.relics.slots[1] === relics[2].id, 'replacing the chosen slot');
button('Take Off', rows('arena-slot')[0]).click();
assert(c.relics.slots[0] === null, 'Take Off empties the slot');
for (var k = 0; k < 4; k++) buttonStarting('Improve', rowWith('arena-relic', relics[0].name)).click();
var maxed = rowWith('arena-relic', relics[0].name);
assert(maxed.textContent.indexOf('rank V') !== -1 && !buttonStarting('Improve', maxed), 'no button at rank V');

// ---------- Status line ----------
c = hero();
Game.Screens.navigate('status');
assert(!has('Highest tier'), 'no Colosseum line before any Honor');
c.honor = 450;
c.ascensionHigh = 3;
Game.Screens.navigate('status');
assert(has('Gladiator of the Gate — Honor 450 — Highest tier 3'), 'Status shows title, Honor and tier');

// ---------- Relic words are the same in game and wiki ----------
relics.forEach(function (relic) {
  for (var rank = 1; rank <= BALANCE.RELIC_MAX_RANK; rank++) {
    var a = Game.UI.relicEffectText(relic, rank);
    var b = Game.Wiki.relicEffectText(relic, rank);
    if (a !== b || /undefined|NaN/.test(a)) assert(false, relic.id + ' rank ' + rank + ': ' + a + ' / ' + b);
  }
});
assert(Game.UI.relicEffectText(Game.Relics.getRelic('relic_gatekeepers_plate'), 5) === '+40 Armor, +20 Magic Armor',
  'two effects are joined');

finished = true;
if (failures) process.exitCode = 1;
console.log(failures ? failures + ' failure(s)' : 'All arena UI tests passed.');
