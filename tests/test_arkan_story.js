// The Arkan storyline (docs/SPEC-ARKAN-STORYLINE.md): array prerequisites, race-only chains, per-race text,
// choose-one item rewards, the story chapter and the keystone drop gate. Randomness stubbed via Game.Battle._rng.

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var util = require('util');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');

var document = new FakeDom.FakeDocument();
var rawCreate = document.createElement;
document.createElement = function (tag) { var n = rawCreate.call(document, tag); n.style = {}; return n; };
['maincontent', 'navlist', 'statusbars', 'savepanel'].forEach(function (id) {
  document.registerId(id, document.createElement('div'));
});
document.body = document.createElement('body');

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

['balance.js', 'data/items.js', 'data/monsters.js', 'data/techs.js', 'data/areas.js', 'data/shrine.js',
  'data/recipes.js', 'data/quests.js', 'data/roadquests.js', 'data/story.js', 'data/classes.js', 'data/statinfo.js',
  'core/character.js', 'core/inventory.js', 'core/battle.js', 'core/world.js', 'core/trip.js', 'core/quests.js', 'core/save.js',
  'core/classes.js', 'ui/icons.js'].concat(require('./screen_files.js'), ['ui/dragdrop.js', 'ui/infobox.js', 'debug.js'
]).forEach(function (rel) {
  vm.runInThisContext(fs.readFileSync(path.join(repoRoot, 'js', rel), 'utf8'), { filename: rel });
});

var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
Game.refreshCurrentScreen = function () {};
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};

var failures = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { console.log('PASS: ' + msg); }
}

var CHAIN = ['arkan_borrowed_stone', 'arkan_names_struck_out', 'arkan_societys_debt', 'arkan_what_the_archivist_kept',
  'arkan_facing_inward', 'arkan_binding_songs', 'arkan_first_circle', 'arkan_well_below', 'arkan_ringkeeper',
  'arkan_long_road_home'];

function makeCharacter(race, level) {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = 0; });
  skillPoints.Swords = 3;
  skillPoints['Light Armor'] = 2;
  var c = Game.Character.create({ race: race, name: 'StoryTester', gender: 'Male', skillPoints: skillPoints });
  c.level = level || 60;
  c.strength = 500; // carry capacity
  c.quests = {};
  Game.state.character = c;
  Game.state.battle = null;
  return c;
}

function complete(c, id) {
  Game.Quests.prerequisitesOf(Game.Quests.getQuest(id)).forEach(function (p) { complete(c, p); });
  c.quests[id] = { status: 'completed', progress: { kills: {}, touched: {}, visited: {} } };
}

function activate(c, id) {
  c.quests[id] = { status: 'active', progress: { kills: {}, touched: {}, visited: {} } };
}

function offered(areaId) {
  return Game.Quests.availableAt(areaId).map(function (r) { return r.quest.id; });
}

function copies(c, itemId) { return Game.Quests.inventoryCount(c, itemId); }

// ---------------- Array prerequisites ----------------
console.log('\n=== prerequisites ===');
assert(util.isDeepStrictEqual(Game.Quests.prerequisitesOf({}), []), 'no requiresQuest gives an empty list');
assert(util.isDeepStrictEqual(Game.Quests.prerequisitesOf({ requiresQuest: 'a' }), ['a']), 'a single id gives a one-item list');
assert(util.isDeepStrictEqual(Game.Quests.prerequisitesOf({ requiresQuest: ['a', 'b'] }), ['a', 'b']), 'an array is kept');

[['arkan_first_circle', 'arkan_binding_songs', 'the_warlords_end'],
  ['arkan_long_road_home', 'arkan_ringkeeper', 'the_chieftains_reckoning']].forEach(function (spec) {
  var id = spec[0];
  var giver = Game.Quests.getQuest(id).giver.areaId;
  [[spec[1], spec[2]], [spec[2], spec[1]]].forEach(function (order) {
    var c = makeCharacter('Arkan');
    c.currentLocation = giver;
    complete(c, order[0]);
    assert(offered(giver).indexOf(id) === -1, id + ' hidden with only ' + order[0] + ' done');
    var res = Game.Quests.accept(id);
    assert(res.ok === false && !c.quests[id], id + ' refused with only ' + order[0] + ' done: ' + res.message);
    complete(c, order[1]);
    assert(offered(giver).indexOf(id) !== -1, id + ' offered once both are done');
    assert(Game.Quests.accept(id).ok === true, id + ' accepted once both are done');
  });
});

// followUps: only when all prerequisites are completed.
(function () {
  [false, true].forEach(function (otherDone) {
    var c = makeCharacter('Arkan');
    if (otherDone) complete(c, 'the_warlords_end');
    complete(c, 'arkan_facing_inward');
    activate(c, 'arkan_binding_songs');
    c.currentLocation = 'kuraan_reclamation_camp';
    Game._debug.completeQuestStep('arkan_binding_songs');
    var res = Game.Quests.turnIn('arkan_binding_songs');
    assert(res.ok && (res.followUps.indexOf('arkan_first_circle') !== -1) === otherDone,
      'followUps ' + (otherDone ? 'reports' : 'omits') + ' arkan_first_circle when the_warlords_end is ' + (otherDone ? '' : 'not ') + 'done');
  });
})();

// ---------------- An Arkan plays the whole chain ----------------
console.log('\n=== the Arkan chain ===');
function winBattle(monsterId) {
  var c = Game.state.character;
  c.hitPointsMax = 100000; // the monster may strike first; these fights only record kills
  c.hitPoints = c.hitPointsMax;
  c.energy = c.energyMax;
  Game.Battle._rng = function () { return 0.99; };
  var battle = Game.Battle.start(monsterId);
  battle.monster.hp = 1;
  Game.Battle.attack();
  if (battle.phase !== 'won') throw new Error('battle vs ' + monsterId + ' not won, phase=' + battle.phase);
  Game.Battle.endBattle();
}

(function () {
  var c = makeCharacter('Arkan');
  complete(c, 'arkan_beastmaster_watch');
  complete(c, 'the_warlords_end');
  complete(c, 'the_chieftains_reckoning');
  CHAIN.forEach(function (id, i) {
    var quest = Game.Quests.getQuest(id);
    c.currentLocation = quest.giver.areaId;
    var acc = Game.Quests.accept(id);
    assert(acc.ok, id + ' accepted: ' + acc.message);
    quest.steps.forEach(function (step) {
      var n;
      if (step.kind === 'kill') for (n = 0; n < step.count; n++) winBattle(step.monsterId);
      if (step.kind === 'visit') { c.currentLocation = step.areaId; Game.Quests.recordVisit(step.areaId); }
      if (step.kind === 'collect') {
        while (copies(c, step.itemId) < step.count) Game.Inventory.addItem(c, step.itemId);
      }
    });
    c.currentLocation = quest.giver.areaId;
    assert(Game.Quests.canTurnIn(id), id + ' can be turned in');
    var choice = quest.rewards.itemChoice && quest.rewards.itemChoice[0];
    var res = Game.Quests.turnIn(id, choice);
    assert(res.ok, id + ' turned in: ' + res.message);
    var next = CHAIN[i + 1];
    if (next && Game.Quests.getQuest(next).giver.areaId === quest.giver.areaId) {
      assert(res.followUps.indexOf(next) !== -1, id + ' reports the follow-up ' + next);
    }
  });
  assert(copies(c, 'quest_kuraan_oath') === 0 && copies(c, 'quest_circle_keystone') === 0, 'quest items are consumed');
})();

// ---------------- Race separation ----------------
console.log('\n=== race separation ===');
function everythingOffered(c) {
  var seen = {};
  Game.Data.areas.forEach(function (a) {
    c.currentLocation = a.id;
    offered(a.id).forEach(function (id) { seen[id] = true; });
  });
  return seen;
}
(function () {
  var c = makeCharacter('Human');
  // Everything except the Arkan chain itself is done, plus each Arkan link's predecessor in turn.
  complete(c, 'the_warlords_end');
  complete(c, 'the_chieftains_reckoning');
  CHAIN.forEach(function (id) {
    var c2 = makeCharacter('Human');
    Game.Quests.prerequisitesOf(Game.Quests.getQuest(id)).forEach(function (p) { complete(c2, p); });
    assert(!everythingOffered(c2)[id], 'a Human is never offered ' + id);
    c2.currentLocation = Game.Quests.getQuest(id).giver.areaId;
    var res = Game.Quests.accept(id);
    assert(res.ok === false && !c2.quests[id], 'a Human cannot accept ' + id + ': ' + res.message);
  });
  var a = makeCharacter('Arkan');
  complete(a, 'the_warlords_end');
  assert(!everythingOffered(a).what_the_wood_was_hiding, 'an Arkan is never offered what_the_wood_was_hiding');
  a.currentLocation = 'kuraan_reclamation_camp';
  assert(Game.Quests.accept('what_the_wood_was_hiding').ok === false, 'an Arkan cannot accept what_the_wood_was_hiding');
  var h = makeCharacter('Human');
  complete(h, 'the_warlords_end');
  assert(everythingOffered(h).what_the_wood_was_hiding, 'a Human is offered what_the_wood_was_hiding');

  // followUps skips another race's chain.
  var h2 = makeCharacter('Human');
  complete(h2, 'the_warlords_end');
  complete(h2, 'arkan_facing_inward');
  activate(h2, 'arkan_binding_songs');
  h2.currentLocation = 'kuraan_reclamation_camp';
  Game._debug.completeQuestStep('arkan_binding_songs');
  var res = Game.Quests.turnIn('arkan_binding_songs');
  assert(res.ok && res.followUps.indexOf('arkan_first_circle') === -1, 'followUps never names another race\'s chain');
})();

// ---------------- Fairness ----------------
console.log('\n=== rewards ===');
assert(util.isDeepStrictEqual(Game.Quests.getQuest('arkan_ringkeeper').rewards, Game.Quests.getQuest('what_the_wood_was_hiding').rewards),
  'both Ringkeeper quests pay the same');
CHAIN.filter(function (id) { return id !== 'arkan_ringkeeper'; }).forEach(function (id) {
  var r = Game.Quests.getQuest(id).rewards;
  var gear = (r.items || []).concat(r.itemChoice || []).filter(function (itemId) {
    var slot = Game.Inventory.getItem(itemId).slot;
    return slot && slot !== 'none';
  });
  assert(!r.trainingPoints && !gear.length, id + ' gives no Training Points and no gear');
});

// ---------------- Item choice ----------------
console.log('\n=== item choice ===');
var QUEST = 'what_the_wood_was_hiding';
var choices = Game.Quests.getQuest(QUEST).rewards.itemChoice;
function readyHero() {
  var c = makeCharacter('Human');
  complete(c, 'the_warlords_end');
  activate(c, QUEST);
  c.quests[QUEST].progress.kills.first_circle_ringkeeper = 1;
  c.currentLocation = 'kuraan_reclamation_camp';
  return c;
}
(function () {
  [undefined, 'shield_ringkeepers_oath'].forEach(function (bad) {
    var c = readyHero();
    var before = JSON.stringify(c);
    var res = Game.Quests.turnIn(QUEST, bad);
    assert(res.ok === false && res.message.indexOf(Game.Inventory.getItem(choices[0]).name) !== -1 && res.message.indexOf(choices[0]) === -1,
      'choice ' + bad + ' refused, naming the items: ' + res.message);
    assert(JSON.stringify(c) === before, 'a refused turn-in changes nothing');
  });
  var full = readyHero();
  while (Game.Inventory.currentWeight(full) + Game.Inventory.getItem(choices[0]).weight <= Game.Inventory.carryCapacity(full)) {
    Game.Inventory.addItem(full, 'quest_circle_keystone');
  }
  var snapshot = JSON.stringify(full);
  var heavy = Game.Quests.turnIn(QUEST, choices[0]);
  assert(heavy.ok === false && /too much weight/.test(heavy.message), 'an overfull pack blocks the turn-in: ' + heavy.message);
  assert(JSON.stringify(full) === snapshot, 'nothing consumed or granted when too heavy');

  var c = readyHero();
  var res = Game.Quests.turnIn(QUEST, choices[2]);
  assert(res.ok && res.message.indexOf(Game.Inventory.getItem(choices[2]).name) !== -1, 'a right choice turns in: ' + res.message);
  assert(copies(c, choices[2]) === 1, 'exactly one of the chosen item is granted');
  assert(choices.filter(function (id) { return id !== choices[2]; }).every(function (id) { return copies(c, id) === 0; }), 'none of the others is granted');
})();

// The Journal: one block per item, a Take button that turns the quest in without a confirm.
(function () {
  var c = readyHero();
  var confirmed = 0;
  global.window.confirm = function () { confirmed++; return true; };
  Game.Screens.navigate('journal');
  var main = document.getElementById('maincontent');
  assert(main.textContent.indexOf('Choose your reward:') !== -1, 'the Journal asks for a choice');
  var takes = main.queryAllByTag('button').filter(function (b) { return /^Take /.test(b.textContent); });
  assert(takes.length === choices.length, 'one Take button per item, got ' + takes.length);
  assert(takes.every(function (b) { return b.getAttribute('data-tip') === 'turn-in'; }), 'Take buttons carry data-tip turn-in');
  var name = Game.Inventory.getItem(choices[1]).name;
  takes.filter(function (b) { return b.textContent === 'Take ' + name; })[0].click();
  assert(c.quests[QUEST].status === 'completed' && copies(c, choices[1]) === 1, 'Take grants that item');
  assert(confirmed === 0, 'no confirm dialog');
  global.window.confirm = global.confirm;
})();

// ---------------- Per-race text ----------------
console.log('\n=== per-race text ===');
['reclaim_the_fringe', 'the_warlords_end'].forEach(function (id) {
  var q = Game.Quests.getQuest(id);
  ['intro', 'completionText'].forEach(function (field) {
    assert(Game.Quests.textFor(q, { race: 'Human' }, field) === q[field], id + ' ' + field + ': Human gets the default');
    assert(Game.Quests.textFor(q, { race: 'Arkan' }, field) === q.byRace.Arkan[field] && q.byRace.Arkan[field] !== q[field],
      id + ' ' + field + ': Arkan gets the override');
  });
});
assert(Game.Quests.textFor(Game.Quests.getQuest('arkan_borrowed_stone'), { race: 'Arkan' }, 'intro') ===
  Game.Quests.getQuest('arkan_borrowed_stone').intro, 'a quest without byRace gives its own text');
(function () {
  var c = makeCharacter('Arkan');
  complete(c, 'reclaim_the_fringe');
  Game.Screens.navigate('journal');
  var main = document.getElementById('maincontent');
  main.queryAllByClass('infobox-tab').filter(function (t) { return t.textContent === 'Completed'; })[0].click();
  var q = Game.Quests.getQuest('reclaim_the_fringe');
  assert(main.textContent.indexOf(q.byRace.Arkan.completionText) !== -1 && main.textContent.indexOf(q.completionText) === -1,
    'the Completed tab shows the Arkan text');
})();

// ---------------- Story chapter ----------------
console.log('\n=== story chapter ===');
(function () {
  var c = makeCharacter('Arkan');
  var main = function () { return document.getElementById('maincontent'); };
  function tab(label) {
    Game.Screens.navigate('journal');
    main().queryAllByClass('infobox-tab').filter(function (t) { return t.textContent === label; })[0].click();
  }
  function readButtons() {
    return main().queryAllByTag('button').filter(function (b) { return b.textContent === 'Read'; });
  }
  tab('Story');
  assert(main().textContent.indexOf('The Road Home') === -1 && readButtons().length === 6, 'The Road Home is hidden before the quest');
  activate(c, 'arkan_long_road_home');
  tab('Story');
  assert(main().textContent.indexOf('The Road Home') === -1, 'still hidden while the quest is active');
  complete(c, 'arkan_long_road_home');
  tab('Story');
  assert(main().textContent.indexOf('The Road Home') !== -1 && readButtons().length === 7, 'listed once the quest is completed');
  readButtons()[6].click();
  assert(main().textContent.indexOf('The Arkan have always told it') !== -1, 'the chapter opens');
  // The open chapter is remembered between visits; another hero must not see it.
  makeCharacter('Human');
  Game.Screens.navigate('journal');
  assert(main().textContent.indexOf('The Arkan have always told it') === -1, 'a hero without the quest cannot open it');
})();

// ---------------- Keystone drop gate ----------------
console.log('\n=== keystone ===');
(function () {
  var a = makeCharacter('Arkan');
  assert(Game.Quests.materialStillUseful(a, 'quest_circle_keystone'), 'keystone useful before the quest');
  activate(a, 'arkan_well_below');
  assert(Game.Quests.materialStillUseful(a, 'quest_circle_keystone'), 'keystone useful while the quest is active');
  complete(a, 'arkan_well_below');
  assert(!Game.Quests.materialStillUseful(a, 'quest_circle_keystone'), 'keystone stops dropping once the quest is done');
  // A Human can never do the quest; what the rule answers for them is reported, not asserted.
  console.log('INFO: keystone still useful for a Human: ' + Game.Quests.materialStillUseful(makeCharacter('Human'), 'quest_circle_keystone'));
})();

console.log('\n' + (failures ? failures + ' TEST(S) FAILED' : 'ALL TESTS PASSED'));
process.exit(failures ? 1 : 0);
