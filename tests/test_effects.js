// Status effects in a fight (docs/SPEC-STATUS-EFFECTS.md): the list and the icons on the screen, through fakedom.
var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');
var base = path.join(repoRoot, 'js');

var document = new FakeDom.FakeDocument();
var rawCreate = document.createElement;
var drawn = 0, withCanvas = false;
var ctx = new Proxy({}, {
  get: function (o, k) {
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return function () { return { addColorStop: function () {} }; };
    if (k === 'measureText') return function () { return { width: 20 }; };
    if (k === 'drawImage' || k === 'fillRect') return function () { drawn++; };
    if (k in o) return o[k];
    return function () {};
  }
});
document.createElement = function (tag) {
  var n = rawCreate.call(document, tag);
  if (tag === 'canvas' && withCanvas) {
    n.getContext = function () { return ctx; };
    n.getBoundingClientRect = function () { return { width: 390, height: 320 }; };
  }
  return n;
};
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
  'data/codex', 'data/eidolons', 'data/elements', 'data/charms', 'data/battlescenes', 'core/character',
  'core/inventory', 'core/battle', 'core/companion', 'core/world', 'core/trip', 'core/quests', 'core/classes',
  'core/relics', 'core/bounties', 'core/codex', 'core/eidolons', 'core/elements', 'core/effects', 'core/charms', 'core/arena', 'core/save', 'ui/icons',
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

var failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { console.log('PASS: ' + msg); }
}
var finished = false;
process.on('exit', function () {
  if (!finished) { console.error('FAIL: test_effects ended early'); process.exitCode = 1; }
});

var mc = document.getElementById('maincontent');
function has(s) { return mc.textContent.indexOf(s) !== -1; }
function rows(cls) { return mc.queryAllByClass(cls); }
function button(label, node) {
  return (node || mc).queryAllByTag('button').filter(function (b) { return b.textContent === label; })[0] || null;
}
function lastWindow() { return document.body.children[document.body.children.length - 1].textContent; }

function hero(level, place) {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = 0; });
  skillPoints.Swords = 3;
  var c = Game.Character.create({ race: 'Human', name: 'Keeper', gender: 'Male', skillPoints: skillPoints });
  Game.state = { character: c };
  c.level = level;
  c.hitPoints = c.hitPointsMax = 9999; // so no blow ends a fight early
  c.currentLocation = place;
  return c;
}
function fight(c, monsterId) {
  Game.state.battle = null;
  Game.Battle._rng = function () { return 0.5; };
  Game.Battle.start(monsterId);
  Game.Screens.navigate('battle');
  return Game.state.battle;
}
function leave() {
  Game.state.battle = null;
  Game.UI.BattleScene.element = realElement;
}
var realElement = Game.UI.BattleScene.element;

function find(side, id) { return Game.Effects.list(Game.state.battle)[side].filter(function (e) { return e.id === id; })[0]; }
function ids(side) { return Game.Effects.list(Game.state.battle)[side].map(function (e) { return e.id; }).join(); }
function icon(side, id) { // the drawn icon: 'hero' is the last row, 'monster' the first
  var found = rows('fx-list').filter(function (r) { return (r.title === 'Effects on you') === (side === 'hero'); })[0];
  return found ? found.queryAllByClass('fx').filter(function (n) { return n.getAttribute('data-fx') === id; })[0] : null;
}
var monsters = Game.Data.monsters;

// ---- Nothing in effect ----
var c = hero(monsters.filter(function (m) { return m.id === 'gares_shellback'; })[0].level, 'gares_riverbanks');
c.dexterity = 999; // always first
var b = fight(c, 'gares_shellback');
assert(ids('hero') === '' && ids('monster') === '', 'a plain fight has no effects');
assert(rows('fx-list').length === 0, 'and no icons');

// ---- What the hero and the monster do to each other, played with the real functions ----
var techs = Game.Data.techs;
function add(tech) { // casts it whatever it asks for
  var real = Game.Battle._rng;
  c.techs.push(tech.id); c.techSets[0][0] = tech.id; c.energy = c.energyMax = 9999;
  BALANCE.SKILLS.forEach(function (s) { if (c.skills[s]) c.skills[s].level = 90; });
  Game.Battle._rng = function () { return tech.weaponDebuff ? 0.99 : 0; }; // not dodged, or not resisted
  Game.Battle.useTech(tech.id);
  Game.Battle._rng = real;
}
var seen = {};
['armor', 'dodge', 'double_attack', 'spellpower', undefined].forEach(function (kind) {
  var tech = techs.filter(function (t) {
    return t.effect === 'buff' && t.statKind === kind && !t.classOnly && !t.requiresShield && !t.requiresArmorClass && !t.requiresCompanion && !t.shardCost;
  })[0];
  b = fight(c, 'gares_shellback'); b.monster.hp = b.monster.hpMax = 1e6;
  add(tech);
  var e = find('hero', 'buff_' + (kind || 'damage'));
  var st = b.playerStatuses.filter(function (s) { return s.name === tech.name; })[0];
  assert(e && st && e.turns === st.turnsLeft && e.name === tech.name && e.good, tech.name + ' shows with its turns');
  assert(e && e.text.indexOf(kind === 'dodge' || kind === 'double_attack' ? Math.round(tech.power * 1000) / 10 + '%' : String(tech.power)) !== -1,
    tech.name + ' names its number: ' + (e && e.text));
});
['damage', 'armor', 'bleed'].forEach(function (kind) {
  var tech = techs.filter(function (t) {
    return t.effect === 'debuff' && t.debuffKind === kind && !t.classOnly && !t.requiresShield && t.rank === 1;
  })[0];
  b = fight(c, 'gares_shellback'); b.monster.hp = b.monster.hpMax = 1e6;
  b.monster.armor = 50; b.monster.damage = 90;
  var item = Game.Data.items.filter(function (i) { return i.slot === 'weapon' && i.skill === tech.skill; })[0];
  if (item) c.equipment.weapon = item.id;
  add(tech);
  var e = find('monster', kind === 'bleed' ? 'bleed' : kind + '_down');
  assert(e && !e.good && e.turns === b.monster.statuses[0].turnsLeft, tech.name + ' shows on the monster');
  if (!e) return;
  if (kind === 'bleed') {
    var hp = b.monster.hp;
    Game.Battle._rng = function () { return 0.5; };
    var loses = Game.Battle.statusTick(b, b.monster.statuses[0]);
    assert(e.text.indexOf(' ' + loses + ' HP') !== -1, 'the bleed names what it costs');
    Game.Battle.defend();
    assert(b.monster.hp === hp - loses, 'and costs exactly that');
  } else {
    assert(e.text.indexOf(' ' + (kind === 'armor' ? 50 - b.monster.armor : 90 - b.monster.damage) + ' lower') !== -1, tech.name + ' names what it takes');
  }
});

// ---- Crushing Blow's build-up ----
c.lineage.tier1 = 'warrior'; c.techs.push('tech_crushing_blow'); c.techSets[0][0] = 'tech_crushing_blow'; c.equipment.weapon = 'worn_sword';
b = fight(c, 'gares_shellback'); b.monster.hp = b.monster.hpMax = 1e6; c.energy = 9999;
assert(!find('hero', 'build_up'), 'no build-up before the first attack');
Game.Battle.attack();
assert(find('hero', 'build_up').label === '1/3' && find('hero', 'build_up').text.indexOf('190%') !== -1, 'one normal attack shows as 1/3 with what the blow does');
Game.Battle.attack(); Game.Battle.attack(); Game.Battle.attack();
assert(find('hero', 'build_up').label === '3/3' && find('hero', 'build_up').text.indexOf('310%') !== -1, 'and it stops at three');
Game.Screens.navigate('battle');
assert(icon('hero', 'build_up').textContent === '3/3', 'on the icon too');
b.monster.level = c.level + 5;
assert(find('hero', 'build_up').text.indexOf('Fear') !== -1, 'Fear of a foe five levels up is named');
b.monster.level = c.level;
Game.Battle.useTech('tech_crushing_blow');
assert(!find('hero', 'build_up'), 'gone after the blow');
c.lineage.tier1 = null; c.techSets[0][0] = null; c.techs.pop();

// ---- Poison and Curse on the hero ----
b = fight(c, 'gares_shellback'); b.monster.hp = b.monster.hpMax = 1e6; b.monster.damage = 0;
b.playerStatuses = [
  { type: 'buff', name: 'Rage', statKind: 'armor', power: 3, turnsLeft: 1 },
  { type: 'poison', name: 'Poison', turnsLeft: 3 }, { type: 'poison', name: 'Poison', turnsLeft: 2 },
  { type: 'curse', name: 'Curse', turnsLeft: 2 }, { type: 'curse', name: 'Curse', turnsLeft: 4 }
];
assert(ids('hero') === 'poison,curse,buff_armor', 'what hurts comes first, each kind once');
assert(find('hero', 'poison').text.indexOf(' ' + 2 * BALANCE.POISON_DAMAGE_PER_TURN + ' HP') !== -1 && find('hero', 'poison').turns === 3 &&
  find('hero', 'poison').lasts.indexOf('3 and 2') !== -1, 'two poisons add up, and the window names both ends');
assert(find('hero', 'curse').turns === 4 && find('hero', 'curse').text.indexOf('25%') !== -1, 'two curses do not add up');
assert(find('hero', 'buff_armor').lasts === '1 turn left', 'one turn is not "1 turns"');

// ---- Only looks: no roll, no change ----
var before = JSON.stringify(b);
Game.Battle._rng = function () { throw new Error('rolled'); };
Game.Effects.list(b);
Game.Screens.navigate('battle');
assert(JSON.stringify(b) === before, 'showing the effects changes nothing and rolls nothing');

// ---- What the monster has going ----
b = fight(c, 'gares_shellback');
b.charge = { mult: 2 };
assert(find('monster', 'charge').text.indexOf('2 times') !== -1 &&
  find('monster', 'charge').text.indexOf(String(Math.round(b.monster.hpMax * BALANCE.INTERRUPT_THRESHOLD_HP_FRAC))) !== -1, 'a charged blow says how to stop it');
b.monsterGuard = true;
assert(ids('monster') === 'charge,guard', 'a raised guard shows');
b.charge = null; b.monsterGuard = false;
b.monster.affix = 'warded';
assert(ids('monster') === 'ward', 'a ward shows');
b.wardedTechUsed = true;
assert(ids('monster') === '', 'until it is used');
b.monster.affix = 'frenzied'; b.monsterActionsTaken = 2;
assert(find('monster', 'frenzy').label === '+15%', 'frenzy names the next blow');
b.monsterActionsTaken = 50;
assert(find('monster', 'frenzy').label === '+40%', 'and stops at its limit');
b.monster.affix = null; b.monster.dodgeDebuff = 0.02;
assert(find('monster', 'footing').text.indexOf('2%') !== -1, 'Dragon Kick shows');
monsters.filter(function (m) { return m.script; }).forEach(function (m) {
  b.monster = JSON.parse(JSON.stringify(m)); b.monster.hpMax = m.hp; b.monster.statuses = []; b.monster.behavior = 'simple';
  assert(ids('monster') === '', m.name + ' starts without');
  b.monster.script.forEach(function (s) { s.fired = true; });
  var kinds = m.script.map(function (s) { return s.effect; });
  assert(!!find('monster', 'enraged') === (kinds.indexOf('enrage') !== -1) && !!find('monster', 'fortified') === (kinds.indexOf('fortify') !== -1),
    m.name + ' shows what its script changed for good');
});

// ---- Fear, coat, companion, Haunting, blessings, Charm ----
c.equipment.weapon = 'worn_sword';
b = fight(c, 'gares_shellback');
b.monster.level = c.level + 2;
assert(find('hero', 'fear').bar && find('hero', 'fear').text.indexOf('20%') !== -1, 'Fear is explained, and its bar stays the only sign');
Game.Screens.navigate('battle');
assert(!icon('hero', 'fear'), 'no icon for Fear');
c.afflictions = [{ id: 'haunting' }];
b.coat = 'oil_fire';
c.shrineBuffs = [{ id: 'shrine_stoneskin', battlesLeft: 1 }];
var kind = Game.Data.companions.filter(function (k) { return k.element === 'Earth'; })[0];
b.companion = { kindId: kind.id, def: kind, hp: 5, hpMax: 9, statuses: [{ type: 'taunt', turnsLeft: 2 }] };
b.monster.level = c.level;
assert(ids('hero') === 'guarded,coat,haunting,blessing', 'companion, coat, Haunting and blessing show: ' + ids('hero'));
assert(find('hero', 'guarded').turns === 2 && find('hero', 'blessing').lasts === 'This is the last battle', 'with how long they last');
b.companion.hp = 0;
assert(!find('hero', 'guarded'), 'a fallen companion guards nobody');
[
  ['charm_wardstone', { ward: true }], ['charm_threefold_braid', { freeNext: true }], ['charm_twin_knot', {}],
  ['charm_gamblers_die', { face: 5, free: 2 }], ['charm_gamblers_die', { face: 4, dodge: 0.05 }], ['charm_gamblers_die', { face: 6 }]
].forEach(function (t) {
  b.charm = { id: t[0], name: Game.Charms.def(t[0]).name, used: false, chains: [], freeNext: false, free: 0, dodge: 0 };
  Object.keys(t[1]).forEach(function (k) { b.charm[k] = t[1][k]; });
  assert(find('hero', 'charm') && find('hero', 'charm').icon === t[0], t[0] + ' shows while it waits');
});
b.charm = { id: 'charm_twin_knot', name: 'Twin Knot', used: true, chains: [], freeNext: false, free: 0, dodge: 0 };
assert(!find('hero', 'charm'), 'a used Charm does not');
b.charm = null;

// ---- The screen, in both layouts ----
['scene', 'plain'].forEach(function (layout) {
  if (layout === 'plain') Game.UI.BattleScene.element = function () { return null; };
  b = fight(c, 'gares_shellback');
  b.coat = 'oil_fire';
  b.playerStatuses = [{ type: 'poison', name: 'Poison', turnsLeft: 2 }];
  ['dodge', 'double_attack', 'spellpower', 'armor'].forEach(function (k) {
    b.playerStatuses.push({ type: 'buff', name: 'Buff ' + k, statKind: k, power: 1, turnsLeft: 5 });
  });
  b.playerStatuses.push({ type: 'buff', name: 'Buff damage', power: 1, turnsLeft: 5 });
  b.monster.statuses = [{ type: 'debuff', debuffKind: 'burn', name: 'Burn', power: 9, turnsLeft: 1 }];
  Game.Screens.navigate('battle');
  assert((rows('bscene').length === 1) === (layout === 'scene') && rows('fx-list').length === 2, layout + ': a row for each side');
  assert(icon('hero', 'poison').textContent === '2' && icon('hero', 'poison').className.indexOf('fx-bad') !== -1, layout + ': turns on the icon');
  assert(icon('monster', 'burn').className.indexOf('fx-bad') !== -1, layout + ': the enemy burns');
  assert(/%$/.test(icon('hero', 'coat').textContent), layout + ': the coat shows its strength');
  var heroRow = rows('fx-list').filter(function (r) { return r.title === 'Effects on you'; })[0];
  assert(heroRow.queryAllByClass('fx').length === 7 && heroRow.queryAllByClass('fx-more')[0].textContent === '+2' && heroRow.queryAllByClass('fx-flat')[0].textContent === '+6',
    layout + ': at most eight places, three on a low screen, and the rest as a number: ' + heroRow.textContent);
  assert(heroRow.getAttribute('aria-label').indexOf('Poison, 2 turns; ') !== -1, layout + ': readable for a screen reader');
  heroRow.click();
  assert(lastWindow().indexOf('Stoneskin') !== -1 && lastWindow().indexOf('Haunted') !== -1 && lastWindow().indexOf('2 turns left') !== -1, layout + ': the window explains all of them');
  b.phase = 'won'; b.rewards = null;
  Game.Screens.navigate('battle');
  assert(rows('fx-list').length === 0, layout + ': gone when the fight is over');
  leave();
});

// ---- Every icon exists ----
var source = fs.readFileSync(path.join(base, 'core/effects.js'), 'utf8');
var names = source.match(/['"]status_\w+['"]/g).map(function (s) { return s.slice(1, -1); }).concat('status_bleed', 'status_burn');
names.forEach(function (n) {
  var file = path.join(repoRoot, 'assets', 'icons', n + '.png');
  assert(fs.existsSync(file) && fs.readFileSync(file).readUInt32BE(16) === 48, n + ' has a picture');
});

finished = true;
if (failures) process.exit(1);
console.log('All status effect tests passed.');
