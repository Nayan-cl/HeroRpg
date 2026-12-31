// Hunter's Notes (docs/SPEC-HUNTERS-NOTES.md): js/core/notes.js, its hooks in js/core/battle.js and the save. No
// screens (test_ui_notes.js).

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
  'data/recipes.js', 'data/quests.js', 'data/roadquests.js', 'data/knownground.js', 'data/hunternotes.js', 'data/classes.js',
  'data/statinfo.js', 'data/companions.js', 'data/relics.js', 'data/trials.js', 'data/bounties.js', 'data/codex.js',
  'data/eidolons.js', 'data/elements.js', 'data/curses.js',
  'core/character.js', 'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/world.js', 'core/trip.js', 'core/notes.js',
  'core/quests.js', 'core/curses.js', 'core/classes.js', 'core/relics.js', 'core/bounties.js', 'core/codex.js', 'core/arena.js',
  'core/eidolons.js', 'core/elements.js', 'core/save.js'
].forEach(function (f) { vm.runInThisContext(fs.readFileSync(path.join(base, f), 'utf8'), { filename: f }); });

var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
var N = Game.Notes;
var Bt = Game.Battle;

var failures = 0, passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else passes++;
}
function eq(got, want, msg) {
  assert(JSON.stringify(got) === JSON.stringify(want), msg + ': want ' + JSON.stringify(want) + ', got ' + JSON.stringify(got));
}

var draws = 0, rngValue = 0.5, afterKill = null;
Bt._rng = function () {
  draws++;
  var b = Game.state && Game.state.battle;
  return afterKill !== null && b && b.monster.hp <= 0 ? afterKill : rngValue;
};

var PLAINS = 'plains_of_averast';

function hero(level, areaId) {
  var c = Game.Character.create({ race: 'Human', name: 'Keeper', gender: 'Male', skillPoints: { Swords: 3 } });
  Game.state = { character: c };
  c.level = level;
  c.dexterity = 999;
  c.strength = 300;
  c.hitPointsMax = c.hitPoints = 1000;
  c.energyMax = c.energy = 1000;
  c.currentLocation = areaId || PLAINS;
  return c;
}
// Starts and wins a fight. `drop` is the draw of every roll after the kill; 0.99: nothing drops.
function win(id, options, drop) {
  Game.state.battle = null;
  afterKill = null;
  rngValue = 0.99;
  var b = Bt.start(id, options);
  b.monster.hp = 1;
  b.monster.dexterity = 0;
  rngValue = 0.5;
  afterKill = drop === undefined ? 0.99 : drop;
  Bt.attack();
  afterKill = null;
  assert(b.phase === 'won', 'won against ' + id);
  return b;
}
function def(id) { return Bt.getMonsterDef(id); }
function setWins(c, id, wins, champions) {
  var e = N.meet(c, id);
  e.wins = wins;
  e.champions = champions || 0;
  return e;
}

// ---- Data ----

(function data() {
  var chapters = N.chapters();
  var hunting = Game.Data.areas.filter(function (a) { return a.type === 'hunting'; });
  eq(chapters.map(function (ch) { return ch.id; }), hunting.map(function (a) { return a.id; }).concat(['road']), 'a chapter for each hunting area, then the road');
  eq(chapters[chapters.length - 1].monsters, ['road_thief', 'road_thief_leader'], 'the road: the thieves');
  eq(N.chapter(PLAINS).monsters.slice(-1), ['legend_greytusk'], 'the legend comes last');
  eq(N.chapter('estari_ruins').monsters.slice(-1), ['estari_ruin_warden'], 'the Lair boss comes last');
  var ids = Game.Data.monsters.map(function (m) { return m.id; });
  eq(ids.filter(function (id) { return N.allPages().indexOf(id) === -1; }), [], 'every monster has a page');
  eq(N.allPages().length, ids.length, 'once');
  var texts = Game.Data.hunterNotes;
  eq(ids.filter(function (id) { return typeof texts[id] !== 'string' || !texts[id]; }), [], 'a note for every monster');
  eq(Object.keys(texts).filter(function (id) { return ids.indexOf(id) === -1; }), [], 'and no other');
})();

// ---- Steps ----

(function steps() {
  var rat = N.steps(def('plains_field_rat'));
  eq([N.kind(def('plains_field_rat')), rat.fights, rat.masterWins, rat.masterChampions], ['early', 1, 25, 3], 'a regular up to level 12');
  var high = Game.Data.monsters.filter(function (m) { return N.kind(m) === 'regular'; })[0];
  assert(high.level > 12, 'regulars start above level 12');
  eq(N.steps(high).fights, 2, 'a regular: how it fights at 2');
  ['estari_ruin_warden', 'legend_greytusk', 'road_thief'].forEach(function (id) {
    var s = N.steps(def(id));
    eq([N.kind(def(id)), s.fights, s.masterWins, s.masterChampions], ['short', 1, 3, 0], id);
  });
  var made = { id: 'x', level: 20, drops: [{ itemId: 'a', chance: 0.1 }, { itemId: 'b', chance: 0.099 }, { itemId: 'c', chance: 0.03 }, { itemId: 'd', chance: 0.029 }] };
  eq(N.steps(made).groups.map(function (g) { return [g.key, g.namesAt, g.chancesAt, g.drops.map(function (d) { return d.itemId; }).join()]; }),
    [['common', 4, 6, 'a'], ['uncommon', 8, 10, 'b,c'], ['rare', 12, 15, 'd']], 'the three groups and their wins');
  made.level = 12;
  eq(N.steps(made).groups.map(function (g) { return [g.namesAt, g.chancesAt]; }), [[2, 3], [4, 5], [6, 8]], 'early');
  made.boss = true;
  eq(N.steps(made).groups.map(function (g) { return [g.namesAt, g.chancesAt]; }), [[1, 2], [2, 3], [3, 3]], 'short');
  made.drops.pop();
  made.boss = false;
  made.level = 20;
  eq(N.steps(made).groups.map(function (g) { return g.key; }), ['common', 'uncommon'], 'a step without drops is left out');
})();

// ---- The page ----

(function page() {
  var c = hero(3);
  assert(!N.isMet(c, 'plains_field_rat') && !N.known(c, 'plains_field_rat').met, 'not met');
  assert(N.known(c, 'nothing') === null, 'an unknown monster');
  setWins(c, 'plains_field_rat', 0);
  var k = N.known(c, 'plains_field_rat');
  assert(k.met && !k.fightsKnown && !k.full && !k.mastered, 'met without a win');
  eq(k.next, { at: 1, what: ['how it fights'] }, 'what comes next');
  var last = k.groups[k.groups.length - 1];
  setWins(c, 'plains_field_rat', last.key === 'rare' ? 8 : 5);
  assert(N.known(c, 'plains_field_rat').full && N.known(c, 'plains_field_rat').next === null, 'full');
  setWins(c, 'plains_field_rat', 25, 2);
  assert(!N.known(c, 'plains_field_rat').mastered, 'three Champions are needed');
  setWins(c, 'plains_field_rat', 24, 3);
  assert(!N.known(c, 'plains_field_rat').mastered, 'and 25 wins');
  setWins(c, 'plains_field_rat', 25, 3);
  assert(N.known(c, 'plains_field_rat').mastered, 'mastered');
  setWins(c, 'estari_ruin_warden', 3);
  assert(N.known(c, 'estari_ruin_warden').mastered, 'a boss: three wins');
  var e = setWins(c, 'plains_wild_boar', 0);
  var drop = def('plains_wild_boar').drops[0].itemId;
  e.found.push(drop);
  var row = [];
  N.known(c, 'plains_wild_boar').groups.forEach(function (g) { row = row.concat(g.drops.filter(function (d) { return d.itemId === drop; })); });
  assert(row[0].nameKnown && !row[0].chanceKnown, 'a found item: its name at once, its chance later');
})();

// ---- Fights ----

(function fights() {
  var c = hero(3);
  c.notes = undefined; // an old fixture
  rngValue = 0.99;
  Bt.start('plains_field_rat');
  eq(N.entry(c, 'plains_field_rat'), { wins: 0, champions: 0, found: [] }, 'met when the fight starts');
  var b = win('plains_field_rat');
  eq(N.entry(c, 'plains_field_rat').wins, 1, 'a win counts');
  eq(b.notesNews, ['Field Rat: how it fights.'], 'the news');
  assert(b.log.join(' ').indexOf('how it fights') === -1, 'not in the battle log');
  b = win('plains_field_rat', null, 0);
  assert(b.pendingLoot && N.entry(c, 'plains_field_rat').found.indexOf(b.pendingLoot) !== -1, 'the drop is noted, claimed or not');
  win('plains_field_rat', { champion: true, affix: 'hoarder' });
  eq([N.entry(c, 'plains_field_rat').wins, N.entry(c, 'plains_field_rat').champions], [3, 1], 'a Champion counts twice over');

  c = hero(90);
  b = win('plains_field_rat');
  assert(b.rewards.cutoff, 'far beneath the hero');
  eq(N.entry(c, 'plains_field_rat').wins, 1, 'counts too');
  eq(b.notesNews, ['Field Rat: how it fights.'], 'and shows the news');

  c = hero(3);
  setWins(c, 'plains_field_rat', 24, 3);
  eq(win('plains_field_rat').notesNews.filter(function (l) { return l.indexOf('mastered') !== -1; }),
    ['Field Rat mastered. You write your own note about it.'], 'mastered is told once');
  assert(!win('plains_field_rat').notesNews.join(' ').match('mastered'), 'once');

  c = hero(3);
  setWins(c, 'plains_field_rat', 1);
  var line = win('plains_field_rat').notesNews[0];
  assert(/^Field Rat: .*common items.*\.$/.test(line), 'several parts in one sentence: ' + line);
})();

// ---- Chapters and ranks ----

(function chapters() {
  var c = hero(3);
  var ch = N.chapter(PLAINS);
  ch.monsters.forEach(function (id) { setWins(c, id, 30); });
  var short = ch.monsters[0];
  setWins(c, short, 0);
  eq(N.progress(c, ch).full, ch.monsters.length - 1, 'one page missing');
  var full = 8;
  setWins(c, short, full - 1);
  c.gold = 0;
  var gold = N.chapterGold(c, ch);
  eq(gold, Math.round(10 * Game.Trip.fightGold(Game.World.getArea(PLAINS))), 'ten average fights');
  var b = win(short);
  assert(b.notesNews.indexOf('Chapter complete: ' + ch.name + '. You receive ' + gold + ' gold.') !== -1, 'the chapter is told');
  assert(N.progress(c, ch).complete && c.notes.paid[PLAINS], 'complete and paid');
  eq(c.gold, b.rewards.gold + (b.rewards.thieveryGold || 0) + gold, 'the gold, plain');
  b = win(short);
  assert(!b.notesNews.join(' ').match('Chapter complete'), 'paid once');

  c = hero(3);
  setWins(c, 'road_thief_leader', 3);
  c.currentLocation = PLAINS;
  setWins(c, 'road_thief', 1);
  b = win('road_thief');
  assert(b.notesNews.indexOf('Chapter complete: The Road. You receive ' + gold + ' gold.') !== -1, 'the road pays by the area the hero is in');

  c = hero(3);
  eq([N.rank(c), N.nextRank(c)], [null, { name: 'Tracker', count: 10 }], 'no rank');
  var all = N.allPages();
  all.slice(0, 9).forEach(function (id) { setWins(c, id, 30, 3); });
  setWins(c, all[9], 24, 3);
  b = win(all[9]);
  assert(b.notesNews.indexOf('New hunter rank: Tracker.') !== -1, 'the rank is told');
  eq([N.masteredCount(c), N.rank(c)], [10, 'Tracker'], 'ten');
  [[30, 'Hunter'], [60, 'Master Hunter'], [all.length, 'Legend of the Wilds']].forEach(function (pair) {
    all.slice(0, pair[0]).forEach(function (id) { setWins(c, id, 30, 3); });
    eq(N.rank(c), pair[1], pair[0] + ' mastered');
  });
  eq(N.nextRank(c), null, 'no rank after the last');
})();

// ---- The Colosseum and the dice ----

(function apart() {
  var c = hero(100);
  var before = JSON.stringify(c.notes);
  rngValue = 0.99;
  var b = Bt.start('plains_field_rat', { arena: { scale: 1, affixes: {} } });
  eq(JSON.stringify(c.notes), before, 'the arena is no meeting');
  eq(N.onWin(b), [], 'and no win');
  eq(JSON.stringify(c.notes), before, 'nothing changed');

  c = hero(3);
  setWins(c, 'plains_field_rat', 24, 3);
  var battle = { player: c, monster: { id: 'plains_field_rat' }, pendingLoot: null, pendingStolenLoot: null };
  draws = 0;
  N.meet(c, 'plains_wild_boar');
  N.onWin(battle);
  N.known(c, 'plains_field_rat');
  eq(draws, 0, 'no draw');
})();

// ---- Saves ----

function load(version, character) {
  store = {};
  store.herorpg_save = JSON.stringify({ version: version, state: { character: character } });
  var state = Game.Save.load();
  return state && state.character;
}

(function saves() {
  var c = hero(20);
  eq(c.notes, { monsters: {}, paid: {} }, 'a new hero');

  var old = JSON.parse(JSON.stringify(c));
  delete old.notes;
  old.quests = {
    tutorial_first_blood: { status: 'completed', progress: { kills: { plains_field_rat: 1 }, touched: {}, visited: {} } },
    other: { status: 'active', progress: { kills: { plains_wild_boar: 2, plains_field_rat: 2 } } }
  };
  old.curses = { some: { done: false, progress: { kills: { vault_runic_horror: 4 }, touched: {} } } };
  old.classes = { runeblade_of_kuraan: { classXp: 0, classLevelsEarned: 0, classLevelsSpent: 0, abilities: [] } };
  old.wilds = { signs: {}, beasts: { plains_of_averast: true }, places: {} };
  var count = Game.Data.quests.filter(function (q) { return q.id === 'tutorial_first_blood'; })[0].steps
    .filter(function (s) { return s.kind === 'kill'; })[0];
  var now = load(20, old);
  function wins(id) { return now.notes.monsters[id] && now.notes.monsters[id].wins; }
  eq(wins(count.monsterId), Math.max(count.count, 2), 'the highest count, not the sum');
  eq([wins('plains_wild_boar'), wins('vault_runic_horror'), wins('estari_ruin_warden'), wins('legend_greytusk')], [2, 4, 1, 1], 'quest, curse, boss and legend');
  eq(Object.keys(now.notes.monsters).length, 5, 'and nothing else');
  eq(now.notes.paid, {}, 'nothing is paid yet');
  eq(JSON.parse(store.herorpg_save).version === 20 ? 'old' : 'new', 'old', 'loading writes nothing');
  Game.Save.save({ character: now });
  eq(JSON.parse(store.herorpg_save).version, 21, 'resaves as 21');

  var kept = { monsters: { plains_field_rat: { wins: 7, champions: 2, found: ['potion_healing'] } }, paid: { road: true } };
  old.notes = kept;
  eq(load(20, old).notes, kept, 'well formed notes are kept as they are');
  eq(load(21, old).notes, kept, 'and in a new save');
  old.notes = {
    monsters: { a: null, b: { wins: -1, champions: 'x', found: 'no' }, c: { wins: 2, champions: 9, found: ['x', 'x', 5] } },
    paid: { road: 'yes', plains_of_averast: true }
  };
  eq(load(20, old).notes, {
    monsters: { b: { wins: 0, champions: 0, found: [] }, c: { wins: 2, champions: 2, found: ['x'] } },
    paid: { plains_of_averast: true }
  }, 'malformed data is cleaned');
  old.notes = 'broken';
  assert(load(20, old).notes.monsters.plains_wild_boar.wins === 2, 'no notes at all: filled in');

  var chain = load(1, { name: 'Old', race: 'Human', level: 3, gold: 0, skills: {}, monsterKills: 0 });
  eq(chain && chain.notes, { monsters: {}, paid: {} }, 'full v1 -> v21 chain');
})();

console.log(passes + ' passed, ' + failures + ' failed');
if (failures) process.exit(1);
