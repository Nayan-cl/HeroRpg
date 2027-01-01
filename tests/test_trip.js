// Hunting trips (docs/SPEC-HUNTING-TRIPS.md): js/core/trip.js, their fights in js/core/battle.js and their finds in
// js/core/world.js. No screens (test_ui_trip.js).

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
  'data/recipes.js', 'data/quests.js', 'data/roadquests.js', 'data/knownground.js', 'data/classes.js', 'data/statinfo.js', 'data/companions.js',
  'data/relics.js', 'data/trials.js', 'data/bounties.js', 'data/codex.js', 'data/eidolons.js', 'data/elements.js', 'data/curses.js',
  'core/character.js', 'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/world.js', 'core/trip.js',
  'core/quests.js', 'core/curses.js', 'core/classes.js', 'core/relics.js', 'core/bounties.js', 'core/codex.js', 'core/arena.js',
  'core/eidolons.js', 'core/elements.js', 'core/save.js'
].forEach(function (f) { vm.runInThisContext(fs.readFileSync(path.join(base, f), 'utf8'), { filename: f }); });

var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
var T = Game.Trip;
var W = Game.World;
var Bt = Game.Battle;

var failures = 0, passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else passes++;
}
function eq(got, want, msg) {
  assert(JSON.stringify(got) === JSON.stringify(want), msg + ': want ' + JSON.stringify(want) + ', got ' + JSON.stringify(got));
}

var draws = 0;
var rngFn = function () { return 0.5; };
function rng(v) {
  var queue = Array.isArray(v) ? v.slice() : null;
  rngFn = queue ? function () { return queue.length ? queue.shift() : 0.99; } : function () { return v; };
}
Bt._rng = function () { draws++; return rngFn(); };
function seeded(seed) {
  var s = seed;
  rngFn = function () { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

var WOODS = 'kuraan_border_woods';
var PLAINS = 'plains_of_averast';
var TURN = 4000; // Balanced

function hero(level, areaId) {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = 0; });
  skillPoints.Swords = 3;
  var c = Game.Character.create({ race: 'Human', name: 'Keeper', gender: 'Male', skillPoints: skillPoints });
  Game.state = { character: c };
  c.level = level;
  c.dexterity = 999; // moves first
  c.strength = 300; // and carries a lot
  c.hitPointsMax = c.hitPoints = 1000;
  c.energyMax = c.energy = 1000;
  c.currentLocation = areaId || WOODS;
  // Road events are tested on their own (roadEvents below); here their quests are done.
  Game.Data.quests.forEach(function (q) {
    if (q.road) c.quests[q.id] = { status: 'completed', progress: {} };
  });
  return c;
}
function start(stance) {
  Game.state.battle = Game.state.trip = null;
  T.start({ stance: stance || 'balanced' });
  // Legends and places are tested on their own (knownGround below); here this trip has had its share.
  if (T.get()) T.get().legendMet = T.get().placeMet = true;
  return T.get();
}
// One turn with these draws; 0.99 after the last.
function turn(draw) {
  rng(draw || []);
  T.advance(T.turnMs(T.get()));
  return T.get().waiting;
}
function waitFor(w) {
  T.get().phase = 'choice';
  T.get().waiting = w;
}
function win() {
  var b = Game.state.battle;
  b.monster.hp = 1;
  rng(0.5);
  Bt.attack();
  assert(b.phase === 'won', 'won against ' + b.monster.name);
  return b;
}
function area(id) { return W.getArea(id); }

// ---------------- Data ----------------

(function data() {
  hero(30);
  Game.Data.areas.forEach(function (a) {
    if (a.type !== 'hunting') return;
    assert(a.fightChance >= 0.4 && a.fightChance <= 0.8, a.id + ': has a chance of fights');
    assert(a.forage && a.forage.length > 0, a.id + ': has finds');
    assert(!!T.beastId(a), a.id + ': has a beast');
  });
  ['hunters_bait', 'herb_pouch', 'marked_bait'].forEach(function (id) {
    assert(!!Game.Inventory.getItem(id).trip, id + ' is used on a trip');
    assert(Game.Data.areas.some(function (a) {
      return a.type === 'town' && a.facilities.some(function (f) { return f.type === 'shop' && f.stock.indexOf(id) !== -1; });
    }), id + ' is sold');
    assert(Game.Data.recipes.some(function (r) { return r.output === id || r.outputId === id || JSON.stringify(r).indexOf('"' + id + '"') !== -1; }), id + ' can be made');
  });
  assert(W.sellValue(Game.Inventory.getItem('herb_pouch')) <= 40, 'a Herb Pouch cannot be sold for its price');
  assert(BALANCE.SKILLS.length === 18 && BALANCE.SKILLS.indexOf('Tracking') === -1, 'the archived skills are unchanged');
})();

// ---------------- Setting out and time ----------------

(function time() {
  var c = hero(30, 'eldor');
  assert(!T.start().ok && T.get() === null, 'no trip in a town');
  c.currentLocation = WOODS;
  var t = start();
  assert(t && t.phase === 'walk' && !T.start().ok, 'one trip at a time');
  rng(0.99);
  T.advance(3999);
  assert(t.turns === 0 && t.progress > 0.99, 'no turn before the bar is full');
  T.advance(2);
  assert(t.turns === 1 && t.progress < 0.001, 'then one');
  t.progress = 0;
  eq(T.advance(TURN * 3 + 1000).map(function (e) { return e.kind; }), ['find', 'find', 'find'], 'time away brings its turns');
  assert(t.turns === 4 && Math.abs(t.progress - 0.25) < 1e-9, 'and the rest of the time stays');
  T.setStance('stalk');
  assert(Math.abs(t.progress - 0.25) < 1e-9 && T.turnMs(t) === 3000, 'the bar keeps its share in another stance');
  eq(['stalk', 'balanced', 'gather', 'sneak'].map(function (s) { T.setStance(s); return T.turnMs(t); }), [3000, 4000, 5000, 5000], 'length of a turn');
  T.setPaused(true);
  eq([T.advance(60000).length, t.turns], [0, 4], 'a pause stops time');
  T.setPaused(false);
  T.setStance('balanced');
  t.sinceEvent = 0;
  rng([0, 0, 0.99]);
  T.advance(TURN * 50);
  eq([t.turns, t.phase, t.waiting.kind], [5, 'choice', 'fight'], 'time away stops at the first fight');
  eq(T.advance(TURN * 50), [], 'and time stands still while it waits');
  rng(0.99);
  var b = T.engage();
  eq([T.advance(TURN * 50).length, T.get().phase], [0, 'fight'], 'also during the fight');
  b.phase = 'monsterFled';
  Bt.endBattle();
  eq([T.get().phase, T.get().turns, T.get().progress], ['walk', 5, 0], 'and starts again afterwards');
  var stopped = T.stop();
  assert(stopped.ok && stopped.trip.turns === 5 && T.get() === null, 'going back ends it');
  assert(!T.stop().ok, 'once');
})();

(function ending() {
  var c = hero(30);
  start();
  W.travelTo('gares_riverbanks');
  assert(T.get() === null, 'travelling ends the trip');
  c.currentLocation = WOODS;
  start();
  rng(0.99);
  assert(W.camp().ok && T.get() === null, 'camping too');
  start();
  c.currentLocation = 'eldor';
  assert(T.get() === null, 'and being somewhere else');
  c.currentLocation = WOODS;
  start();
  hero(30);
  assert(T.get() === null, 'and another hero');

  // a foe that waits cannot be walked away from
  c = hero(30);
  start();
  turn([0, 0, 0.99]);
  assert(T.held() !== '' && !T.stop().ok && !W.camp().ok && !W.travelTo('gares_riverbanks').ok && T.get().waiting.kind === 'fight',
    'a fight holds the hero');
  assert(!T.answer('leave').ok, 'and has one answer');
  waitFor({ kind: 'track', monsterId: T.beastId(area(WOODS)) });
  assert(T.held() === '' && T.stop().ok, 'a choice does not');

  // losing ends the trip
  start();
  turn([0, 0, 0.99]);
  rng(0.99);
  var b = T.engage();
  b.phase = 'lost';
  Game.state.battle = null;
  assert(T.get() === null, 'a lost fight ends the trip');

  // the trip is never saved
  start();
  turn();
  assert(JSON.parse(store.herorpg_save).state.trip === undefined, 'not in the save');
})();

// ---------------- What a turn does ----------------

(function growth() {
  var c = hero(30);
  var t = start();
  c.hitPoints = 100; c.energy = 100;
  turn();
  eq([c.hitPoints, c.energy], [200, 200], 'walking restores a tenth');
  Game.Character.addAffliction(c, 'haunting');
  turn();
  eq([c.hitPoints, c.energy], [250, 300], 'half the HP while Haunted');
  c.hitPoints = c.energy = 1000;
  for (var i = 2; i < 40; i++) { t.sinceEvent = 0; turn(); }
  eq([t.turns, T.reward(t), Math.round(t.danger * 1000)], [40, 0.4, 300], 'rewards stop at 40%, danger at 30%');
  t = start('sneak');
  turn();
  eq([Math.round(t.danger * 1000), T.reward(t)], [5, 0.02], 'Sneak: half the danger, the same rewards');

  // a fight has the danger and the rewards of its turn
  hero(30);
  t = start();
  t.turns = 9; t.danger = 0.09;
  var w = turn([0, 0, 0.99]);
  var def = Bt.getMonsterDef(w.monsterId);
  rng(0.99);
  var b = T.engage();
  eq([b.monster.hpMax, b.monster.damage, b.monster.tripReward], [Math.round(def.hp * 1.1), Math.round(def.damage * 1.1), 0.2], 'ten turns: +10% and +20%');
  function gold(reward) {
    hero(30);
    rng(0.99);
    var battle = Bt.start('kuraan_bramble_stalker', { trip: { kind: 'monster', danger: 0, reward: reward } });
    battle.monster.goldMin = battle.monster.goldMax = 100;
    battle.monster.level = 30;
    win();
    return [battle.rewards.gold, battle.rewards.xp];
  }
  var plain = gold(0), long = gold(0.4);
  eq([long[0], long[1]], [Math.round(plain[0] * 1.4), plain[1]], 'more gold, not more experience');
})();

(function drops() {
  function dropped(trip, champion, chance, roll) {
    var c = hero(30);
    rng(0.99);
    var b = Bt.start('kuraan_bramble_stalker', { trip: trip, champion: champion, affix: 'warded' });
    b.monster.level = c.level;
    b.monster.hp = 1;
    b.monster.shardChance = 1;
    b.monster.drops = [{ itemId: 'potion_minor_healing', chance: chance }];
    var q = [0.5, 0.5, 0.5, 0.5, 0.5].concat(champion ? [] : [0.5]);
    rngFn = function () { return q.length ? q.shift() : roll; };
    Bt.attack();
    var got = !!b.pendingLoot;
    Game.state.battle = null;
    return got;
  }
  var none = { kind: 'monster', danger: 0, reward: 0 }, full = { kind: 'monster', danger: 0, reward: 0.4 };
  assert(!dropped(none, false, 0.2, 0.25) && dropped(full, false, 0.2, 0.25) && !dropped(full, false, 0.2, 0.29), 'drop chance +40%');
  assert(dropped(full, false, 0.9, 0.94) && !dropped(full, false, 0.9, 0.96) && dropped(full, false, 1, 0.97), 'capped at 95%, a sure drop stays sure');
  var beast = { kind: 'beast', danger: 0, reward: 0 };
  assert(!dropped(none, true, 0.2, 0.45) && dropped(beast, true, 0.2, 0.55), 'the beast: three times the chance');
})();

// ---------------- Stances, areas and skills ----------------

(function stances() {
  var c = hero(30);
  var here = { fightChance: 0.6 };
  function all() { return T.STANCES.map(function (s) { return Math.round(T.fightChance(c, here, s) * 100); }); }
  eq(all(), [75, 60, 45, 53], 'chance of a fight per stance');
  c.skills.Tracking.level = 25;
  c.skills['Herb Lore'].level = 50;
  c.skills.Thievery.level = 20;
  eq(all(), [83, 60, 30, 53], 'Tracking and Herb Lore widen them, Thievery leaves Sneak as it is');
  c.skills.Tracking.level = 500;
  here.fightChance = 0.8;
  eq(all()[0], 95, 'at most 95%');
  here.fightChance = 0.2;
  eq(all()[2], 15, 'at least 15%');

  c = hero(30);
  function learned(stance) {
    start(stance);
    var skill = { stalk: 'Tracking', gather: 'Herb Lore', sneak: 'Thievery' }[stance];
    var before = skill && c.skills[skill].level * 1000 + c.skills[skill].xp;
    var sum = Object.keys(c.skills).reduce(function (n, k) { return n + c.skills[k].level + c.skills[k].xp; }, 0);
    turn();
    var after = Object.keys(c.skills).reduce(function (n, k) { return n + c.skills[k].level + c.skills[k].xp; }, 0);
    return skill ? c.skills[skill].level * 1000 + c.skills[skill].xp > before : after === sum;
  }
  assert(learned('stalk') && learned('gather') && learned('sneak') && learned('balanced'), 'each stance trains its own skill, Balanced none');

  // Gather finds more second items with Herb Lore
  function finds(level) {
    var h = hero(30, PLAINS);
    h.skills['Herb Lore'].level = level;
    start('gather');
    h.inventory = [];
    turn([0.99, 0, 0.55, 0]);
    return h.inventory.length;
  }
  eq([finds(0), finds(50)], [1, 2], 'second items');
})();

// ---------------- Bait and Herb Pouch ----------------

(function items() {
  var c = hero(30, PLAINS);
  var t = start();
  assert(!T.useItem('hunters_bait').ok, 'not without one');
  assert(!T.useItem('potion_minor_healing').ok, 'only the two');
  c.inventory = ['hunters_bait', 'hunters_bait', 'herb_pouch'];
  assert(T.useItem('hunters_bait').ok && t.bait === 3 && c.inventory.length === 2, 'laid out');
  assert(!T.useItem('hunters_bait').ok && c.inventory.length === 2, 'not two at once');
  for (var i = 0; i < 3; i++) {
    t.sinceEvent = 0;
    assert(turn([0.98, 0, 0.99]).kind === 'fight', 'bait: a fight');
    rng(0.99);
    T.engage().phase = 'monsterFled';
    Bt.endBattle();
    T.get();
  }
  t.sinceEvent = 0;
  assert(turn([0.98]) === null && t.bait === 0, 'three times');
  c.inventory = ['herb_pouch'];
  assert(T.useItem('herb_pouch').ok && c.inventory.length === 0, 'opened');
  var counts = [];
  for (i = 0; i < 4; i++) { t.sinceEvent = 0; c.inventory = []; turn([0.98, 0, 0.99]); counts.push(c.inventory.length); }
  eq(counts, [2, 2, 2, 1], 'three double finds');
})();

// ---------------- Special events ----------------

(function events() {
  var c = hero(30, PLAINS);
  c.gold = 1000; c.platinum = 0;
  var t = start();
  turn([0]); // the first draw is the fight: nothing special in the first two turns
  eq(t.waiting.kind, 'fight', 'an ordinary turn');
  t = start();
  t.sinceEvent = 2;
  eq(turn([0.15, 0]).kind, 'track', 'after the gap');
  t = start();
  t.sinceEvent = 2;
  eq(turn([0.23]), null, 'not above the chance');
  // Sneak meets more: 30%, where the other stances have 22%
  ['stalk', 'gather'].forEach(function (s) {
    t = start(s);
    t.sinceEvent = 2;
    assert((turn([0.23]) || {}).kind !== 'track', s + ': the ordinary chance');
  });
  [0, 20].forEach(function (level) {
    c.skills.Thievery.level = level;
    t = start('sneak');
    t.sinceEvent = 2;
    eq(turn([0.29, 0]).kind, 'track', 'Sneak meets more');
    t = start('sneak');
    t.sinceEvent = 2;
    assert((turn([0.31, 0]) || {}).kind !== 'track', 'up to 30%, whatever the Thievery');
  });
  c.level = 4;
  t = start();
  t.sinceEvent = 9;
  eq(turn([0, 0.99]), null, 'below level 5 no tracks and no thieves');
  c.level = 5;
  t.sinceEvent = 9;
  t.merchantMet = true; // the merchant is tested on their own
  eq(turn([0, 0.99]).kind, 'thief', 'from level 5');
  c.gold = 0;
  t = start();
  t.sinceEvent = 9;
  t.merchantMet = true;
  eq(turn([0, 0.99]).kind, 'track', 'no thieves without gold');
})();

(function tracks() {
  var c = hero(8, WOODS);
  c.gold = 0;
  var here = area(WOODS);
  var strongest = Math.max.apply(null, here.monsters.map(function (id) { return Bt.getMonsterDef(id).level; }));
  assert(Bt.getMonsterDef(T.beastId(here)).level === strongest, 'the strongest of the area');
  var t = start();
  t.sinceEvent = 9; t.danger = 0.2; t.turns = 10;
  var w = turn([0, 0]);
  eq([w.kind, w.above], ['track', Math.max(0, strongest - 8)], 'the first sign warns');
  T.answer('leave');
  eq([t.track, t.phase], [null, 'walk'], 'left alone');
  t.sinceEvent = 9;
  turn([0, 0]);
  T.answer('follow');
  eq(t.track.signs, 1, 'followed');
  turn([0.6, 0.98]);
  eq(t.track.signs, 1, 'not every turn has a sign');
  turn([0.49]);
  turn([0.49]);
  eq([t.track.signs, t.phase], [3, 'walk'], 'three signs');
  w = turn([0]);
  eq([w.kind, w.fight, w.monsterId, w.champion], ['fight', 'beast', T.beastId(here), true], 'then the beast, a Champion');
  assert(w.affix !== 'hoarder', 'never a Hoarder');
  rng(0.99);
  var b = T.engage();
  var def = Bt.getMonsterDef(T.beastId(here));
  eq(b.monster.hpMax, Math.round(def.hp * BALANCE.CHAMPION_HP_MULT), 'without the danger of the trip');
  assert(b.monster.tripReward > 0, 'with its rewards');
  eq(t.track, null, 'the tracks end there');
  b.phase = 'monsterFled'; Bt.endBattle();
  assert(/so are its tracks/.test(T.get().log.join('|')), 'a beast that runs off is lost');

  // Tracking finds signs sooner while stalking
  function signs(stance) {
    c.skills.Tracking.level = 50;
    start(stance).track = { monsterId: T.beastId(here), signs: 1 };
    turn([0.75, 0.98]);
    return T.get().track.signs;
  }
  eq([signs('stalk'), signs('balanced')], [2, 1], 'signs come sooner with Stalk');
})();

(function thieves() {
  var c = hero(30, WOODS);
  function meet(stolen) {
    c.gold = 1000; c.platinum = 0;
    Game.state.battle = null;
    var t = start();
    t.track = { monsterId: 'x', signs: 1 };
    t.sinceEvent = 9;
    if (stolen) t.thief = { stolen: stolen };
    return turn([0.99, 0, 0]);
  }
  var gold = function () { return Game.Character.goldTotalAsGold(c); };
  var w = meet();
  eq([w.kind, w.toll, w.loss], ['thief', 50, 150], 'the price of each way');
  T.answer('toll');
  eq([gold(), T.get().phase], [950, 'walk'], 'dropping gold');
  meet(); rng(0.5); T.answer('ignore');
  eq([gold(), T.get().thief], [1000, null], 'ignoring it, with luck');
  meet(); rng(0.49); T.answer('ignore');
  eq([gold(), T.get().thief], [850, { stolen: 150 }], 'and without');

  w = meet(150);
  eq([w.title, w.stolen], ['The thief again', 150], 'the same thief');
  assert(!T.answer('toll').ok, 'nothing to pay');
  rng(0.99);
  var b = T.answer('confront').battle;
  var stats = T.thiefStats(area(WOODS));
  eq([b.monster.id, b.monster.level, !!b.monster.champion], ['road_thief', stats.level, false], 'as strong as the area');
  assert(b.monster.hpMax >= stats.hp && Bt.getMonsterDef('road_thief').level === 5, 'the data stays as it is');
  var before = gold();
  win();
  eq(gold(), before + 150 + b.rewards.gold + (b.rewards.thieveryGold || 0), 'the gold comes back');
  assert(T.get().thief === null && b.log.join('|').indexOf('take back the 150 gold') !== -1, 'and the hero is told');

  // most thieves miss a sneaking hero
  function seen(level, roll) {
    c.skills.Thievery.level = level;
    c.gold = 1000;
    var t = start('sneak');
    t.track = { monsterId: 'x', signs: 1 };
    t.sinceEvent = 9;
    var waiting = turn([0.99, 0, 0, roll]);
    return !!waiting;
  }
  eq([seen(0, 0.59), seen(0, 0.61), seen(20, 0.79), seen(20, 0.81)], [false, true, false, true], 'Sneak and Thievery');
})();

(function touches() {
  var c = hero(5, PLAINS);
  eq(T.openTouch(c, PLAINS), null, 'no quest, no place');
  c.quests.standing_stones = { status: 'active', progress: { kills: {}, touched: {} } };
  eq(T.openTouch(c, PLAINS).label, 'Weathered Standing Stone', 'an open place');
  var t = start();
  for (var i = 1; i <= 8 && t.phase === 'walk'; i++) { t.sinceEvent = 0; turn(); }
  eq([t.waiting.kind, t.turns <= 8], ['touch', true], 'at the latest on turn 8');
  T.answer('leave');
  eq([t.phase, !!T.openTouch(c, PLAINS)], ['walk', true], 'walking on keeps it');
  waitFor({ kind: 'touch', title: 'x', touch: T.openTouch(c, PLAINS) });
  T.answer('touch');
  assert(c.quests.standing_stones.progress.touched[PLAINS] === true && T.openTouch(c, PLAINS) === null, 'touched');
  eq([t.waiting.kind, t.waiting.title, t.waiting.text.indexOf('You touch the ')], ['news', 'Weathered Standing Stone', 0], 'what happened stays');
  T.answer('leave');
  eq(t.phase, 'walk', 'until it is read');
})();

// ---------------- Lairs ----------------

(function lairs() {
  var here = Game.Data.areas.filter(function (a) { return a.lair; })[0];
  var c = hero(here.lair.minLevel - 1, here.id);
  assert(!T.clueOpen(c, here), 'no clues below its level');
  c.level = here.lair.minLevel;
  c.gold = 0;
  var t = start();
  assert(!T.start({ lair: true }).ok && !T.headForLair(), 'nobody knows the way yet');
  var gaps = [], last = 0;
  while (!T.lairFound(c, here.id) && t.turns < 60) {
    var had = T.clues(c, here.id);
    t.sinceEvent = 0;
    turn();
    if (T.clues(c, here.id) > had) { gaps.push(t.turns - last); last = t.turns; }
  }
  eq(gaps, [8, 8, 8], 'a clue at the latest every 8 turns');
  eq([t.waiting.kind, c.lairs[here.id]], ['found', 3], 'the third shows the way');
  T.answer('later');
  T.stop();
  Game.state.trip = null;
  assert(T.lairOpen(c, here), 'and it stays known');

  rng(0.99);
  assert(T.start({ lair: true }).ok, 'straight there');
  t = T.get();
  t.danger = 0.2;
  for (var i = 0; i < 5; i++) { eq(t.lairWalk, 5 - i, 'turns to go'); t.sinceEvent = 0; turn(); }
  eq([t.waiting.kind, t.waiting.monsterId], ['lair', here.lair.monsterId], 'the entrance');
  c.hitPoints = 1; c.energy = 1;
  assert(T.answer('rest').ok && c.hitPoints === c.hitPointsMax && c.energy === c.energyMax, 'a full rest');
  assert(!T.answer('rest').ok, 'once per trip');
  rng(0.99);
  var b = T.answer('fight').battle;
  var def = Bt.getMonsterDef(here.lair.monsterId);
  eq([b.monster.hpMax, b.monster.damage, b.monster.tripReward, !!b.monster.champion], [def.hp, def.damage, 0, false], 'the boss is unchanged');
  win();
  Bt.endBattle();
  eq([T.get().phase, T.get().lairWalk], ['walk', null], 'the trip goes on after the win');
  T.headForLair();
  T.get().lairWalk = 1;
  T.get().sinceEvent = 0;
  turn();
  assert(T.get().waiting.rested, 'no second rest on this trip');
  T.answer('leave');
  eq([T.get().phase, T.get().lairWalk], ['walk', null], 'turning away');
})();

// ---------------- Quest trails (docs/SPEC-TRIP-EXPANSION.md section 1) ----------------

function active(c, id, progress) {
  c.quests[id] = { status: 'active', progress: progress || { kills: {}, touched: {}, visited: {} } };
}
// A quest of the test, in front of the list so that it counts first.
function testQuest(id, steps) {
  var q = { id: id, name: id, giver: { areaId: 'eldor', npc: 'x' }, steps: steps, rewards: {} };
  Game.Data.quests.unshift(q);
  return q;
}

(function wantedMonsters() {
  var here = area(WOODS);
  var pool = W.nonBossPool(here);
  var c = hero(30);
  eq(T.wanted(c, WOODS), null, 'no quest, no wanted monster');
  testQuest('t_kill', [{ kind: 'kill', monsterId: pool[1], count: 2 }]);
  active(c, 't_kill');
  eq(T.wanted(c, WOODS), pool[1], 'a kill step');
  c.quests.t_kill.progress.kills[pool[1]] = 2;
  eq(T.wanted(c, WOODS), null, 'not once the count is reached');
  Game.Data.quests.shift();

  var boss = Game.Data.areas.filter(function (a) { return a.lair; })[0];
  var h = hero(30, boss.id);
  testQuest('t_boss', [{ kind: 'kill', monsterId: boss.lair.monsterId, count: 1 }]);
  active(h, 't_boss');
  eq(T.wanted(h, boss.id), null, 'a boss is never wanted');
  Game.Data.quests.shift();

  c = hero(30);
  var dropper = pool.filter(function (id) { return (Bt.getMonsterDef(id).drops || []).length > 0; })[0];
  var item = Bt.getMonsterDef(dropper).drops[0].itemId;
  testQuest('t_collect', [{ kind: 'collect', itemId: item, count: 1 }]);
  active(c, 't_collect');
  var first = pool.filter(function (id) { return (Bt.getMonsterDef(id).drops || []).some(function (d) { return d.itemId === item; }); })[0];
  eq(T.wanted(c, WOODS), first, 'a collect step: a monster that drops the item');
  c.inventory.push(item);
  eq(T.wanted(c, WOODS), null, 'not once the hero has enough');
  Game.Data.quests.shift();
})();

(function trails() {
  var pool = W.nonBossPool(area(WOODS));
  var id = pool[1];
  var c = hero(3, WOODS);
  c.level = 30;
  testQuest('t_kill', [{ kind: 'kill', monsterId: id, count: 2 }]);
  active(c, 't_kill');
  var t = start();
  for (var i = 1; i <= 5; i++) { t.sinceEvent = 0; eq(turn(), null, 'no sign yet on turn ' + i); }
  t.sinceEvent = 0;
  var w = turn();
  eq([w && w.kind, w && w.monsterId, t.turns], ['trail', id, 6], 'a sign by the sixth turn');
  T.answer('leave');
  eq([t.trail, t.sinceTrail], [null, 0], 'left: the count starts again');
  for (i = 0; i < 5; i++) { t.sinceEvent = 0; eq(turn(), null, 'and counts again'); }
  t.sinceEvent = 0;
  eq(turn().kind, 'trail', 'the sign returns');
  T.answer('follow');
  eq(t.trail, { monsterId: id, signs: 1, name: 't_kill' }, 'followed');
  t.track = null;
  turn([0.5, 0.98]);
  eq(t.trail.signs, 1, 'not every turn has a sign');
  turn([0.49]);
  eq([t.trail.signs, t.phase], [2, 'walk'], 'the second sign is a quiet turn');
  assert(/hunts/.test(t.log[0]), 'and says so');

  // the spot: 75% with the monster
  t.sinceEvent = 0;
  w = turn([0, 0.74, 0.99]);
  eq([w.kind, w.monsterId, w.champion], ['fight', id, false], 'below the share: the wanted monster');
  t.phase = 'walk'; t.waiting = null; t.sinceEvent = 0;
  w = turn([0, 0.76, 0, 0.99]);
  eq(w.monsterId, pool[0], 'above it: the usual draw');
  t.phase = 'walk'; t.waiting = null;

  // tracks stay their own
  t.track = { monsterId: T.beastId(area(WOODS)), signs: 1 };
  t.trail.signs = 1;
  t.sinceEvent = 0;
  turn([0.49]);
  eq([t.track.signs, t.trail.signs], [2, 1], 'the tracks of the beast go first');
  t.sinceEvent = 0;
  turn([0.6, 0.49]);
  eq([t.track.signs, t.trail.signs], [2, 2], 'both can run');
  t.track = null;

  c.quests.t_kill.progress.kills[id] = 2;
  t.sinceEvent = 0;
  turn();
  eq(t.trail, null, 'the trail closes when the step is done');
  assert(t.log.join('|').indexOf('leave its trail') !== -1, 'with a line in the log');
  Game.Data.quests.shift();

  // signSooner finds the spot at once
  c = hero(30);
  testQuest('t_kill', [{ kind: 'kill', monsterId: id, count: 2 }]);
  active(c, 't_kill');
  var real = Game.Eidolons.gift;
  Game.Eidolons.gift = function (who, effect) { return effect === 'signSooner' ? 1 : 0; };
  start();
  waitFor({ kind: 'trail', monsterId: id, name: 't_kill' });
  T.answer('follow');
  eq(T.get().trail.signs, 2, 'the spot at once');
  Game.Eidolons.gift = real;
  Game.Data.quests.shift();

  // no extra draw without a trail: an ordinary fight takes the same draws with and without the quest
  function fightDraws() {
    var h = hero(30);
    start();
    draws = 0;
    turn([0, 0, 0.99]);
    return [draws, h];
  }
  var plain = fightDraws()[0];
  testQuest('t_kill', [{ kind: 'kill', monsterId: id, count: 2 }]);
  var h2 = hero(30);
  active(h2, 't_kill');
  start();
  draws = 0;
  turn([0, 0, 0.99]);
  eq(draws, plain, 'no extra draw without a trail');
  Game.Data.quests.shift();
})();

// ---------------- Road events (section 2) ----------------

function roadHero(level, areaId) {
  var c = hero(level, areaId);
  c.quests = {};
  return c;
}

(function roadData() {
  var events = Game.Data.roadEvents;
  eq(events.length, 8, 'eight events');
  eq(Game.Data.quests.filter(function (q) { return q.road; }).length, 16, 'sixteen quests');
  var seen = {};
  events.forEach(function (event) {
    var here = area(event.areaId);
    assert(here && here.type === 'hunting' && here.minLevel <= event.levelMin, event.id + ': an area of its level');
    eq(event.choices.length, 2, event.id + ': two choices');
    var pair = event.choices.map(function (ch) {
      (ch.needs || []).forEach(function (i) { assert(!!Game.Inventory.getItem(i), 'item ' + i); });
      return Game.Quests.getQuest(ch.questId);
    });
    pair.forEach(function (q) {
      seen[q.id] = true;
      assert(q.road === event.id && q.levelMin === event.levelMin, q.id + ': belongs to its event');
      assert(!q.rewards.trainingPoints && !q.rewards.classChoice && !q.rewards.itemChoice, q.id + ': no training, no choice');
      (q.rewards.items || []).forEach(function (i) { assert(Game.Inventory.getItem(i).slot === 'none', q.id + ': no equipment'); });
      assert(!!W.getFacility(area(q.giver.areaId), 'tavern') || area(q.giver.areaId).type === 'town', q.id + ': turned in at a town');
      q.steps.forEach(function (step) {
        if (step.kind === 'kill') {
          assert(Game.Data.areas.some(function (a) {
            return a.type === 'hunting' && a.minLevel <= q.levelMin && a.monsters.indexOf(step.monsterId) !== -1;
          }) && !Bt.getMonsterDef(step.monsterId).boss, q.id + ': a regular monster within reach: ' + step.monsterId);
        }
        (step.tokens || []).forEach(function (token) {
          assert(area(token.areaId).type === 'hunting' && area(token.areaId).minLevel <= q.levelMin, q.id + ': place within reach: ' + token.label);
          assert(!!token.verb && !!token.text, q.id + ': own words for ' + token.label);
        });
        if (step.kind === 'visit') assert(area(step.areaId).minLevel <= q.levelMin, q.id + ': visit within reach');
      });
    });
    eq(pair[0].rewards, pair[1].rewards, event.id + ': the same reward');
  });
  eq(Object.keys(seen).length, 16, 'every road quest has its choice');
})();

(function roadEvents() {
  var event = Game.Data.roadEvents[0];
  var first = event.choices[0].questId, second = event.choices[1].questId;
  var c = roadHero(event.levelMin - 1, event.areaId);
  eq(T.openRoad(c, event.areaId), null, 'not below its level');
  c.level = event.levelMin;
  eq(T.openRoad(c, event.areaId).id, event.id, 'open');
  eq(T.openRoad(c, PLAINS), null, 'only in its area');
  ['a', 'b', 'c', 'd'].forEach(function (k) { active(c, k); });
  eq(T.openRoad(c, event.areaId).id, event.id, 'also with a full Journal');
  c.gold = 0;
  var full = start();
  full.turns = 20;
  full.sinceEvent = 0;
  c.currentLocation = event.areaId;
  turn();
  assert(!full.waiting || full.waiting.kind !== 'road', 'but then not forced');
  T.stop();
  full = start();
  full.sinceEvent = 9;
  eq((turn([0, 0.999]) || {}).kind, 'road', 'it comes as a special event');
  assert(!T.answer(first).ok && !c.quests[first], 'and its quest is refused');
  assert(T.answer('leave').ok, 'the hero can walk on');
  T.stop();
  c.quests = {};
  c.quests[second] = { status: 'completed', progress: {} };
  eq(T.openRoad(c, event.areaId), null, 'not once one of its quests is taken');
  c.quests = {};

  c.currentLocation = event.areaId;
  assert(!Game.Quests.accept(first).ok, 'refused outside a trip');
  c.currentLocation = Game.Quests.getQuest(first).giver.areaId;
  assert(!Game.Quests.accept(first).ok, 'also at the giver');
  eq(Game.Quests.availableAt(c.currentLocation).filter(function (r) { return r.quest.road; }), [], 'no tavern lists it');
  c.currentLocation = event.areaId;

  var t = start();
  c.gold = 0;
  for (var i = 1; i <= 9; i++) { t.sinceEvent = 0; eq(turn(), null, 'no event yet on turn ' + i); }
  t.sinceEvent = 0;
  var w = turn();
  eq([w.kind, w.eventId, t.turns], ['road', event.id, 10], 'at the latest on turn 10');
  assert(!T.answer('x').ok, 'no other answer');
  assert(T.answer('leave').ok, 'walk on');
  for (i = 0; i < 5; i++) { t.sinceEvent = 9; turn([0, 0, 0.99]); if (t.waiting) { assert(t.waiting.kind !== 'road', 'not twice on a trip'); t.phase = 'walk'; t.waiting = null; } }
  T.stop();
  start().turns = 20;
  turn();
  eq(T.get().waiting.kind, 'road', 'but on a later trip');
  T.answer(first);
  eq([c.quests[first].status, T.get().phase], ['active', 'choice'], 'taken');
  eq([T.get().waiting.kind, T.get().waiting.text], ['news', Game.Quests.getQuest(first).intro], 'its story stays until it is read');
  T.answer('leave');
  eq(T.get().phase, 'walk', 'then the trip goes on');
  assert(Game.Quests.cancel(first).ok && T.openRoad(c, event.areaId).id === event.id, 'cancelling opens it again');

  // a special event below turn 10
  t = start();
  t.sinceEvent = 9;
  c.level = event.levelMin;
  c.gold = 0;
  w = turn([0, 0.999]);
  eq(w && w.kind, 'road', 'also as a special event');
})();

(function roadNeeds() {
  var event = Game.Data.roadEvents.filter(function (e) { return e.id === 'wounded_trader'; })[0];
  var help = event.choices[0];
  var c = roadHero(event.levelMin, event.areaId);
  start();
  c.inventory = [];
  waitFor({ kind: 'road', eventId: event.id, title: event.title });
  assert(!T.answer(help.questId).ok && !c.quests[help.questId], 'refused without the item');
  c.inventory = ['potion_healing', 'potion_minor_healing'];
  ['a', 'b', 'c', 'd'].forEach(function (k) {
    testQuest(k, []);
    active(c, k);
  });
  assert(!T.answer(help.questId).ok, 'a full Journal refuses');
  eq(c.inventory.length, 2, 'and costs nothing');
  c.quests = {};
  Game.Data.quests.splice(0, 4);
  assert(T.answer(help.questId).ok, 'given');
  eq([c.inventory, c.quests[help.questId].status], [['potion_healing'], 'active'], 'the first of the list is taken');
})();

(function roadTurnIns() {
  Game.Data.quests.filter(function (q) { return q.road; }).forEach(function (q) {
    var c = roadHero(q.levelMin, q.giver.areaId);
    assert(Game.Quests.accept(q.id, { road: true }).ok, q.id + ': accepted');
    q.steps.forEach(function (step) {
      if (step.kind === 'kill') for (var i = 0; i < step.count; i++) Game.Quests.recordKill(step.monsterId);
      if (step.kind === 'visit') c.quests[q.id].progress.visited[step.areaId] = true;
      (step.tokens || []).forEach(function (token, n) {
        c.currentLocation = token.areaId;
        var res = Game.Quests.touch(q.id, n);
        eq(res.message, token.text, q.id + ': the words of ' + token.label);
      });
    });
    c.currentLocation = q.giver.areaId;
    var res = Game.Quests.turnIn(q.id);
    assert(res.ok && c.quests[q.id].status === 'completed', q.id + ': turned in: ' + res.message);
  });
  // the places turn up on a trip with their own button
  var c = roadHero(8, WOODS);
  active(c, 'road_letter_read');
  eq(T.openTouch(c, WOODS).verb, 'Open it', 'the verb of the place');
})();

// ---------------- Marked Bait (section 3) ----------------

(function marked() {
  var pool = W.nonBossPool(area(WOODS));
  var id = pool[0];
  var c = hero(30);
  var t = start();
  assert(!T.useItem('marked_bait', id).ok, 'not without one');
  c.inventory = ['marked_bait', 'marked_bait', 'hunters_bait'];
  assert(!T.useItem('marked_bait').ok && !T.useItem('marked_bait', 'nobody').ok &&
    !T.useItem('marked_bait', 'estari_ruin_warden').ok && !T.useItem('marked_bait', 'road_thief').ok, 'a monster of this area only');
  eq(c.inventory.length, 3, 'and nothing is lost');
  assert(T.useItem('marked_bait', id).ok, 'laid out');
  eq(t.marked, { monsterId: id, left: 3 }, 'three turns');
  assert(!T.useItem('marked_bait', id).ok && !T.useItem('hunters_bait').ok && c.inventory.length === 2, 'no second bait');
  for (var i = 0; i < 3; i++) {
    t.sinceEvent = 0;
    draws = 0;
    var w = turn([0, 0, 0]);
    eq([w.kind, w.monsterId, w.champion, draws], ['fight', id, false, 0], 'a fight with it, never a Champion');
    t.phase = 'walk'; t.waiting = null;
  }
  eq(t.marked, null, 'used up');
  assert(T.useItem('hunters_bait').ok && !T.useItem('marked_bait', id).ok, 'nor while the other bait works');
})();

// ---------------- Unlocks (docs/SPEC-TRIP-EXPANSION.md section 5) ----------------

var LAIR = Game.Data.areas.filter(function (a) { return a.lair; })[0];
function goldOf(c) { return Game.Character.goldTotalAsGold(c); }
function skill(c, name, level) { c.skills[name].level = level; }
function quietTurn(t, draw) { t.sinceEvent = 0; return turn(draw); }
// The foe runs off by itself: the trip goes on.
function flee() { Game.state.battle.phase = 'monsterFled'; Bt.endBattle(); return T.get(); }

(function unlocks() {
  eq(Object.keys(BALANCE.TRIP_UNLOCKS), Object.keys(Game.Data.tripUnlocks), 'every unlock has its line');
  var c = hero(30);
  Object.keys(BALANCE.TRIP_UNLOCKS).forEach(function (key) {
    var u = BALANCE.TRIP_UNLOCKS[key];
    skill(c, u.skill, u.level - 1);
    var below = T.unlocked(c, key);
    skill(c, u.skill, u.level);
    eq([below, T.unlocked(c, key)], [false, true], key + ' from level ' + u.level);
  });

  // the level-up line names it
  c = hero(30);
  skill(c, 'Tracking', 9);
  c.skills.Tracking.xp = BALANCE.SKILL_XP_FOR_LEVEL(10) - 1;
  var t = start('stalk');
  turn();
  assert(t.log.join('|').indexOf('Tracking is now level 10. New: ' + Game.Data.tripUnlocks.pickBeast) !== -1, 'the line of a level names the unlock');
})();

(function pickBeast() {
  var here = area(WOODS);
  var pool = W.nonBossPool(here);
  function sign(level) {
    var c = hero(30);
    c.gold = 0;
    skill(c, 'Tracking', level);
    var t = start();
    t.sinceEvent = 9;
    draws = 0;
    return [turn([0, 0, 0.99]), draws, t];
  }
  var low = sign(9);
  eq([low[0].kind, low[0].choice, low[0].affix], ['track', undefined, undefined], 'below 10 no choice');
  assert(!T.answer(pool[0]).ok, 'and no other answer');
  var at = sign(10);
  eq([at[0].choice[0], at[0].choice.length, at[1]], [T.beastId(here), pool.filter(function (m, i) { return pool.indexOf(m) === i; }).length, low[1]],
    'from 10 every regular monster, the strongest first, without another draw');
  var other = at[0].choice[at[0].choice.length - 1];
  assert(T.answer(other).ok && at[2].track.monsterId === other, 'the picked one is followed');
  at = sign(10);
  T.answer('follow');
  eq(at[2].track.monsterId, T.beastId(here), 'beforehand the strongest');

  // the trait is seen at the first sign
  var before = sign(24);
  var seen = sign(25);
  assert(!before[0].affix && !!seen[0].affix && seen[0].affix !== 'hoarder', 'from 25 the trait is drawn at once');
  eq(seen[1], before[1] + 1, 'with one draw more');
  var trait = seen[0].affix;
  T.answer('follow');
  var t = seen[2];
  eq(t.track.affix, trait, 'and kept with the tracks');
  t.track.signs = 3;
  draws = 0;
  var w = quietTurn(t, [0.99]);
  eq([w.fight, w.affix, draws], ['beast', trait, 0], 'the beast has it, without a new draw');
  eq(T.engage().monster.affix, trait, 'also in the fight');
})();

(function nextTrack() {
  function beaten(level) {
    var c = hero(30);
    c.gold = 0;
    skill(c, 'Tracking', level);
    var t = start();
    t.merchantMet = true;
    t.track = { monsterId: T.beastId(area(WOODS)), signs: 3 };
    quietTurn(t, [0.99]);
    rng(0.99);
    T.engage();
    win();
    Bt.endBattle();
    return T.get();
  }
  var t = beaten(49);
  eq(t.trackDue, null, 'below 50 nothing is due');
  t = beaten(50);
  eq(t.trackDue, 0, 'from 50 the next tracks are due');
  for (var i = 1; i <= 5; i++) eq(quietTurn(t), null, 'no tracks yet on turn ' + i);
  var w = quietTurn(t);
  eq([w && w.kind, t.trackDue], ['track', null], 'by the sixth turn');
  T.answer('leave');
  for (i = 0; i < 8; i++) eq(quietTurn(t), null, 'once only');
})();

(function herbs() {
  eq([1, 35, 36, 70, 71, 100].map(T.herbFor),
    ['herb_ember_thistle', 'herb_ember_thistle', 'herb_moonleaf', 'herb_moonleaf', 'herb_starroot', 'herb_starroot'], 'a herb per band');
  var table = area(PLAINS).forage;
  function find(level, draw) {
    var c = hero(30, PLAINS);
    skill(c, 'Herb Lore', level);
    var t = start();
    c.inventory = [];
    draws = 0;
    quietTurn(t, draw);
    return [c.inventory, draws];
  }
  var plain = find(0, [0.99, 0, 0.99]);
  eq(find(9, [0.99, 0, 0.99]), plain, 'below 10 no draw for herbs');
  eq(find(10, [0.99, 0.09, 0.99]), [['herb_ember_thistle'], plain[1]], 'a tenth of the finds is the herb');
  eq(find(10, [0.99, 0.10, 0, 0.99]), [[table[0]], plain[1] + 1], 'the others are as before');

  // the better of two
  var values = table.map(function (id) { return Game.Inventory.getItem(id).value; });
  var low = values.indexOf(Math.min.apply(null, values)), high = values.indexOf(Math.max.apply(null, values));
  assert(values[high] > values[low], 'the plains have finds of two values');
  function at(i) { return (i + 0.5) / table.length; }
  eq(find(24, [0.99, 0.5, at(low), 0.99])[0], [table[low]], 'below 25 the first');
  eq(find(25, [0.99, 0.5, at(low), at(high), 0.99])[0], [table[high]], 'from 25 the dearer of two');
  eq(find(25, [0.99, 0.5, at(high), at(low), 0.99])[0], [table[high]], 'in either order');
  testQuest('t_collect', [{ kind: 'collect', itemId: table[low], count: 1 }]);
  var c = hero(30, PLAINS);
  skill(c, 'Herb Lore', 25);
  active(c, 't_collect');
  var t = start();
  c.inventory = [];
  quietTurn(t, [0.99, 0.5, at(high), at(low), 0.99]);
  eq(c.inventory, [table[low]], 'what a quest still needs comes before the dearer one');
  c.inventory = [table[low]];
  quietTurn(t, [0.99, 0.5, at(low), at(high), 0.99]);
  eq(c.inventory, [table[low], table[high]], 'not once the quest has enough');
  Game.Data.quests.shift();

  function pouch(level) {
    var h = hero(30, PLAINS);
    skill(h, 'Herb Lore', level);
    var trip = start();
    h.inventory = ['herb_pouch'];
    T.useItem('herb_pouch');
    return trip.pouch;
  }
  eq([pouch(49), pouch(50)], [3, 5], 'the pouch works longer');
})();

(function pockets() {
  var avg = T.fightGold(area(WOODS));
  var pool = W.nonBossPool(area(WOODS)).map(Bt.getMonsterDef);
  eq(avg, pool.reduce(function (n, m) { return n + (m.goldMin + m.goldMax) / 2; }, 0) / pool.length, 'the gold of an average fight');
  function meet(level, stolen) {
    var c = hero(30);
    skill(c, 'Thievery', level);
    c.gold = 1000; c.platinum = 0;
    var t = start();
    if (stolen) t.thief = { stolen: stolen };
    waitFor({ kind: 'thief', title: 'x', stolen: stolen || 0, toll: 50, loss: 150 });
    return [c, t];
  }
  var m = meet(9);
  assert(!T.answer('pocket').ok, 'not below 10');
  m = meet(10);
  rng(0.59);
  assert(T.answer('pocket').ok, 'picked');
  eq([goldOf(m[0]), m[1].gold, m[1].phase], [1000 + Math.round(avg), Math.round(avg), 'walk'], 'the gold of a fight');
  m = meet(10);
  rng(0.60);
  var res = T.answer('pocket');
  eq([res.battle && res.battle.monster.id, m[1].phase, goldOf(m[0])], ['road_thief', 'fight', 1000], 'or the thief fights');
  flee();
  m = meet(10, 150);
  rng(0.59);
  T.answer('pocket');
  eq([goldOf(m[0]), m[1].thief], [1150, null], 'the stolen gold back');
  m = meet(10, 150);
  rng(0.60);
  assert(!!T.answer('pocket').battle && m[1].thief.stolen === 150, 'caught: a fight for it');
  flee();
})();

// Escaping ends the trip, whatever the fight (docs/SPEC-HUNTING-TRIPS.md section 2).
(function escaping() {
  ['monster', 'beast', 'hideout', 'leader', 'boss', 'legend'].forEach(function (kind) {
    var c = hero(12, PLAINS);
    c.wilds.signs[PLAINS] = 3;
    var t = start();
    t.turns = 9;
    t.finds = { provision_trail_rations: 1 };
    if (kind === 'hideout' || kind === 'leader') t.hideout = { step: 1, stolen: 50 };
    if (kind === 'beast') t.track = { monsterId: T.beastId(W.currentArea()), signs: 3 };
    waitFor({ kind: 'fight', fight: kind, monsterId: T.beastId(W.currentArea()) });
    rng(0.99);
    var b = T.engage();
    Bt.flee();
    assert(b.phase === 'active' && T.get() === t, kind + ': a failed escape changes nothing');
    b.player.hitPoints = b.player.hitPointsMax;
    rng(0);
    Bt.flee();
    assert(b.phase === 'fled', kind + ': escaped');
    Bt.endBattle();
    eq([T.get(), c.wilds.signs[PLAINS]], [null, 3], kind + ': the trip is over, the signs stay');
    assert(T.start({ stance: 'balanced' }).ok && T.get().turns === 0, kind + ': a new trip starts from nothing');
  });
})();

(function slipping() {
  function fightTurn(t) {
    var w = quietTurn(t, [0, 0, 0.99]);
    assert(w && w.kind === 'fight', 'a fight');
    return w;
  }
  function go(level) {
    var c = hero(30);
    skill(c, 'Thievery', level);
    var t = start();
    t.merchantMet = true;
    return t;
  }
  var t = go(19);
  eq(fightTurn(t).slip, undefined, 'not below 20');
  assert(!T.answer('slip').ok, 'no such answer');
  t = go(20);
  eq(fightTurn(t).slip, true, 'from 20');
  var turns = t.turns;
  assert(T.answer('slip').ok && t.phase === 'walk' && t.turns === turns && !Game.state.battle, 'slipped past');
  for (var i = 1; i <= 4; i++) {
    eq(fightTurn(t).slip, undefined, 'not again after ' + i + ' turns');
    t.phase = 'walk'; t.waiting = null;
  }
  eq(fightTurn(t).slip, true, 'but after five');
  t.phase = 'walk'; t.waiting = null;

  t.track = { monsterId: T.beastId(area(WOODS)), signs: 3 };
  eq(quietTurn(t, [0.99]).slip, undefined, 'never from a beast');
  t.phase = 'walk'; t.waiting = null; t.track = null;
  t.marked = { monsterId: W.nonBossPool(area(WOODS))[0], left: 1 };
  eq(quietTurn(t, []).slip, true, 'marked bait fights can be slipped');
  t.phase = 'walk'; t.waiting = null;
  var real = Game.Eidolons.gift;
  Game.Eidolons.gift = function (who, effect) { return effect === 'championSeen' ? 1 : 0; };
  var w = quietTurn(t, [0, 0, 0]);
  eq([w.kind, w.slip], ['champion', undefined], 'a Champion that asks has its own way out');
  Game.Eidolons.gift = real;
})();

// ---------------- The hideout (section 7) ----------------

function robbed() {
  var c = hero(30);
  c.gold = 1000; c.platinum = 0;
  var t = start();
  t.merchantMet = true;
  waitFor({ kind: 'thief', title: 'x', stolen: 0, toll: 50, loss: 150 });
  rng(0.49);
  T.answer('ignore');
  return [c, t];
}

(function hideout() {
  var m = robbed(), c = m[0], t = m[1];
  eq([t.waiting.kind, t.waiting.stolen, t.turns], ['robbed', 150, 0], 'the thief runs, and the hero is asked');
  assert(T.held() === '' && !T.answer('confront').ok, 'two answers, neither forced');
  T.answer('letgo');
  eq([t.phase, t.thief, t.hideout], ['walk', { stolen: 150 }, null], 'let go: the thief may turn up again');

  m = robbed(); c = m[0]; t = m[1];
  T.answer('follow');
  eq([t.hideout, t.phase], [{ step: 0, stolen: 150 }, 'walk'], 'followed');
  var beast = T.beastId(area(WOODS));
  t.track = { monsterId: beast, signs: 3 };
  t.trail = { monsterId: beast, signs: 2, name: 'x' };
  t.trail = null;
  turn([0.50, 0.98]);
  eq([t.hideout.step, t.track.signs, t.waiting], [0, 3, null], 'a sign half the time; the beast waits');
  t.sinceEvent = 9;
  c.gold = 1000;
  var w = turn([0.99, 0, 0.999]);
  assert(!w || w.kind !== 'thief', 'no second thief');
  t.phase = 'walk'; t.waiting = null; t.track = { monsterId: beast, signs: 2 };
  quietTurn(t, [0.49]);
  eq([t.hideout.step, t.track.signs], [1, 2], 'the sign');

  t.danger = 0.2; t.sinceEvent = 9; t.bait = 2;
  w = turn([0, 0]);
  eq([w.kind, w.fight, w.monsterId, w.slip, t.bait], ['fight', 'hideout', 'road_thief', undefined, 2], 'the thief comes next, nothing else');
  assert(T.held() !== '' && !T.stop().ok && !W.camp().ok, 'who must be fought');
  skill(c, 'Thievery', 20);
  assert(!T.answer('slip').ok, 'and cannot be slipped past');
  rng(0.99);
  var b = T.answer('fight').battle;
  var stats = T.thiefStats(area(WOODS));
  eq([b.monster.hpMax, b.monster.damage, !!b.monster.champion], [stats.hp, stats.damage, false], 'the thief, without the danger of the trip');
  assert(b.monster.tripReward > 0, 'with its rewards');
  var gold = goldOf(c);
  win();
  eq(goldOf(c), gold + b.rewards.gold + (b.rewards.thieveryGold || 0), 'the stolen gold is not back yet');
  Bt.endBattle();
  eq(T.get().hideout.step, 2, 'on to the leader');

  c.quests.standing_stones = { status: 'active', progress: { kills: {}, touched: {} } };
  t.sinceEvent = 9; t.sinceTouch = 50;
  eq([turn([0, 0]), t.hideout.step], [null, 3], 'one turn of walking, with nothing in it');
  delete c.quests.standing_stones;
  w = quietTurn(t, [0]);
  eq([w.fight, w.monsterId, w.title], ['leader', 'road_thief_leader', 'Thief Leader'], 'then the leader');
  rng(0.99);
  b = T.engage();
  eq([b.monster.hpMax, b.monster.damage, b.monster.level], [Math.round(stats.hp * 1.25), Math.round(stats.damage * 1.25), stats.level], 'stronger by a quarter, no danger');
  gold = goldOf(c);
  var chest = Math.round(T.fightGold(area(WOODS)) * 3);
  c.inventory = [];
  function found() { return Object.keys(t.finds).reduce(function (n, id) { return n + t.finds[id]; }, 0); }
  var had = found();
  win();
  eq(goldOf(c), gold + 150 + chest + b.rewards.gold + (b.rewards.thieveryGold || 0), 'the gold back and the chest');
  assert(t.hideout === null && t.thief === null && found() === had + 1 && c.inventory.length === 1, 'with one find');
  assert(b.log.join('|').indexOf('chest in the hideout') !== -1, 'and the hero is told');
  Bt.endBattle();
  eq(T.get().phase, 'walk', 'the trip goes on');

  [1, 3].forEach(function (step) {
    m = robbed(); t = m[1];
    T.answer('follow');
    t.hideout.step = step;
    quietTurn(t, []);
    rng(0.99);
    T.engage();
    t = flee();
    eq([t.hideout, t.thief, t.phase], [null, null, 'walk'], 'a thief who runs off at step ' + step + ' ends it');
  });

  m = robbed(); c = m[0]; T.answer('follow');
  rng(0.99);
  assert(W.camp().ok && T.get() === null, 'camping ends the trip and the chase with it');
})();

// ---------------- Traveller's Brew (section 6) ----------------

(function brew() {
  var c = hero(30);
  var t = start();
  t.merchantMet = true;
  t.danger = 0.05;
  c.inventory = ['travellers_brew', 'travellers_brew'];
  assert(T.useItem('travellers_brew').ok && t.brew === 5 && c.inventory.length === 1, 'drunk');
  assert(!T.useItem('travellers_brew').ok && c.inventory.length === 1, 'not two at once');
  for (var i = 0; i < 5; i++) quietTurn(t);
  eq([t.danger, t.brew], [0.05, 0], 'five turns without new danger');
  quietTurn(t);
  eq(Math.round(t.danger * 100), 6, 'then it grows again');
  ['ember_thistle', 'moonleaf', 'starroot'].forEach(function (herb) {
    c.inventory = ['herb_' + herb];
    c.gold = 10; c.platinum = 0;
    var recipe = Game.Data.recipes.filter(function (r) { return r.id === 'synth_brew_' + herb; })[0];
    eq([recipe.inputs, recipe.output, recipe.gold], [['herb_' + herb], 'travellers_brew', 10], herb + ' makes a brew');
  });
  eq([90, 500, 1000, 120, 40], ['herb_ember_thistle', 'herb_moonleaf', 'herb_starroot', 'travellers_brew'].map(function (id) {
    return Game.Inventory.getItem(id).value;
  }).concat(W.sellValue(Game.Inventory.getItem('travellers_brew'))), 'their worth');
  assert(!Game.Data.areas.some(function (a) {
    return (a.facilities || []).some(function (f) { return f.type === 'shop' && f.stock.indexOf('travellers_brew') !== -1; });
  }), 'no shop sells the brew');
})();

// ---------------- The travelling merchant (section 8) ----------------

function merchant(level, areaId, draws_, before) {
  var c = hero(level, areaId);
  c.gold = 0; c.platinum = 0;
  delete c.quests.road_trader_help; // hero() counts it as done
  // No legend or place to tell of; knownGround below has those rumours.
  c.wilds.places[areaId] = [0, 1, 2];
  c.wilds.signs[areaId] = 3;
  if (before) before(c);
  var t = start();
  t.track = { monsterId: T.beastId(area(areaId)), signs: 1 };
  t.sinceEvent = 9;
  turn([0.99, 0, 0].concat(draws_ || []));
  return [c, t, t.waiting];
}

(function merchants() {
  var m = merchant(4, WOODS);
  assert(!m[2] || m[2].kind !== 'merchant', 'not below level 5');
  m = merchant(5, WOODS, [0, 0.99, 0, 0]);
  var c = m[0], t = m[1], w = m[2];
  eq([w.kind, w.title, w.friend, t.merchantMet], ['merchant', 'A travelling merchant', false, true], 'the merchant');
  eq(w.wares.map(function (x) { return [x.itemId, x.price]; }), [['marked_bait', 90], ['herb_pouch', 550], ['travellers_brew', 120]], 'three different supplies');
  t.phase = 'walk'; t.waiting = null; t.sinceEvent = 9; t.track = { monsterId: T.beastId(area(WOODS)), signs: 1 };
  w = turn([0.99, 0, 0, 0.99]);
  assert(!w || w.kind !== 'merchant', 'once a trip');

  var high = 'northern_foothills';
  m = merchant(30, high, [0.99, 0.99, 0.49]);
  eq(m[2].wares[0].itemId, 'oil_dark', 'an oil of the area, at full strength where it is high enough');
  eq(m[2].wares[1].itemId, T.herbFor(area(high).minLevel), 'half the time the herb');
  eq(merchant(30, PLAINS, [0.99, 0]).slice(2)[0].wares[0].itemId, 'oil_fire_weak', 'a weak one where it is not');

  // friend of the trader
  m = merchant(30, WOODS, [0, 0.99, 0, 0], function (h) { h.quests.road_trader_help = { status: 'completed', progress: {} }; });
  c = m[0]; t = m[1]; w = m[2];
  eq([w.title, w.friend, w.wares.map(function (x) { return x.price; })], ['Maren', true, [81, 495, 108]], 'a tenth off');

  c.inventory = [];
  c.gold = 80;
  var res = T.answer('buy:0');
  assert(!res.ok && /afford/.test(res.message) && c.gold === 80 && c.inventory.length === 0, 'too little gold');
  c.gold = 1000;
  var strength = c.strength;
  c.strength = 0;
  while (Game.Inventory.addItem(c, 'herb_pouch')) { /* fill the pack */ }
  var packed = c.inventory.length;
  res = T.answer('buy:0');
  assert(!res.ok && goldOf(c) === 1000 && c.inventory.length === packed && !w.wares[0].sold, 'a full pack pays nothing');
  c.strength = strength;
  c.inventory = [];
  assert(T.answer('buy:0').ok && goldOf(c) === 919 && c.inventory.join() === 'marked_bait' && t.phase === 'choice', 'bought, and the merchant stays');
  assert(!T.answer('buy:0').ok && goldOf(c) === 919, 'one of each');
  assert(!T.answer('buy:7').ok, 'only what is there');
  assert(T.answer('leave').ok && t.phase === 'walk', 'goodbye');

  // selling
  m = merchant(30, WOODS, [0, 0.99, 0, 0]);
  c = m[0]; t = m[1];
  t.finds = { herb_ember_thistle: 2, quest_majiku_warband_sigil: 1, quest_saratus_wardframe_shard: 1, travellers_brew: 1, herb_moonleaf: 1 };
  c.inventory = ['herb_ember_thistle', 'herb_ember_thistle', 'herb_ember_thistle', 'quest_majiku_warband_sigil', 'travellers_brew', 'herb_starroot'];
  eq(T.sellable(t), [{ itemId: 'herb_ember_thistle', count: 2, price: W.sellValue(Game.Inventory.getItem('herb_ember_thistle')) },
    { itemId: 'travellers_brew', count: 1, price: 40 }], 'finds that are carried; no quest materials');
  assert(!T.answer('sell:herb_starroot').ok && !T.answer('sell:herb_moonleaf').ok && !T.answer('sell:quest_majiku_warband_sigil').ok, 'nothing else');
  var price = W.sellValue(Game.Inventory.getItem('herb_ember_thistle'));
  assert(T.answer('sell:herb_ember_thistle').ok && T.answer('sell:herb_ember_thistle').ok, 'sold twice');
  assert(!T.answer('sell:herb_ember_thistle').ok, 'not more than were found');
  eq([goldOf(c), t.gold, c.inventory.length, t.phase], [2 * price, 2 * price, 4, 'choice'], 'at the price of a shop');
  Game.Data.items.push({ id: 't_keepsake', name: 'Keepsake', slot: 'none', weight: 1, value: 50, tags: ['no-trade'] });
  t.finds = { t_keepsake: 1 };
  c.inventory = ['t_keepsake'];
  eq(T.sellable(t), [], 'nor what cannot be traded');
  Game.Data.items.pop();
})();

(function rumours() {
  var level = LAIR.lair.minLevel;
  var m = merchant(level, LAIR.id, [0, 0.99, 0]);
  var c = m[0], t = m[1], w = m[2];
  var price = Math.round(T.fightGold(area(LAIR.id)) * 6);
  eq(w.wares[2], { rumour: true, about: 'lair', price: price }, 'a rumour while the area hides something');
  c.platinum = 100000;
  c.lairs[LAIR.id] = 1;
  assert(T.answer('buy:2').ok, 'told');
  eq([c.lairs[LAIR.id], goldOf(c), t.foundPending, t.waiting.kind], [2, 10000000 - price, false, 'merchant'], 'one clue');
  T.answer('leave');
  eq(t.phase, 'walk', 'and on');

  m = merchant(level, LAIR.id, [0, 0.99, 0], function (h) { h.lairs[LAIR.id] = 2; });
  c = m[0]; t = m[1];
  c.platinum = 100000;
  T.answer('buy:2');
  assert(T.lairOpen(c, area(LAIR.id)), 'the third clue shows the way');
  eq(t.waiting.kind, 'merchant', 'the merchant first says the rest');
  T.answer('leave');
  eq([t.phase, t.waiting.kind, t.waiting.monsterId], ['choice', 'found', LAIR.lair.monsterId], 'then the way is offered');
  T.answer('later');

  m = merchant(level, LAIR.id, [0, 0.99, 0, 0], function (h) { h.lairs[LAIR.id] = 3; });
  assert(!m[2].wares[2].rumour, 'nothing hidden: a third supply');
})();

// ---------------- How often ----------------

(function frequencies() {
  var c = hero(30, WOODS);
  c.gold = 1000;
  var turns = 0, fights = 0, special = 0;
  for (var trip = 0; trip < 400; trip++) {
    var t = start();
    seeded(trip + 1);
    for (var i = 0; i < 20; i++) {
      T.advance(TURN);
      turns++;
      if (!t.waiting) continue;
      if (t.waiting.kind === 'fight') fights++; else special++;
      t.phase = 'walk'; t.waiting = null;
    }
  }
  var every = turns / special;
  assert(every > 6.5 && every < 9.5, 'a special event about every 8 turns: ' + every.toFixed(1));
  var share = fights / (turns - special);
  assert(Math.abs(share - area(WOODS).fightChance) < 0.03, 'the chance shown is the chance played: ' + share.toFixed(2));
})();

// ---------------- Legends, places and known ground ----------------

// A trip whose legend and place are not used up yet.
function fresh(level, areaId) {
  var c = hero(level, areaId);
  var t = start();
  t.legendMet = t.placeMet = false;
  return [c, t];
}
// One turn after `turns` others, with no special event by chance.
function at(t, turns, draws_) {
  t.phase = 'walk'; t.waiting = null; t.sinceEvent = 0; t.turns = turns - 1;
  return turn(draws_);
}

(function knownData() {
  var legends = Game.Data.legends;
  eq([legends.length, Object.keys(Game.Data.places).length], [10, 22], 'ten legends, places in 22 areas');
  Game.Data.areas.forEach(function (a) {
    if (a.type !== 'hunting') return;
    assert(!!a.lair !== !!T.legendOf(a.id), a.id + ': a Lair or a legend');
    assert(Game.Data.places[a.id] && Game.Data.places[a.id].length === 3, a.id + ': three places');
  });
  var SOURCE = {
    greytusk: 'plains_cutpurse_vole', runaway: 'plains_cutpurse_vole', pale_prowler: 'skyspire_wisp',
    reed_mother: 'gares_torrent_naga', briarback: 'anima_scarred_revenant', stormcrest: 'anima_scarred_highlander',
    whitemaw: 'anima_scarred_frostwalker', unsealed: 'anima_scarred_excavator', subject_nine: 'anima_horror_stalker',
    first_initiate: 'moon_anima_stalker'
  };
  vm.runInThisContext(fs.readFileSync(path.join(base, 'data', 'battlescenes.js'), 'utf8'));
  var art = Game.Data.battleScenes.monsters;
  legends.forEach(function (l) {
    var m = Bt.getMonsterDef(l.monsterId);
    var like = Bt.getMonsterDef(SOURCE[l.monsterId.slice(7)]);
    assert(area(l.areaId).monsters.every(function (id) { return Bt.getMonsterDef(id).level <= like.level; }), l.monsterId + ': like the strongest');
    assert(m && m.legend && m.roaming && !m.boss && !m.behavior && l.signs.length === 3, l.monsterId + ': a legend with three signs');
    var times = BALANCE.LEGEND_STRENGTH[l.monsterId];
    var weak = ['legend_pale_prowler', 'legend_reed_mother'].indexOf(l.monsterId) !== -1; // Magic Armor 4
    assert(m.hp === Math.round(like.hp * times[0]) && like.level === m.level && m.damage === Math.round(like.damage * times[1]) && m.armor === like.armor &&
      m.magicArmor === (weak ? 4 : like.magicArmor) && m.energy === like.energy && m.xp === 2 * like.xp && m.goldMin === 2 * like.goldMin &&
      m.goldMax === 2 * like.goldMax, l.monsterId + ': the numbers of section 9');
    var drops = like.drops.filter(function (d) { return d.itemId.indexOf('quest_') !== 0 && d.itemId.indexOf('essence_') !== 0; });
    eq(m.drops.filter(function (d) { return d.itemId.indexOf('essence_') !== 0; }), drops, l.monsterId + ': the same drops');
    var own = Game.Data.ownElement(m);
    eq(m.drops.some(function (d) { return d.itemId === 'essence_' + String(own).toLowerCase(); }), !!own && own !== 'Wind', l.monsterId + ': its essence');
    m.techs.forEach(function (id) { assert(!!Bt.getTech(id), l.monsterId + ': ' + id); });
    assert(art[l.monsterId] && art[l.monsterId].file === l.monsterId + '.png', l.monsterId + ': has art');
    ['.png', '_hit.png'].forEach(function (end) {
      assert(fs.existsSync(path.join(root, 'assets', 'scenes', l.monsterId + end)), l.monsterId + end);
    });
    assert(Game.Data.areas.every(function (a) { return (a.monsters || []).indexOf(l.monsterId) === -1; }), l.monsterId + ': in no area');
  });
})();

(function legendNames() {
  eq(['greytusk', 'stormcrest', 'subject_nine', 'whitemaw', 'briarback', 'reed_mother', 'runaway'].map(function (id) {
    var name = Bt.getMonsterDef('legend_' + id).name;
    return Bt.withA(name) + '|' + Bt.theName({ name: name }, true);
  }), ['Old Greytusk|Old Greytusk', 'Stormcrest|Stormcrest', 'Subject Nine|Subject Nine', 'Whitemaw|Whitemaw', 'Briarback|Briarback',
    'The Mother of the Reeds|the Mother of the Reeds', 'The Runaway|the Runaway'], 'a legend is not "a Stormcrest"');
})();

(function legendSigns() {
  var m = fresh(30, PLAINS), c = m[0], t = m[1];
  t.placeMet = true;
  eq(at(t, 8, [0.99]), null, 'not overdue before turn 9');
  eq(T.signsOf(c, PLAINS), 0, 'no sign yet');
  at(t, 9, [0.99]);
  eq([T.signsOf(c, PLAINS), t.legendMet, t.phase], [1, true, 'choice'], 'a sign by turn 9');
  var story = T.legendOf(PLAINS).signs[0];
  eq([t.waiting.kind, t.waiting.text, t.waiting.note.indexOf('Sign 1 of 3 of a legend.')], ['news', story, 0], 'told as written');
  eq([T.advance(TURN * 5), t.waiting.text], [[], story], 'and it stays until it is read');
  assert(T.answer('fight').ok === false && t.phase === 'choice', 'only one answer');
  T.answer('leave');
  eq([t.phase, t.waiting, t.log[1]], ['walk', null, story], 'then the trip goes on, and the log keeps it');
  at(t, 30, [0.99]);
  eq(T.signsOf(c, PLAINS), 1, 'one a trip');

  // as a special event
  t = start(); t.legendMet = false; t.sinceEvent = 9; c.gold = 0;
  t.merchantMet = true; t.track = { monsterId: T.beastId(area(PLAINS)), signs: 1 };
  turn([0.99, 0, 0]);
  eq([T.signsOf(c, PLAINS), t.waiting.note.indexOf('Sign 2 of 3')], [2, 0], 'also by chance');
  T.answer('leave');
  assert(c.wilds.signs[PLAINS] === 2, 'kept between trips');

  var low = fresh(4, PLAINS);
  low[1].placeMet = true;
  at(low[1], 20, [0.99]);
  eq([T.signsOf(low[0], PLAINS), low[1].legendMet], [0, false], 'nothing below level 5');
  var lair = fresh(30, LAIR.id);
  lair[1].placeMet = true;
  eq(at(lair[1], 20, [0.99]), null, 'and none where there is a Lair');
})();

(function legendHunt() {
  var legend = T.legendOf(PLAINS);
  var beast = Bt.getMonsterDef(legend.monsterId);
  function hunter(level) {
    var m = fresh(level, PLAINS);
    m[0].wilds.signs[PLAINS] = 3;
    m[1].placeMet = true;
    return m;
  }
  var m = hunter(30), c = m[0], t = m[1];
  eq(at(t, 7, [0.99]), null, 'not overdue before turn 8');
  var w = at(t, 8, [0.99]);
  eq([w.kind, w.legend, w.monsterId, w.choice, w.affix, t.legendMet], ['track', true, legend.monsterId, undefined, undefined, true], 'its track by turn 8');
  c.skills.Tracking.level = 50;
  T.answer('leave');
  eq([t.track, at(t, 20, [0.99])], [null, null], 'left: not again on this trip');

  // Tracking 10 and 25 change nothing
  m = hunter(30); c = m[0]; t = m[1]; c.skills.Tracking.level = 50;
  w = at(t, 8, [0.99]);
  assert(!w.choice && !w.affix, 'the beast cannot be picked and has no trait');
  T.answer('follow');
  eq(t.track, { monsterId: legend.monsterId, signs: 1, legend: true }, 'followed like any track');
  turn([0]); turn([0]);
  eq(t.track.signs, 3, 'two more signs');
  t.slip = 0; c.skills.Thievery.level = 20; t.danger = 0.2;
  w = turn([0.99]);
  eq([w.kind, w.fight, w.monsterId, w.slip, w.champion], ['fight', 'legend', legend.monsterId, undefined, false], 'then the fight, never slipped past');
  rng(0.99);
  var b = T.engage();
  eq([b.monster.hpMax, b.monster.damage, !!b.monster.champion, b.monster.affix, b.trip.kind, t.track], [beast.hp, beast.damage, false, undefined, 'legend', null],
    'no danger, no Champion');
  var turns = t.turns;
  eq(T.reward(t), Math.min(0.4, turns * 0.02), 'no bonus yet');
  win();
  eq([c.wilds.beasts[PLAINS], T.trophies(c), T.startBonus(c, PLAINS)], [true, [PLAINS], 0.01], 'the trophy');
  assert(b.log.some(function (l) { return l.indexOf('Trophy: ' + legend.trophy) === 0; }), 'the battle names it');
  Bt.endBattle();
  t = T.get();
  eq(T.reward(t), Math.min(0.4, t.turns * 0.02) + 0.01, 'counts from now on');
  t.turns = 40;
  eq(Math.round(T.reward(t) * 100), 41, 'above the cap');

  // the next trip: its track comes again, and a later win gives no second trophy
  t = start(); t.legendMet = false;
  eq([t.bonus, T.reward(t)], [0.01, 0.01], 'the trip starts with it');
  w = at(t, 8, [0.99]);
  assert(w.kind === 'track' && w.legend, 'still hunted');
  waitFor({ kind: 'fight', fight: 'legend', monsterId: legend.monsterId });
  rng(0.99);
  b = T.engage();
  win();
  assert(!b.log.some(function (l) { return l.indexOf('Trophy:') === 0; }) && t.bonus === 0.01, 'one trophy');
  Bt.endBattle();

  // not while another track or hideout is followed
  m = hunter(30); t = m[1];
  t.track = { monsterId: T.beastId(area(PLAINS)), signs: 1 };
  turn([0.99]); t.turns = 20; t.sinceEvent = 0;
  turn([0.99]);
  assert(!t.legendMet && t.track && !t.track.legend, 'the other track first');
  m = hunter(30); t = m[1];
  t.hideout = { step: 0, stolen: 5 };
  at(t, 20, [0.99]);
  assert(!t.legendMet, 'nor after a thief');

  // running away or losing ends it for the trip; the signs stay
  m = hunter(30); c = m[0]; t = m[1];
  at(t, 8, [0.99]); T.answer('follow');
  waitFor({ kind: 'fight', fight: 'legend', monsterId: legend.monsterId });
  rng(0.99);
  b = T.engage();
  b.phase = 'monsterFled';
  Bt.endBattle();
  t = T.get();
  eq([t.track, t.log[0], at(t, 30, [0.99]), T.signsOf(c, PLAINS), T.trophies(c)], [null, legend.monsterId && beast.name + ' is gone.', null, 3, []], 'it runs off');
  t = start();
  waitFor({ kind: 'fight', fight: 'legend', monsterId: legend.monsterId });
  rng(0.99);
  b = T.engage();
  b.phase = 'lost';
  Game.state.battle = null;
  eq([T.get(), T.signsOf(c, PLAINS), T.trophies(c)], [null, 3, []], 'lost');

  // five levels above the legend there is no gold, but there is the trophy
  m = hunter(30); c = m[0]; t = m[1];
  waitFor({ kind: 'fight', fight: 'legend', monsterId: legend.monsterId });
  rng(0.99);
  b = T.engage();
  win();
  assert(b.rewards.cutoff && c.wilds.beasts[PLAINS], 'also far above it');
  Bt.endBattle();

  // its drops have the chance of a beast
  function dropped(id) {
    hero(beast.level, PLAINS);
    rng(0.99);
    var battle = Bt.start(id, { trip: { kind: 'legend', danger: 0, reward: 0 } });
    battle.monster.hp = 1;
    rng(beast.drops[0].chance * 2);
    Bt.attack();
    return battle.rewards.loot;
  }
  eq([dropped(legend.monsterId), dropped('plains_cutpurse_vole')], [beast.drops[0].itemId, beast.drops[1].itemId], 'three times the listed chance');
  Game.state.battle = null;
})();

(function places() {
  var m = fresh(1, PLAINS), c = m[0], t = m[1];
  c.gold = 0; c.platinum = 0;
  eq(at(t, 11, [0.99]), null, 'not overdue before turn 12');
  var gold = Math.round(T.fightGold(area(PLAINS)) * 2);
  var w = at(t, 12, [0.99]);
  var list = Game.Data.places[PLAINS];
  eq([w.kind, w.title, w.text, t.placeMet, goldOf(c), t.gold], ['place', list[2].name, list[2].text, true, gold, gold], 'a place by turn 12, from level 1');
  eq(T.placesOf(c, PLAINS).map(function (p) { return p.found; }), [false, false, true], 'found when it appears');
  eq(JSON.parse(store.herorpg_save).state.character.wilds.places[PLAINS], [2], 'and saved');
  assert(T.stop().ok, 'a choice does not hold the hero');

  t = start(); t.placeMet = false;
  w = at(t, 12, [0]);
  eq(w.title, list[0].name, 'another one next time');
  assert(!T.answer('follow').ok && T.answer('leave').ok && t.phase === 'walk', 'walk on');
  eq([at(t, 40, [0.99]), T.knownGround(c, PLAINS), t.bonus], [null, false, 0], 'one a trip');

  t = start(); t.placeMet = false;
  c.inventory = [];
  draws = 0;
  w = at(t, 12, [0.99, 0.99]);
  eq([w.title, T.knownGround(c, PLAINS), t.bonus, c.inventory.length > 0], [list[1].name, true, 0.06, true], 'the third gives a find and known ground');
  assert(/You know this ground now/.test(w.found), 'and says so');
  t.turns = 40;
  eq(Math.round(T.reward(t) * 100), 46, 'above the cap');
  T.answer('leave');
  eq(t.danger < 0.31, true, 'no danger of its own');

  t = start(); t.placeMet = false;
  eq([t.bonus, T.startBonus(c, PLAINS), T.startBonus(c, 'gares_riverbanks')], [0.06, 0.06, 0], 'known ground counts in its own area');
  eq(at(t, 40, [0.99]), null, 'nothing left to find');
  // and no draw for it: the same turn makes as many draws as a trip that has had its place
  function cost(met) {
    t = start(); t.placeMet = false; t.placeMet = met; t.sinceEvent = 9; t.merchantMet = true;
    draws = 0;
    turn([0.99]);
    return draws;
  }
  eq(cost(false), cost(true), 'no rng() for what is used up');
})();

(function knownRumours() {
  function visit(areaId, pick, before) {
    var c = hero(LAIR.id === areaId ? LAIR.lair.minLevel : 30, areaId);
    c.gold = 0; c.platinum = 0;
    if (before) before(c);
    var t = start();
    t.track = { monsterId: T.beastId(area(areaId)), signs: 1 };
    t.sinceEvent = 9;
    turn([0.99, 0, 0, 0, 0.99, 0, pick]);
    c.platinum = 100000;
    return [c, t, t.waiting && t.waiting.wares && t.waiting.wares[2]];
  }
  var m = visit(PLAINS, 0), c = m[0], t = m[1];
  eq(m[2].about, 'legend', 'a rumour of the legend');
  T.answer('buy:2');
  eq([T.signsOf(c, PLAINS), t.waiting.note.indexOf('Sign 1 of 3') !== -1], [1, true], 'one more sign, also when the trip had one');

  m = visit(PLAINS, 0.99); c = m[0]; t = m[1];
  eq(m[2].about, 'place', 'or of a place');
  T.answer('buy:2');
  eq(T.placesOf(c, PLAINS).filter(function (p) { return p.found; }).length, 0, 'not yet');
  rng(0);
  T.answer('leave');
  eq([t.waiting.kind, T.placesOf(c, PLAINS)[0].found], ['place', true], 'found right after the goodbye, also when the trip had one');

  m = visit(LAIR.id, 0); eq(m[2].about, 'lair', 'a Lair');
  m = visit(LAIR.id, 0.99); eq(m[2].about, 'place', 'or a place where there is a Lair');
  m = visit(PLAINS, 0, function (h) { h.wilds.signs[PLAINS] = 3; h.wilds.places[PLAINS] = [0, 1, 2]; });
  assert(!m[2].rumour, 'nothing hidden: no rumour');
})();

(function knownOften() {
  var c = hero(30, PLAINS);
  var found = 0;
  for (var trip = 0; trip < 60; trip++) {
    var t = start();
    t.legendMet = t.placeMet = false;
    seeded(trip + 1);
    for (var i = 0; i < 15; i++) {
      T.advance(TURN);
      if (!t.waiting) continue;
      if (t.waiting.kind === 'place') found++;
      t.phase = 'walk'; t.waiting = null;
    }
  }
  eq([found, T.signsOf(c, PLAINS)], [3, 3], 'every place once, and three signs, in a few trips');
})();

// ---------------- Save ----------------

(function save() {
  var c = hero(40);
  eq([c.skills.Tracking, c.skills['Herb Lore'], c.lairs], [{ level: 0, xp: 0 }, { level: 0, xp: 0 }, {}], 'create() has the fields');
  function old(change) {
    var o = JSON.parse(JSON.stringify(c));
    delete o.skills.Tracking; delete o.skills['Herb Lore']; delete o.lairs; delete o.weather;
    o.weatherTurn = 21;
    if (change) change(o);
    store = { herorpg_save: JSON.stringify({ version: 18, state: { character: o } }) };
    return Game.Save.load().character;
  }
  var loaded = old();
  eq([loaded.skills.Tracking, loaded.lairs, loaded.weather, 'weatherTurn' in loaded],
    [{ level: 0, xp: 0 }, {}, { period: 2, left: 3 }, false], 'v18 gains them, with the same weather');
  eq(Object.keys(loaded).sort(), Object.keys(c).sort(), 'and nothing else');
  var none = { signs: {}, beasts: {}, places: {} };
  eq(old(function (o) { delete o.wilds; }).wilds, none, 'v18 gains wilds too');
  function v19(wilds) {
    var o = JSON.parse(JSON.stringify(c));
    if (wilds === undefined) delete o.wilds; else o.wilds = wilds;
    store = { herorpg_save: JSON.stringify({ version: 19, state: { character: o } }) };
    return Game.Save.load().character;
  }
  var was = v19(undefined);
  eq(was.wilds, none, 'v19 -> v20 adds wilds empty');
  var rest = JSON.parse(JSON.stringify(c));
  delete rest.wilds; delete was.wilds;
  eq(was, rest, 'and changes nothing else');
  eq(v19('nonsense').wilds, none, 'a malformed one is emptied');
  eq(v19({ signs: { a: 2, b: 9, c: -1, d: 'x' }, beasts: { a: true, b: 'yes' }, places: { a: [0, 0, 2, 7, 'x'], b: 3 } }).wilds,
    { signs: { a: 2, b: 3 }, beasts: { a: true }, places: { a: [0, 2] } }, 'only what is well formed stays');
  eq(old(function (o) { o.quests.the_custodian = { status: 'completed', progress: {} }; }).level, 40, 'loads with quests');
  var knows = 0;
  Game.Data.areas.forEach(function (a) {
    if (!a.lair) return;
    var quest = Game.Data.quests.filter(function (q) {
      return q.steps.some(function (s) { return s.kind === 'kill' && s.monsterId === a.lair.monsterId; });
    })[0];
    if (!quest) return;
    var m = old(function (o) { o.quests[quest.id] = { status: 'completed', progress: {} }; });
    if (m.lairs[a.id] === 3) knows++;
  });
  assert(knows > 0, 'a beaten boss is known: ' + knows);
  var v1 = { race: 'Human', name: 'Old', gender: 'Male', level: 3, hitPoints: 20, hitPointsMax: 30, skills: { Swords: { level: 2, xp: 0 } } };
  store = { herorpg_save: JSON.stringify({ version: 1, state: { character: v1 } }) };
  var chain = Game.Save.load();
  eq(chain && [chain.character.lairs, chain.character.skills.Tracking, chain.character.weather], [{}, { level: 0, xp: 0 }, { period: 0, left: 8 }], 'full v1 -> v21 chain');
  chain.character.lairs = { estari_ruins: 2 };
  chain.character.wilds = { signs: { plains_of_averast: 2 }, beasts: { gares_riverbanks: true }, places: { estari_ruins: [1] } };
  var kept = chain.character.wilds;
  Game.Save.save(chain);
  eq(Game.Save.load().character.wilds, kept, 'wilds round trip');
  eq([JSON.parse(store.herorpg_save).version, Game.Save.load().character.lairs], [22, { estari_ruins: 2 }], 'round trip');
})();

console.log(passes + ' passed, ' + failures + ' failed');
process.exit(failures ? 1 : 0);
