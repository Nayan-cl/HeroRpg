// Phase 6b exit tests — Endgame World Expansion (content-only phase: new areas, monsters, items,
// techs, recipes, quests using EXISTING systems). Two parts:
//   1) Referential-integrity sweep over ALL game data (not just new content) — every id any data
//      file references by string must resolve to a real entry somewhere else.
//   2) Behavioral checks: new areas gate at their minLevels via Game.World.travelTo; the finale
//      boss eidas_echo is beatable-but-not-trivial for a debug level-40 warrior with lvl-35 gear
//      (50 sim battles, real RNG, win rate between 20% and 90%).
// Also re-runs a condensed pass of the prior 5 suites' PASS/FAIL style so this file is a single
// "did Phase 6b break anything" entry point; the 5 original suites remain the source of truth
// and are run separately (see final report).

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');
var BossFixture = require('./boss_fixture.js'); // shared prepared-warrior boss sim (docs/SPEC-BOSS-COST-RETUNE.md §4)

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

var alerts = [];
global.alert = function (m) { alerts.push(m); };
global.window.alert = global.alert;
global.confirm = function () { return true; };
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
loadScript('data/quests.js');
loadScript('data/roadquests.js');
loadScript('data/curses.js');
loadScript('data/story.js');
loadScript('data/classes.js');
loadScript('data/statinfo.js');
loadScript('core/character.js');
loadScript('core/inventory.js');
loadScript('core/battle.js');
loadScript('core/world.js');
loadScript('core/trip.js');
loadScript('core/quests.js');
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
Game.refreshCurrentScreen = function () {};
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};

var failures = 0;
var passes = 0;
function assert(cond, msg) {
  if (!cond) {
    failures++;
    console.error('FAIL: ' + msg);
  } else {
    passes++;
    console.log('PASS: ' + msg);
  }
}

function setRng(fn) { Game.Battle._rng = fn; }
function fixedRng(v) { return function () { return v; }; }
function realRng() { return Math.random; }
// Sequence rng: consume values in order, then fall back to a default (v1.3.1 fix 3's drop-table test).
function seqRng(values, fallback) {
  var i = 0;
  return function () { return i < values.length ? values[i++] : fallback; };
}

function itemExists(id) { return !!Game.Inventory.getItem(id); }
function monsterExists(id) { return !!Game.Battle.getMonsterDef(id); }
function techExists(id) { return !!Game.Battle.getTech(id); }
function areaExists(id) { return !!Game.World.getArea(id); }
function questExists(id) { return !!Game.Quests.getQuest(id); }

// =====================================================================
// Part 1: referential integrity over ALL game data
// =====================================================================
console.log('\n=== Part 1: referential integrity ===');

// ---- 1a) every monster drop itemId exists ----
(function () {
  var bad = [];
  Game.Data.monsters.forEach(function (m) {
    (m.drops || []).forEach(function (d) {
      if (!itemExists(d.itemId)) bad.push(m.id + ' -> drop ' + d.itemId);
    });
  });
  assert(bad.length === 0, 'every monster drop itemId exists in items.js' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- 1b) every monster tech id resolves in techs.js ----
(function () {
  var bad = [];
  Game.Data.monsters.forEach(function (m) {
    (m.techs || []).forEach(function (tid) {
      if (!techExists(tid)) bad.push(m.id + ' -> tech ' + tid);
    });
  });
  assert(bad.length === 0, 'every monster tech id exists in techs.js' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- 1c) every area monster id (regular + lair) exists ----
(function () {
  var bad = [];
  Game.Data.areas.forEach(function (a) {
    (a.monsters || []).forEach(function (mid) {
      if (!monsterExists(mid)) bad.push(a.id + ' -> monster ' + mid);
    });
    if (a.lair && !monsterExists(a.lair.monsterId)) bad.push(a.id + ' -> lair monster ' + a.lair.monsterId);
  });
  assert(bad.length === 0, 'every area monster/lair id exists in monsters.js' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- 1d) every shop stock itemId exists ----
(function () {
  var bad = [];
  Game.Data.areas.forEach(function (a) {
    (a.facilities || []).forEach(function (f) {
      if (f.type !== 'shop') return;
      (f.stock || []).forEach(function (iid) {
        if (!itemExists(iid)) bad.push(a.id + ' -> shop stock ' + iid);
      });
    });
  });
  assert(bad.length === 0, 'every shop stock itemId exists in items.js' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- 1e) every recipe input/output itemId exists ----
(function () {
  var bad = [];
  Game.Data.recipes.forEach(function (r) {
    r.inputs.forEach(function (iid) {
      if (!itemExists(iid)) bad.push(r.id + ' -> input ' + iid);
    });
    if (!itemExists(r.output)) bad.push(r.id + ' -> output ' + r.output);
  });
  assert(bad.length === 0, 'every recipe input/output itemId exists in items.js' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- 1f) every quest: step monsterId/itemId/areaId, giver areaId, reward itemId, acceptItems ----
(function () {
  var bad = [];
  Game.Data.quests.forEach(function (q) {
    if (!areaExists(q.giver.areaId)) bad.push(q.id + ' -> giver area ' + q.giver.areaId);
    (q.acceptItems || []).forEach(function (iid) {
      if (!itemExists(iid)) bad.push(q.id + ' -> acceptItem ' + iid);
    });
    q.steps.forEach(function (step, i) {
      if (step.kind === 'kill') {
        if (!monsterExists(step.monsterId)) bad.push(q.id + ' step' + i + ' -> monster ' + step.monsterId);
      } else if (step.kind === 'collect') {
        if (!itemExists(step.itemId)) bad.push(q.id + ' step' + i + ' -> item ' + step.itemId);
      } else if (step.kind === 'visit') {
        if (!areaExists(step.areaId)) bad.push(q.id + ' step' + i + ' -> visit area ' + step.areaId);
      } else if (step.kind === 'touch') {
        step.tokens.forEach(function (tok) {
          if (!areaExists(tok.areaId)) bad.push(q.id + ' step' + i + ' -> touch area ' + tok.areaId);
        });
      }
    });
    (q.rewards && q.rewards.items || []).forEach(function (iid) {
      if (!itemExists(iid)) bad.push(q.id + ' -> reward item ' + iid);
    });
    if (q.rewards && q.rewards.classChoice) {
      // v1.1 revision: classChoice is either a fixed array of class ids, or the sentinel string
      // 'advanced' (resolved at runtime via Game.Classes.advancedOptionsFor(c) — js/core/quests.js
      // turnIn()); only fixed arrays are checked against Game.Classes.getClass here. v1.2 Phase 2
      // adds the 'tier3' sentinel (Game.Classes.thirdTierOptionsFor(c), masters_calling).
      if (Array.isArray(q.rewards.classChoice)) {
        q.rewards.classChoice.forEach(function (cid) {
          if (!Game.Classes.getClass(cid)) bad.push(q.id + ' -> classChoice ' + cid);
        });
      } else if (q.rewards.classChoice !== 'advanced' && q.rewards.classChoice !== 'tier3') {
        bad.push(q.id + ' -> unrecognized classChoice sentinel ' + q.rewards.classChoice);
      }
    }
  });
  assert(bad.length === 0, 'every quest monsterId/itemId/areaId/giver/reward/acceptItem resolves' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- 1g) every tech skill name is one of BALANCE.SKILLS (skip null skill: monster/buff techs) ----
(function () {
  var bad = [];
  Game.Data.techs.forEach(function (t) {
    if (t.skill == null) return;
    if (BALANCE.SKILLS.indexOf(t.skill) === -1) bad.push(t.id + ' -> skill ' + t.skill);
  });
  assert(bad.length === 0, 'every tech skill name is one of BALANCE.SKILLS' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- 1h) every class ability techId exists in techs.js (incl. v1.9 `techIds` array form) ----
(function () {
  var bad = [];
  Game.Data.classes.forEach(function (cd) {
    cd.abilities.forEach(function (a) {
      if (a.kind !== 'tech') return;
      if (a.techId && !techExists(a.techId)) bad.push(cd.id + ' -> ability tech ' + a.techId);
      if (Array.isArray(a.techIds)) {
        a.techIds.forEach(function (tid) {
          if (!techExists(tid)) bad.push(cd.id + ' -> ability tech ' + tid);
        });
      }
      if (!a.techId && !Array.isArray(a.techIds)) bad.push(cd.id + ' -> ability ' + a.id + ' has neither techId nor techIds');
    });
  });
  assert(bad.length === 0, 'every class ability techId/techIds resolves in techs.js' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();


// ---- 1i) every class boss_kill obtain.monsterId exists ----
(function () {
  var bad = [];
  Game.Data.classes.forEach(function (cd) {
    if (cd.obtain && cd.obtain.kind === 'boss_kill' && !monsterExists(cd.obtain.monsterId)) {
      bad.push(cd.id + ' -> obtain monster ' + cd.obtain.monsterId);
    }
  });
  assert(bad.length === 0, 'every class boss_kill obtain monsterId exists' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- 1i-2) v1.2 Phase 2: every class relic obtain.itemId exists; every boss_combo_quest
// obtain.questId exists (Vaultbreaker/Heir of the Echo's special unlock routes) ----
(function () {
  var bad = [];
  Game.Data.classes.forEach(function (cd) {
    if (!cd.obtain) return;
    if (cd.obtain.kind === 'relic' && !itemExists(cd.obtain.itemId)) {
      bad.push(cd.id + ' -> relic obtain item ' + cd.obtain.itemId);
    }
    if (cd.obtain.kind === 'boss_combo_quest' && !questExists(cd.obtain.questId)) {
      bad.push(cd.id + ' -> boss_combo_quest obtain quest ' + cd.obtain.questId);
    }
  });
  assert(bad.length === 0, 'every class relic/boss_combo_quest obtain reference resolves' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- 1j) tech chain rank gating is coherent (rank>1 has a rank-1 predecessor in the same chain) ----
(function () {
  var bad = [];
  Game.Data.techs.forEach(function (t) {
    if (t.monsterOnly || t.classOnly) return;
    if (t.rank > 1) {
      var prevId = null;
      Game.Data.techs.forEach(function (t2) {
        if (t2.chain === t.chain && t2.rank === t.rank - 1) prevId = t2.id;
      });
      if (!prevId) bad.push(t.id + ' (chain ' + t.chain + ' rank ' + t.rank + ') has no rank ' + (t.rank - 1) + ' predecessor');
    }
  });
  assert(bad.length === 0, 'every rank>1 tech chain has a predecessor rank in techs.js' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// =====================================================================
// Part 2: Phase 6b specific content sanity
// =====================================================================
console.log('\n=== Part 2: Phase 6b content roster sanity ===');

var newAreaIds = ['saratus', 'northern_foothills', 'isle_of_juneros', 'kastengard_ruins', 'kastengard_deep'];
newAreaIds.forEach(function (id) {
  assert(areaExists(id), 'new area exists: ' + id);
});
assert(Game.World.getArea('saratus').minLevel === 14, 'saratus minLevel 14');
assert(Game.World.getArea('northern_foothills').minLevel === 13, 'northern_foothills minLevel 13');
assert(Game.World.getArea('isle_of_juneros').minLevel === 19, 'isle_of_juneros minLevel 19');
assert(Game.World.getArea('kastengard_ruins').minLevel === 26, 'kastengard_ruins minLevel 26');
assert(Game.World.getArea('kastengard_deep').minLevel === 33, 'kastengard_deep minLevel 33');
assert(!!Game.World.getFacility(Game.World.getArea('saratus'), 'tavern'), 'saratus has a tavern facility');
assert(!Game.World.getFacility(Game.World.getArea('saratus'), 'synthesis'), 'saratus has NO synthesis facility (Eldor-exclusive)');

var newBossIds = ['foothills_matriarch', 'juneros_leviathan', 'kastengard_custodian', 'eidas_echo'];
newBossIds.forEach(function (id) {
  var m = Game.Battle.getMonsterDef(id);
  assert(m && m.boss === true, 'boss monster exists and boss:true: ' + id);
});
assert(Game.Battle.getMonsterDef('eidas_echo').level === 40, 'eidas_echo is level 40');

var newRegularIds = [
  'foothills_frost_ram', 'foothills_barrier_wolf', 'foothills_stoneback_giant',
  'juneros_tidewalker', 'juneros_reefstalker', 'juneros_drowned_settler',
  'kastengard_wardframe', 'kastengard_anima_wraith', 'kastengard_society_remnant',
  'vault_anima_construct', 'vault_runic_horror', 'vault_forsaken_archivist'
];
assert(newRegularIds.length === 12, 'sanity: 12 new regular monster ids listed in this test');
newRegularIds.forEach(function (id) {
  assert(monsterExists(id), 'new regular monster exists: ' + id);
});

// =====================================================================
// Part 2b: Enemy-variety pass — 15 new regulars across existing areas (js/data/areas.js), 4 new
// monster-only techs, and Champion encounters (js/core/battle.js / world.js). Referential
// integrity for these ids is already covered generically by Part 1 above (every area's monster
// list and every monster's drops/techs are swept for ALL monsters, not just pre-existing ones);
// this section adds the id-existence, icon, and formula-shape checks specific to the phase brief.
// =====================================================================
console.log('\n=== Part 2b: enemy-variety-pass content sanity ===');

var newVarietyIds = [
  'plains_windrunner_kestrel', 'plains_cutpurse_vole',
  'estari_clay_husk', 'estari_anima_scavenger',
  'kuraan_prowler', 'kuraan_wind_spirit', 'majiku_beastmaster',
  'gares_bog_adder', 'gares_shellback', 'gares_torrent_naga',
  'foothills_gale_harrier', 'foothills_ridge_hound',
  'juneros_riptide_hunter', 'juneros_coral_warden',
  'kastengard_earthbound_sentinel'
];
assert(newVarietyIds.length === 15, 'sanity: 15 enemy-variety-pass monster ids listed in this test');
newVarietyIds.forEach(function (id) {
  assert(monsterExists(id), 'enemy-variety-pass monster exists: ' + id);
});

var newVarietyAreas = {
  plains_of_averast: ['plains_windrunner_kestrel', 'plains_cutpurse_vole'],
  estari_ruins: ['estari_clay_husk', 'estari_anima_scavenger'],
  kuraan_border_woods: ['kuraan_prowler', 'kuraan_wind_spirit', 'majiku_beastmaster'],
  gares_riverbanks: ['gares_bog_adder', 'gares_shellback', 'gares_torrent_naga'],
  northern_foothills: ['foothills_gale_harrier', 'foothills_ridge_hound'],
  isle_of_juneros: ['juneros_riptide_hunter', 'juneros_coral_warden'],
  kastengard_ruins: ['kastengard_earthbound_sentinel']
};
Object.keys(newVarietyAreas).forEach(function (areaId) {
  var area = Game.World.getArea(areaId);
  newVarietyAreas[areaId].forEach(function (mid) {
    assert(area.monsters.indexOf(mid) !== -1, mid + ' is registered in area ' + areaId + '.monsters');
  });
});

var newVarietyTechIds = ['mon_water_torrent', 'mon_wind_buffet', 'mon_venomous_bite', 'mon_earthen_crush'];
newVarietyTechIds.forEach(function (tid) {
  assert(techExists(tid), 'enemy-variety-pass monster tech exists: ' + tid);
});

// ---- every new monster has an icon (fs-level check; test_icons.js is the authoritative sweep
// over ALL monsters — this just confirms the 15 new ones specifically didn't get missed) ----
(function () {
  var iconsDir = path.join(repoRoot, 'assets', 'icons');
  var missing = newVarietyIds.filter(function (id) { return !fs.existsSync(path.join(iconsDir, id + '.png')); });
  assert(missing.length === 0, 'every enemy-variety-pass monster has an icon' + (missing.length ? (': missing ' + missing.join(', ')) : ''));
})();

// ---- data-shape check: hp/damage/energy/xp match the header formulas within +-15% (bosses
// exempt — DESIGN.md/monsters.js header: hp=20+12*lvl, damage=3+2*lvl, energy=40+10*lvl,
// xp=BALANCE.MONSTER_XP(lvl)) ----
(function () {
  var bad = [];
  function within15(actual, expected, label, id) {
    if (expected === 0) return;
    var pct = Math.abs(actual - expected) / expected;
    if (pct > 0.15) bad.push(id + ' ' + label + ': got ' + actual + ', formula ' + expected + ' (' + (pct * 100).toFixed(1) + '% off)');
  }
  newVarietyIds.forEach(function (id) {
    var m = Game.Battle.getMonsterDef(id);
    if (!m || m.boss) return;
    within15(m.hp, BALANCE.MONSTER_HP_BASE + BALANCE.MONSTER_HP_PER_LEVEL * m.level, 'hp', id);
    within15(m.damage, BALANCE.MONSTER_DAMAGE_BASE + BALANCE.MONSTER_DAMAGE_PER_LEVEL * m.level, 'damage', id);
    within15(m.energy, BALANCE.MONSTER_ENERGY_BASE + BALANCE.MONSTER_ENERGY_PER_LEVEL * m.level, 'energy', id);
    within15(m.xp, BALANCE.MONSTER_XP(m.level), 'xp', id);
  });
  assert(bad.length === 0, 'every enemy-variety-pass monster\'s hp/damage/energy/xp is within +-15% of the header formula' + (bad.length ? (': ' + bad.join('; ')) : ''));
})();

var newQuestIds = [
  'saratus_foothills_intro', 'foothills_matriarch_boss', 'juneros_settlements_1',
  'juneros_leviathan_boss', 'kastengard_investigation', 'echo_of_eidas'
];
newQuestIds.forEach(function (id) {
  assert(Game.Data.quests.some(function (q) { return q.id === id; }), 'new quest exists: ' + id);
});
var finale = Game.Data.quests.filter(function (q) { return q.id === 'echo_of_eidas'; })[0];
assert(finale.levelMin === 36, 'echo_of_eidas levelMin 36');
// v1.7 Phase Q (docs/SPEC-V1.7-CONTENT-UX.md §2) [revised]: re-homed Eldor -> Kastengard Vanguard
// Camp (minLevel 26, below this quest's own levelMin 36) so the mid-arc band owns its own finale
// hub instead of routing back to Eldor; rewards/steps unchanged.
assert(finale.giver.areaId === 'kastengard_vanguard_camp', 'echo_of_eidas given at kastengard_vanguard_camp');
assert(finale.rewards.trainingPoints === 5, 'echo_of_eidas grants 5 Training Points');
assert(finale.rewards.items.indexOf('tent_expedition_pavilion') !== -1, 'echo_of_eidas grants tent_expedition_pavilion');
// v1.6 P3 EI-6 (SPEC-V1.6-REBALANCE.md §3/§6.2, REVIEW-2026-07-16.md EI-6): tent_expedition_pavilion
// is NO LONGER the top-tier tent -- it was re-stated to rung 3/6 of the new full-range camp-heal
// ladder (tentQuality 0.75 -> 0.45); the new top rung is tent_skysilk_sanctuary (levelReq 85,
// tentQuality 0.75). echo_of_eidas (js/data/quests.js, a level-36 finale reward) still grants
// tent_expedition_pavilion unchanged -- the reward ITSELF (same item id, same effect) is
// unaffected; only its "reward the top-tier tent" description was stale, FIXED in v1.6 P4
// (docs/SPEC-V1.6-REBALANCE.md §3, the "stale content flag from P3" item) by correcting the
// reward comment in js/data/quests.js to describe the tent accurately. This assertion checks the
// item's own LOCKED rung value instead of a "genuinely the max" claim that is no longer true by
// design.
var topTent = Game.Inventory.getItem('tent_expedition_pavilion');
assert(topTent.tentQuality === 0.45, 'tent_expedition_pavilion carries its v1.6 P3 EI-6 rung-3/6 value (0.45), got ' + topTent.tentQuality);

// =====================================================================
// Part 2c: Phase 9 unique equipment (js/data/items.js) — monster-only, never sold, never
// synthesized. archived concept: reference/forum/t-756.md namedrops "Unique" items directly
// ("Meh, three uniques?") in the same thread that anchors the camping-robbery mechanic below.
// =====================================================================
console.log('\n=== Part 2c: unique equipment integrity (one source, never shopped/synthesized, has an icon) ===');

var uniqueItems = Game.Data.items.filter(function (it) { return it.tags && it.tags.indexOf('unique') !== -1; });
assert(uniqueItems.length === 61, 'sanity: 61 unique items defined in items.js (5 First Circle choice weapons + shield_ringkeepers_oath, then 12 pre-Level-Arc + Band A\'s light_body_kuraan_ashcloak/rod_ashenbrand_conduit/sword_warlords_broken_oath + Band B\'s light_body_highland_ashmantle/rod_stormwraiths_core/polearm_chieftains_warpike + Band C\'s light_body_frostwalkers_shroud/rod_deeplings_core/hth_deep_dwellers_claw + Band D\'s light_body_estari_anima_shroud/rod_wellspring_heartcore/sword_warden_primes_relic + Band E\'s light_body_anima_scoured_wraps/rod_anima_horrors_core/sword_anima_horrors_edge + Band F\'s light_body_voidmoon_wraps/rod_devourers_core/sword_ascendants_judgment -- THE ARC FINALE\'s capstone drop + the 12 armor-stat uniques of docs/SPEC-ARMOR-STATS.md §2 + the 13 of docs/SPEC-CURSED-QUESTS.md §2, the Circlet included), got ' + uniqueItems.length);

// ---- every unique item is dropped by EXACTLY ONE monster, or is a quest's choice reward and dropped by none
// (docs/SPEC-ARKAN-STORYLINE.md) ----
(function () {
  var bad = [];
  uniqueItems.forEach(function (it) {
    var droppers = Game.Data.monsters.filter(function (m) {
      // a legendary beast shares the table of its area's strongest monster (docs/SPEC-TRIP-EXPANSION.md section 9)
      return !m.legend && (m.drops || []).some(function (d) { return d.itemId === it.id; });
    });
    var chosen = Game.Data.quests.some(function (q) { return ((q.rewards && q.rewards.itemChoice) || []).indexOf(it.id) !== -1; });
    var purified = Game.Data.curses.some(function (d) { return d.pureId === it.id; });
    // the Circlet was in three drop tables before it became a unique (docs/SPEC-CURSED-QUESTS.md section 3)
    var expected = (chosen || purified) ? 0 : (it.id === 'ring_of_the_hollow_king' ? 3 : 1);
    if (droppers.length !== expected) bad.push(it.id + ' dropped by ' + droppers.length + ' monsters (' + droppers.map(function (m) { return m.id; }).join(', ') + ')');
  });
  assert(bad.length === 0, 'every unique item is dropped by exactly one monster (the Circlet: three), or comes from a quest only' + (bad.length ? (': ' + bad.join('; ')) : ''));
})();

// ---- a boss's unique is rolled FIRST, so its listed chance is its real chance
// (docs/SPEC-OPEN-BALANCE-DECISIONS.md, B6); a regular monster's unique is appended LAST (appended
// entries don't disturb existing rates).
(function () {
  var bad = [];
  uniqueItems.forEach(function (it) {
    Game.Data.monsters.forEach(function (m) {
      var idx = (m.drops || []).map(function (d) { return d.itemId; }).indexOf(it.id);
      if (idx === -1) return;
      // only the monster's essence (docs/SPEC-OILS-WEATHER.md section 4) and later-appended cursed items
      // (docs/SPEC-CURSED-QUESTS.md) may follow; the Circlet predates its unique tag
      var essence = 'essence_' + String(Game.Data.ownElement(m)).toLowerCase();
      var after = m.drops.slice(idx + 1).map(function (d) { return d.itemId; }).filter(function (id) {
        return id !== essence && !Game.Data.curses.some(function (d) { return d.itemId === id; });
      });
      if (m.boss ? idx !== 0 : it.id !== 'ring_of_the_hollow_king' && after.length) bad.push(it.id + ' is not the ' + (m.boss ? 'FIRST' : 'LAST') + ' drop entry on ' + m.id);
    });
  });
  assert(bad.length === 0, 'every unique item is the first drop entry on a boss and the last on a regular monster' + (bad.length ? (': ' + bad.join('; ')) : ''));
})();

// ---- zero unique items appear in any shop stock ----
(function () {
  var bad = [];
  Game.Data.areas.forEach(function (a) {
    (a.facilities || []).forEach(function (f) {
      if (f.type !== 'shop') return;
      (f.stock || []).forEach(function (iid) {
        if (uniqueItems.some(function (it) { return it.id === iid; })) bad.push(a.id + ' shop stocks unique ' + iid);
      });
    });
  });
  assert(bad.length === 0, 'zero unique items appear in any shop stock' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- zero unique items appear as a recipe input or output ----
(function () {
  var bad = [];
  Game.Data.recipes.forEach(function (r) {
    r.inputs.forEach(function (iid) {
      if (uniqueItems.some(function (it) { return it.id === iid; })) bad.push(r.id + ' input uses unique ' + iid);
    });
    if (uniqueItems.some(function (it) { return it.id === r.output; })) bad.push(r.id + ' output is a unique ' + r.output);
  });
  assert(bad.length === 0, 'zero unique items appear in any synthesis recipe' + (bad.length ? (': ' + bad.join(', ')) : ''));
})();

// ---- every unique item has an icon (fs-level; test_icons.js is the authoritative sweep over ALL
// items — this just confirms the 12 new ones specifically weren't missed) ----
(function () {
  var iconsDir = path.join(repoRoot, 'assets', 'icons');
  var missing = uniqueItems.filter(function (it) { return !fs.existsSync(path.join(iconsDir, it.id + '.png')); });
  assert(missing.length === 0, 'every unique item has an icon' + (missing.length ? (': missing ' + missing.map(function (it) { return it.id; }).join(', ')) : ''));
})();

// ---- boss-signature spread: exactly one unique per named boss band (10/18/25/32-40) ----
(function () {
  var bossHolders = {
    estari_ruin_warden: 'rod_wardens_anima_core',
    foothills_matriarch: 'hth_matriarchs_fang_wraps',
    juneros_leviathan: 'heavy_body_leviathanhide_bulwark',
    eidas_echo: 'sword_skyspire_ember_blade'
  };
  Object.keys(bossHolders).forEach(function (monsterId) {
    var m = Game.Battle.getMonsterDef(monsterId);
    assert(m && m.boss === true, 'boss-signature holder is a real boss: ' + monsterId);
    var has = (m.drops || []).some(function (d) { return d.itemId === bossHolders[monsterId]; });
    assert(has, monsterId + ' drops its signature unique ' + bossHolders[monsterId]);
  });
})();

// ---- a unique is cursed only if a quest can purify it (docs/SPEC-CURSED-QUESTS.md) ----
(function () {
  var cursedIds = uniqueItems.filter(function (it) { return it.tags.indexOf('cursed') !== -1; }).map(function (it) { return it.id; }).sort();
  var questIds = Game.Data.curses.map(function (d) { return d.itemId; }).sort();
  assert(JSON.stringify(cursedIds) === JSON.stringify(questIds), 'the cursed uniques are exactly those with a quest: ' + cursedIds.join(', '));
})();

// =====================================================================
// Part 3: new areas gate at their minLevels via Game.World.travelTo
// =====================================================================
console.log('\n=== Part 3: new-area level gating via Game.World.travelTo ===');

function makeCharacter(opts) {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = 0; });
  skillPoints['Swords'] = 3;
  skillPoints['Light Armor'] = 2;
  var c = Game.Character.create({
    race: 'Human',
    name: (opts && opts.name) || 'ContentTester',
    gender: 'Male',
    skillPoints: skillPoints
  });
  Game.state.character = c;
  Game.state.battle = null;
  return c;
}

function setLevel(c, n) {
  c.level = n;
  c.xp = BALANCE.XP_TO_LEVEL(n);
  Game.Character.recalcDerived(c);
  c.hitPoints = c.hitPointsMax;
  c.energy = c.energyMax;
}

[
  { id: 'saratus', minLevel: 14 },
  { id: 'northern_foothills', minLevel: 13 },
  { id: 'isle_of_juneros', minLevel: 19 },
  { id: 'kastengard_ruins', minLevel: 26 },
  { id: 'kastengard_deep', minLevel: 33 }
].forEach(function (spec) {
  var c = makeCharacter();
  setLevel(c, spec.minLevel - 1);
  var blocked = Game.World.travelTo(spec.id);
  assert(blocked.ok === false, spec.id + ' rejects travel one level below its gate (Lv ' + (spec.minLevel - 1) + ')');
  assert(c.currentLocation !== spec.id, spec.id + ' currentLocation unchanged after rejected travel');

  setLevel(c, spec.minLevel);
  var allowed = Game.World.travelTo(spec.id);
  assert(allowed.ok === true, spec.id + ' allows travel exactly at its gate (Lv ' + spec.minLevel + ')');
  assert(c.currentLocation === spec.id, spec.id + ' currentLocation updated after accepted travel');
});

// =====================================================================
// Part 4: eidas_echo beats-check — a PREPARED level-40 warrior (tests/boss_fixture.js), 50 sim battles,
// real RNG. Boss contract: docs/SPEC-BOSS-COST-BAND.md §2 as amended by docs/SPEC-BOSS-COST-RETUNE.md.
// =====================================================================
console.log('\n=== Part 4: eidas_echo simulated beats-check (50 battles, real RNG, prepared warrior) ===');

var echoSim = BossFixture.simulate(Game, 'eidas_echo', 40, 50);
console.log(BossFixture.describe('eidas_echo', echoSim));
assert(echoSim.winRate >= 0.85, 'eidas_echo is reliably beatable by a prepared level-40 warrior (win rate ' + (echoSim.winRate * 100).toFixed(1) + '%, want >= 85%)');
assert(echoSim.avgHpSpent >= 0.35 || echoSim.avgConsumed >= 3, 'eidas_echo extracts a real cost on wins (avg HP spent ' + (echoSim.avgHpSpent * 100).toFixed(0) + '%, want >= 35%, or >= 3 consumables; spent ' + echoSim.avgConsumed.toFixed(1) + ')');
assert(echoSim.avgConsumed <= 0.5 * echoSim.stock, 'eidas_echo is not ruinous: at most half the stock per win (avg ' + echoSim.avgConsumed.toFixed(1) + ' of ' + echoSim.stock + ')');

// =====================================================================
// Part 5 (v1.3.1 fix 3): eidas_echo's reordered drop table (js/data/monsters.js). Before the fix,
// the guaranteed lore_eidas_final_journal (chance 1) sat AHEAD of quest_eidas_echo_seal (0.7) and
// sword_skyspire_ember_blade (0.05) — first-hit-wins made both of those permanently unreachable
// (the Heir of the Echo Legendary's only obtain route, and the roster's capstone unique). Now the
// journal sits last, as the true fallback, and the sword first (docs/SPEC-OPEN-BALANCE-DECISIONS.md, B6). Stubbed-RNG, deterministic sequence through the single
// Game.Battle._rng() stub — proves each of the two previously-shadowed drops CAN fire.
// =====================================================================
console.log('\n=== Part 5: eidas_echo drop-table reorder — seal and sword can each drop (v1.3.1 fix 3) ===');

function makeDropTestCharacter() {
  var c = makeCharacter({ name: 'EidasDropTester' });
  c.dexterity = 999; // guarantees playerFirst (avoids the level-40 boss's rng-consuming opening strike)
  Game.Character.recalcDerived(c);
  c.hitPoints = c.hitPointsMax;
  c.energy = c.energyMax;
  return c;
}

// (a) quest_eidas_echo_seal (0.7) can drop: the unique and 3 gear entries (0.1 each) miss, then the seal hits.
var cSeal = makeDropTestCharacter();
setRng(fixedRng(0.99));
var battleSeal = Game.Battle.start('eidas_echo');
assert(battleSeal.playerFirst === true, 'sanity: boosted Dexterity gives the player first strike (keeps the scripted rng sequence below deterministic)');
battleSeal.monster.hp = 1;
setRng(seqRng([
  0.99, 0.99, 0.99, 0.5, // attack(): no double-attack, no monster dodge, no glancing, variance roll
  0.0,                   // onWin: gold roll
  0.0,                   // onWin: shard roll
  0.99,                  // drop loop: sword_skyspire_ember_blade (chance 0.05) misses
  0.99, 0.99, 0.99,      // drop loop: the 3 gear entries (chance 0.1 each) miss
  0.0                    // drop loop: quest_eidas_echo_seal (chance 0.7) hits
], 0.99));
Game.Battle.attack();
assert(battleSeal.phase === 'won', 'eidas_echo killed (seal test)');
assert(battleSeal.pendingLoot === 'quest_eidas_echo_seal', 'v1.3.1 fix 3: quest_eidas_echo_seal can drop, got pendingLoot=' + battleSeal.pendingLoot);
Game.Battle.endBattle();

// (b) sword_skyspire_ember_blade (0.05) can drop: it is rolled first, before the gear and the seal.
var cSword = makeDropTestCharacter();
setRng(fixedRng(0.99));
var battleSword = Game.Battle.start('eidas_echo');
battleSword.monster.hp = 1;
setRng(seqRng([
  0.99, 0.99, 0.99, 0.5,
  0.0,                   // gold roll
  0.0,                   // shard roll
  0.0                    // sword_skyspire_ember_blade (chance 0.05) hits
], 0.99));
Game.Battle.attack();
assert(battleSword.phase === 'won', 'eidas_echo killed (sword test)');
assert(battleSword.pendingLoot === 'sword_skyspire_ember_blade', 'v1.3.1 fix 3: sword_skyspire_ember_blade can drop, got pendingLoot=' + battleSword.pendingLoot);
Game.Battle.endBattle();

// =====================================================================
// SPEC-CONTRACT-FIXES-V19-QUEUE §2: Scout's Dirk + Watchman's Spear (level-5 knife / polearm)
// =====================================================================
console.log("\n=== Contract fixes §2: Scout's Dirk and Watchman's Spear ===");
(function () {
  var dirk = Game.Inventory.getItem('knife_scouts_dirk');
  var spear = Game.Inventory.getItem('polearm_watchmans_spear');
  assert(!!dirk && dirk.skill === 'Knives' && dirk.levelReq === 5 && dirk.damage === 13 && dirk.bonuses.critChance === 0.02,
    "Scout's Dirk: Knives, levelReq 5, damage 13, critChance 0.02");
  assert(!!spear && spear.skill === 'Polearms' && spear.levelReq === 5 && spear.damage === 13 && spear.bonuses.armorPen === 0.05,
    "Watchman's Spear: Polearms, levelReq 5, damage 13, armorPen 0.05");
  ['jumak_village', 'laik'].forEach(function (town) {
    var stock = Game.World.getArea(town).facilities.filter(function (f) { return f.type === 'shop'; })[0].stock;
    assert(stock.indexOf('knife_scouts_dirk') !== -1 && stock.indexOf('polearm_watchmans_spear') !== -1,
      'both new weapons are sold in ' + town);
  });
  var sd = Game.Battle.getMonsterDef('estari_construct_sentinel').drops.map(function (d) { return d.itemId; });
  assert(sd.indexOf('knife_scouts_dirk') > 1 && sd.indexOf('polearm_watchmans_spear') > 1, 'the sentinel drops both, appended after the original entries');

  var recipe = Game.Data.recipes.filter(function (r) { return r.id === 'synth_watchmans_spear'; })[0];
  assert(!!recipe && recipe.gold === 40 && recipe.output === 'polearm_watchmans_spear' &&
    recipe.inputs.length === 2 && recipe.inputs[0] === 'polearm_ashwood_spear' && recipe.inputs[1] === 'polearm_ashwood_spear',
    "synth_watchmans_spear = 2x Ashwood Spear + 40 gold -> Watchman's Spear");
  var c = makeCharacter({ name: 'SpearSynth' });
  c.currentLocation = 'eldor';
  Game.Character.addGold(c, 100);
  Game.Inventory.addItem(c, 'polearm_ashwood_spear');
  Game.Inventory.addItem(c, 'polearm_ashwood_spear');
  var goldBefore = Game.Character.goldTotalAsGold(c);
  var res = Game.World.synthesize('synth_watchmans_spear');
  assert(res.ok === true, 'synthesis succeeds: ' + res.message);
  assert(c.inventory.indexOf('polearm_watchmans_spear') !== -1, "Watchman's Spear granted");
  assert(c.inventory.indexOf('polearm_ashwood_spear') === -1, 'both Ashwood Spears consumed');
  assert(Game.Character.goldTotalAsGold(c) === goldBefore - 40, '40 gold deducted');
})();

// =====================================================================
console.log('\n===================================');
if (failures === 0) {
  console.log('ALL TESTS PASSED (' + passes + ' assertions)');
  process.exit(0);
} else {
  console.log(failures + ' TEST(S) FAILED (' + passes + ' passed)');
  process.exit(1);
}
