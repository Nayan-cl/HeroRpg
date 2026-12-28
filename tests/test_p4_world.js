// Phase 4 exit tests — world/towns (travel, camp, inn, shop, vault, academy, shrine, synthesis)
// driven through the fakedom shim. Randomness stubbed via Game.Battle._rng.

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

var lastAlert = null;
global.alert = function (m) { lastAlert = m; console.log('[alert]', m); };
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
loadScript('data/classes.js');
loadScript('data/curses.js');
loadScript('data/statinfo.js');
loadScript('core/character.js');
loadScript('core/inventory.js');
loadScript('core/battle.js');
loadScript('core/world.js');
loadScript('core/curses.js');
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

function setRng(fn) { Game.Battle._rng = fn; }
function fixedRng(v) { return function () { return v; }; }
function seqRng(values, fallback) {
  var i = 0;
  return function () { return i < values.length ? values[i++] : fallback; };
}

function makeCharacter(opts) {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = 0; });
  if (opts && opts.skills) {
    for (var k in opts.skills) skillPoints[k] = opts.skills[k];
  } else {
    skillPoints['Swords'] = 3;
    skillPoints['Light Armor'] = 2;
  }
  var c = Game.Character.create({
    race: (opts && opts.race) || 'Human',
    name: (opts && opts.name) || 'Tester',
    gender: 'Male',
    skillPoints: skillPoints
  });
  Game.state.character = c;
  Game.state.battle = null;
  return c;
}

// =================== Test 0: data sanity ===================
console.log('\n=== Test 0: areas/monsters/items data sanity ===');
assert(Game.Data.areas.length === 30, '30 areas defined (the First Circle, then 11 pre-v1.2 + Laik + saratus_plains + kastengard_vanguard_camp, v1.2 Phase 3 Content-A + Level-Arc Band A\'s kuraan_fringe_woods/deep_kuraan/kuraan_reclamation_camp + Band B\'s majiku_border_steppe/highland_war_camps, NO new Band B settlement + Band C\'s glacial_approach/ukai_undercaverns/frosthold_waystation + Band D\'s estari_sublevels/anima_wellspring, NO new Band D settlement + Band E\'s skyspire_lower_spans/skyspire_upper_spans + skyspire_landing (v1.6 P4 CF-1, the town split) + Band F\'s moon_bridge/eidas_sanctum, NO new Band F settlement, per SPEC-ARC-BANDS.md + SPEC-V1.6-REBALANCE.md), got ' + Game.Data.areas.length);
var townCount = Game.Data.areas.filter(function (a) { return a.type === 'town'; }).length;
assert(townCount === 8, '8 towns defined (Eldor/Ju`Mak/Saratus + Laik, the archived 4th town, + Kastengard Vanguard Camp + Kuraan Reclamation Camp + Frosthold Waystation + Skyspire Landing — Bands B, D and F add no new town, Band C adds Frosthold Waystation, Band E adds Skyspire Landing (v1.6 P4 CF-1)), got ' + townCount);
assert(Game.Data.monsters.length === 92, '92 monsters (3 First Circle regulars + 1 First Circle boss, then 14 pre-Phase-6b + 12 Phase 6b regular + 4 Phase 6b bosses + 15 enemy-variety-pass regulars + 6 Level-Arc Band A regulars + 1 Band A boss + 6 Level-Arc Band B regulars + 1 Band B boss + 6 Level-Arc Band C regulars + 1 Band C boss + 6 Level-Arc Band D regulars + 1 Band D boss + 6 Level-Arc Band E regulars + 1 Band E boss + 6 Level-Arc Band F regulars + 1 Band F boss + 1 v1.7 Phase R saratus_wardframe), got ' + Game.Data.monsters.length);
var gares = Game.World.getArea('gares_riverbanks');
assert(gares && gares.monsters.length === 7, 'Gares Riverbanks lists 7 monsters (4 original + 3 enemy-variety-pass)');
gares.monsters.forEach(function (mid) {
  assert(!!Game.Battle.getMonsterDef(mid), 'Gares monster exists: ' + mid);
});
var badAreaRefs = [];
Game.Data.areas.forEach(function (a) {
  (a.monsters || []).forEach(function (mid) { if (!Game.Battle.getMonsterDef(mid)) badAreaRefs.push(a.id + ' -> ' + mid); });
  (a.facilities || []).forEach(function (f) {
    // v1.4 P2 (G1): an 'exchange' facility's stock is { itemId, costAp } pairs rather than the
    // 'shop' facility's plain id list — resolve either shape to the underlying item id.
    (f.stock || []).forEach(function (entry) {
      var iid = (typeof entry === 'string') ? entry : entry.itemId;
      if (!Game.Inventory.getItem(iid)) badAreaRefs.push(a.id + ' ' + f.type + ' -> ' + iid);
    });
  });
  // v1.4 P4 (G4): every hunting area's forage table ids must resolve to real items.
  (a.forage || []).forEach(function (iid) { if (!Game.Inventory.getItem(iid)) badAreaRefs.push(a.id + ' forage -> ' + iid); });
});
assert(badAreaRefs.length === 0, 'all area monster/shop/forage refs resolve' + (badAreaRefs.length ? ': ' + badAreaRefs.join(', ') : ''));

// v1.4 P4 (G4): EVERY hunting area carries a forage table with 2-4 ids (spec G4).
var huntingAreas = Game.Data.areas.filter(function (a) { return a.type === 'hunting'; });
huntingAreas.forEach(function (a) {
  assert(Array.isArray(a.forage) && a.forage.length >= 2 && a.forage.length <= 4, a.id + ' has a forage table of 2-4 ids, got ' + (a.forage ? a.forage.length : 'none'));
});

// v1.6 P3 EI-4 (SPEC-V1.6-REBALANCE.md §3, REVIEW-2026-07-16.md EI-4) [revised]: boss-only
// materials (quest_matriarch_horn/quest_leviathan_scale/quest_custodian_core_shard) must NEVER
// appear in ANY location forage table — they leaked into foothills/juneros/kastengard's forage
// tables (the "boss items via forage" bug), letting a hero get a boss-gated material without
// ever fighting the boss. STANDING RULE: materials that gate boss-tier gear/content are
// boss-drop-only.
var BOSS_ONLY_MATERIALS = ['quest_matriarch_horn', 'quest_leviathan_scale', 'quest_custodian_core_shard'];
Game.Data.areas.forEach(function (a) {
  BOSS_ONLY_MATERIALS.forEach(function (matId) {
    assert((a.forage || []).indexOf(matId) === -1, 'v1.6 P3 EI-4: ' + a.id + '\'s forage table does NOT contain the boss-only material ' + matId);
  });
});
// Sanity: confirm these materials still drop from their OWN boss monster (removed from forage,
// not from the boss's drop table — EI-4 only touches location forage, never monster drops).
assert(Game.Battle.getMonsterDef('foothills_matriarch').drops.some(function (d) { return d.itemId === 'quest_matriarch_horn'; }), 'sanity: quest_matriarch_horn still drops from foothills_matriarch (boss-drop-only, not forage)');
assert(Game.Battle.getMonsterDef('juneros_leviathan').drops.some(function (d) { return d.itemId === 'quest_leviathan_scale'; }), 'sanity: quest_leviathan_scale still drops from juneros_leviathan (boss-drop-only, not forage)');
assert(Game.Battle.getMonsterDef('kastengard_custodian').drops.some(function (d) { return d.itemId === 'quest_custodian_core_shard'; }), 'sanity: quest_custodian_core_shard still drops from kastengard_custodian (boss-drop-only, not forage)');

// v1.6 P3 EI-6 (SPEC-V1.6-REBALANCE.md §3/§6.2, REVIEW-2026-07-16.md EI-6) [invented]/[revised]:
// the full 6-rung camp/tent ladder LOCKED by the lead's P0 sim gate (levelReq/tentQuality/value):
// 1/0.20/10, 10/0.35/120, 25/0.45/500, 45/0.55/1500, 65/0.65/4000, 85/0.75/9000.
var TENT_LADDER = [
  { id: 'tent_ragged_bedroll', levelReq: 1, tentQuality: 0.20, value: 10 },
  { id: 'tent_travelers_tent', levelReq: 10, tentQuality: 0.35, value: 120 },
  { id: 'tent_expedition_pavilion', levelReq: 25, tentQuality: 0.45, value: 500 },
  { id: 'tent_reclaimers_war_tent', levelReq: 45, tentQuality: 0.55, value: 1500 },
  { id: 'tent_frosthold_expedition_yurt', levelReq: 65, tentQuality: 0.65, value: 4000 },
  { id: 'tent_skysilk_sanctuary', levelReq: 85, tentQuality: 0.75, value: 9000 }
];
TENT_LADDER.forEach(function (rung) {
  var it = Game.Inventory.getItem(rung.id);
  assert(!!it, 'v1.6 P3 EI-6: tent ladder rung exists: ' + rung.id);
  if (!it) return;
  assert(it.tags && it.tags.indexOf('tent') !== -1, rung.id + ' carries the tent tag');
  assert(it.levelReq === rung.levelReq, rung.id + ' levelReq === ' + rung.levelReq + ', got ' + it.levelReq);
  assert(it.tentQuality === rung.tentQuality, rung.id + ' tentQuality === ' + rung.tentQuality + ', got ' + it.tentQuality);
  assert(it.value === rung.value, rung.id + ' value === ' + rung.value + ', got ' + it.value);
});
// The ladder is monotonically increasing on every axis, and this rung set is EXACTLY every tent
// in items.js (no orphaned/extra tent ids).
for (var ti = 1; ti < TENT_LADDER.length; ti++) {
  assert(TENT_LADDER[ti].levelReq > TENT_LADDER[ti - 1].levelReq, 'tent ladder levelReq strictly increases at rung ' + ti);
  assert(TENT_LADDER[ti].tentQuality > TENT_LADDER[ti - 1].tentQuality, 'tent ladder tentQuality strictly increases at rung ' + ti);
  assert(TENT_LADDER[ti].value > TENT_LADDER[ti - 1].value, 'tent ladder value strictly increases at rung ' + ti);
}
var allTentItems = Game.Data.items.filter(function (it) { return it.tags && it.tags.indexOf('tent') !== -1; });
assert(allTentItems.length === TENT_LADDER.length, 'exactly ' + TENT_LADDER.length + ' tent items exist in items.js, got ' + allTentItems.length);
// New tents are sold in a level-appropriate town shop (js/data/areas.js), not just data-defined.
var soldAnywhere = function (itemId) {
  return Game.Data.areas.some(function (a) {
    return (a.facilities || []).some(function (f) {
      return f.type === 'shop' && (f.stock || []).indexOf(itemId) !== -1;
    });
  });
};
['tent_reclaimers_war_tent', 'tent_frosthold_expedition_yurt', 'tent_skysilk_sanctuary'].forEach(function (id) {
  assert(soldAnywhere(id), 'v1.6 P3 EI-6: new tent ' + id + ' is sold in at least one town shop');
});
var eldor = Game.World.getArea('eldor');
['shop', 'synthesis', 'inn', 'vault', 'academy', 'shrine'].forEach(function (t) {
  assert(!!Game.World.getFacility(eldor, t), 'Eldor has facility: ' + t);
});
var jumak = Game.World.getArea('jumak_village');
assert(!Game.World.getFacility(jumak, 'synthesis') && !Game.World.getFacility(jumak, 'shrine'), 'Ju`Mak lacks Synthesis/Shrine');
Game.Data.recipes.forEach(function (r) {
  assert(!!Game.Inventory.getItem(r.output), 'recipe output resolves: ' + r.output);
  r.inputs.forEach(function (iid) { assert(!!Game.Inventory.getItem(iid), 'recipe input resolves: ' + iid); });
});

// =================== Test 0a2: v1.4 P2 (G1) AA Exchange-exclusive item sanity ===================
// Hard rule (docs/SPEC-V1.4-GAMEPLAY.md §7 guardrail): no ap_* item may outclass same-levelReq
// (or lower) non-unique drops/shop gear (no power creep — AP is convenience/prestige), and every
// new item's gold `value` is vendor-trash (<=50g) so AP->gold arbitrage is impossible.
console.log('\n=== Test 0a2: AA Exchange-exclusive (ap_*) item stats never outclass same-or-lower-levelReq non-unique gear; value <= 50g ===');
var AP_ITEM_IDS = ['ap_boots_steel_plated', 'ap_boots_gold_plated', 'ap_helm_gilded_crest',
  'ap_body_tourney_regalia', 'ap_blade_veterans_edge', 'ap_stone_energy_royal', 'ap_sphere_royal'];
var STAT_FIELDS = ['armor', 'magicArmor', 'damage', 'heal', 'energyRestore'];
AP_ITEM_IDS.forEach(function (id) {
  var apItem = Game.Inventory.getItem(id);
  assert(!!apItem, 'ap_* item exists: ' + id);
  if (!apItem) return;
  assert(apItem.value <= 50, id + ' value is vendor-trash (<=50g), got ' + apItem.value);
  STAT_FIELDS.forEach(function (stat) {
    if (apItem[stat] === undefined) return;
    var maxComparable = 0, maxComparableId = null;
    Game.Data.items.forEach(function (other) {
      if (other.id === id) return;
      if (other.slot !== apItem.slot) return;
      if (other.levelReq > apItem.levelReq) return;
      if (other.tags && other.tags.indexOf('unique') !== -1) return; // uniques stay monster-drop-only, not a valid comparison baseline
      if (other[stat] === undefined) return;
      if (other[stat] > maxComparable) { maxComparable = other[stat]; maxComparableId = other.id; }
    });
    assert(apItem[stat] <= maxComparable, id + '.' + stat + ' (' + apItem[stat] + ') must not exceed the best non-unique same-slot item at levelReq<=' + apItem.levelReq + ' (' + maxComparableId + ': ' + maxComparable + ')');
  });
});

// =================== Test 0b: Laik, the 4th town (v1.2 Phase 3 Content-A) ===================
console.log('\n=== Test 0b: Laik exists with shop/exchange/inn/vault/tavern (no synthesis/academy/shrine) ===');
var laik = Game.World.getArea('laik');
assert(!!laik && laik.type === 'town', 'Laik exists as a town');
assert(laik.minLevel === 8, 'Laik gates travel at minLevel 8');
// v1.4 P2 (G1): the AA Exchange facility, added to Laik alongside the pre-existing shop/inn/vault/tavern.
['shop', 'exchange', 'inn', 'vault', 'tavern'].forEach(function (t) {
  assert(!!Game.World.getFacility(laik, t), 'Laik has facility: ' + t);
});
['synthesis', 'academy', 'shrine'].forEach(function (t) {
  assert(!Game.World.getFacility(laik, t), 'Laik lacks facility: ' + t);
});
var laikShop = Game.World.getFacility(laik, 'shop');
assert(laikShop.stock.length > 0, 'Laik shop has mid-level stock');
laikShop.stock.forEach(function (iid) {
  var it = Game.Inventory.getItem(iid);
  assert(!!it, 'Laik shop item exists: ' + iid);
});
var laikExchange = Game.World.getFacility(laik, 'exchange');
assert(laikExchange.stock.length > 0, 'Laik exchange has stock');
laikExchange.stock.forEach(function (entry) {
  assert(!!Game.Inventory.getItem(entry.itemId), 'Laik exchange item exists: ' + entry.itemId);
  assert(typeof entry.costAp === 'number' && entry.costAp > 0, 'Laik exchange entry ' + entry.itemId + ' has a positive costAp');
});

// =================== Test 0c: Kastengard Vanguard Camp, the level-30+ outpost (v1.2 Phase 3 Content-A) ===================
console.log('\n=== Test 0c: Kastengard Vanguard Camp exists with inn/shop/academy/tavern and sells Content-B\'s 30+ stock ===');
var outpost = Game.World.getArea('kastengard_vanguard_camp');
assert(!!outpost && outpost.type === 'town', 'Kastengard Vanguard Camp exists as a town');
assert(outpost.minLevel === 26, 'outpost gates travel at minLevel 26 (Kastengard band)');
// v1.7 Phase Q (docs/SPEC-V1.7-CONTENT-UX.md §2) [invented]: a Tavern was ADDED to the camp so it
// can host the L26-33 band's re-homed quest-givers (kastengard_investigation, trials_of_eldor,
// vaultbreakers_reckoning, echo_of_eidas — js/data/quests.js); it previously lacked one entirely.
['inn', 'shop', 'academy', 'tavern'].forEach(function (t) {
  assert(!!Game.World.getFacility(outpost, t), 'outpost has facility: ' + t);
});
['vault', 'shrine', 'synthesis'].forEach(function (t) {
  assert(!Game.World.getFacility(outpost, t), 'outpost lacks facility: ' + t);
});
var outpostShop = Game.World.getFacility(outpost, 'shop');
['stone_energy_lesser', 'stone_energy_greater', 'potion_vault_reserve', 'material_refined_anima_dust'].forEach(function (iid) {
  assert(outpostShop.stock.indexOf(iid) !== -1, 'outpost shop stocks Content-B 30+ item: ' + iid);
});

// =================== Test 0d: Level-Arc Band A — Forests of Kuraan (docs/SPEC-ARC-BANDS.md) ===================
console.log('\n=== Test 0d: Kuraan Fringe Woods / Deep Kuraan / Kuraan Reclamation Camp exist, level-gated, huntable, travel-reachable ===');
var fringeWoods = Game.World.getArea('kuraan_fringe_woods');
var deepKuraan = Game.World.getArea('deep_kuraan');
var reclamationCamp = Game.World.getArea('kuraan_reclamation_camp');
assert(!!fringeWoods && fringeWoods.type === 'hunting', 'Kuraan Fringe Woods exists as a hunting area');
assert(fringeWoods.minLevel === 41, 'Kuraan Fringe Woods gates travel at minLevel 41');
assert(!!deepKuraan && deepKuraan.type === 'hunting', 'Deep Kuraan exists as a hunting area');
assert(deepKuraan.minLevel === 46, 'Deep Kuraan gates travel at minLevel 46');
assert(!!deepKuraan.lair && deepKuraan.lair.monsterId === 'majiku_warlord' && deepKuraan.lair.minLevel === 50, 'Deep Kuraan carries the majiku_warlord lair gated at minLevel 50');
assert(!!reclamationCamp && reclamationCamp.type === 'town', 'Kuraan Reclamation Camp exists as a town');
assert(reclamationCamp.minLevel === 44, 'Kuraan Reclamation Camp gates travel at minLevel 44');
['shop', 'inn', 'vault', 'academy', 'tavern'].forEach(function (t) {
  assert(!!Game.World.getFacility(reclamationCamp, t), 'Kuraan Reclamation Camp has facility: ' + t);
});
// No gap wider than the archived ±5 XP/loot cutoff between the two hunting bands' monster levels.
var fringeLevels = fringeWoods.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var deepLevels = deepKuraan.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxFringeLevel = Math.max.apply(null, fringeLevels);
var minDeepLevel = Math.min.apply(null, deepLevels);
assert(minDeepLevel - maxFringeLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between Kuraan Fringe Woods (max lvl ' + maxFringeLevel + ') and Deep Kuraan (min lvl ' + minDeepLevel + ')');
var campShop = Game.World.getFacility(reclamationCamp, 'shop');
['sword_kuraan_reclaimers_blade', 'shield_kuraan_wardbulwark', 'crystal_cclass_1', 'sphere_cclass_1', 'stone_energy_kuraan'].forEach(function (iid) {
  assert(campShop.stock.indexOf(iid) !== -1, 'Kuraan Reclamation Camp shop stocks Band A gear/consumable: ' + iid);
  assert(!!Game.Inventory.getItem(iid), 'Band A shop stock item resolves: ' + iid);
});
// Travel connectivity: destinations are drawn from ALL of Game.Data.areas regardless of current
// location (js/ui/screen-explore.js renderExplore), gated only by Game.World.travelTo's level check — a
// fresh level-41 character standing anywhere must be able to reach Kuraan Fringe Woods directly.
var connCheck = makeCharacter({ name: 'ConnectivityTest' });
connCheck.level = 40;
var connBlocked = Game.World.travelTo('kuraan_fringe_woods');
assert(connBlocked.ok === false, 'a level-40 character cannot yet reach Kuraan Fringe Woods');
connCheck.level = 41;
var connAllowed = Game.World.travelTo('kuraan_fringe_woods');
assert(connAllowed.ok === true, 'a fresh level-41 character reaches Kuraan Fringe Woods directly from Eldor (no adjacency graph — travel lists every area, js/ui/screens.js): ' + connAllowed.message);
assert(connCheck.currentLocation === 'kuraan_fringe_woods', 'currentLocation updated to Kuraan Fringe Woods');
var connToCamp = Game.World.travelTo('kuraan_reclamation_camp');
assert(connToCamp.ok === false, 'level 41 cannot yet reach Kuraan Reclamation Camp (minLevel 44)');
connCheck.level = 44;
var connToCamp2 = Game.World.travelTo('kuraan_reclamation_camp');
assert(connToCamp2.ok === true, 'level 44 reaches Kuraan Reclamation Camp directly from Kuraan Fringe Woods');
connCheck.level = 46;
var connToDeep = Game.World.travelTo('deep_kuraan');
assert(connToDeep.ok === true, 'level 46 reaches Deep Kuraan directly from the camp');

// =================== Test 0e: Level-Arc Band B — Majiku Highlands (docs/SPEC-ARC-BANDS.md) ===================
console.log('\n=== Test 0e: Majiku Border Steppe / Highland War-Camps exist, level-gated, huntable, travel-reachable (NO new settlement) ===');
var borderSteppe = Game.World.getArea('majiku_border_steppe');
var warCamps = Game.World.getArea('highland_war_camps');
assert(!!borderSteppe && borderSteppe.type === 'hunting', 'Majiku Border Steppe exists as a hunting area');
assert(borderSteppe.minLevel === 51, 'Majiku Border Steppe gates travel at minLevel 51');
assert(!!warCamps && warCamps.type === 'hunting', 'Highland War-Camps exists as a hunting area');
assert(warCamps.minLevel === 56, 'Highland War-Camps gates travel at minLevel 56');
assert(!!warCamps.lair && warCamps.lair.monsterId === 'majiku_ridge_chieftain' && warCamps.lair.minLevel === 60, 'Highland War-Camps carries the majiku_ridge_chieftain lair gated at minLevel 60');
// No gap wider than the archived ±5 XP/loot cutoff between the two hunting bands' monster levels.
var steppeLevels = borderSteppe.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var campsLevels = warCamps.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxSteppeLevel = Math.max.apply(null, steppeLevels);
var minCampsLevel = Math.min.apply(null, campsLevels);
assert(minCampsLevel - maxSteppeLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between Majiku Border Steppe (max lvl ' + maxSteppeLevel + ') and Highland War-Camps (min lvl ' + minCampsLevel + ')');
// Also no gap wider than the cutoff versus the PRIOR band's top hunting area (Deep Kuraan,
// max lvl 49), confirming continuous coverage across the Band A/B seam.
var deepKuraanLevelsForGap = Game.World.getArea('deep_kuraan').monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxDeepKuraanLevel = Math.max.apply(null, deepKuraanLevelsForGap);
assert(borderSteppe.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; }).reduce(function (a, b) { return Math.min(a, b); }) - maxDeepKuraanLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between Deep Kuraan (max lvl ' + maxDeepKuraanLevel + ') and Majiku Border Steppe');
// NO new settlement this band (per SPEC-ARC-BANDS.md) — Band B's gear/consumables are stocked at
// the existing Kuraan Reclamation Camp instead of a new town.
var campShopB = Game.World.getFacility(Game.World.getArea('kuraan_reclamation_camp'), 'shop');
['sword_majiku_hostbreaker', 'shield_highland_bulwark', 'crystal_dclass_1', 'sphere_dclass_1', 'stone_energy_majiku'].forEach(function (iid) {
  assert(campShopB.stock.indexOf(iid) !== -1, 'Kuraan Reclamation Camp shop stocks Band B gear/consumable: ' + iid);
  assert(!!Game.Inventory.getItem(iid), 'Band B shop stock item resolves: ' + iid);
});
// Travel connectivity: same mechanism as Band A (js/ui/screen-explore.js renderExplore lists ALL areas,
// gated only by Game.World.travelTo's level check) — a level-51 character standing anywhere must
// be able to reach Majiku Border Steppe directly.
var connCheckB = makeCharacter({ name: 'ConnectivityTestB' });
connCheckB.level = 50;
var connBlockedB = Game.World.travelTo('majiku_border_steppe');
assert(connBlockedB.ok === false, 'a level-50 character cannot yet reach Majiku Border Steppe');
connCheckB.level = 51;
var connAllowedB = Game.World.travelTo('majiku_border_steppe');
assert(connAllowedB.ok === true, 'a fresh level-51 character reaches Majiku Border Steppe directly (no adjacency graph): ' + connAllowedB.message);
assert(connCheckB.currentLocation === 'majiku_border_steppe', 'currentLocation updated to Majiku Border Steppe');
var connToCampsBlocked = Game.World.travelTo('highland_war_camps');
assert(connToCampsBlocked.ok === false, 'level 51 cannot yet reach Highland War-Camps (minLevel 56)');
connCheckB.level = 56;
var connToCampsB = Game.World.travelTo('highland_war_camps');
assert(connToCampsB.ok === true, 'level 56 reaches Highland War-Camps directly from Majiku Border Steppe');

// =================== Test 0f: Level-Arc Band C — The Frozen Reaches / Ukai approach (docs/SPEC-ARC-BANDS.md) ===================
console.log('\n=== Test 0f: Glacial Approach / Ukai Undercaverns / Frosthold Waystation exist, level-gated, huntable, travel-reachable ===');
var glacialApproach = Game.World.getArea('glacial_approach');
var ukaiUndercaverns = Game.World.getArea('ukai_undercaverns');
var frostholdWaystation = Game.World.getArea('frosthold_waystation');
assert(!!glacialApproach && glacialApproach.type === 'hunting', 'Glacial Approach exists as a hunting area');
assert(glacialApproach.minLevel === 61, 'Glacial Approach gates travel at minLevel 61');
assert(!!ukaiUndercaverns && ukaiUndercaverns.type === 'hunting', 'Ukai Undercaverns exists as a hunting area');
assert(ukaiUndercaverns.minLevel === 66, 'Ukai Undercaverns gates travel at minLevel 66');
assert(!!ukaiUndercaverns.lair && ukaiUndercaverns.lair.monsterId === 'ukai_deep_dweller' && ukaiUndercaverns.lair.minLevel === 70, 'Ukai Undercaverns carries the ukai_deep_dweller lair gated at minLevel 70');
assert(!!frostholdWaystation && frostholdWaystation.type === 'town', 'Frosthold Waystation exists as a town');
assert(frostholdWaystation.minLevel === 65, 'Frosthold Waystation gates travel at minLevel 65');
// v1.4 P2 (G1): the AA Exchange facility, added to Frosthold Waystation alongside its pre-existing lineup.
['shop', 'exchange', 'inn', 'vault', 'academy', 'shrine', 'tavern'].forEach(function (t) {
  assert(!!Game.World.getFacility(frostholdWaystation, t), 'Frosthold Waystation has facility: ' + t);
});
var frostholdExchange = Game.World.getFacility(frostholdWaystation, 'exchange');
assert(frostholdExchange.stock.length > 0, 'Frosthold Waystation exchange has stock');
frostholdExchange.stock.forEach(function (entry) {
  assert(!!Game.Inventory.getItem(entry.itemId), 'Frosthold Waystation exchange item exists: ' + entry.itemId);
  assert(typeof entry.costAp === 'number' && entry.costAp > 0, 'Frosthold Waystation exchange entry ' + entry.itemId + ' has a positive costAp');
});
// No gap wider than the archived ±5 XP/loot cutoff between the two hunting bands' monster levels.
var glacialLevels = glacialApproach.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var undercavernsLevels = ukaiUndercaverns.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxGlacialLevel = Math.max.apply(null, glacialLevels);
var minUndercavernsLevel = Math.min.apply(null, undercavernsLevels);
assert(minUndercavernsLevel - maxGlacialLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between Glacial Approach (max lvl ' + maxGlacialLevel + ') and Ukai Undercaverns (min lvl ' + minUndercavernsLevel + ')');
// Also no gap wider than the cutoff versus the PRIOR band's top hunting area (Highland
// War-Camps, max lvl 59), confirming continuous coverage across the Band B/C seam.
var warCampsLevelsForGap = Game.World.getArea('highland_war_camps').monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxWarCampsLevel = Math.max.apply(null, warCampsLevelsForGap);
var minGlacialLevel = Math.min.apply(null, glacialLevels);
assert(minGlacialLevel - maxWarCampsLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between Highland War-Camps (max lvl ' + maxWarCampsLevel + ') and Glacial Approach (min lvl ' + minGlacialLevel + ')');
// Frosthold Waystation's shop stocks Band C's tapered gear/consumables.
var frostholdShop = Game.World.getFacility(frostholdWaystation, 'shop');
['sword_frosthold_vanguard_blade', 'shield_frosthold_bulwark', 'crystal_eclass_1', 'sphere_eclass_1', 'stone_energy_frosthold'].forEach(function (iid) {
  assert(frostholdShop.stock.indexOf(iid) !== -1, 'Frosthold Waystation shop stocks Band C gear/consumable: ' + iid);
  assert(!!Game.Inventory.getItem(iid), 'Band C shop stock item resolves: ' + iid);
});
// Travel connectivity: same mechanism as Bands A/B (js/ui/screen-explore.js renderExplore lists ALL
// areas, gated only by Game.World.travelTo's level check) — a level-61 character standing
// anywhere must be able to reach Glacial Approach directly.
var connCheckC = makeCharacter({ name: 'ConnectivityTestC' });
connCheckC.level = 60;
var connBlockedC = Game.World.travelTo('glacial_approach');
assert(connBlockedC.ok === false, 'a level-60 character cannot yet reach Glacial Approach');
connCheckC.level = 61;
var connAllowedC = Game.World.travelTo('glacial_approach');
assert(connAllowedC.ok === true, 'a fresh level-61 character reaches Glacial Approach directly (no adjacency graph): ' + connAllowedC.message);
assert(connCheckC.currentLocation === 'glacial_approach', 'currentLocation updated to Glacial Approach');
var connToWaystationBlocked = Game.World.travelTo('frosthold_waystation');
assert(connToWaystationBlocked.ok === false, 'level 61 cannot yet reach Frosthold Waystation (minLevel 65)');
connCheckC.level = 65;
var connToWaystation = Game.World.travelTo('frosthold_waystation');
assert(connToWaystation.ok === true, 'level 65 reaches Frosthold Waystation directly from Glacial Approach');
var connToUndercavernsBlocked = Game.World.travelTo('ukai_undercaverns');
assert(connToUndercavernsBlocked.ok === false, 'level 65 cannot yet reach Ukai Undercaverns (minLevel 66)');
connCheckC.level = 66;
var connToUndercaverns = Game.World.travelTo('ukai_undercaverns');
assert(connToUndercaverns.ok === true, 'level 66 reaches Ukai Undercaverns directly from Frosthold Waystation');

// =================== Test 0g: Level-Arc Band D — Estari Ruins Deep (docs/SPEC-ARC-BANDS.md) ===================
console.log('\n=== Test 0g: Estari Sublevels / The Anima Wellspring exist, level-gated, huntable, travel-reachable ===');
var estariSublevels = Game.World.getArea('estari_sublevels');
var animaWellspring = Game.World.getArea('anima_wellspring');
assert(!!estariSublevels && estariSublevels.type === 'hunting', 'Estari Sublevels exists as a hunting area');
assert(estariSublevels.minLevel === 71, 'Estari Sublevels gates travel at minLevel 71');
assert(!!animaWellspring && animaWellspring.type === 'hunting', 'The Anima Wellspring exists as a hunting area');
assert(animaWellspring.minLevel === 76, 'The Anima Wellspring gates travel at minLevel 76');
assert(!!animaWellspring.lair && animaWellspring.lair.monsterId === 'estari_warden_prime' && animaWellspring.lair.minLevel === 80, 'The Anima Wellspring carries the estari_warden_prime lair gated at minLevel 80');
// No new settlement for Band D — Frosthold Waystation (Band C) still serves the 61-90 range.
['shop', 'inn', 'vault', 'academy', 'shrine', 'tavern'].forEach(function (t) {
  assert(!!Game.World.getFacility(frostholdWaystation, t), 'Frosthold Waystation still has facility: ' + t);
});
// No gap wider than the archived ±5 XP/loot cutoff between the two hunting bands' monster levels.
var sublevelsLevels = estariSublevels.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var wellspringLevels = animaWellspring.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxSublevelsLevel = Math.max.apply(null, sublevelsLevels);
var minWellspringLevel = Math.min.apply(null, wellspringLevels);
assert(minWellspringLevel - maxSublevelsLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between Estari Sublevels (max lvl ' + maxSublevelsLevel + ') and The Anima Wellspring (min lvl ' + minWellspringLevel + ')');
// Also no gap wider than the cutoff versus the PRIOR band's top hunting area (Ukai Undercaverns,
// max lvl 69), confirming continuous coverage across the Band C/D seam.
var undercavernsLevelsForGap = Game.World.getArea('ukai_undercaverns').monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxUndercavernsLevel = Math.max.apply(null, undercavernsLevelsForGap);
var minSublevelsLevel = Math.min.apply(null, sublevelsLevels);
assert(minSublevelsLevel - maxUndercavernsLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between Ukai Undercaverns (max lvl ' + maxUndercavernsLevel + ') and Estari Sublevels (min lvl ' + minSublevelsLevel + ')');
// Frosthold Waystation's shop stocks Band D's tapered gear/consumables.
var frostholdShopD = Game.World.getFacility(frostholdWaystation, 'shop');
['sword_estari_wardblade', 'shield_estari_bulwark', 'crystal_fclass_1', 'sphere_fclass_1', 'stone_energy_wellspring'].forEach(function (iid) {
  assert(frostholdShopD.stock.indexOf(iid) !== -1, 'Frosthold Waystation shop stocks Band D gear/consumable: ' + iid);
  assert(!!Game.Inventory.getItem(iid), 'Band D shop stock item resolves: ' + iid);
});
// Travel connectivity: same mechanism as Bands A/B/C (js/ui/screen-explore.js renderExplore lists ALL
// areas, gated only by Game.World.travelTo's level check) — a level-71 character standing
// anywhere must be able to reach Estari Sublevels directly.
var connCheckD = makeCharacter({ name: 'ConnectivityTestD' });
connCheckD.level = 70;
var connBlockedD = Game.World.travelTo('estari_sublevels');
assert(connBlockedD.ok === false, 'a level-70 character cannot yet reach Estari Sublevels');
connCheckD.level = 71;
var connAllowedD = Game.World.travelTo('estari_sublevels');
assert(connAllowedD.ok === true, 'a fresh level-71 character reaches Estari Sublevels directly (no adjacency graph): ' + connAllowedD.message);
assert(connCheckD.currentLocation === 'estari_sublevels', 'currentLocation updated to Estari Sublevels');
var connToWellspringBlocked = Game.World.travelTo('anima_wellspring');
assert(connToWellspringBlocked.ok === false, 'level 71 cannot yet reach The Anima Wellspring (minLevel 76)');
connCheckD.level = 76;
var connToWellspring = Game.World.travelTo('anima_wellspring');
assert(connToWellspring.ok === true, 'level 76 reaches The Anima Wellspring directly from Estari Sublevels');

// =================== Test 0h: Level-Arc Band E — Ascent to the Skyspire (docs/SPEC-ARC-BANDS.md) ===================
console.log('\n=== Test 0h: Skyspire Lower Spans / Skyspire Upper Spans exist, level-gated, huntable, travel-reachable ===');
var skyspireLowerSpans = Game.World.getArea('skyspire_lower_spans');
var skyspireUpperSpans = Game.World.getArea('skyspire_upper_spans');
assert(!!skyspireLowerSpans && skyspireLowerSpans.type === 'hunting', 'Skyspire Lower Spans exists as a hunting area');
assert(skyspireLowerSpans.minLevel === 81, 'Skyspire Lower Spans gates travel at minLevel 81');
assert(!!skyspireUpperSpans && skyspireUpperSpans.type === 'hunting', 'Skyspire Upper Spans exists as a hunting area');
assert(skyspireUpperSpans.minLevel === 86, 'Skyspire Upper Spans gates travel at minLevel 86');
assert(!!skyspireUpperSpans.lair && skyspireUpperSpans.lair.monsterId === 'society_anima_horror' && skyspireUpperSpans.lair.minLevel === 90, 'Skyspire Upper Spans carries the society_anima_horror lair gated at minLevel 90');
// v1.6 P4 CF-1 (docs/SPEC-V1.6-REBALANCE.md §3, REVIEW-2026-07-16.md CF-1): Band E adds a NEW
// settlement, Skyspire Landing (minLevel 85) — splitting the late hub off Frosthold Waystation,
// which was the ONLY town for the entire L61-100 range. Frosthold keeps its (reduced) facility
// lineup; it no longer stocks Band E/F gear (see Test 0h/0i's shop assertions below), but the
// facility TYPES it carries are unchanged.
var skyspireLanding = Game.World.getArea('skyspire_landing');
assert(!!skyspireLanding && skyspireLanding.type === 'town', 'Skyspire Landing exists as a town');
assert(skyspireLanding.minLevel === 85, 'Skyspire Landing gates travel at minLevel 85');
['shop', 'inn', 'vault', 'academy', 'shrine', 'tavern'].forEach(function (t) {
  assert(!!Game.World.getFacility(skyspireLanding, t), 'Skyspire Landing has facility: ' + t);
  assert(!!Game.World.getFacility(frostholdWaystation, t), 'Frosthold Waystation still has facility: ' + t);
});
// No gap wider than the archived ±5 XP/loot cutoff between the two hunting bands' monster levels.
var lowerSpansLevels = skyspireLowerSpans.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var upperSpansLevels = skyspireUpperSpans.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxLowerSpansLevel = Math.max.apply(null, lowerSpansLevels);
var minUpperSpansLevel = Math.min.apply(null, upperSpansLevels);
assert(minUpperSpansLevel - maxLowerSpansLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between Skyspire Lower Spans (max lvl ' + maxLowerSpansLevel + ') and Skyspire Upper Spans (min lvl ' + minUpperSpansLevel + ')');
// Also no gap wider than the cutoff versus the PRIOR band's top hunting area (The Anima
// Wellspring, max lvl 79), confirming continuous coverage across the Band D/E seam.
var wellspringLevelsForGap = Game.World.getArea('anima_wellspring').monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxWellspringLevel = Math.max.apply(null, wellspringLevelsForGap);
var minLowerSpansLevel = Math.min.apply(null, lowerSpansLevels);
assert(minLowerSpansLevel - maxWellspringLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between The Anima Wellspring (max lvl ' + maxWellspringLevel + ') and Skyspire Lower Spans (min lvl ' + minLowerSpansLevel + ')');
// v1.6 P4 CF-1: Skyspire Landing's shop stocks Band E's tapered gear/consumables (MOVED from
// Frosthold Waystation, which no longer carries them — see Test 0f's Band C assertion above for
// what Frosthold still stocks).
var skyspireLandingShop = Game.World.getFacility(skyspireLanding, 'shop');
var frostholdShopNoBandE = Game.World.getFacility(frostholdWaystation, 'shop');
['sword_spireward_blade', 'shield_spireward_aegis', 'crystal_gclass_1', 'sphere_gclass_1', 'stone_energy_skyspire'].forEach(function (iid) {
  assert(skyspireLandingShop.stock.indexOf(iid) !== -1, 'Skyspire Landing shop stocks Band E gear/consumable: ' + iid);
  assert(!!Game.Inventory.getItem(iid), 'Band E shop stock item resolves: ' + iid);
  assert(frostholdShopNoBandE.stock.indexOf(iid) === -1, 'Frosthold Waystation no longer stocks Band E gear/consumable (moved, not duplicated): ' + iid);
});
// Travel connectivity: same mechanism as Bands A/B/C/D (js/ui/screen-explore.js renderExplore lists ALL
// areas, gated only by Game.World.travelTo's level check) — a level-81 character standing
// anywhere must be able to reach Skyspire Lower Spans directly.
var connCheckE = makeCharacter({ name: 'ConnectivityTestE' });
connCheckE.level = 80;
var connBlockedE = Game.World.travelTo('skyspire_lower_spans');
assert(connBlockedE.ok === false, 'a level-80 character cannot yet reach Skyspire Lower Spans');
connCheckE.level = 81;
var connAllowedE = Game.World.travelTo('skyspire_lower_spans');
assert(connAllowedE.ok === true, 'a fresh level-81 character reaches Skyspire Lower Spans directly (no adjacency graph): ' + connAllowedE.message);
assert(connCheckE.currentLocation === 'skyspire_lower_spans', 'currentLocation updated to Skyspire Lower Spans');
var connToUpperSpansBlocked = Game.World.travelTo('skyspire_upper_spans');
assert(connToUpperSpansBlocked.ok === false, 'level 81 cannot yet reach Skyspire Upper Spans (minLevel 86)');
connCheckE.level = 86;
var connToUpperSpans = Game.World.travelTo('skyspire_upper_spans');
assert(connToUpperSpans.ok === true, 'level 86 reaches Skyspire Upper Spans directly from Skyspire Lower Spans');
// v1.6 P4 CF-1: Skyspire Landing itself is travel-gated at its own minLevel (85), same mechanism —
// blocked one level below, reachable directly at 85 (mirrors Frosthold Waystation's own gating
// test, Test 0f above).
connCheckE.level = 84;
var connToLandingBlocked2 = Game.World.travelTo('skyspire_landing');
assert(connToLandingBlocked2.ok === false, 'level 84 cannot yet reach Skyspire Landing (minLevel 85)');
connCheckE.level = 85;
var connToLandingAllowed = Game.World.travelTo('skyspire_landing');
assert(connToLandingAllowed.ok === true, 'level 85 reaches Skyspire Landing directly from anywhere (no adjacency graph): ' + connToLandingAllowed.message);
assert(connCheckE.currentLocation === 'skyspire_landing', 'currentLocation updated to Skyspire Landing');

// =================== Test 0i: Level-Arc Band F — The Red Moon / Eidas's Sanctum (THE ARC FINALE) ===================
console.log('\n=== Test 0i: The Moon-Bridge / Eidas\'s Sanctum exist, level-gated, huntable, travel-reachable ===');
var moonBridge = Game.World.getArea('moon_bridge');
var eidasSanctum = Game.World.getArea('eidas_sanctum');
assert(!!moonBridge && moonBridge.type === 'hunting', 'The Moon-Bridge exists as a hunting area');
assert(moonBridge.minLevel === 91, 'The Moon-Bridge gates travel at minLevel 91');
assert(!!eidasSanctum && eidasSanctum.type === 'hunting', "Eidas's Sanctum exists as a hunting area");
assert(eidasSanctum.minLevel === 96, "Eidas's Sanctum gates travel at minLevel 96");
assert(!!eidasSanctum.lair && eidasSanctum.lair.monsterId === 'eidas_ascendant' && eidasSanctum.lair.minLevel === 100, "Eidas's Sanctum carries the eidas_ascendant lair (THE FINAL BOSS) gated at minLevel 100");
// No new settlement for Band F — Skyspire Landing (Band E, v1.6 P4 CF-1) is still the last hub
// before the final push.
['shop', 'inn', 'vault', 'academy', 'shrine', 'tavern'].forEach(function (t) {
  assert(!!Game.World.getFacility(skyspireLanding, t), 'Skyspire Landing still has facility: ' + t);
});
// No gap wider than the archived ±5 XP/loot cutoff between the two hunting bands' monster levels.
var moonBridgeLevels = moonBridge.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var eidasSanctumLevels = eidasSanctum.monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxMoonBridgeLevel = Math.max.apply(null, moonBridgeLevels);
var minEidasSanctumLevel = Math.min.apply(null, eidasSanctumLevels);
assert(minEidasSanctumLevel - maxMoonBridgeLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between The Moon-Bridge (max lvl ' + maxMoonBridgeLevel + ') and Eidas\'s Sanctum (min lvl ' + minEidasSanctumLevel + ')');
// Also no gap wider than the cutoff versus the PRIOR band's top hunting area (Skyspire Upper
// Spans, max lvl 89), confirming continuous coverage across the Band E/F seam, and that Band F's
// minLevel 91 stays within ±5 of Band E's top area (Skyspire Upper Spans, minLevel 86).
var upperSpansLevelsForGap = Game.World.getArea('skyspire_upper_spans').monsters.map(function (mid) { return Game.Battle.getMonsterDef(mid).level; });
var maxUpperSpansLevel = Math.max.apply(null, upperSpansLevelsForGap);
var minMoonBridgeLevel = Math.min.apply(null, moonBridgeLevels);
assert(minMoonBridgeLevel - maxUpperSpansLevel < BALANCE.XP_LOOT_CUTOFF_LEVELS, 'no gap wider than the ±5 XP/loot cutoff between Skyspire Upper Spans (max lvl ' + maxUpperSpansLevel + ') and The Moon-Bridge (min lvl ' + minMoonBridgeLevel + ')');
assert(moonBridge.minLevel - skyspireUpperSpans.minLevel <= BALANCE.XP_LOOT_CUTOFF_LEVELS, 'Band F\'s Moon-Bridge minLevel (91) stays within the ±5 cutoff of Band E\'s top area minLevel (Skyspire Upper Spans, 86)');
// v1.6 P4 CF-1: Skyspire Landing's shop stocks Band F's tapered gear/consumables too (the last
// stock refresh before the final push) — MOVED from Frosthold Waystation.
['sword_redmoon_blade', 'shield_redmoon_aegis', 'crystal_hclass_1', 'sphere_hclass_1', 'stone_energy_moonbridge'].forEach(function (iid) {
  assert(skyspireLandingShop.stock.indexOf(iid) !== -1, 'Skyspire Landing shop stocks Band F gear/consumable: ' + iid);
  assert(!!Game.Inventory.getItem(iid), 'Band F shop stock item resolves: ' + iid);
  assert(frostholdShopNoBandE.stock.indexOf(iid) === -1, 'Frosthold Waystation no longer stocks Band F gear/consumable (moved, not duplicated): ' + iid);
});
// Travel connectivity: same mechanism as Bands A-E (js/ui/screen-explore.js renderExplore lists ALL
// areas, gated only by Game.World.travelTo's level check) — a level-91 character standing
// anywhere must be able to reach The Moon-Bridge directly.
var connCheckF = makeCharacter({ name: 'ConnectivityTestF' });
connCheckF.level = 90;
var connBlockedF = Game.World.travelTo('moon_bridge');
assert(connBlockedF.ok === false, 'a level-90 character cannot yet reach The Moon-Bridge');
connCheckF.level = 91;
var connAllowedF = Game.World.travelTo('moon_bridge');
assert(connAllowedF.ok === true, 'a fresh level-91 character reaches The Moon-Bridge directly (no adjacency graph): ' + connAllowedF.message);
assert(connCheckF.currentLocation === 'moon_bridge', 'currentLocation updated to The Moon-Bridge');
var connToSanctumBlocked = Game.World.travelTo('eidas_sanctum');
assert(connToSanctumBlocked.ok === false, "level 91 cannot yet reach Eidas's Sanctum (minLevel 96)");
connCheckF.level = 96;
var connToSanctum = Game.World.travelTo('eidas_sanctum');
assert(connToSanctum.ok === true, "level 96 reaches Eidas's Sanctum directly from The Moon-Bridge");

// =================== Test 0i-2 (v1.6 P4 CF-1): connectivity sweep — every Band E/F shop item id
// is reachable (sold at Skyspire Landing, a travel-reachable town), and none is stranded. ===================
console.log('\n=== Test 0i-2: CF-1 connectivity sweep — every Skyspire Landing shop item resolves and the town is reachable ===');
assert(skyspireLandingShop.stock.length > 0, 'Skyspire Landing shop has stock');
skyspireLandingShop.stock.forEach(function (iid) {
  assert(!!Game.Inventory.getItem(iid), 'Skyspire Landing shop item id resolves to a real item: ' + iid);
});
// Reachability re-confirmed: a fresh level-85 character (the town's own minLevel) can travel
// straight there and therefore buy everything in its stock — no shop item is stranded.
var connSweepChar = makeCharacter({ name: 'CF1SweepTest' });
connSweepChar.level = 85;
var sweepTravel = Game.World.travelTo('skyspire_landing');
assert(sweepTravel.ok === true, 'a fresh level-85 character reaches Skyspire Landing directly: ' + sweepTravel.message);

// =================== Test 0j: v1.4 P4 (G4b) — Provisions pricing guardrail + shop/forage placement ===================
console.log('\n=== Test 0j: sold provisions stay STRICTLY below crystal_energy_shard/stone_energy_*\'s energy-per-gold; shop + forage-only placement ===');
var ENERGY_REFERENCE_IDS = ['crystal_energy_shard', 'stone_energy_lesser', 'stone_energy_greater',
  'stone_energy_kuraan', 'stone_energy_majiku', 'stone_energy_frosthold', 'stone_energy_wellspring',
  'stone_energy_skyspire', 'stone_energy_moonbridge'];
var energyRatios = ENERGY_REFERENCE_IDS.map(function (id) {
  var item = Game.Inventory.getItem(id);
  assert(!!item && item.energyRestore && item.value, 'energy reference item resolves with energyRestore+value: ' + id);
  return { id: id, ratio: item.energyRestore / item.value };
});
var SOLD_PROVISION_IDS = ['provision_trail_rations', 'provision_honeyed_mead', 'provision_spice_tea'];
SOLD_PROVISION_IDS.forEach(function (pid) {
  var pItem = Game.Inventory.getItem(pid);
  assert(!!pItem, 'provision item exists: ' + pid);
  var pRatio = pItem.energyRestore / pItem.value;
  energyRatios.forEach(function (ref) {
    assert(pRatio < ref.ratio, pid + ' energy-per-gold (' + pRatio.toFixed(4) + ') is STRICTLY below ' + ref.id + '\'s (' + ref.ratio.toFixed(4) + ')');
  });
});

// Sold provisions appear in Eldor/Ju`Mak/Laik/Saratus town shops (early/mid tier, per spec G4b).
['eldor', 'jumak_village', 'laik', 'saratus'].forEach(function (areaId) {
  var area = Game.World.getArea(areaId);
  var shop = Game.World.getFacility(area, 'shop');
  assert(!!shop, areaId + ' has a shop facility');
  SOLD_PROVISION_IDS.forEach(function (pid) {
    assert(shop.stock.indexOf(pid) !== -1, areaId + ' shop stocks ' + pid);
  });
});

// Forager's Bundle is forage-only: never present in ANY town's shop or exchange stock.
Game.Data.areas.forEach(function (a) {
  (a.facilities || []).forEach(function (f) {
    (f.stock || []).forEach(function (entry) {
      var iid = (typeof entry === 'string') ? entry : entry.itemId;
      assert(iid !== 'provision_foragers_bundle', 'provision_foragers_bundle never appears in a shop/exchange stock (' + a.id + ' ' + f.type + ')');
    });
  });
});
// ...but it DOES appear in at least one area's forage table.
var bundleForaged = Game.Data.areas.some(function (a) { return (a.forage || []).indexOf('provision_foragers_bundle') !== -1; });
assert(bundleForaged, 'provision_foragers_bundle appears in at least one hunting area\'s forage table');

// =================== Test 1: new character starts by race (v1.2 Phase 3 Content-A) ===================
console.log('\n=== Test 1: new character defaults (Human -> Eldor, Arkan -> Saratus) ===');
var c1 = makeCharacter({ name: 'Fresh' });
assert(c1.currentLocation === 'eldor', 'new Human character starts in eldor');
assert(c1.vault && c1.vault.platinum === 0 && c1.vault.gold === 0 && c1.vault.items.length === 0, 'new character has empty vault');
assert(Array.isArray(c1.shrineBuffs) && c1.shrineBuffs.length === 0, 'new character has no shrine buffs');

var c1arkan = makeCharacter({ name: 'FreshArkan', race: 'Arkan' });
assert(c1arkan.currentLocation === 'saratus', 'new Arkan character starts in saratus (Arkan.md: their archived capital)');

// =================== Test 1b (v1.3.1 fix 4): home-town exemption to travelTo's minLevel gate ===================
console.log('\n=== Test 1b: L1 Arkan can travel to Saratus (home town, minLevel 14); L1 non-Arkan cannot ===');
assert(Game.Character.homeTownId(c1arkan) === 'saratus', 'Game.Character.homeTownId reports saratus for an Arkan');
var resArkanLeave = Game.World.travelTo('eldor'); // leave home town first so travelTo below actually exercises the gate
assert(resArkanLeave.ok === true, 'sanity: Arkan can travel away from Saratus to Eldor (minLevel 0)');
var resArkanHome = Game.World.travelTo('saratus');
assert(resArkanHome.ok === true, 'L1 Arkan travels back to Saratus (home town) despite being far under its minLevel 14: ' + resArkanHome.message);
assert(c1arkan.currentLocation === 'saratus', 'Arkan back in Saratus');

var cHumanBlocked = makeCharacter({ name: 'HumanBlockedTest' });
assert(Game.Character.homeTownId(cHumanBlocked) === 'eldor', 'Game.Character.homeTownId reports eldor for a Human');
var resHumanBlocked = Game.World.travelTo('saratus');
assert(resHumanBlocked.ok === false && /Requires Level 14/.test(resHumanBlocked.message), 'L1 Human (Saratus is not their home town) still blocked: ' + resHumanBlocked.message);

// =================== Test 1c (v1.7 Phase U): Destinations UI mirrors the home-town exemption ===
// js/ui/screen-explore.js renderExplore computes its own isHome/locked check (mirroring travelTo's, not
// calling it) — this exercises THAT code path, distinct from the core-logic checks above.
console.log('\n=== Test 1c: Explore\'s Destinations card grid shows Saratus unlocked for an Arkan below L14, locked for a Human ===');
Game.state.character = c1arkan; // currently in saratus (home town) after Test 1b above
var arkanMoveAway = Game.World.travelTo('eldor'); // leave so Saratus appears as a destination card
assert(arkanMoveAway.ok === true, 'sanity: Arkan leaves Saratus for Eldor ahead of the Destinations render check');
Game.state.battle = null;
Game.Screens.navigate('explore');
var arkanDestCards = document.getElementById('maincontent').queryAllByClass('dest-card');
var arkanSaratusCard = arkanDestCards.filter(function (card) { return card.textContent.indexOf('Saratus') !== -1; })[0];
assert(!!arkanSaratusCard, 'Saratus destination card renders for the Arkan (L1, below its own minLevel 14)');
if (arkanSaratusCard) {
  assert(arkanSaratusCard.textContent.indexOf('Requires Level') === -1, 'Arkan sees NO "Requires Level" lock text on the Saratus card (home-town exemption)');
  var arkanExploreBtns = arkanSaratusCard.queryAllByTag('button').filter(function (b) { return b.textContent === 'Explore'; });
  assert(arkanExploreBtns.length === 1, 'Arkan sees an Explore button on the Saratus card despite being under minLevel 14');
}

Game.state.character = cHumanBlocked; // starts in eldor, Saratus is NOT this character's home town
Game.state.battle = null;
Game.Screens.navigate('explore');
var humanDestCards = document.getElementById('maincontent').queryAllByClass('dest-card');
var humanSaratusCard = humanDestCards.filter(function (card) { return card.textContent.indexOf('Saratus') !== -1; })[0];
assert(!!humanSaratusCard, 'Saratus destination card renders for the Human too');
if (humanSaratusCard) {
  assert(humanSaratusCard.textContent.indexOf('Requires Level 14') !== -1, 'Human (not home town) sees the "Requires Level 14" lock text on the Saratus card');
  var humanExploreBtns = humanSaratusCard.queryAllByTag('button').filter(function (b) { return b.textContent === 'Explore'; });
  assert(humanExploreBtns.length === 0, 'Human sees NO Explore button on the locked Saratus card');
}

// makeCharacter's Game.Character.create() call sets Game.state.character as a side effect —
// restore it to c1 so Test 2 below (which drives Game.World.travelTo off Game.state.character)
// continues to operate on the character it expects.
Game.state.character = c1;

// =================== Test 2: travelTo gating ===================
console.log('\n=== Test 2: travelTo level gate ===');
var res2a = Game.World.travelTo('estari_ruins'); // minLevel 4, player level 1
assert(res2a.ok === false && /Requires Level 4/.test(res2a.message), 'travel blocked under-leveled: ' + res2a.message);
assert(c1.currentLocation === 'eldor', 'location unchanged after blocked travel');

var res2b = Game.World.travelTo('plains_of_averast'); // minLevel 1
assert(res2b.ok === true, 'travel succeeds when leveled: ' + res2b.message);
assert(c1.currentLocation === 'plains_of_averast', 'location updated after successful travel');

// blocked during battle
setRng(fixedRng(0.99));
Game.Battle.start('plains_field_rat');
var res2c = Game.World.travelTo('eldor');
assert(res2c.ok === false && /battle/i.test(res2c.message), 'travel blocked during battle: ' + res2c.message);
Game.Battle.flee();
Game.Battle.endBattle();

// =================== Test 3: camp ===================
console.log('\n=== Test 3: camp restores tent-scaled HP/Energy, hunting-only ===');
var c3 = makeCharacter({ name: 'CampTest' });
Game.World.travelTo('plains_of_averast');
c3.hitPoints = 1;
c3.energy = 1;
// remove starter tent to test the no-tent fraction
var tentIdx = c3.inventory.indexOf('tent_ragged_bedroll');
if (tentIdx !== -1) c3.inventory.splice(tentIdx, 1);
var res3 = Game.World.camp();
assert(res3.ok === true, 'camp succeeds in hunting area: ' + res3.message);
var expectedHp = Math.min(c3.hitPointsMax, 1 + Math.round(c3.hitPointsMax * BALANCE.CAMP_HEAL_NO_TENT));
assert(c3.hitPoints === expectedHp, 'no-tent camp restores ' + BALANCE.CAMP_HEAL_NO_TENT + ' fraction: got ' + c3.hitPoints + ', expected ' + expectedHp);

// with a tent, restores more
var c3b = makeCharacter({ name: 'CampTentTest' });
Game.World.travelTo('plains_of_averast');
c3b.hitPoints = 1;
c3b.energy = 1;
Game.Inventory.addItem(c3b, 'tent_travelers_tent'); // v1.6 P3 EI-6: tentQuality 0.5 -> 0.35 (rung 2/6 of the LOCKED ladder, SPEC-V1.6-REBALANCE.md §6.2)
var res3b = Game.World.camp();
var expectedHp3b = Math.min(c3b.hitPointsMax, 1 + Math.round(c3b.hitPointsMax * 0.35));
assert(c3b.hitPoints === expectedHp3b, 'better tent restores more HP: got ' + c3b.hitPoints + ', expected ' + expectedHp3b);

// camp fails in town
var c3c = makeCharacter({ name: 'CampTownTest' });
var res3c = Game.World.camp();
assert(res3c.ok === false, 'camp fails in town: ' + res3c.message);

// =================== Test 3d: camping risk (Inn vs Camp real decision) ===================
// archived: reference/forum/t-756.md — player: "those damn thieves keep taking all my damn gold
// whenever I try to rest [camping]"; Nerevar: "you should use the vault to prevent your gold from
// being stolen while camping." Event roll goes through the same Game.Battle._rng() stub camp()'s
// heal step already used (heal is NOT stubbed — it's deterministic math — only the risk roll is).
console.log('\n=== Test 3d: camp risk — no-event, robbery, zero-gold escalation, ambush ===');

// no-event path: high roll on the event check -> heals exactly as before, event: 'none'
var c3d = makeCharacter({ name: 'CampRiskNoEvent' });
Game.World.travelTo('plains_of_averast');
c3d.hitPoints = 1; c3d.energy = 1;
setRng(fixedRng(0.99)); // event roll: 0.99 >= CAMP_EVENT_CHANCE (0.35) -> no event
var res3d = Game.World.camp();
assert(res3d.ok === true && res3d.event === 'none', 'camp: high roll -> no event: ' + JSON.stringify(res3d));
var quality3d = Game.World.bestTentQuality(c3d);
var expectedHp3d = Math.min(c3d.hitPointsMax, 1 + Math.round(c3d.hitPointsMax * quality3d));
assert(c3d.hitPoints === expectedHp3d, 'camp: no-event path still heals the normal tent-scaled amount: got ' + c3d.hitPoints + ', expected ' + expectedHp3d);

// robbery path: low event roll, low robbery-vs-ambush roll, carrying gold > 0
var c3e = makeCharacter({ name: 'CampRiskRobbery' });
Game.World.travelTo('plains_of_averast');
Game.Character.addGold(c3e, 100);
Game.World.depositGold(40); // move some to the Vault first — should stay untouched by the robbery
c3e.hitPoints = 1; c3e.energy = 1;
var carriedBefore3e = Game.Character.goldTotalAsGold(c3e); // 60
var vaultBefore3e = c3e.vault.platinum * BALANCE.GOLD_PER_PLATINUM + c3e.vault.gold; // 40
setRng(seqRng([0.0, 0.0], 0.99)); // event roll forces an event; robbery-vs-ambush roll forces robbery
var res3e = Game.World.camp();
assert(res3e.ok === true && res3e.event === 'robbery', 'camp: forced event+robbery roll -> robbery: ' + JSON.stringify(res3e));
var expectedStolen3e = Math.ceil(carriedBefore3e * BALANCE.CAMP_ROBBERY_GOLD_FRACTION);
assert(res3e.stolen === expectedStolen3e, 'camp: robbery steals ceil(carried * fraction): expected ' + expectedStolen3e + ', got ' + res3e.stolen);
assert(Game.Character.goldTotalAsGold(c3e) === carriedBefore3e - expectedStolen3e, 'camp: carried gold reduced by exactly the stolen amount');
assert((c3e.vault.platinum * BALANCE.GOLD_PER_PLATINUM + c3e.vault.gold) === vaultBefore3e, 'camp: vault gold untouched by robbery');
assert(/vault/i.test(res3e.message), 'camp: robbery message mentions the Vault: ' + res3e.message);
var quality3e = Game.World.bestTentQuality(c3e);
var expectedHp3e = Math.min(c3e.hitPointsMax, 1 + Math.round(c3e.hitPointsMax * quality3e));
assert(c3e.hitPoints === expectedHp3e, 'camp: HP still restored on a robbery — heal applies before the risk roll: got ' + c3e.hitPoints + ', expected ' + expectedHp3e);

// zero carried gold: a robbery roll escalates straight to an ambush instead (thieves find nothing)
var c3f = makeCharacter({ name: 'CampRiskZeroGoldEscalation' });
Game.World.travelTo('plains_of_averast');
c3f.gold = 0; c3f.platinum = 0;
c3f.hitPoints = 1; c3f.energy = 1;
setRng(seqRng([0.0, 0.0, 0.0], 0.99)); // event roll forces event; robbery-vs-ambush roll forces the robbery branch; pool-pick roll picks the first pool entry
var res3f = Game.World.camp();
assert(res3f.ok === true && res3f.event === 'ambush', 'camp: robbery roll with 0 carried gold escalates to ambush: ' + JSON.stringify(res3f));
assert(Game.state.battle !== null && Game.state.battle.phase === 'active', 'camp: zero-gold escalation starts a real battle');
var areaPlains3f = Game.World.getArea('plains_of_averast');
assert(areaPlains3f.monsters.indexOf(res3f.monsterId) !== -1, 'camp: escalated-ambush monster comes from the area\'s non-boss pool');
assert(!Game.state.battle.monster.champion, 'camp: ambush is never a Champion encounter');
Game.Battle.flee();
Game.Battle.endBattle();

// direct ambush path (high robbery-vs-ambush roll), carrying gold > 0 so it's unambiguously NOT
// the zero-gold-escalation path above.
var c3g = makeCharacter({ name: 'CampRiskDirectAmbush' });
Game.World.travelTo('plains_of_averast');
Game.Character.addGold(c3g, 50);
c3g.hitPoints = 1; c3g.energy = 1;
setRng(seqRng([0.0, 0.99, 0.0], 0.99)); // event roll forces event; robbery-vs-ambush roll forces the ambush branch (>= CAMP_ROBBERY_WEIGHT); pool-pick picks the first pool entry
var res3g = Game.World.camp();
assert(res3g.ok === true && res3g.event === 'ambush', 'camp: high robbery-vs-ambush roll -> direct ambush: ' + JSON.stringify(res3g));
assert(Game.state.battle !== null, 'camp: direct ambush starts a battle');
assert(Game.state.battle.ambush === true, 'camp: battle is flagged as an ambush');
assert(Game.state.battle.playerFirst === false, 'camp: ambush always gives the monster first strike regardless of Dexterity');
assert(/ambushed/i.test(Game.state.battle.log.join(' ')), 'camp: ambush battle logs a distinct "ambushed" line');
assert(!Game.state.battle.monster.champion, 'camp: direct ambush is never a Champion encounter');
assert(Game.Character.goldTotalAsGold(c3g) === 50, 'camp: carried gold untouched on an ambush (no robbery occurred)');
Game.Battle.flee();
Game.Battle.endBattle();

// =================== Test 3h: v1.4 P4 (G4) — Forage ===================
// archived concept: reference/forum/t-449.md ("Luck determines what kind of items you can Forage
// for"); [revised] keying (no Luck stat) — availability instead follows the area's own
// `forage: [itemIds]` table. Same risk profile as camp() (rollRiskEvent, js/core/world.js), no
// HP/Energy recovery, hunting-areas-only.
console.log('\n=== Test 3h: Game.World.forage() — success/failure, second-item roll, weight overflow, shared camp risk, hunting-area-only ===');

// hunting-area-only gate: a town refuses.
var c3h0 = makeCharacter({ name: 'ForageTownGate' });
var resForageTown = Game.World.forage();
assert(resForageTown.ok === false, 'forage() refuses in a town (eldor)');

// failure path: success roll misses -> no yield, HP/Energy untouched, risk roll still happens.
var c3h1 = makeCharacter({ name: 'ForageFail' });
Game.World.travelTo('plains_of_averast');
c3h1.hitPoints = 1; c3h1.energy = 1;
setRng(seqRng([0.99, 0.99], 0.99)); // yield-success roll misses (0.99 >= FORAGE_SUCCESS 0.70); event roll then also misses
var resForage1 = Game.World.forage();
assert(resForage1.ok === true && resForage1.event === 'none', 'forage: missed yield roll -> ok, no event: ' + JSON.stringify(resForage1));
assert(resForage1.message.indexOf('nothing worth keeping') !== -1, 'forage: honest "nothing worth keeping" message on a missed yield');
assert(c3h1.hitPoints === 1 && c3h1.energy === 1, 'forage() never restores HP or Energy (unlike camp())');

// success path, no second item: yields exactly one table member, no HP/Energy change.
var c3h2 = makeCharacter({ name: 'ForageSuccessOne' });
Game.World.travelTo('plains_of_averast');
c3h2.hitPoints = 1; c3h2.energy = 1;
var plainsForage = Game.World.getArea('plains_of_averast').forage;
setRng(seqRng([0.0, 0.0, 0.99, 0.99], 0.99)); // yield-success hits; pick-roll picks table[0]; second-item roll misses (0.99 >= 0.30); event roll misses
var resForage2 = Game.World.forage();
assert(resForage2.ok === true, 'forage: success path ok');
var firstItem = Game.Inventory.getItem(plainsForage[0]);
assert(resForage2.message.indexOf(firstItem.name) !== -1, 'forage: message names the yielded item (' + firstItem.name + '): ' + resForage2.message);
assert(c3h2.inventory.indexOf(plainsForage[0]) !== -1, 'forage: yielded item actually added to inventory');
assert(c3h2.hitPoints === 1 && c3h2.energy === 1, 'forage: still no HP/Energy change on a success');

// yields only table members: run several successful forages and confirm every yielded id is a
// member of the area's own forage table (never an off-table id).
var c3h3 = makeCharacter({ name: 'ForageOnlyTableMembers' });
Game.World.travelTo('plains_of_averast');
var invStartLen3h3 = c3h3.inventory.length; // starter-kit items already present are not forage yields
for (var f3 = 0; f3 < 15; f3++) {
  setRng(seqRng([0.0, Math.random(), 0.99, 0.99], 0.99));
  Game.World.forage();
}
c3h3.inventory.slice(invStartLen3h3).forEach(function (iid) {
  assert(plainsForage.indexOf(iid) !== -1, 'forage: yielded item ' + iid + ' is a member of the area\'s own forage table');
});

// second-item roll: success roll hits AND the second-item roll hits -> two items yielded.
var c3h4 = makeCharacter({ name: 'ForageSecondItem' });
Game.World.travelTo('plains_of_averast');
setRng(seqRng([0.0, 0.0, 0.0, 0.0, 0.99], 0.99)); // yield hits; pick table[0]; second-item roll hits (0.0 < 0.30); pick table[0] again; event roll misses
var resForage4 = Game.World.forage();
assert(resForage4.ok === true, 'forage: second-item path ok');
var yieldedCount4 = c3h4.inventory.filter(function (iid) { return iid === plainsForage[0]; }).length;
assert(yieldedCount4 === 2, 'forage: a hit second-item roll yields a SECOND item this attempt, got count ' + yieldedCount4);

// weight overflow: never blocks the whole forage — an honest "couldn't carry everything" note,
// but the attempt still resolves ok and the risk roll below still runs.
var c3h5 = makeCharacter({ name: 'ForageOverflow' });
Game.World.travelTo('plains_of_averast');
// Fill inventory to exactly at capacity so the yielded item cannot fit.
while (Game.Inventory.currentWeight(c3h5) < Game.Inventory.carryCapacity(c3h5)) {
  c3h5.inventory.push('potion_minor_healing'); // weight 1 filler, cheap and plentiful
}
var invLenBefore5 = c3h5.inventory.length;
setRng(seqRng([0.0, 0.0, 0.99, 0.99], 0.99)); // yield hits; pick table[0]; second-item roll misses; event roll misses
var resForage5 = Game.World.forage();
assert(resForage5.ok === true, 'forage: weight overflow never blocks the whole attempt — still ok');
assert(resForage5.message.indexOf('couldn\'t carry everything') !== -1, 'forage: honest overflow message: ' + resForage5.message);
assert(c3h5.inventory.length === invLenBefore5, 'forage: the overflowing item was NOT added to inventory');

// shared risk profile: robbery (same constants/ordering as camp()'s Test 3d/3e/3f/3g).
var c3h6 = makeCharacter({ name: 'ForageRiskRobbery' });
Game.World.travelTo('plains_of_averast');
Game.Character.addGold(c3h6, 100);
var carriedBefore3h6 = Game.Character.goldTotalAsGold(c3h6);
setRng(seqRng([0.99, 0.0, 0.0], 0.99)); // yield-success roll misses; event roll forces an event; robbery-vs-ambush roll forces robbery
var resForage6 = Game.World.forage();
assert(resForage6.ok === true && resForage6.event === 'robbery', 'forage: shares camp\'s robbery event: ' + JSON.stringify(resForage6));
var expectedStolen3h6 = Math.ceil(carriedBefore3h6 * BALANCE.CAMP_ROBBERY_GOLD_FRACTION);
assert(resForage6.stolen === expectedStolen3h6, 'forage: robbery steals ceil(carried x CAMP_ROBBERY_GOLD_FRACTION), same formula as camp()');
assert(Game.Character.goldTotalAsGold(c3h6) === carriedBefore3h6 - expectedStolen3h6, 'forage: carried gold reduced by exactly the stolen amount');

// shared risk profile: ambush returns a live battle, same as camp()'s.
var c3h7 = makeCharacter({ name: 'ForageRiskAmbush' });
Game.World.travelTo('plains_of_averast');
Game.Character.addGold(c3h7, 50);
setRng(seqRng([0.99, 0.0, 0.99, 0.0], 0.99)); // yield misses; event roll forces an event; robbery-vs-ambush roll forces ambush; pool-pick picks the first entry
var resForage7 = Game.World.forage();
assert(resForage7.ok === true && resForage7.event === 'ambush', 'forage: shares camp\'s ambush event: ' + JSON.stringify(resForage7));
assert(Game.state.battle !== null && Game.state.battle.phase === 'active', 'forage: ambush returns a LIVE battle');
assert(Game.state.battle.ambush === true, 'forage: the battle is flagged as an ambush (monster strikes first)');
var areaPlains3h7 = Game.World.getArea('plains_of_averast');
assert(areaPlains3h7.monsters.indexOf(resForage7.monsterId) !== -1, 'forage: ambush monster comes from the area\'s own non-boss pool');
Game.Battle.flee();
Game.Battle.endBattle();

// =================== Test 4: inn rest ===================
console.log('\n=== Test 4: innRest charges fee, restores, resets fury ===');
var c4 = makeCharacter({ name: 'InnTest' });
Game.Character.addGold(c4, 100);
c4.hitPoints = 1;
c4.energy = 1;
c4.fury = 7;
var goldBefore4 = Game.Character.goldTotalAsGold(c4);
var expectedFee = BALANCE.INN_FEE_BASE + BALANCE.INN_FEE_PER_LEVEL * c4.level;
var res4 = Game.World.innRest();
assert(res4.ok === true, 'innRest succeeds in Eldor: ' + res4.message);
assert(Game.Character.goldTotalAsGold(c4) === goldBefore4 - expectedFee, 'inn fee charged: expected ' + expectedFee);
assert(c4.hitPoints === c4.hitPointsMax && c4.energy === c4.energyMax, 'HP/Energy fully restored');
assert(c4.fury === 0, 'fury reset by inn rest');

// insufficient gold
var c4b = makeCharacter({ name: 'PoorTest' });
c4b.gold = 0; c4b.platinum = 0;
var res4b = Game.World.innRest();
assert(res4b.ok === false, 'innRest fails without enough gold');

// no inn in hunting area
var c4c = makeCharacter({ name: 'NoInnTest' });
Game.Character.addGold(c4c, 100);
Game.World.travelTo('plains_of_averast');
var res4c = Game.World.innRest();
assert(res4c.ok === false && /Inn/.test(res4c.message), 'no Inn in hunting area: ' + res4c.message);

// =================== Test 4b: Haunting halves camp healing but NOT Inn rest, and Inn does not cure ===================
console.log('\n=== Test 4b: Haunting halves camp recovery (not Inn); Inn rest does not cure Haunting ===');
var c4d = makeCharacter({ name: 'HauntedCampTest' });
Game.World.travelTo('plains_of_averast');
Game.Character.addAffliction(c4d, 'haunting');
c4d.hitPoints = 1; c4d.energy = 1;
var tentIdx4d = c4d.inventory.indexOf('tent_ragged_bedroll');
if (tentIdx4d !== -1) c4d.inventory.splice(tentIdx4d, 1); // no-tent fraction, matches Test 3's baseline
setRng(fixedRng(0.99)); // no camp event
var res4d = Game.World.camp();
assert(res4d.ok === true, 'camp succeeds while Haunted: ' + res4d.message);
var unhaltedHp4d = Math.round(c4d.hitPointsMax * BALANCE.CAMP_HEAL_NO_TENT);
var expectedHauntedHp4d = 1 + Math.max(1, Math.round(unhaltedHp4d * BALANCE.HAUNTING_HEAL_MULT));
assert(c4d.hitPoints === expectedHauntedHp4d, 'Haunting halves camp HP recovery: got ' + c4d.hitPoints + ', expected ' + expectedHauntedHp4d + ' (unhalved would be ' + (1 + unhaltedHp4d) + ')');

// Inn rest is NOT halved (rest, not healing) and does NOT cure the Haunting.
var c4e = makeCharacter({ name: 'HauntedInnTest' });
Game.Character.addAffliction(c4e, 'haunting');
Game.Character.addGold(c4e, 100);
c4e.hitPoints = 1; c4e.energy = 1;
var res4e = Game.World.innRest();
assert(res4e.ok === true, 'innRest succeeds while Haunted: ' + res4e.message);
assert(c4e.hitPoints === c4e.hitPointsMax && c4e.energy === c4e.energyMax, 'Inn rest restores HP/Energy fully even while Haunted (not halved)');
assert(Game.Character.hasAffliction(c4e, 'haunting'), 'Inn rest does NOT cure Haunting');

// =================== Test 4c: Cleanse Haunting (Spirit Shrine service) ===================
console.log('\n=== Test 4c: cleanseHaunting charges fee, removes the affliction, only offered while Haunted ===');
var c4f = makeCharacter({ name: 'CleanseTest' });
var resNotHaunted4f = Game.World.cleanseHaunting();
assert(resNotHaunted4f.ok === false && /not Haunted/i.test(resNotHaunted4f.message), 'cleanseHaunting refuses when not Haunted: ' + resNotHaunted4f.message);

Game.Character.addAffliction(c4f, 'haunting');
Game.Character.addGold(c4f, 0);
var resPoor4f = Game.World.cleanseHaunting();
assert(resPoor4f.ok === false, 'cleanseHaunting fails without enough gold');
assert(Game.Character.hasAffliction(c4f, 'haunting'), 'still Haunted after a failed cleanse attempt');

var expectedCleanseFee4f = BALANCE.HAUNTING_CLEANSE_FEE_BASE + BALANCE.HAUNTING_CLEANSE_FEE_PER_LEVEL * c4f.level;
assert(Game.World.cleanseHauntingFee(c4f) === expectedCleanseFee4f, 'cleanseHauntingFee = BASE + PER_LEVEL*level: got ' + Game.World.cleanseHauntingFee(c4f));
Game.Character.addGold(c4f, expectedCleanseFee4f);
var goldBefore4f = Game.Character.goldTotalAsGold(c4f);
var resOk4f = Game.World.cleanseHaunting();
assert(resOk4f.ok === true, 'cleanseHaunting succeeds with enough gold: ' + resOk4f.message);
assert(!Game.Character.hasAffliction(c4f, 'haunting'), 'Haunting removed after a successful cleanse');
assert(Game.Character.goldTotalAsGold(c4f) === goldBefore4f - expectedCleanseFee4f, 'cleanse charged exactly its fee');

// no Spirit Shrine in Ju`Mak
var c4g = makeCharacter({ name: 'NoShrineCleanseTest' });
c4g.level = 6; // Ju`Mak Village gates travel at minLevel 6
Game.Character.addAffliction(c4g, 'haunting');
Game.Character.addGold(c4g, 1000);
Game.World.travelTo('jumak_village');
var resNoShrine4g = Game.World.cleanseHaunting();
assert(resNoShrine4g.ok === false && /Shrine/.test(resNoShrine4g.message), 'no Spirit Shrine in Ju`Mak: ' + resNoShrine4g.message);

// =================== Test 5: shop buy/sell ===================
console.log('\n=== Test 5: shop buy fails w/o gold or over capacity; sell pays 50% ===');
var c5 = makeCharacter({ name: 'ShopTest' });
c5.gold = 0; c5.platinum = 0;
var res5a = Game.World.buy('potion_minor_healing');
assert(res5a.ok === false && /afford/i.test(res5a.message), 'buy fails without gold: ' + res5a.message);

Game.Character.addGold(c5, 100);
var invBefore5 = c5.inventory.length;
var res5b = Game.World.buy('potion_minor_healing');
assert(res5b.ok === true, 'buy succeeds with gold: ' + res5b.message);
assert(c5.inventory.length === invBefore5 + 1, 'bought item added to inventory');
assert(Game.Character.goldTotalAsGold(c5) === 100 - Game.Inventory.getItem('potion_minor_healing').value, 'gold deducted by item value');

// over capacity
var c5b = makeCharacter({ name: 'HeavyShopTest' });
Game.Character.addGold(c5b, 10000);
// v1.6 P1 (CB-6, SPEC-V1.6-REBALANCE.md §6): carryCapacity now carries a flat base term
// (BALANCE.CARRY_CAPACITY_BASE=50), so strength=1 (old capacity 10) no longer forces a tiny
// capacity — force it deeply negative instead so the starter kit alone still overflows it.
// (buy() doesn't check levelReq/statReqs at all, only stock/gold/weight — so a stray purchase
// attempt at a non-negative capacity here would actually succeed and spend gold, contaminating
// the goldBeforeCap comparison below; go straight to the guaranteed-overflow capacity.)
c5b.strength = -1000;
var goldBeforeCap = Game.Character.goldTotalAsGold(c5b);
var res5d = Game.World.buy('tent_ragged_bedroll');
assert(res5d.ok === false && /weight/i.test(res5d.message), 'buy fails over capacity: ' + res5d.message);
assert(Game.Character.goldTotalAsGold(c5b) === goldBeforeCap, 'gold not charged when buy fails over capacity');

// sell: inventory only, not equipped; BALANCE.SHOP_SELL_RATE (v1.6 P3 EI-1: 0.5 -> 0.35)
var c5e = makeCharacter({ name: 'SellTest' });
var potion = 'potion_minor_healing';
Game.Inventory.addItem(c5e, potion);
var goldBefore5e = Game.Character.goldTotalAsGold(c5e);
var invCountBefore = c5e.inventory.filter(function (i) { return i === potion; }).length;
var res5e = Game.World.sell(potion);
assert(res5e.ok === true, 'sell succeeds: ' + res5e.message);
var expectedPayout = Math.floor(Game.Inventory.getItem(potion).value * BALANCE.SHOP_SELL_RATE);
assert(Game.Character.goldTotalAsGold(c5e) === goldBefore5e + expectedPayout, 'sell pays floor(value*SHOP_SELL_RATE): expected +' + expectedPayout);
assert(c5e.inventory.filter(function (i) { return i === potion; }).length === invCountBefore - 1, 'sold item removed from inventory');

// cannot sell equipped item
var c5f = makeCharacter({ name: 'SellEquippedTest' });
var weaponId = c5f.equipment.weapon;
assert(!!weaponId, 'sanity: starter weapon equipped');
var res5f = Game.World.sell(weaponId);
assert(res5f.ok === false, 'cannot sell an equipped item: ' + res5f.message);

// =================== Test 5b: v1.4 P2 (G1) — AA Exchange (buyAp) ===================
console.log('\n=== Test 5b: buyAp succeeds with enough AP, refuses when short on AP or over weight ===');
var c5g = makeCharacter({ name: 'ExchangeTest' });
c5g.level = 8; // Laik gates travel at minLevel 8
var travel5g = Game.World.travelTo('laik');
assert(travel5g.ok === true && c5g.currentLocation === 'laik', 'sanity: travelled to Laik');

// not sold here
var resNotSold5g = Game.World.buyAp('sword_arkan_runeblade');
assert(resNotSold5g.ok === false && /not sold here/i.test(resNotSold5g.message), 'buyAp refuses an item not on the exchange stock: ' + resNotSold5g.message);

// short on AP
c5g.ap = 0;
var cheapest5g = 'crystal_energy_shard'; // 15 AP in Laik's exchange stock (js/data/areas.js)
var resShort5g = Game.World.buyAp(cheapest5g);
assert(resShort5g.ok === false && /Advantage Points/i.test(resShort5g.message), 'buyAp refuses when short on AP: ' + resShort5g.message);
assert(c5g.inventory.indexOf(cheapest5g) === -1, 'nothing added when buyAp refuses for lack of AP');
assert(c5g.ap === 0, 'AP not spent when buyAp refuses for lack of AP');

// success
c5g.ap = 100;
var invBefore5g = c5g.inventory.length;
var resOk5g = Game.World.buyAp(cheapest5g);
assert(resOk5g.ok === true, 'buyAp succeeds with enough AP: ' + resOk5g.message);
assert(c5g.inventory.length === invBefore5g + 1, 'bought item added to inventory');
assert(c5g.inventory.indexOf(cheapest5g) !== -1, 'exchange item present in inventory');
assert(c5g.ap === 100 - 15, 'AP deducted by the exact costAp (15), got ' + c5g.ap);

// over capacity
var c5h = makeCharacter({ name: 'ExchangeCapacityTest' });
c5h.level = 8;
Game.World.travelTo('laik');
c5h.ap = 10000;
// v1.6 P1 (CB-6): carryCapacity now has a flat base term, so strength=0 no longer zeroes
// capacity — force it deeply negative (same pattern as Test 5's shop over-capacity case).
c5h.strength = -1000;
var apBefore5h = c5h.ap;
var invBefore5h = c5h.inventory.length;
var resCap5h = Game.World.buyAp('ap_boots_gold_plated'); // 140 AP, weight 5 -> too heavy at capacity 0
assert(resCap5h.ok === false && /weight/i.test(resCap5h.message), 'buyAp refuses over capacity: ' + resCap5h.message);
assert(c5h.ap === apBefore5h, 'AP not spent when buyAp fails over capacity');
assert(c5h.inventory.length === invBefore5h, 'nothing added when buyAp fails over capacity');

// =================== Test 6: vault ===================
console.log('\n=== Test 6: vault round-trips gold/items, withdraw blocked over capacity, weightless ===');
var c6 = makeCharacter({ name: 'VaultTest' });
Game.Character.addGold(c6, 50);
var res6a = Game.World.depositGold(30);
assert(res6a.ok === true, 'deposit gold succeeds: ' + res6a.message);
assert(c6.vault.gold === 30 || (c6.vault.platinum * 100 + c6.vault.gold) === 30, 'vault holds deposited gold');
assert(Game.Character.goldTotalAsGold(c6) === 20, 'personal gold reduced by deposit');

var res6b = Game.World.withdrawGold(30);
assert(res6b.ok === true, 'withdraw gold succeeds: ' + res6b.message);
assert(Game.Character.goldTotalAsGold(c6) === 50, 'personal gold restored after withdraw');
assert(c6.vault.platinum === 0 && c6.vault.gold === 0, 'vault empty after full withdraw');

var res6c = Game.World.withdrawGold(9999);
assert(res6c.ok === false, 'withdraw more than vault holds fails');

// item round-trip + weightless storage
var c6b = makeCharacter({ name: 'VaultItemTest' });
var weightBefore = Game.Inventory.currentWeight(c6b);
Game.Inventory.addItem(c6b, 'tent_travelers_tent');
var weightWithTent = Game.Inventory.currentWeight(c6b);
assert(weightWithTent > weightBefore, 'sanity: tent adds weight while in inventory');
var res6d = Game.World.depositItem('tent_travelers_tent');
assert(res6d.ok === true, 'deposit item succeeds: ' + res6d.message);
assert(c6b.vault.items.indexOf('tent_travelers_tent') !== -1, 'item present in vault');
assert(c6b.inventory.indexOf('tent_travelers_tent') === -1, 'item removed from inventory');
assert(Game.Inventory.currentWeight(c6b) === weightBefore, 'vaulted item does not count toward carried weight');

var res6e = Game.World.withdrawItem('tent_travelers_tent');
assert(res6e.ok === true, 'withdraw item succeeds: ' + res6e.message);
assert(c6b.inventory.indexOf('tent_travelers_tent') !== -1, 'item back in inventory after withdraw');

// withdraw blocked over capacity
var c6c = makeCharacter({ name: 'VaultCapTest' });
Game.Inventory.addItem(c6c, 'tent_travelers_tent');
Game.World.depositItem('tent_travelers_tent');
// v1.6 P1 (CB-6): carryCapacity now has a flat base term, so strength=0 no longer collapses
// capacity to ~0 — force it deeply negative instead.
c6c.strength = -1000;
var res6f = Game.World.withdrawItem('tent_travelers_tent');
assert(res6f.ok === false && /weight/i.test(res6f.message), 'withdraw blocked over capacity: ' + res6f.message);
assert(c6c.vault.items.indexOf('tent_travelers_tent') !== -1, 'item remains in vault after blocked withdraw');

// =================== Test 6d (v1.3.1 fix 8): vault ops gated on battle + Vault facility presence ===================
console.log('\n=== Test 6d: vault ops fail during a battle, and fail where there is no Vault facility ===');
var c6d = makeCharacter({ name: 'VaultGateTest' });
Game.Character.addGold(c6d, 100);
Game.Inventory.addItem(c6d, 'tent_travelers_tent');

// blocked during battle (mirrors buy/sell/innRest/camp/travelTo's existing battle gate)
setRng(fixedRng(0.99));
Game.Battle.start('plains_field_rat');
var resDepositGoldBattle = Game.World.depositGold(10);
assert(resDepositGoldBattle.ok === false && /battle/i.test(resDepositGoldBattle.message), 'depositGold blocked during battle: ' + resDepositGoldBattle.message);
var resWithdrawGoldBattle = Game.World.withdrawGold(10);
assert(resWithdrawGoldBattle.ok === false && /battle/i.test(resWithdrawGoldBattle.message), 'withdrawGold blocked during battle: ' + resWithdrawGoldBattle.message);
var resDepositItemBattle = Game.World.depositItem('tent_travelers_tent');
assert(resDepositItemBattle.ok === false && /battle/i.test(resDepositItemBattle.message), 'depositItem blocked during battle: ' + resDepositItemBattle.message);
var resWithdrawItemBattle = Game.World.withdrawItem('tent_travelers_tent');
assert(resWithdrawItemBattle.ok === false && /battle/i.test(resWithdrawItemBattle.message), 'withdrawItem blocked during battle: ' + resWithdrawItemBattle.message);
Game.Battle.flee();
Game.Battle.endBattle();

// blocked in an area without a Vault facility (mirrors learnTech/buyBuff's existing facility gate)
Game.World.travelTo('plains_of_averast'); // hunting area, no facilities at all
var resDepositGoldNoVault = Game.World.depositGold(10);
assert(resDepositGoldNoVault.ok === false && /Vault/.test(resDepositGoldNoVault.message), 'depositGold fails without a Vault facility: ' + resDepositGoldNoVault.message);
var resWithdrawGoldNoVault = Game.World.withdrawGold(10);
assert(resWithdrawGoldNoVault.ok === false && /Vault/.test(resWithdrawGoldNoVault.message), 'withdrawGold fails without a Vault facility: ' + resWithdrawGoldNoVault.message);
var resDepositItemNoVault = Game.World.depositItem('tent_travelers_tent');
assert(resDepositItemNoVault.ok === false && /Vault/.test(resDepositItemNoVault.message), 'depositItem fails without a Vault facility: ' + resDepositItemNoVault.message);
var resWithdrawItemNoVault = Game.World.withdrawItem('tent_travelers_tent');
assert(resWithdrawItemNoVault.ok === false && /Vault/.test(resWithdrawItemNoVault.message), 'withdrawItem fails without a Vault facility: ' + resWithdrawItemNoVault.message);

// =================== Test 7: Academy tech chain gating ===================
console.log('\n=== Test 7: Academy chain gating (Firebolt II requires Firebolt I + Evocation skillReq) ===');
var c7 = makeCharacter({ skills: { 'Evocation': 3 }, name: 'AcademyTest' });
c7.trainingPoints = 10;
// v1.13 (per-town Academy curricula, js/balance.js ACADEMY_SKILLREQ_CAP): rank II (skillReq 8) is
// taught at Ju`Mak Village, not in the starting city. This block tests CHAIN gating, so it stands
// in a town whose curriculum carries the rank; the curriculum gate itself is tests/test_academy.js.
c7.currentLocation = 'jumak_village';
assert(c7.techs.indexOf('tech_firebolt_1') !== -1, 'sanity: Firebolt I known via starter tech');
var check7a = Game.World.canLearn(c7, Game.Battle.getTech('tech_firebolt_2'));
assert(check7a.ok === false, 'Firebolt II blocked: Evocation skill too low (' + check7a.failures.join(' ') + ')');

c7.skills['Evocation'].level = 8; // meets skillReq 8
var check7b = Game.World.canLearn(c7, Game.Battle.getTech('tech_firebolt_2'));
assert(check7b.ok === true, 'Firebolt II learnable once Evocation >= 8 and rank 1 known');

var tpBefore7 = c7.trainingPoints;
var res7 = Game.World.learnTech('tech_firebolt_2');
assert(res7.ok === true, 'learnTech succeeds: ' + res7.message);
assert(c7.techs.indexOf('tech_firebolt_2') !== -1, 'Firebolt II added to known techs');
assert(c7.trainingPoints === tpBefore7 - Game.Battle.getTech('tech_firebolt_2').trainingCost, 'TP deducted by trainingCost');

// blocked without rank 1 known at all
var c7b = makeCharacter({ name: 'NoRank1Test' });
c7b.trainingPoints = 10;
c7b.skills['Evocation'].level = 10;
var check7c = Game.World.canLearn(c7b, Game.Battle.getTech('tech_firebolt_2'));
assert(check7c.ok === false, 'Firebolt II blocked without Firebolt I known: ' + check7c.failures.join(' '));

// no Academy in hunting area
var c7c = makeCharacter({ skills: { 'Evocation': 3 }, name: 'NoAcademyTest' });
c7c.trainingPoints = 10;
Game.World.travelTo('plains_of_averast');
var res7c = Game.World.learnTech('tech_firebolt_1');
assert(res7c.ok === false && /Academy/.test(res7c.message), 'no Academy in hunting area: ' + res7c.message);

// Feature C (user-directed): the same chain-gating model applies to the new weapon-tech chains
// (Cleave/Impale/Vital Strike/Flurry) — trainingCost 2/3/5, skillReq 0/6/12 for ranks I/II/III.
console.log('\n=== Test 7b: weapon-tech chain gating (Cleave II requires Cleave I + Swords 6) ===');
var c7d = makeCharacter({ skills: { 'Swords': 3 }, name: 'WeaponChainTest' });
c7d.trainingPoints = 10;
// v1.13: Cleave II (skillReq 6) -> Ju`Mak Village; Cleave III (skillReq 12) -> Saratus. Same
// reasoning as Test 7 above — chain gating under test, curriculum gate covered in test_academy.js.
c7d.currentLocation = 'jumak_village';
assert(c7d.techs.indexOf('tech_cleave_1') !== -1, 'sanity: Cleave I known via starter tech');
var check7d = Game.World.canLearn(c7d, Game.Battle.getTech('tech_cleave_2'));
assert(check7d.ok === false, 'Cleave II blocked: Swords skill too low (' + check7d.failures.join(' ') + ')');

c7d.skills['Swords'].level = 6; // meets skillReq 6
var check7e = Game.World.canLearn(c7d, Game.Battle.getTech('tech_cleave_2'));
assert(check7e.ok === true, 'Cleave II learnable once Swords >= 6 and Cleave I known');
var tpBefore7d = c7d.trainingPoints;
var res7d = Game.World.learnTech('tech_cleave_2');
assert(res7d.ok === true, 'learnTech succeeds: ' + res7d.message);
assert(c7d.techs.indexOf('tech_cleave_2') !== -1, 'Cleave II added to known techs');
assert(c7d.trainingPoints === tpBefore7d - Game.Battle.getTech('tech_cleave_2').trainingCost, 'TP deducted by trainingCost (' + Game.Battle.getTech('tech_cleave_2').trainingCost + ')');

// Cleave III requires Cleave II known + Swords 12
var check7f = Game.World.canLearn(c7d, Game.Battle.getTech('tech_cleave_3'));
assert(check7f.ok === false, 'Cleave III blocked: Swords skill (6) below skillReq 12: ' + check7f.failures.join(' '));
c7d.skills['Swords'].level = 12;
c7d.currentLocation = 'saratus'; // v1.13: rank III's curriculum town
var check7g = Game.World.canLearn(c7d, Game.Battle.getTech('tech_cleave_3'));
assert(check7g.ok === true, 'Cleave III learnable once Swords >= 12 and Cleave II known');

// blocked without rank 1 known at all (a Polearms build has no Cleave I)
var c7e = makeCharacter({ skills: { 'Polearms': 3 }, name: 'NoWeaponRank1Test' });
c7e.trainingPoints = 10;
c7e.skills['Swords'].level = 20;
var check7h = Game.World.canLearn(c7e, Game.Battle.getTech('tech_cleave_2'));
assert(check7h.ok === false, 'Cleave II blocked without Cleave I known: ' + check7h.failures.join(' '));

// =================== Test 7c (v1.3.1 fix 1): learnTech refuses a classOnly tech ===================
console.log('\n=== Test 7c: learnTech refuses a classOnly tech (Training-Points Academy path) and leaves trainingPoints numeric ===');
var c7f = makeCharacter({ name: 'ClassOnlyRejectTest' });
c7f.trainingPoints = 10;
var tpBefore7f = c7f.trainingPoints;
// tech_crushing_blow (js/data/techs.js) is classOnly: true — bought with Class Levels via
// Game.Classes.buyAbility, never with Training Points here. Before the fix, canLearn's
// `c.trainingPoints < tech.trainingCost` check passed vacuously (tech.trainingCost is undefined
// on a classOnly tech, and `x < undefined` is always false), so learnTech proceeded to
// `c.trainingPoints -= undefined`, corrupting it to NaN.
var res7f = Game.World.learnTech('tech_crushing_blow');
assert(res7f.ok === false, 'learnTech refuses a classOnly tech: ' + res7f.message);
assert(c7f.techs.indexOf('tech_crushing_blow') === -1, 'classOnly tech not added to known techs');
assert(c7f.trainingPoints === tpBefore7f, 'trainingPoints unchanged by the refusal');
assert(typeof c7f.trainingPoints === 'number' && !isNaN(c7f.trainingPoints), 'v1.3.1 fix 1: trainingPoints remains a real number (not NaN)');

// =================== Test 8: Spirit Shrine buffs ===================
console.log('\n=== Test 8: shrine buff deducts shards, modifies battle numbers, expires after 5 battle-ends ===');
var c8 = makeCharacter({ name: 'ShrineTest' });
Game.Character.addShards(c8, 50);
var armorBefore8 = Game.Character.getArmor(c8);
var res8 = Game.World.buyBuff('shrine_stoneskin');
assert(res8.ok === true, 'buyBuff succeeds: ' + res8.message);
assert(c8.animaShards === 50 - 15, 'shards deducted by shardCost');
var armorAfter8 = Game.Character.getArmor(c8);
assert(armorAfter8 === armorBefore8 + 3, 'Stoneskin adds +3 Armor: before ' + armorBefore8 + ', after ' + armorAfter8);
assert(c8.shrineBuffs.length === 1 && c8.shrineBuffs[0].battlesLeft === 5, 'buff stored with battlesLeft=5');

// expires after 5 battle-ends (win/loss/flee all count). Feature A (user-directed): flee can now
// fail (BALANCE.FLEE_MAX 0.95), so 0.99 would always fail and the loop below would never actually
// end a battle via flee — the intent here is 5 battle-ends, not flee mechanics, so use a roll that
// guarantees success (0.01 < fleeChance) instead.
for (var i = 0; i < 5; i++) {
  setRng(fixedRng(0.01));
  Game.Battle.start('plains_field_rat');
  Game.Battle.flee();
  Game.Battle.endBattle();
}
assert(c8.shrineBuffs.length === 0, 'buff expired after 5 battle-ends, got battlesLeft entries: ' + JSON.stringify(c8.shrineBuffs));
var armorFinal8 = Game.Character.getArmor(c8);
assert(armorFinal8 === armorBefore8, 'armor bonus gone after buff expires');

// insufficient shards
var c8b = makeCharacter({ name: 'PoorShrineTest' });
c8b.animaShards = 0;
var res8b = Game.World.buyBuff('shrine_stoneskin');
assert(res8b.ok === false, 'buyBuff fails without enough shards');

// no shrine in Ju`Mak
var c8c = makeCharacter({ name: 'NoShrineTest' });
Game.Character.addShards(c8c, 50);
c8c.level = 6;
Game.World.travelTo('jumak_village');
var res8c = Game.World.buyBuff('shrine_stoneskin');
assert(res8c.ok === false && /Shrine/.test(res8c.message), 'no Shrine in Ju`Mak: ' + res8c.message);

// =================== Test 8d (v1.3.1 fix 7): monsterFled battle end still ticks shrine buffs + persists ===================
console.log('\n=== Test 8d: a monster fleeing (energy depleted) still decrements shrine-buff battlesLeft ===');
var c8d = makeCharacter({ name: 'MonsterFledShrineTest' });
c8d.level = 5; // strong enough not to die
Game.Character.recalcDerived(c8d);
c8d.hitPoints = c8d.hitPointsMax = 500;
c8d.energy = c8d.energyMax = 10000;
Game.Character.addShards(c8d, 50);
var res8d = Game.World.buyBuff('shrine_stoneskin');
assert(res8d.ok === true, 'buyBuff succeeds: ' + res8d.message);
assert(c8d.shrineBuffs.length === 1 && c8d.shrineBuffs[0].battlesLeft === 5, 'buff stored with battlesLeft=5');
setRng(fixedRng(0.99)); // monster never uses techs, always basic attack (cost 5); no dodge/glancing either way
var b8d = Game.Battle.start('plains_field_rat'); // rat energy 30 -> 6 counters until 0
b8d.monster.hp = b8d.monster.hpMax = 100000; // never actually dies, so the battle can only end via monsterFled
var guard8d = 0;
while (b8d.phase === 'active' && guard8d++ < 50) {
  Game.Battle.attack();
}
assert(b8d.phase === 'monsterFled', 'monster at 0 energy flees -> phase monsterFled (got ' + b8d.phase + ' after ' + guard8d + ' rounds)');
// Before the fix, the monsterFled branch of checkEnd (js/core/battle.js) was the only battle-end
// phase that skipped Game.World.tickShrineBuffsOnBattleEnd — every other phase (win/loss/flee/
// cutoff-win) already ticks it, per the standing "win/loss/flee all count" comment at the buff's
// own definition.
assert(c8d.shrineBuffs.length === 1 && c8d.shrineBuffs[0].battlesLeft === 4, 'v1.3.1 fix 7: shrine buff battlesLeft decremented on a monsterFled battle-end, got ' + JSON.stringify(c8d.shrineBuffs));
Game.Battle.endBattle();

// =================== Test 9: uncurse ===================
console.log('\n=== Test 9: uncurse removes cursed ring for its fee in gold ===');
var c9 = makeCharacter({ name: 'CurseTest' });
c9.level = Game.Inventory.getItem('ring_of_the_hollow_king').levelReq;
Game.Inventory.addItem(c9, 'ring_of_the_hollow_king');
var equipRes9 = Game.Inventory.equip(c9, 'ring_of_the_hollow_king');
assert(equipRes9.ok === true, 'cursed ring equips: ' + JSON.stringify(equipRes9.failures));
var unequipTry = Game.Inventory.unequip(c9, 'head');
assert(unequipTry.ok === false, 'cursed ring cannot be unequipped conventionally');

var ringValue = Game.Curses.fee(Game.Inventory.getItem('ring_of_the_hollow_king'));
Game.Character.addGold(c9, ringValue + 10);
var goldBefore9 = Game.Character.goldTotalAsGold(c9);
var res9 = Game.World.uncurse('head');
assert(res9.ok === true, 'uncurse succeeds at the Shrine: ' + res9.message);
assert(c9.equipment.head === null, 'ring unequipped after uncurse');
assert(c9.inventory.indexOf('ring_of_the_hollow_king') !== -1, 'ring returned to inventory');
assert(Game.Character.goldTotalAsGold(c9) === goldBefore9 - ringValue, 'uncurse fee = half the item value');

// =================== Test 10: Synthesis ===================
console.log('\n=== Test 10: synthesis consumes inputs + gold, grants output, fails cleanly when missing ===');
var c10 = makeCharacter({ name: 'SynthTest' });
Game.Character.addGold(c10, 200);
// synth_healing_potion needs 3x potion_minor_healing + 20g
var res10a = Game.World.synthesize('synth_healing_potion');
assert(res10a.ok === false && /Missing/.test(res10a.message), 'synthesize fails cleanly when inputs missing: ' + res10a.message);

Game.Inventory.addItem(c10, 'potion_minor_healing');
Game.Inventory.addItem(c10, 'potion_minor_healing');
Game.Inventory.addItem(c10, 'potion_minor_healing');
var goldBefore10 = Game.Character.goldTotalAsGold(c10);
var potionCountBefore10 = c10.inventory.filter(function (i) { return i === 'potion_minor_healing'; }).length;
var res10b = Game.World.synthesize('synth_healing_potion');
assert(res10b.ok === true, 'synthesize succeeds with inputs+gold: ' + res10b.message);
assert(c10.inventory.filter(function (i) { return i === 'potion_minor_healing'; }).length === potionCountBefore10 - 3, 'inputs consumed (3x minor potion)');
assert(c10.inventory.indexOf('potion_healing') !== -1, 'output granted');
assert(Game.Character.goldTotalAsGold(c10) === goldBefore10 - 20, 'gold cost deducted');

// =================== Test 11: v3 -> v4 migration (and v1 -> v4 chain) ===================
console.log('\n=== Test 11: save migration adds currentLocation/vault/shrineBuffs ===');
var v3Character = {
  race: 'Human', name: 'V3Timer', gender: 'Male',
  strength: 8, vitality: 8, dexterity: 8, intelligence: 8, endurance: 8,
  hitPointsMax: 70, hitPoints: 70, energyMax: 110, energy: 110,
  level: 3, xp: 120, statPoints: 2, trainingPoints: 1,
  gold: 40, platinum: 0, animaShards: 5,
  monsterKills: 4, deaths: 1,
  skills: (function () {
    var t = {};
    BALANCE.SKILLS.forEach(function (s) { t[s] = { level: 0, xp: 0 }; });
    return t;
  })(),
  weaponDamageBonus: 0, equippedWeaponSkill: null,
  inventory: ['potion_minor_healing'],
  equipment: { weapon: null, offhand: null, head: null, body: null, legs: null, feet: null },
  techs: [], techSets: [
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null]
  ],
  fury: 0
  // NOTE: no currentLocation / vault / shrineBuffs — a real Phase 3 (v3) save.
};
localStorageStore['herorpg_save'] = JSON.stringify({ version: 3, state: { character: v3Character } });
var loaded11 = Game.Save.load();
assert(loaded11 !== null, 'v3 save loads');
assert(loaded11.character.currentLocation === 'eldor', 'migration adds currentLocation=eldor');
assert(loaded11.character.vault && loaded11.character.vault.platinum === 0 && loaded11.character.vault.gold === 0 && Array.isArray(loaded11.character.vault.items), 'migration adds empty vault');
assert(Array.isArray(loaded11.character.shrineBuffs) && loaded11.character.shrineBuffs.length === 0, 'migration adds empty shrineBuffs');
assert(Array.isArray(loaded11.character.afflictions) && loaded11.character.afflictions.length === 0, 'v3->v8 chain also runs the v7->v8 step: migration adds empty afflictions');
Game.state = loaded11;
Game.persist();
var resaved11 = JSON.parse(localStorageStore['herorpg_save']);
assert(resaved11.version === 18, 'resave stamps version 18 (v1.9 companion migration on top), got ' + resaved11.version);


// v1 -> v4 chain (continues on through v8; the historical "v4" name in the label below refers to
// the fields this specific fixture checks, not the final stamped version)
var v1c = JSON.parse(JSON.stringify(v3Character));
delete v1c.inventory; delete v1c.equipment; delete v1c.equippedWeaponSkill;
delete v1c.techs; delete v1c.techSets; delete v1c.fury;
localStorageStore['herorpg_save'] = JSON.stringify({ version: 1, state: { character: v1c } });
var loaded1 = Game.Save.load();
assert(loaded1 !== null && Array.isArray(loaded1.character.inventory) && Array.isArray(loaded1.character.techSets) &&
  loaded1.character.currentLocation === 'eldor' && loaded1.character.vault && Array.isArray(loaded1.character.shrineBuffs) &&
  Array.isArray(loaded1.character.afflictions) && loaded1.character.afflictions.length === 0,
  'v1 save chains all the way through v8 (inventory/techSets/currentLocation/vault/shrineBuffs/afflictions all present)');

// =================== Test 11b: v7 -> v8 migration (Feature B afflictions) ===================
console.log('\n=== Test 11b: v7 -> v8 migration adds afflictions: [] ===');
var v7Character = JSON.parse(JSON.stringify(v3Character));
v7Character.currentLocation = 'eldor';
v7Character.vault = { platinum: 0, gold: 0, items: [] };
v7Character.shrineBuffs = [];
v7Character.quests = {};
v7Character.classes = {};
v7Character.primaryClass = null;
v7Character.secondaryClass = null;
v7Character.legendaryUnlocked = false;
// NOTE: no `afflictions` field — a real Phase-6/v1.1 (v7) save, pre-Feature-B.
localStorageStore['herorpg_save'] = JSON.stringify({ version: 7, state: { character: v7Character } });
var loaded11b = Game.Save.load();
assert(loaded11b !== null, 'v7 save loads');
assert(Array.isArray(loaded11b.character.afflictions) && loaded11b.character.afflictions.length === 0, 'v7->v8 migration adds empty afflictions array');
assert(loaded11b.character.name === 'V3Timer', 'v7->v8 migration: identity intact');
Game.state = loaded11b;
Game.persist();
assert(JSON.parse(localStorageStore['herorpg_save']).version === 18, 'v7->v11 resave stamps version 18');


// A v7 save that (hypothetically) already carried an afflictions array is left untouched (no
// double-init / data loss).
var v7WithAfflictions = JSON.parse(JSON.stringify(v7Character));
v7WithAfflictions.afflictions = [{ id: 'haunting' }];
localStorageStore['herorpg_save'] = JSON.stringify({ version: 7, state: { character: v7WithAfflictions } });
var loaded11c = Game.Save.load();
assert(loaded11c !== null && loaded11c.character.afflictions.length === 1 && loaded11c.character.afflictions[0].id === 'haunting',
  'v7->v8 migration leaves a pre-existing afflictions array untouched');

// =================== Test 12: full-screen renders ===================
console.log('\n=== Test 12: explore/town screens render without throwing ===');
var c12 = makeCharacter({ name: 'RenderTest' });
Game.state.character = c12;
Game.state.battle = null;
try {
  Game.Screens.navigate('explore');
  console.log('PASS: explore screen (town view) rendered');
} catch (e) { failures++; console.error('FAIL: explore (town) threw: ' + e.stack); }

try {
  Game.Screens.navigate('town');
  console.log('PASS: town screen rendered (Eldor, no facility expanded)');
} catch (e) { failures++; console.error('FAIL: town screen threw: ' + e.stack); }

// Open every facility panel and render each without throwing. v1.4 town master->detail
// (js/ui/screen-town.js renderTown, [revised] user-directed): the Town screen shows EITHER the
// facility directory OR one selected facility's options — so return to the directory between
// facilities via openTownFacility(null) (the same public path the Actions quick-links use),
// since a plain re-navigate keeps the previous selection open and hides the other headers.
['shop', 'synthesis', 'inn', 'vault', 'academy', 'shrine'].forEach(function (facType) {
  try {
    Game.Screens.openTownFacility(null);
    var rows = document.getElementById('maincontent').queryAllByClass('stat-row');
    var target = rows.filter(function (r) { return r.textContent.indexOf(({
      shop: 'Shop', synthesis: 'Synthesis Shop', inn: 'Inn', vault: 'Vault', academy: 'Academy', shrine: 'Spirit Shrine'
    })[facType]) !== -1; })[0];
    assert(!!target, 'facility header row found: ' + facType);
    if (target) target.click();
    console.log('PASS: ' + facType + ' facility panel expanded without throwing');
  } catch (e) { failures++; console.error('FAIL: ' + facType + ' facility panel threw: ' + e.stack); }
});

// Travel to a hunting area and render Explore with Hunt+Camp visible.
var c12b = makeCharacter({ name: 'HuntRenderTest' });
Game.state.character = c12b;
try {
  Game.Screens.navigate('explore');
  console.log('PASS: explore (Eldor, town) rendered');
} catch (e) { failures++; console.error('FAIL: explore threw: ' + e.stack); }

// Town screen while in a hunting area -> "There is no town here."
Game.World.travelTo('plains_of_averast');
try {
  Game.Screens.navigate('town');
  var bodyText = document.getElementById('maincontent').textContent;
  assert(/no town here/i.test(bodyText), 'Town screen shows "There is no town here." in a hunting area');
} catch (e) { failures++; console.error('FAIL: town-in-wilderness threw: ' + e.stack); }

try {
  Game.Screens.navigate('explore');
  console.log('PASS: explore (hunting area, Hunt+Camp) rendered');
} catch (e) { failures++; console.error('FAIL: explore (hunting) threw: ' + e.stack); }

// =================== Test 13: debug goto/addTP ===================
console.log('\n=== Test 13: debug goto/addTP ===');
var c13 = makeCharacter({ name: 'DebugWorldTest' });
Game.state.character = c13;
Game._debug.goto('estari_ruins'); // minLevel 4, bypasses gate
assert(c13.currentLocation === 'estari_ruins', 'debug goto bypasses level gate');
var tpBefore13 = c13.trainingPoints;
Game._debug.addTP(5);
assert(c13.trainingPoints === tpBefore13 + 5, 'debug addTP adds Training Points');

// =================== Test 14: full no-debug loop ===================
console.log('\n=== Test 14: fresh character full loop (Eldor -> Plains -> hunt -> win -> loot -> travel back -> sell -> buy -> inn rest) ===');
var c14 = makeCharacter({ name: 'LoopTest' });
c14.strength = 40; // hit hard so the rat dies quickly
Game.Character.recalcDerived(c14);
assert(c14.currentLocation === 'eldor', 'loop: starts in Eldor');

var travelOut = Game.World.travelTo('plains_of_averast');
assert(travelOut.ok === true, 'loop: travel to Plains of Averast succeeds');

setRng(fixedRng(0.99));
var loopBattle = Game.Battle.start('plains_field_rat');
loopBattle.monster.hp = 1;
setRng(seqRng([0.99, 0.99, 0.99, 0.5, 0.0, 0.0, 0.0], 0.99)); // guarantee a drop
Game.Battle.attack();
assert(loopBattle.phase === 'won', 'loop: battle won');
var lootedId = loopBattle.pendingLoot;
if (lootedId) {
  var lootRes = Game.Battle.claimLoot();
  assert(lootRes.ok === true, 'loop: loot claimed');
}
Game.Battle.endBattle();

var travelBack = Game.World.travelTo('eldor');
assert(travelBack.ok === true, 'loop: travel back to Eldor succeeds');

if (lootedId && c14.inventory.indexOf(lootedId) !== -1) {
  var sellLoop = Game.World.sell(lootedId);
  assert(sellLoop.ok === true, 'loop: sell looted item succeeds');
}

var goldBeforeBuyLoop = Game.Character.goldTotalAsGold(c14);
if (goldBeforeBuyLoop >= Game.Inventory.getItem('potion_minor_healing').value) {
  var buyLoop = Game.World.buy('potion_minor_healing');
  assert(buyLoop.ok === true, 'loop: buy potion succeeds');
} else {
  console.log('SKIP: loop buy step (insufficient gold from this RNG run) — non-fatal');
}

Game.Character.addGold(c14, 100); // ensure the Inn is affordable regardless of RNG-dependent gold above
var innLoop = Game.World.innRest();
assert(innLoop.ok === true, 'loop: inn rest succeeds');
assert(c14.hitPoints === c14.hitPointsMax && c14.energy === c14.energyMax, 'loop: fully healed after inn rest');

// =================== Test 15: Hunt (random encounter, Phase 8) ===================
// archived: reference/forum/t-755.md — Nerevar: "the chance of finding a monster has been
// increased to 95%." Replaces the old per-monster pick list; bosses stay Lair-only.
console.log('\n=== Test 15: Game.World.hunt() — encounter roll, non-boss-only, hunting-area-only ===');
var c15 = makeCharacter({ name: 'HuntTest' });
c15.level = 5; // estari_ruins gates at minLevel 4 — a level-1 character would bounce off the
               // travel gate and silently hunt in town, failing every encounter subtest
Game.World.travelTo('estari_ruins'); // hunting area with 2 regular monsters + a lair boss

// high roll (>= HUNT_ENCOUNTER_CHANCE) -> no encounter, no battle started
setRng(fixedRng(0.99));
var res15a = Game.World.hunt();
assert(res15a.ok === true && res15a.encounter === false, 'hunt: high roll -> no encounter: ' + JSON.stringify(res15a));
assert(/nothing/i.test(res15a.message), 'hunt: no-encounter message reads "You find nothing.": ' + res15a.message);
assert(Game.state.battle === null, 'hunt: no battle started on a no-encounter roll');

// low roll -> guaranteed encounter, picks a monster from the area's own pool, starts a battle
setRng(seqRng([0.0, 0.0], 0.99));
var res15b = Game.World.hunt();
assert(res15b.ok === true && res15b.encounter === true, 'hunt: low roll -> encounter: ' + JSON.stringify(res15b));
assert(Game.state.battle !== null && Game.state.battle.phase === 'active', 'hunt: battle started on encounter');
var areaEstari = Game.World.getArea('estari_ruins');
assert(areaEstari.monsters.indexOf(res15b.monsterId) !== -1, 'hunt: picked monster (' + res15b.monsterId + ') is in the area pool');
Game.Battle.flee();
Game.Battle.endBattle();

// bosses are never drawn from the random table, even if (hypothetically) present in area.monsters
var areaBossCheck = Game.World.getArea('estari_ruins');
var originalMonsters = areaBossCheck.monsters.slice();
areaBossCheck.monsters = originalMonsters.concat(['estari_ruin_warden']);
var pickedIds = {};
for (var h = 0; h < 20; h++) {
  setRng(seqRng([0.0, h / 20], 0.99));
  var huntRes = Game.World.hunt();
  if (huntRes.encounter) {
    pickedIds[huntRes.monsterId] = true;
    Game.Battle.flee();
    Game.Battle.endBattle();
  }
}
assert(!pickedIds.estari_ruin_warden, 'hunt: boss never drawn from the random table even when present in area.monsters');
areaBossCheck.monsters = originalMonsters; // restore fixture data for later tests

// =================== Test 15b: Champion encounters (enemy-variety pass) ===================
// invented mechanic, flavor-credited to the archived "Champion Bosses" forum-thread title
// (reference/site/homepage_2006.md) — see balance.js CHAMPION_* comment. Rolled only inside
// Game.World.hunt(), after the monster pick; transforms only the battle's deep COPY.
console.log('\n=== Test 15b: Champion encounters (hunt-only, 2x rewards, guaranteed shard) ===');
var c15e = makeCharacter({ name: 'ChampionTest' });
c15e.level = 3; // no Champions below level 3 (docs/SPEC-FIRST-LEVELS.md §2.3)
Game.World.travelTo('plains_of_averast'); // pool[0] resolves to plains_field_rat, level 1 <= starter dexterity so playerFirst (no extra rng consumed in start())
var ratDef = Game.Battle.getMonsterDef('plains_field_rat');

setRng(seqRng([0.0, 0.0, 0.0], 0.99)); // encounter roll, monster pick, champion roll — all forced
var res15e = Game.World.hunt();
assert(res15e.ok === true && res15e.encounter === true && res15e.champion === true, 'champion: hunt() reports champion:true: ' + JSON.stringify(res15e));
var champBattle = Game.state.battle;
assert(champBattle.monster.champion === true, 'champion: battle.monster.champion flag set');
assert(champBattle.monster.name === 'Champion ' + ratDef.name, 'champion: name prefixed "Champion ": got ' + champBattle.monster.name);
assert(champBattle.monster.hpMax === Math.round(ratDef.hp * BALANCE.CHAMPION_HP_MULT), 'champion: hpMax = round(base hp * ' + BALANCE.CHAMPION_HP_MULT + '): got ' + champBattle.monster.hpMax);
assert(champBattle.monster.hp === champBattle.monster.hpMax, 'champion: starts at full (multiplied) HP');
assert(champBattle.monster.damage === Math.round(ratDef.damage * BALANCE.CHAMPION_DAMAGE_MULT), 'champion: damage = round(base damage * ' + BALANCE.CHAMPION_DAMAGE_MULT + '): got ' + champBattle.monster.damage);
assert(/Champion prowls the area/.test(champBattle.log.join(' ')), 'champion: distinct log line on appearance');

// Win the fight with fully controlled RNG to check reward multipliers + guaranteed shard +
// doubled drop chance (plains_field_rat has exactly one drop entry: potion_minor_healing @ 0.1 —
// doubled to 0.2 for a Champion; a roll of 0.15 misses the base rate but hits the doubled rate).
champBattle.monster.hp = 1;
setRng(seqRng([0.99, 0.99, 0.99, 0.5, 0.5, 0.15], 0.99));
Game.Battle.attack();
assert(champBattle.phase === 'won', 'champion: battle won');
var furyBonus15e = 1; // fresh character, fury 0
var expectedChampXp = Math.round(ratDef.xp * furyBonus15e * BALANCE.CHAMPION_REWARD_MULT);
assert(champBattle.rewards.xp === expectedChampXp, 'champion: xp doubled: expected ' + expectedChampXp + ', got ' + champBattle.rewards.xp);
var baseGold = ratDef.goldMin + Math.floor(0.5 * (ratDef.goldMax - ratDef.goldMin + 1));
var expectedChampGold = Math.round(baseGold * BALANCE.CHAMPION_REWARD_MULT);
assert(champBattle.rewards.gold === expectedChampGold, 'champion: gold doubled: expected ' + expectedChampGold + ', got ' + champBattle.rewards.gold);
assert(champBattle.rewards.shards === 1, 'champion: shard guaranteed (shardChance roll skipped entirely): got ' + champBattle.rewards.shards);
// v1.4 P2 (G1): AP champion multiplier (BALANCE.AP_CHAMPION_MULT), same x2 pattern as
// CHAMPION_REWARD_MULT for xp/gold above.
var expectedChampAp = Math.round(BALANCE.AP_PER_WIN(ratDef.level) * BALANCE.AP_CHAMPION_MULT);
assert(champBattle.rewards.ap === expectedChampAp, 'champion: AP x' + BALANCE.AP_CHAMPION_MULT + ': expected ' + expectedChampAp + ', got ' + champBattle.rewards.ap);
assert(c15e.ap === expectedChampAp, 'champion: character.ap credited with the champion AP reward');
assert(champBattle.pendingLoot === 'potion_minor_healing', 'champion: doubled drop chance (0.1 -> 0.2) hit on a 0.15 roll that would miss the base rate: got ' + champBattle.pendingLoot);
Game.Battle.endBattle();

// Fury: a champion kill counts as one level higher for the at-or-above-level fury check ONLY
// (Fear stays based on the monster's real level — untouched here). Player level 3 vs a level-2
// monster: non-champion gives no fury tick (2 >= 3 is false); champion gives a tick (2+1 >= 3).
var c15f = makeCharacter({ name: 'ChampionFuryTest' });
c15f.level = 3; // no Champions below level 3; the monsters below are set one level under the hero
Game.World.travelTo('plains_of_averast');

setRng(seqRng([0.0, 0.0], 0.99)); // encounter roll, monster pick — no champion this time
var nonChampBattle = Game.World.hunt().battle;
assert(!nonChampBattle.monster.champion, 'champion-fury: sanity, this encounter is not a champion');
nonChampBattle.monster.level = 2;
nonChampBattle.monster.hp = 1;
setRng(fixedRng(0.99));
Game.Battle.attack();
assert(nonChampBattle.phase === 'won' && c15f.fury === 0, 'champion-fury: non-champion level-2 kill vs level-3 player does NOT tick fury: got ' + c15f.fury);
Game.Battle.endBattle();

setRng(seqRng([0.0, 0.0, 0.0], 0.99)); // encounter roll, monster pick, champion roll — forced champion
var champFuryBattle = Game.World.hunt().battle;
assert(champFuryBattle.monster.champion, 'champion-fury: sanity, this encounter IS a champion');
champFuryBattle.monster.level = 2;
champFuryBattle.monster.hp = 1;
setRng(fixedRng(0.99));
Game.Battle.attack();
assert(champFuryBattle.phase === 'won' && c15f.fury === 1, 'champion-fury: champion level-2 kill vs level-3 player DOES tick fury (effective level 2+1=3 >= 3): got ' + c15f.fury);
Game.Battle.endBattle();

// Champions never come from Lair/boss fights or debug fight() — both call Game.Battle.start()
// with no options object, so the champion roll (which only happens inside Game.World.hunt())
// never runs, regardless of what the RNG would have produced.
var c15g = makeCharacter({ name: 'NoLairChampionTest' });
setRng(fixedRng(0.0)); // would force a champion roll to succeed, IF one were ever taken here
var lairBattle = Game.Battle.start('estari_ruin_warden');
assert(!lairBattle.monster.champion, 'champion: Lair/boss fights (Game.Battle.start with no options) never produce a champion');
assert(lairBattle.monster.name === Game.Battle.getMonsterDef('estari_ruin_warden').name, 'champion: Lair boss name unprefixed');
Game.state.battle = null; // no flee needed against a manually-started battle we never advanced

// hunting-area-only: fails in a town
var c15c = makeCharacter({ name: 'HuntTownTest' });
var res15c = Game.World.hunt();
assert(res15c.ok === false && res15c.encounter === false, 'hunt: fails outside a hunting area: ' + res15c.message);

// blocked during battle
var c15d = makeCharacter({ name: 'HuntBattleTest' });
Game.World.travelTo('plains_of_averast');
setRng(fixedRng(0.99));
Game.Battle.start('plains_field_rat');
var res15d = Game.World.hunt();
assert(res15d.ok === false && /battle/i.test(res15d.message), 'hunt: blocked during battle: ' + res15d.message);
Game.Battle.flee();
Game.Battle.endBattle();

// =================== Test 15c: newcomer hunts (docs/SPEC-FIRST-LEVELS.md §2.2-2.3) ===================
console.log('\n=== Test 15c: below level 3 only weak monsters and no Champions ===');
var c15h = makeCharacter({ name: 'NewcomerHuntTest' });

// Every monster a hunt and a camp ambush can bring here, sweeping the whole pick roll.
function encountered(areaId, level) {
  c15h.level = level;
  c15h.currentLocation = areaId;
  var seen = { hunt: {}, ambush: {} };
  for (var i = 0; i <= 100; i++) {
    var roll = Math.min(i / 100, 0.999999);
    c15h.hitPoints = c15h.hitPointsMax;
    Game.state.battle = null;
    setRng(seqRng([0.0, roll, 0.99], 0.99));
    seen.hunt[Game.World.hunt().monsterId] = true;
    Game.state.battle = null;
    setRng(seqRng([0.0, 0.99, roll], 0.99)); // camp event, ambush rather than robbery, pick
    seen.ambush[Game.World.camp().monsterId] = true;
  }
  Game.state.battle = null;
  return { hunt: Object.keys(seen.hunt).sort().join(), ambush: Object.keys(seen.ambush).sort().join() };
}

['plains_of_averast', 'saratus_plains'].forEach(function (areaId) {
  var all = Game.World.getArea(areaId).monsters.filter(function (id) { return !Game.Battle.getMonsterDef(id).boss; });
  var weak = all.filter(function (id) { return Game.Battle.getMonsterDef(id).level <= 2; });
  assert(weak.length > 0 && weak.length < all.length, areaId + ': sanity, has both weak and stronger monsters');
  var at2 = encountered(areaId, 2);
  var at3 = encountered(areaId, 3);
  assert(at2.hunt === weak.slice().sort().join() && at2.ambush === at2.hunt, areaId + ' at level 2: only level 1-2 monsters: ' + at2.hunt + ' / ' + at2.ambush);
  assert(at3.hunt === all.slice().sort().join() && at3.ambush === at3.hunt, areaId + ' at level 3: the full list: ' + at3.hunt + ' / ' + at3.ambush);
});

var newcomerArea = Game.World.getArea('plains_of_averast');
var newcomerMonsters = newcomerArea.monsters;
newcomerArea.monsters = ['plains_vermin_swarm']; // level 3 only
assert(encountered('plains_of_averast', 1).hunt === 'plains_vermin_swarm', 'an area with only stronger monsters still gives an encounter');
newcomerArea.monsters = newcomerMonsters;

[[2, false], [3, true]].forEach(function (row) {
  c15h.level = row[0];
  c15h.currentLocation = 'plains_of_averast';
  Game.state.battle = null;
  setRng(seqRng([0.0, 0.0, 0.0], 0.99)); // forced champion roll
  var res = Game.World.hunt();
  assert(res.champion === row[1] && !!res.battle.monster.champion === row[1], 'forced champion roll at level ' + row[0] + ' -> champion ' + row[1]);
});
Game.state.battle = null;

// Guard for §2.1: what a hero below level 5 can reach is never far above them.
Game.Data.areas.filter(function (a) { return a.minLevel < BALANCE.FEAR_START_LEVEL; }).forEach(function (a) {
  (a.monsters || []).forEach(function (id) {
    var def = Game.Battle.getMonsterDef(id);
    assert(def.boss || def.level <= BALANCE.FEAR_START_LEVEL, a.id + ': ' + id + ' is level ' + def.level);
  });
});

// =================== Test 16: Shrine buffs grown to ~20 (v1.2 Phase 3 Content-B item 3) ===================
console.log('\n=== Test 16: Spirit Shrine buff roster grown from 5 to 27; a new buff\'s shrineBonus applies via the unchanged Game.World.shrineBonus ===');
// docs/SPEC-SECONDARY-STATS.md §2.10: 7 new buffs APPENDED after shrine_kings_ransom (20 -> 27) —
// stale count updated, same roster-growth precedent as the v1.2 Phase 3 bump this test documents.
assert(Game.Data.shrine.length === 27, '27 shrine buffs defined (20 prior + 7 docs/SPEC-SECONDARY-STATS.md §2.10 additions), got ' + Game.Data.shrine.length);
['armor', 'damage', 'dodge', 'magicArmor', 'goldPct'].forEach(function (effect) {
  var count = Game.Data.shrine.filter(function (b) { return b.effect === effect; }).length;
  assert(count === 4, 'exactly 4 buffs use the existing effect "' + effect + '" (1 original + 3 new), got ' + count);
});

// A brand-new buff (not one of the original 5) still flows through the UNCHANGED
// Game.World.shrineBonus/buyBuff — no new effect type, no new consuming code needed.
var c16 = makeCharacter({ name: 'NewShrineBuffTest' });
Game.Character.addShards(c16, 100);
var dodgeBefore16 = Game.Battle.playerDodgeChance(c16);
var res16 = Game.World.buyBuff('shrine_shadowstep_grace');
assert(res16.ok === true, 'buyBuff succeeds for a new v1.2 buff: ' + res16.message);
assert(c16.animaShards === 100 - 35, 'shardCost (35) deducted for Shadowstep Grace');
var dodgeAfter16 = Game.Battle.playerDodgeChance(c16);
// SPEC-ROGUE-BOSS-COST §2.2: the buff is now a multiplier (+20% on the Dexterity dodge term; DODGE_BASE stays flat), not a flat +8%.
assert(Math.abs((dodgeAfter16 - BALANCE.DODGE_BASE) - (dodgeBefore16 - BALANCE.DODGE_BASE) * 1.20) < 1e-9, 'Shadowstep Grace makes dodge 20% more effective via the existing shrineBonus hook: before ' + dodgeBefore16 + ', after ' + dodgeAfter16);

// A new goldPct buff also stacks additively with the original Fortune's Favor via the same hook.
var c16b = makeCharacter({ name: 'StackedGoldBuffTest' });
Game.Character.addShards(c16b, 100);
Game.World.buyBuff('shrine_fortunes_favor'); // +0.10 (original)
Game.World.buyBuff('shrine_kings_ransom'); // +0.25 (new)
var goldPctTotal16b = Game.World.shrineBonus(c16b, 'goldPct');
assert(Math.abs(goldPctTotal16b - 0.35) < 1e-9, 'goldPct shrineBonus sums an original + a new buff: got ' + goldPctTotal16b);

// =================== Test 17: level-30+ shop items — purchasable + consumable (v1.2 Phase 3 Content-B item 2) ===================
console.log('\n=== Test 17: energy stones are purchasable via the generic shop mechanism and consumable in battle ===');
// Content-A (a later agent) attaches the real level-30+ outpost shop that stocks these; here we
// only own/verify the ITEM + the generic Game.World.buy() mechanism works for it — so temporarily
// list it in Eldor's existing shop stock, exactly like any other purchasable item, then restore.
var eldorShop = null;
Game.World.getArea('eldor').facilities.forEach(function (f) { if (f.type === 'shop') eldorShop = f; });
assert(!!eldorShop, 'sanity: Eldor has a shop facility');
assert(eldorShop.stock.indexOf('stone_energy_lesser') === -1, 'sanity: Lesser Energy Stone is not (yet) stocked anywhere — Content-A owns that');
eldorShop.stock.push('stone_energy_lesser');

var c17 = makeCharacter({ name: 'EnergyStoneShopTest' });
Game.World.travelTo('eldor');
Game.Character.addGold(c17, 500);
var stoneItem17 = Game.Inventory.getItem('stone_energy_lesser');
var goldBefore17 = Game.Character.goldTotalAsGold(c17);
var resBuy17 = Game.World.buy('stone_energy_lesser');
assert(resBuy17.ok === true, 'Lesser Energy Stone is purchasable via the generic shop mechanism: ' + resBuy17.message);
assert(Game.Character.goldTotalAsGold(c17) === goldBefore17 - stoneItem17.value, 'gold deducted by its value');
assert(c17.inventory.indexOf('stone_energy_lesser') !== -1, 'stone added to inventory');
eldorShop.stock.pop(); // restore Eldor's stock to its original list

setRng(fixedRng(0.99));
var b17 = Game.Battle.start('plains_field_rat');
Game.Battle.useItem('stone_energy_lesser');
var stoneLine17 = b17.log.filter(function (l) { return l.indexOf('Lesser Energy Stone') !== -1; }).pop();
assert(!!stoneLine17 && /recover 200 Energy/.test(stoneLine17), 'Lesser Energy Stone is consumable in battle and restores exactly its specified 200 Energy: "' + stoneLine17 + '"');
Game.Battle.endBattle();

// =================== Test 18: level-30+ synthesis recipes (v1.2 Phase 3 Content-B item 2) ===================
console.log('\n=== Test 18: new 30+ synthesis recipes produce their output and consume inputs ===');
var c18 = makeCharacter({ name: 'Synth30Test' });
Game.Character.addGold(c18, 2000);

// synth_bclass_crystal_3: 2x crystal_bclass_2 + 300g -> crystal_bclass_3
Game.Inventory.addItem(c18, 'crystal_bclass_2');
Game.Inventory.addItem(c18, 'crystal_bclass_2');
var goldBefore18a = Game.Character.goldTotalAsGold(c18);
var res18a = Game.World.synthesize('synth_bclass_crystal_3');
assert(res18a.ok === true, 'synth_bclass_crystal_3 succeeds: ' + res18a.message);
assert(c18.inventory.filter(function (i) { return i === 'crystal_bclass_2'; }).length === 0, 'both crystal_bclass_2 inputs consumed');
assert(c18.inventory.indexOf('crystal_bclass_3') !== -1, 'crystal_bclass_3 output granted');
assert(Game.Character.goldTotalAsGold(c18) === goldBefore18a - 300, 'gold cost (300) deducted');

// synth_bclass_sphere_3: 2x sphere_bclass_2 + 250g -> sphere_bclass_3
Game.Inventory.addItem(c18, 'sphere_bclass_2');
Game.Inventory.addItem(c18, 'sphere_bclass_2');
var goldBefore18b = Game.Character.goldTotalAsGold(c18);
var res18b = Game.World.synthesize('synth_bclass_sphere_3');
assert(res18b.ok === true, 'synth_bclass_sphere_3 succeeds: ' + res18b.message);
assert(c18.inventory.filter(function (i) { return i === 'sphere_bclass_2'; }).length === 0, 'both sphere_bclass_2 inputs consumed');
assert(c18.inventory.indexOf('sphere_bclass_3') !== -1, 'sphere_bclass_3 output granted');
assert(Game.Character.goldTotalAsGold(c18) === goldBefore18b - 250, 'gold cost (250) deducted');

// synth_light_crystal: crystal_bclass_4 + material_refined_anima_dust + 700g -> crystal_light
Game.Inventory.addItem(c18, 'crystal_bclass_4');
Game.Inventory.addItem(c18, 'material_refined_anima_dust');
var goldBefore18c = Game.Character.goldTotalAsGold(c18);
var res18c = Game.World.synthesize('synth_light_crystal');
assert(res18c.ok === true, 'synth_light_crystal succeeds: ' + res18c.message);
assert(c18.inventory.indexOf('crystal_bclass_4') === -1, 'crystal_bclass_4 input consumed');
assert(c18.inventory.indexOf('material_refined_anima_dust') === -1, 'material_refined_anima_dust input consumed');
assert(c18.inventory.indexOf('crystal_light') !== -1, 'crystal_light output granted');
assert(Game.Character.goldTotalAsGold(c18) === goldBefore18c - 700, 'gold cost (700) deducted');

// fails cleanly when inputs are missing (established synthesize() contract).
var res18d = Game.World.synthesize('synth_bclass_crystal_3');
assert(res18d.ok === false && /Missing/.test(res18d.message), 'synth_bclass_crystal_3 fails cleanly once inputs are gone again: ' + res18d.message);

// =================== Test 19: Arkan low-level area is huntable + world stays traversable (v1.2 Phase 3 Content-A) ===================
console.log('\n=== Test 19: a fresh level-1 Arkan can hunt at Plains East of Saratus and travel onward to the rest of the world ===');
var c19 = makeCharacter({ name: 'ArkanStart', race: 'Arkan' });
assert(c19.currentLocation === 'saratus', 'sanity: fresh Arkan starts in saratus');
assert(c19.level === 1, 'sanity: fresh character is level 1');

// Saratus itself has no monsters (it's a town) — the doorstep hunting ground is a separate area,
// reachable at level 1 since its minLevel is 0.
var travelToPlains19 = Game.World.travelTo('saratus_plains');
assert(travelToPlains19.ok === true, 'level-1 Arkan can travel from Saratus to Plains East of Saratus: ' + travelToPlains19.message);
assert(c19.currentLocation === 'saratus_plains', 'location updated to the doorstep hunting ground');

setRng(seqRng([0.0, 0.0], 0.99)); // encounter roll, monster pick — guaranteed encounter
var hunt19 = Game.World.hunt();
assert(hunt19.ok === true && hunt19.encounter === true, 'level-1 Arkan gets a hunt encounter at Plains East of Saratus: ' + JSON.stringify(hunt19));
var saratusPlainsArea19 = Game.World.getArea('saratus_plains');
assert(saratusPlainsArea19.monsters.indexOf(hunt19.monsterId) !== -1, 'encounter monster (' + hunt19.monsterId + ') comes from the area\'s own pool');
assert(Game.Battle.getMonsterDef(hunt19.monsterId).level <= 2, 'encountered monster is low-level, winnable by a fresh level-1 character');
Game.Battle.flee();
Game.Battle.endBattle();

// World stays traversable: the same level-1 Arkan can reach an existing area of the wider world
// (Eldor gates at minLevel 0, same as the Human capital) without ever having to level up first —
// travel is a flat id-list lookup (Game.World.travelTo), not a location-adjacency graph, so no
// new connectivity plumbing was needed.
var travelToEldor19 = Game.World.travelTo('eldor');
assert(travelToEldor19.ok === true, 'level-1 Arkan can travel onward from the doorstep area to Eldor: ' + travelToEldor19.message);
assert(c19.currentLocation === 'eldor', 'location updated to eldor');

// Human start is unaffected: a fresh Human still starts in Eldor and can travel to the new Arkan
// doorstep area too (it's ordinary world data, not Arkan-exclusive).
var c19b = makeCharacter({ name: 'HumanCheck' });
assert(c19b.currentLocation === 'eldor', 'sanity: fresh Human still starts in eldor');
var travelHumanToSaratusPlains19 = Game.World.travelTo('saratus_plains');
assert(travelHumanToSaratusPlains19.ok === true, 'a Human can also travel to Plains East of Saratus (ordinary world data, not race-gated)');

// =================== Summary ===================
console.log('\n===================================');
if (failures === 0) {
  console.log('ALL TESTS PASSED');
} else {
  console.log(failures + ' TEST(S) FAILED');
  process.exitCode = 1;
}
