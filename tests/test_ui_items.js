// Item lists (stack/filter/sort, bulk sell and vault moves) and making room for loot, through fakedom.
var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');
var base = path.join(repoRoot, 'js');

function freshDom() {
  var document = new FakeDom.FakeDocument();
  var maincontent = document.createElement('div');
  document.registerId('maincontent', maincontent);
  var navlist = document.createElement('ul');
  document.registerId('navlist', navlist);
  var statusbars = document.createElement('div');
  statusbars.style = {};
  document.registerId('statusbars', statusbars);
  var savepanel = document.createElement('div');
  document.registerId('savepanel', savepanel);
  document.body = document.createElement('body');
  return document;
}

var localStorageStore = {};
var document = freshDom();

global.document = document;
global.window = {
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(localStorageStore, k) ? localStorageStore[k] : null; },
    setItem: function (k, v) { localStorageStore[k] = String(v); },
    removeItem: function (k) { delete localStorageStore[k]; }
  },
  btoa: function (str) { return Buffer.from(str, 'binary').toString('base64'); },
  atob: function (str) { return Buffer.from(str, 'base64').toString('binary'); }
};
global.window.document = document;

var toasts = [];
var confirms = [];
var confirmAnswer = true;
global.alert = function (m) { toasts.push('ALERT ' + m); };
global.window.alert = global.alert;
global.confirm = function (m) { confirms.push(m); return confirmAnswer; };
global.window.confirm = global.confirm;
global.window.prompt = function () { return null; };

function loadScript(relPath) {
  var code = fs.readFileSync(path.join(base, relPath), 'utf8');
  vm.runInThisContext(code, { filename: relPath });
}

loadScript('balance.js');
loadScript('data/items.js');
loadScript('data/monsters.js');
loadScript('data/techs.js');
loadScript('data/areas.js');
loadScript('data/shrine.js');
loadScript('data/recipes.js');
loadScript('data/classes.js');
loadScript('data/statinfo.js');
loadScript('core/character.js');
loadScript('core/inventory.js');
loadScript('core/battle.js');
loadScript('core/world.js');
loadScript('core/trip.js');
loadScript('core/save.js');
loadScript('core/classes.js');
loadScript('ui/icons.js');
require('./screen_files.js').forEach(loadScript);
loadScript('ui/dragdrop.js');
loadScript('ui/infobox.js');
loadScript('debug.js');

var Game = global.window.Game;

Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
Game.refreshCurrentScreen = function () { Game.Screens.navigate(Game.Screens.getCurrentScreen()); };
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};

var failures = 0;
function assert(cond, msg) {
  if (!cond) {
    failures++;
    console.error('FAIL: ' + msg);
  } else {
    console.log('PASS: ' + msg);
  }
}

Game.UI.toast = function (m) { toasts.push(m); };

// A crash or an early return must not look like a pass.
var finished = false;
process.on('exit', function () {
  if (!finished) { console.error('FAIL: test_ui_items ended early'); process.exitCode = 1; }
});

var mc = document.getElementById('maincontent');

function makeCharacter(inventory) {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = 0; });
  skillPoints['Swords'] = 3;
  var c = Game.Character.create({ race: 'Human', name: 'Packrat', gender: 'Male', skillPoints: skillPoints });
  Game.state.character = c;
  Game.state.battle = null;
  c.currentLocation = 'eldor';
  c.strength = 40;
  c.platinum = 0;
  c.gold = 50;
  c.inventory = (inventory || []).slice();
  c.vault = { platinum: 0, gold: 0, items: [] };
  toasts.length = 0;
  confirms.length = 0;
  confirmAnswer = true;
  return c;
}

function rows() { return mc.queryAllByClass('item-row'); }
function rowName(r) { return r.queryAllByClass('item-name')[0].textContent; }
function names() { return rows().map(rowName); }
function rowStarting(prefix) {
  return rows().filter(function (r) { return rowName(r).indexOf(prefix) === 0; });
}
function buttons(node) { return node.queryAllByTag('button'); }
function button(node, label) {
  return buttons(node).filter(function (b) { return b.textContent === label; })[0] || null;
}
function tabs() { return mc.queryAllByClass('infobox-tab'); }
function tab(prefix) {
  return tabs().filter(function (t) { return t.textContent.indexOf(prefix + ' (') === 0; })[0] || null;
}
function selects() { return mc.queryAllByTag('select'); }
function pickSort(select, value) { select.dispatch('change', { target: { value: value } }); }
function countOf(list, id) { return list.filter(function (x) { return x === id; }).length; }

var P = 'potion_minor_healing';
var MIXED = [P, 'quest_frostram_hide', P, 'crystal_energy_shard', 'knife_vermin_kings_fang',
  'medium_head_riveted_cap', P, 'lore_eidas_final_journal', 'shield_wooden_buckler'];

// ================= Stacking, filtering, sorting =================
var c = makeCharacter(MIXED);
Game.Screens.navigate('inventory');
assert(rows().length === 7, 'nine items show as seven stacks, got ' + rows().length);
assert(names()[0] === 'Minor Healing Potion x3', 'identical ids stack with a count, got ' + names()[0]);
assert(names()[1] === 'Frost Ram Hide', 'default order is inventory order');
assert(!!tab('All') && tab('All').textContent === 'All (9)', 'All tab counts items');
assert(tab('Consumables').textContent === 'Consumables (4)', 'consumables counted');
assert(tab('Armor').textContent === 'Armor (2)', 'a shield counts as armor');
assert(!!tab('Materials') && !!tab('Weapons') && !!tab('Other'), 'other categories present');

var other = Game.Data.items.filter(function (i) {
  return i.slot === 'none' && !i.heal && !i.energyRestore && !i.tentQuality && !i.oil && !i.trip &&
    !/^(quest_|material_|essence_|lore_)/.test(i.id) &&
    !BALANCE.TRIP_HERBS.some(function (h) { return h.itemId === i.id; }); // rare herbs are materials
});
assert(other.length === 0, 'only lore items can fall under Other: ' + other.map(function (i) { return i.id; }).join(','));

tab('Materials').click();
assert(names().join() === 'Frost Ram Hide', 'Materials filter shows the quest material only');
Game.Screens.navigate('inventory');
assert(names().length === 1, 'the filter is remembered for the list');
c.inventory.splice(c.inventory.indexOf('quest_frostram_hide'), 1);
Game.Screens.navigate('inventory');
assert(rows().length === 6 && tab('All').className.indexOf('active') !== -1, 'an emptied filter falls back to All');
assert(!tab('Materials'), 'empty categories are hidden');

pickSort(selects()[0], 'name');
assert(names().join('|') === names().slice().sort(function (a, b) { return a.localeCompare(b); }).join('|'), 'sort by name');
pickSort(selects()[0], 'weight');
assert(names()[0] === 'Riveted Cap', 'sort by weight puts the heaviest first, got ' + names()[0]);
pickSort(selects()[0], 'value');
var values = rows().map(function (r) {
  var n = rowName(r).replace(/ x\d+$/, '');
  return Game.Data.items.filter(function (i) { return i.name === n; })[0].value;
});
assert(values.join() === values.slice().sort(function (a, b) { return b - a; }).join(), 'sort by value, high first');
pickSort(selects()[0], 'recent');
assert(names()[0] === 'Minor Healing Potion x3', 'back to the default order');
assert(rowStarting('Minor Healing')[0].getAttribute('draggable') === 'true', 'rows stay draggable');

makeCharacter([P, P, 'crystal_energy_shard']);
Game.Screens.navigate('inventory');
assert(tabs().length === 0 && selects().length === 0, 'a short list has no filter/sort bar');

// ================= Backpack discard =================
c = makeCharacter([P, P, P]);
Game.Screens.navigate('inventory');
button(rows()[0], 'Discard').click();
assert(c.inventory.length === 2 && confirms.length === 1, 'Discard drops one after a confirm');
confirmAnswer = false;
button(rows()[0], 'Discard all').click();
assert(c.inventory.length === 2 && /2 x Minor Healing Potion/.test(confirms[1]), 'Discard all confirms with the count');
confirmAnswer = true;
button(rows()[0], 'Discard all').click();
assert(c.inventory.length === 0, 'Discard all empties the stack');

// ================= Shop sell =================
c = makeCharacter([P, P, P, 'knife_vermin_kings_fang']);
Game.Screens.openTownFacility('shop');
var potion = Game.Inventory.getItem(P);
var each = Game.World.sellValue(potion);
var sellRow = function () { return rowStarting('Minor Healing Potion').filter(function (r) { return !!button(r, 'Sell'); })[0]; };
button(sellRow(), 'Sell').click();
assert(countOf(c.inventory, P) === 2 && confirms.length === 0 && c.gold === 50 + each, 'Sell sells one, no confirm');
confirmAnswer = false;
button(sellRow(), 'Sell all (' + (each * 2) + 'g)').click();
assert(countOf(c.inventory, P) === 2, 'declined Sell all keeps the stack');
assert(confirms[0].indexOf('2 x Minor Healing Potion') !== -1 && confirms[0].indexOf((each * 2) + ' gold') !== -1,
  'Sell all confirm names count and total: ' + confirms[0]);
confirmAnswer = true;
toasts.length = 0;
button(sellRow(), 'Sell all (' + (each * 2) + 'g)').click();
assert(countOf(c.inventory, P) === 0 && c.gold === 50 + each * 3, 'Sell all sells every unit');
assert(toasts.length === 1, 'one summary message, got ' + toasts.length);
confirms.length = 0;
confirmAnswer = false;
button(rowStarting("Vermin King's Fang")[0], 'Sell').click();
assert(confirms.length === 1 && c.inventory.length === 1, 'selling a unique item still confirms');

// ================= Buy list =================
c = makeCharacter([]);
c.gold = 90;
Game.Screens.openTownFacility('shop');
assert(mc.queryAllByClass('itemlist-group').map(function (g) { return g.textContent; }).join() === 'Weapons,Armor,Consumables',
  'buy list is grouped by category');
var tent = rowStarting("Traveler's Tent")[0];
var need = Game.Inventory.getItem('tent_travelers_tent').value - 90;
assert(tent.textContent.indexOf('Need ' + need + 'g more') !== -1, 'a disabled Buy says how much gold is missing');
assert(button(tent, 'Buy').disabled && button(tent, 'Buy').title === 'Need ' + need + 'g more', 'and as a title');
assert(tent.textContent.indexOf('Lv 10') !== -1, 'level requirement shown');
assert(tent.queryAllByClass('item-name')[0].className.indexOf('req-bad') !== -1, 'unusable item is marked');
var shopStockIds = Game.Data.areas.filter(function (a) { return a.id === 'eldor'; })[0]
  .facilities.filter(function (f) { return f.type === 'shop'; })[0].stock;
var weaponNames = shopStockIds.map(function (id) { return Game.Inventory.getItem(id); })
  .filter(function (i) { return i.slot === 'weapon' || (i.slot === 'offhand' && i.damage !== undefined); })
  .map(function (i) { return i.name; });
tab('Weapons').click();
assert(rows().map(function (r) { return rowName(r).replace(/ Lv \d+$/, ''); }).join() === weaponNames.join(),
  'filtered buy list keeps stock order');
tab('All').click();

c = makeCharacter([]);
c.currentLocation = 'laik';
c.ap = 3;
Game.Screens.openTownFacility('exchange');
var entry = Game.Data.areas.filter(function (a) { return a.id === 'laik'; })[0]
  .facilities.filter(function (f) { return f.type === 'exchange'; })[0].stock[0];
var exRow = rowStarting(Game.Inventory.getItem(entry.itemId).name)[0];
assert(exRow.textContent.indexOf('Need ' + (entry.costAp - 3) + ' AP more') !== -1, 'Exchange says how many AP are missing');

// ================= Vault =================
c = makeCharacter(MIXED);
Game.Screens.openTownFacility('vault');
tab('Materials').click();
assert(!!button(mc, 'Deposit all Materials'), 'the list button names the active filter');
button(mc, 'Deposit all Materials').click();
assert(c.vault.items.join() === 'quest_frostram_hide' && c.inventory.length === 8, 'Deposit all respects the filter');
assert(toasts.length === 1 && toasts[0] === 'Deposited 1 item into the Vault.', 'one summary message: ' + toasts.join('/'));
var stackRow = rowStarting('Minor Healing Potion')[0];
button(stackRow, 'Deposit').click();
assert(countOf(c.vault.items, P) === 1, 'Deposit moves one');
button(rowStarting('Minor Healing Potion')[0], 'All').click();
assert(countOf(c.vault.items, P) === 3 && countOf(c.inventory, P) === 0, 'All moves the rest of the stack');

c = makeCharacter([]);
c.vault.items = [P, P, P, P, P];
c.strength = 0;
var room = 2;
c.equipment = { weapon: null, offhand: null, head: null, body: null, legs: null, feet: null };
while (Game.Inventory.carryCapacity(c) - Game.Inventory.currentWeight(c) > room) c.inventory.push(P);
var held = c.inventory.length;
Game.Screens.openTownFacility('vault');
button(mc, 'Withdraw all').click();
assert(c.inventory.length === held + room && c.vault.items.length === 5 - room, 'Withdraw all stops at carry capacity');
assert(toasts.length === 1 && toasts[0].indexOf('3 items left in the Vault') !== -1, 'and says how many were left: ' + toasts.join('/'));

c = makeCharacter([]);
c.platinum = 2;
c.gold = 30;
var carried = Game.Character.goldTotalAsGold(c);
Game.Screens.openTownFacility('vault');
button(mc, 'Deposit all gold').click();
assert(Game.Character.goldTotalAsGold(c) === 0 &&
  c.vault.platinum * BALANCE.GOLD_PER_PLATINUM + c.vault.gold === carried, 'Deposit all gold moves everything');
button(mc, 'Withdraw all gold').click();
assert(Game.Character.goldTotalAsGold(c) === carried && c.vault.platinum === 0 && c.vault.gold === 0,
  'Withdraw all gold brings it back');

// ================= One gold total (DESIGN section 6) =================
c = makeCharacter([]);
c.platinum = 12; c.gold = 5;
c.vault.platinum = 3; c.vault.gold = 0;
Game.Screens.openTownFacility('vault');
assert(mc.textContent.indexOf('1205g') !== -1 && mc.textContent.indexOf('300g') !== -1, 'the Vault shows both balances as one gold total');
assert(!/platinum|\d+p\b/i.test(mc.textContent), 'and no platinum');
Game.Screens.navigate('status');
assert(mc.textContent.indexOf('Gold: 1205g') !== -1 && !/platinum|\d+p\b/i.test(mc.textContent), 'so does the Status screen');

// ================= Making room for loot =================
var HEAVY = 'heavy_body_plate_cuirass'; // weight 9
var HIDE = 'quest_frostram_hide';       // weight 2

function weight(id) { return Game.Inventory.getItem(id).weight; }

// A won battle with pending loot and a backpack leaving exactly `free` capacity.
function victory(bag, free, loot, stolen) {
  var hero = makeCharacter([]);
  Game.Battle._rng = function () { return 0.5; };
  Game.Battle.start('plains_field_rat');
  var battle = Game.Battle.getBattle();
  hero.inventory = bag.slice();
  while (Game.Inventory.carryCapacity(hero) - Game.Inventory.currentWeight(hero) - free >= weight(P)) hero.inventory.push(P);
  battle.phase = 'won';
  battle.rewards = { xp: 1, gold: 1, shards: 0, skillXp: {}, ap: 0 };
  battle.pendingLoot = loot;
  battle.pendingStolenLoot = stolen || null;
  battle.lootMessage = null;
  Game.Screens.navigate('battle');
  return { c: hero, b: battle };
}
function text() { return mc.textContent; }

var v = victory([HIDE, HIDE], 0, HEAVY);
assert(text().indexOf('Plate Cuirass weighs 9 — you have 0 free capacity.') !== -1, 'shortfall is shown before any Loot click');
assert(text().indexOf('Drop at least 9 weight') !== -1, 'and how much must go');
assert(rows()[0] && rowName(rows()[0]) === 'Frost Ram Hide x2', 'heaviest backpack stack first');
assert(rows().every(function (r) { return rowName(r).indexOf('Shortblade') === -1; }), 'equipped items are not listed');
button(mc, 'Loot').click();
assert(v.b.pendingLoot === HEAVY && /too much weight/.test(v.b.lootMessage), 'Loot fails while over weight');
confirmAnswer = false;
button(rows()[0], 'Drop').click();
assert(countOf(v.c.inventory, HIDE) === 2, 'a declined confirm drops nothing');
confirmAnswer = true;
var drops = 0;
while (rows().length && drops < 50) { button(rows()[0], 'Drop').click(); drops++; }
assert(drops === 7, 'two hides then five potions free the 9 weight, took ' + drops);
assert(text().indexOf('Make room') === -1 && text().indexOf('too much weight') === -1 && v.b.lootMessage === null,
  'once it fits the section and the stale message go away');
Game.Screens.navigate('inventory');
assert(Game.Screens.getCurrentScreen() === 'battle', 'the battle nav lock holds while loot is pending');
button(mc, 'Loot').click();
assert(v.b.pendingLoot === null && countOf(v.c.inventory, HEAVY) === 1, 'the loot is claimed');
Game.Battle.endBattle();

// Two drops, only one of which fits as things stand.
v = victory([HIDE], 1, HEAVY, P);
assert(text().indexOf('Loot now takes only the Minor Healing Potion.') !== -1, 'says which item fits alone');
assert(text().indexOf('Drop at least 9 weight') !== -1, 'need covers both items');
button(mc, 'Loot').click();
assert(v.b.pendingStolenLoot === null && v.b.pendingLoot === HEAVY, 'the lighter one is taken');
assert(text().indexOf('Drop at least 9 weight') !== -1, 'the rest still needs room');
Game.Battle.endBattle();

// Heavier than the hero could carry with an empty backpack.
v = victory([HIDE], 0, HEAVY);
v.c.strength = 0;
var realCapacity = Game.Inventory.carryCapacity;
Game.Inventory.carryCapacity = function (hero) {
  return Game.Inventory.currentWeight(hero) - weight(HIDE) + 3; // 3 to spare even with an empty bag
};
v.c.inventory = [HIDE];
Game.Screens.navigate('battle');
assert(text().indexOf('more than you can carry') !== -1, 'an impossible item is called out');
assert(text().indexOf('Make room') === -1 && text().indexOf('Drop at least') === -1, 'and nothing is asked to be dropped');
Game.Inventory.carryCapacity = realCapacity;
Game.Battle.endBattle();

// ================= Synthesis Shop =================
var recipes = Game.Data.recipes;
function recipeRows() { return mc.queryAllByClass('recipe-row'); }
function recipeIds() { return recipeRows().map(function (r) { return r.getAttribute('data-recipe'); }); }
function recipeRow(id) { return recipeRows().filter(function (r) { return r.getAttribute('data-recipe') === id; })[0]; }
function groups() { return mc.queryAllByClass('itemlist-group').map(function (g) { return g.textContent; }); }
function needs(id) { return recipeRow(id).queryAllByClass('recipe-need'); }

c = makeCharacter([]);
c.gold = 0;
Game.Screens.openTownFacility('synthesis');
assert(groups().join() === 'Weapons,Armor,Potions & Crystals,Weapon Oils,Essences', 'recipe groups in order: ' + groups());
assert(recipeIds().slice().sort().join() === recipes.map(function (r) { return r.id; }).sort().join(),
  'every recipe is shown exactly once under All');
assert(tab('All').textContent === 'All (' + recipes.length + ')' && tab('All').className.indexOf('active') !== -1, 'All is chosen');
assert(tab('Can make now').textContent === 'Can make now (0)', 'Can make now is shown at 0');
var groupTotal = 0;
['Weapons', 'Armor', 'Potions & Crystals', 'Weapon Oils', 'Essences'].forEach(function (label) {
  var expected = Number(/\((\d+)\)/.exec(tab(label).textContent)[1]);
  tab(label).click();
  assert(recipeRows().length === expected && groups().length === 0, label + ' shows its ' + expected + ' recipes, no heading');
  groupTotal += expected;
});
assert(groupTotal === recipes.length, 'the group counts add up');
tab('Can make now').click();
assert(recipeRows().length === 0 &&
  mc.textContent.indexOf("You don't have the ingredients and gold for any recipe right now.") !== -1, 'the empty line');
tab('All').click();

// Counts, the gold shortfall and the information window.
var BLADE = 'sword_rusty_shortblade';
c = makeCharacter([BLADE, BLADE, BLADE, P]);
c.gold = 10;
Game.Screens.openTownFacility('synthesis');
var bladeNeed = needs('synth_soldiers_blade');
assert(bladeNeed.length === 1 && bladeNeed[0].textContent === Game.Inventory.getItem(BLADE).name + ' 3/2' &&
  bladeNeed[0].className.indexOf('req-bad') === -1, 'the real count is shown, also above the need');
var potionNeed = needs('synth_healing_potion')[0];
assert(potionNeed.textContent === potion.name + ' 1/3' && potionNeed.className.indexOf('req-bad') !== -1, 'a short ingredient is marked');
var blade = recipeRow('synth_soldiers_blade');
assert(blade.textContent.indexOf('Need 30g more') !== -1, 'the gold shortfall is visible text');
assert(button(blade, 'Synthesize').disabled && button(blade, 'Synthesize').title === 'Need 30g more.', 'and disables the button');
var realOpen = Game.Infobox.open;
var opened = [];
Game.Infobox.open = function (item) { opened.push(item.id); };
recipeRows().forEach(function (r) { button(r, 'Info').click(); });
Game.Infobox.open = realOpen;
assert(opened.length === recipes.length && recipeIds().every(function (id, i) {
  return recipes.filter(function (r) { return r.id === id; })[0].output === opened[i];
}), "every recipe's Info opens the window of what it makes");

// Can make now: only what can be made, and it stays chosen after crafting.
c = makeCharacter([BLADE, BLADE, P, P, P]);
c.gold = 1000;
Game.Screens.openTownFacility('synthesis');
assert(tab('Can make now').textContent === 'Can make now (2)', 'two recipes can be made');
tab('Can make now').click();
assert(recipeIds().join() === 'synth_soldiers_blade,synth_healing_potion', 'only those are shown: ' + recipeIds());
assert(groups().join() === 'Weapons,Potions & Crystals', 'with their headings');
button(recipeRow('synth_soldiers_blade'), 'Synthesize').click();
assert(countOf(c.inventory, 'sword_soldiers_blade') === 1, 'the blade is made');
assert(recipeIds().join() === 'synth_healing_potion' && tab('Can make now').className.indexOf('active') !== -1,
  'the filter stays and the list shrinks');
tab('All').click();

// ================= done =================
finished = true;
if (failures) { console.error(failures + ' failure(s)'); process.exit(1); }
console.log('\nAll item UI tests passed.');
