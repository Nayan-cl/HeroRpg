// Cursed items and their quests (docs/SPEC-CURSED-QUESTS.md): js/data/curses.js, js/core/curses.js and the places in
// the other core modules that call it. No screens (test_ui_curses.js).

var vm = require('vm');
var fs = require('fs');
var path = require('path');

var root = path.resolve(__dirname, '..');
var base = path.join(root, 'js');
var store = {};
global.window = {
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  },
  btoa: function (s) { return Buffer.from(s, 'binary').toString('base64'); },
  atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); }
};

['balance.js', 'data/items.js', 'data/monsters.js', 'data/techs.js', 'data/areas.js', 'data/shrine.js',
  'data/recipes.js', 'data/quests.js', 'data/roadquests.js', 'data/curses.js', 'data/classes.js', 'data/statinfo.js', 'data/companions.js',
  'data/relics.js', 'data/trials.js', 'data/bounties.js', 'data/codex.js', 'data/eidolons.js', 'core/character.js',
  'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/world.js', 'core/trip.js', 'core/quests.js', 'core/curses.js',
  'core/classes.js', 'core/relics.js', 'core/bounties.js', 'core/codex.js', 'core/arena.js', 'core/eidolons.js',
  'core/save.js'
].forEach(function (f) { vm.runInThisContext(fs.readFileSync(path.join(base, f), 'utf8'), { filename: f }); });

var Game = global.window.Game;
Game.state = { character: null };
var C = Game.Curses;
var I = Game.Inventory;

var failures = 0, passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else passes++;
}

var draws = 0;
Game.Battle._rng = function () { draws++; return 0.5; };

var CIRCLET = 'ring_of_the_hollow_king', QUIET = 'light_head_quiet_king_circlet';
var WRAPS = 'hth_matriarchs_fang_wraps';

function hero(level) {
  var c = Game.Character.create({ name: 'Cur', race: 'Human', gender: 'Male', skillPoints: { Swords: 3 } });
  c.level = level || 90;
  ['strength', 'vitality', 'dexterity', 'intelligence', 'endurance'].forEach(function (k) { c[k] = 200; });
  c.gold = 0;
  c.platinum = 0;
  Game.Character.recalcDerived(c);
  c.hitPoints = c.hitPointsMax;
  Game.state.character = c;
  Game.state.battle = null;
  return c;
}
function wear(c, id) {
  c.inventory.push(id);
  return I.equip(c, id);
}
function rich(c) { Game.Character.addGold(c, 100000); }
function atShrine(c) { c.currentLocation = 'eldor'; }
function gold(c) { return Game.Character.goldTotalAsGold(c); }
function kills(monsterId, n) { for (var i = 0; i < n; i++) C.recordKill(monsterId); }
function count(c, itemId, monsterId) { return c.curses[itemId].progress.kills[monsterId] || 0; }
function item(id) { return I.getItem(id); }

// ---------------- Data ----------------

assert(Game.Data.curses.length === 7, 'seven cursed items');
Game.Data.curses.forEach(function (d) {
  var a = item(d.itemId), b = item(d.pureId);
  assert(a && b && C.isCursed(a) && !C.isCursed(b), d.itemId + ': cursed and purified items');
  assert(a.slot === b.slot && a.weight === b.weight && a.value === b.value && a.levelReq === b.levelReq, d.itemId + ': same slot, weight, value, level');
  d.steps.forEach(function (s) {
    if (s.kind === 'kill') assert(!!Game.Battle.getMonsterDef(s.monsterId), 'monster ' + s.monsterId);
    else s.tokens.forEach(function (t) { assert(!!Game.World.getArea(t.areaId), 'area ' + t.areaId); });
  });
});
assert(Game.Data.items.filter(C.isCursed).length === 7, 'no cursed item without a quest');
[['gares_current_wraith', 'polearm_drowned_raiders_pike'], ['vault_runic_horror', 'medium_legs_runebound_greaves'],
  ['anima_scarred_highlander', 'light_legs_fallen_riders_leggings'], ['anima_scarred_excavator', 'shield_broken_seal'],
  ['anima_horror_ravager', 'hth_ravagers_hunger']].forEach(function (pair) {
  var drops = Game.Battle.getMonsterDef(pair[0]).drops.filter(function (d) { return d.itemId.indexOf('essence_') !== 0; });
  var last = drops[drops.length - 1];
  assert(last.itemId === pair[1] && last.chance === 0.015, pair[0] + ' drops ' + pair[1] + ' at 0.015, appended last');
});

// ---------------- Start and downside ----------------

var c = hero();
var full = c.hitPointsMax;
assert(JSON.stringify(c.curses) === '{}', 'a new hero has no curses');
assert(wear(c, CIRCLET).ok, 'equip');
assert(c.curses[CIRCLET] && !c.curses[CIRCLET].done, 'equipping starts the quest');
assert(c.hitPointsMax === Math.round(full * 0.95), 'armor costs 5% of maximum HP');
assert(c.hitPoints === c.hitPointsMax, 'current HP is clamped');
assert(wear(c, WRAPS).ok, 'second cursed item');
assert(c.hitPointsMax === Math.round(full * 0.85), 'penalties add up: 5% + 10%');
assert(Game.Quests.activeQuestCount(c) === 0, 'a curse uses no quest place');
c.vitality = -1000;
Game.Character.recalcDerived(c);
assert(c.hitPointsMax === 1, 'maximum HP never below 1');

// ---------------- Kills: only while worn, after order, colosseum ----------------

c = hero();
rich(c);
atShrine(c);
wear(c, CIRCLET);
kills('foothills_ridge_hound', 2);
assert(count(c, CIRCLET, 'foothills_ridge_hound') === 2, 'kills count while worn');
assert(C.takeOff('head').ok, 'take off');
kills('foothills_ridge_hound', 2);
assert(count(c, CIRCLET, 'foothills_ridge_hound') === 2, 'kills do not count in the pack');
assert(I.equip(c, CIRCLET).ok, 'put it back on');
assert(C.stepOpen(c, CIRCLET, 0) && !C.stepOpen(c, CIRCLET, 1), 'the touch step waits for the kills');
c.currentLocation = 'estari_ruins';
assert(!C.touch(CIRCLET, 1).ok, 'cannot touch before the kills');
assert(C.openTouches(c, 'estari_ruins').length === 0, 'no token offered before the kills');
kills('foothills_ridge_hound', 9);
assert(count(c, CIRCLET, 'foothills_ridge_hound') === 5, 'kills stop at the target');
assert(C.stepDone(c, CIRCLET, 0) && C.stepOpen(c, CIRCLET, 1) && !C.ready(c, CIRCLET), 'touch step opens');

c.currentLocation = 'eldor';
assert(!C.touch(CIRCLET, 1).ok, 'wrong place');
c.currentLocation = 'estari_ruins';
assert(C.openTouches(c, 'estari_ruins').length === 1, 'one token here');
assert(C.touch(CIRCLET, 1).ok, 'touch');
assert(!C.touch(CIRCLET, 1).ok, 'only once');
assert(C.openTouches(c, 'estari_ruins').length === 0, 'touched token is gone');
assert(!C.breakCurse('head').ok, 'no break before all steps, or without a Shrine');
c.currentLocation = 'northern_foothills';
assert(C.touch(CIRCLET, 0).ok, 'second stone');
c.currentLocation = 'plains_of_averast';
assert(C.touch(CIRCLET, 2).ok, 'third stone');
assert(C.ready(c, CIRCLET), 'ready');
assert(!C.breakCurse('head').ok, 'no Shrine here');

atShrine(c);
var before = gold(c);
var fullBefore = Math.round(c.hitPointsMax / 0.95);
for (var n = 0; I.addItem(c, 'potion_minor_healing') && n < 100000; n++) { /* fill the pack */ }
assert(C.breakCurse('head').ok, 'break with a full pack');
assert(c.equipment.head === QUIET && c.inventory.indexOf(CIRCLET) === -1, 'purified item in the same slot');
assert(gold(c) === before, 'breaking is free');
assert(C.isDone(c, CIRCLET) && C.completed(c).length === 1 && C.visible(c).length === 0, 'completed');
assert(Math.abs(c.hitPointsMax - fullBefore) <= 1, 'maximum HP is back');
assert(!C.ready(c, CIRCLET), 'not ready again');

// Colosseum kills do not count: onWin leaves before the quest hooks.
c = hero();
wear(c, CIRCLET);
var battle = Game.Battle.start('foothills_ridge_hound');
battle.monster.hp = 1;
Game.Battle.attack();
assert(battle.phase === 'won' && count(c, CIRCLET, 'foothills_ridge_hound') === 1, 'a normal win counts');
Game.Battle.endBattle();
battle = Game.Battle.start('foothills_ridge_hound');
battle.arena = { fight: 0, tier: 1 };
battle.monster.hp = 1;
Game.Battle.attack();
assert(battle.phase === 'won' && count(c, CIRCLET, 'foothills_ridge_hound') === 1, 'an arena win does not count');
Game.state.battle = null;

// `after` on a kill step (Wraps).
c = hero();
wear(c, WRAPS);
kills('foothills_matriarch', 1);
assert(count(c, WRAPS, 'foothills_matriarch') === 0, 'the Matriarch waits for the wolves');
kills('foothills_barrier_wolf', 6);
kills('foothills_matriarch', 1);
assert(C.ready(c, WRAPS), 'Wraps ready');

// ---------------- Take off, fee, Shrine ----------------

c = hero();
atShrine(c);
wear(c, CIRCLET);
assert(C.fee(item(CIRCLET)) === 210 && C.fee(item(WRAPS)) === 310 && C.fee({ value: 5 }) === 3, 'fee is half the value, rounded up');
assert(!C.takeOff('head').ok && c.equipment.head === CIRCLET, 'too poor');
rich(c);
c.currentLocation = 'plains_of_averast';
assert(!C.takeOff('head').ok, 'no Shrine');
atShrine(c);
kills('foothills_ridge_hound', 3);
before = gold(c);
assert(Game.World.uncurse('head').ok, 'World.uncurse takes it off');
assert(gold(c) === before - 210 && c.equipment.head === null && c.inventory.indexOf(CIRCLET) !== -1, 'fee paid, item in the pack');
assert(count(c, CIRCLET, 'foothills_ridge_hound') === 3, 'progress kept');
assert(!C.takeOff('head').ok, 'nothing to take off');
assert(!C.takeOff('body').ok, 'the tunic is not cursed');

// ---------------- Journal visibility ----------------

assert(C.visible(c).length === 1, 'shown: progress and a copy in the pack');
c.inventory.splice(c.inventory.indexOf(CIRCLET), 1);
assert(C.visible(c).length === 0, 'hidden without a copy');
c.vault.items.push(CIRCLET);
assert(C.visible(c).length === 1, 'shown with a copy in the Vault');
c.vault.items.length = 0;
assert(wear(c, CIRCLET).ok && C.visible(c).length === 1 && count(c, CIRCLET, 'foothills_ridge_hound') === 3, 'a new copy resumes');
c = hero();
rich(c);
atShrine(c);
wear(c, CIRCLET);
C.takeOff('head');
assert(C.visible(c).length === 1, 'no progress and not worn: still shown');
assert(!C.visible(hero()).length, 'never worn: not shown');

// ---------------- Later copies and purify ----------------

c = hero();
atShrine(c);
wear(c, CIRCLET);
assert(!C.purify(CIRCLET).ok, 'no purify before the quest is done');
kills('foothills_ridge_hound', 5);
c.curses[CIRCLET].progress.touched = { northern_foothills: true, estari_ruins: true, plains_of_averast: true };
assert(C.breakCurse('head').ok, 'done');
assert(!C.purify(CIRCLET).ok, 'no copy left to purify');
I.equip(c, 'light_head_hood_of_wayfaring');
full = c.hitPointsMax;
assert(wear(c, CIRCLET).ok, 'wear a second copy');
assert(C.isDone(c, CIRCLET) && C.visible(c).length === 0, 'a second copy starts no quest');
assert(c.hitPointsMax < full, 'but has the downside');
assert(!C.purify(CIRCLET).ok, 'too poor to purify');
rich(c);
c.inventory.push(CIRCLET);
var pack = c.inventory.length;
before = gold(c);
assert(C.purify(CIRCLET).ok, 'purify');
assert(c.equipment.head === QUIET && c.inventory.indexOf(CIRCLET) !== -1 && c.inventory.length === pack, 'the worn copy goes first');
assert(gold(c) === before - 210, 'purify fee');
var at = c.inventory.indexOf(CIRCLET);
assert(C.purify(CIRCLET).ok && c.inventory[at] === QUIET && c.inventory.length === pack, 'then the carried copy, in place');
c.currentLocation = 'plains_of_averast';
c.inventory.push(CIRCLET);
assert(!C.purify(CIRCLET).ok, 'purify needs a Shrine');
assert(!C.defFor(QUIET), 'a purified item has no curse');

// ---------------- Colosseum save keeps the sum exact ----------------

c = hero();
wear(c, WRAPS);
var relicBonus = Game.Relics.relicBonus, activeRun = Game.Arena.activeRun, classBonus = Game.Classes.classBonus;
var plain = c.hitPointsMax;
Game.Relics.relicBonus = function (who, effect) { return effect === 'hp_max_flat' ? 55 : 0; };
Game.Classes.classBonus = function (who, effect) { return effect === 'hp_max_flat' ? 55 : 0; };
Game.Character.recalcDerived(c);
c.hitPoints = c.hitPointsMax;
Game.Arena.activeRun = function () { return { hero: c }; };
Game.Save.save(Game.state);
var saved = JSON.parse(store.herorpg_save).state.character;
assert(saved.hitPointsMax === plain && saved.hitPoints === plain, 'save without the Relic bonus: ' + saved.hitPointsMax + ' / ' + plain);
Game.Relics.relicBonus = relicBonus;
Game.Arena.activeRun = activeRun;
Game.Classes.classBonus = classBonus;

// ---------------- Migration ----------------

var old = JSON.parse(JSON.stringify(hero(5)));
delete old.curses;
old.equipment.head = CIRCLET;
old.hitPoints = old.hitPointsMax;
var oldMax = old.hitPointsMax;
store = { herorpg_save: JSON.stringify({ version: 17, state: { character: old } }) };
var loaded = Game.Save.load();
var m = loaded.character;
assert(m.curses[CIRCLET] && !m.curses[CIRCLET].done && Object.keys(m.curses).length === 1, 'a worn cursed item starts its quest');
assert(m.equipment.head === CIRCLET, 'a level 5 hero keeps the Circlet on');
assert(m.hitPointsMax === Math.round(oldMax * 0.95) && m.hitPoints === m.hitPointsMax, 'maximum HP right after loading');
var hurt = JSON.parse(JSON.stringify(old));
hurt.hitPoints = 3;
store = { herorpg_save: JSON.stringify({ version: 17, state: { character: hurt } }) };
assert(Game.Save.load().character.hitPoints === 3, 'current HP is never raised');

var v1 = { name: 'Old', race: 'Human', level: 1, hitPoints: 10, hitPointsMax: 50, skills: {} };
store = { herorpg_save: JSON.stringify({ version: 1, state: { character: v1 } }) };
var chain = Game.Save.load();
assert(chain && JSON.stringify(chain.character.curses) === '{}' && chain.character.hitPointsMax === 50, 'full v1 -> v18 chain');
Game.state = chain;
Game.Save.save(chain);
assert(JSON.parse(store.herorpg_save).version === 22, 'resaves as 22');

assert(draws > 0, 'sanity: the battles above drew');
var drawn = draws;
c = hero();
rich(c);
atShrine(c);
wear(c, CIRCLET);
kills('foothills_ridge_hound', 5);
c.currentLocation = 'estari_ruins';
C.touch(CIRCLET, 1);
atShrine(c);
C.takeOff('head');
assert(draws === drawn, 'the curse rules never draw from the rng');

console.log(passes + ' passed, ' + failures + ' failed.');
process.exit(failures ? 1 : 0);
