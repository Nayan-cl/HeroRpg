// v1.9 exit test — the companion system (docs/SPEC-COMPANION-SYSTEM.md), a new engine subsystem:
// Game.Companion (js/core/companion.js) + js/data/companions.js + the js/core/battle.js
// integration (battle.companion rehydration/write-back, monsterAct targeting incl. Taunt and a
// monster tech's `target` field, useTech's summon/requiresCompanion/detonatesBurn/
// refreshesCompanionTaunt branches). Same preamble pattern as tests/test_v18_engine.js. Randomness
// stubbed via Game.Battle._rng — the single RNG surface (CLAUDE.md cardinal rule), never a
// second one. No synthetic fixtures needed — every id used here (comp_fire/water/earth/wind,
// tech_summon_*/tech_cmd_*, mon_cleaving_roar) is real shipped v1.9 data.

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
loadScript('data/quests.js');
loadScript('data/roadquests.js');
loadScript('data/classes.js');
loadScript('data/statinfo.js');
loadScript('data/companions.js');
loadScript('core/character.js');
loadScript('core/inventory.js');
loadScript('core/battle.js');
loadScript('core/companion.js');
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
function seqRng(values) {
  var i = 0;
  return function () {
    var v = values[Math.min(i, values.length - 1)];
    i++;
    return v;
  };
}

function makeCharacter(opts) {
  var skillPoints = {};
  BALANCE.SKILLS.forEach(function (s) { skillPoints[s] = 0; });
  var c = Game.Character.create({
    race: (opts && opts.race) || 'Human',
    name: (opts && opts.name) || 'Tester',
    gender: 'Male',
    skillPoints: skillPoints
  });
  c.energy = c.energyMax = 500;
  c.hitPoints = c.hitPointsMax = 5000;
  Game.state.character = c;
  Game.state.battle = null;
  return c;
}

function setLevel(c, n) {
  c.level = n;
  Game.Character.recalcDerived(c);
  c.hitPoints = c.hitPointsMax;
  c.energy = c.energyMax;
}

// =================== Test 1: summon sets the companion at full HP (js/core/companion.js summon) ===================
console.log('\n=== Test 1: Game.Companion.summon sets character.companion at full HP; derived from kind + level ===');
(function () {
  var c = makeCharacter({ name: 'SummonTest' });
  setLevel(c, 60);
  assert(c.companion === null, 'no companion bound on a fresh character');
  var ok = Game.Companion.summon(c, 'comp_earth');
  assert(ok === true, 'summon() reports success');
  var expectedHpMax = Math.round(40 + 8 * 60); // comp_earth: hpBase 40, hpPerLevel 8 (js/data/companions.js)
  assert(c.companion !== null && c.companion.kindId === 'comp_earth', 'character.companion is bound to comp_earth');
  assert(c.companion.hp === expectedHpMax, 'bound at full HP: expected ' + expectedHpMax + ', got ' + c.companion.hp);
  assert(Game.Companion.hpMaxFor(c) === expectedHpMax, 'hpMaxFor derives the same value from the kind def + level');
  assert(Game.Companion.armorFor(c) === Math.round(4 + 1.0 * 60), 'armorFor derives from armorBase/armorPerLevel + level');
  assert(Game.Companion.magicArmorFor(c) === Math.round(2 + 0.6 * 60), 'magicArmorFor derives from magicArmorBase/magicArmorPerLevel + level');

  // D2: summoning a DIFFERENT kind REPLACES the outgoing companion outright — discard, new one at
  // full HP, no HP banking.
  c.companion.hp = 5; // simulate prior damage
  Game.Companion.summon(c, 'comp_wind');
  var expectedWindHpMax = Math.round(18 + 4 * 60);
  assert(c.companion.kindId === 'comp_wind' && c.companion.hp === expectedWindHpMax,
    'binding a different kind REPLACES the outgoing companion at full HP, discarding its prior damage (D2)');
})();

// =================== Test 2: Bind tech (useTech) binds mid-battle; the SAME battle sees it immediately ===================
console.log('\n=== Test 2: a Bind tech (js/core/battle.js useTech summon branch) binds the companion mid-battle ===');
(function () {
  var c = makeCharacter({ name: 'BindTechTest' });
  setLevel(c, 60);
  // v1.11 Hero Tree: Conjurer joins the lineage (Wizard -> Conjurer, auto-active). The shared XP
  // pool splits across Wizard + Conjurer, so grant twice the amount to give the Conjurer the same
  // class-level-20 share the old Primary-slot setup produced.
  Game.Classes.obtainClass(c, 'wizard');
  Game.Classes.obtainClass(c, 'conjurer');
  Game.Classes.addClassXp(c, 2 * Game.Classes.classXpForLevel(20) / BALANCE.CLASS_XP_POOL_FRACTION);
  var buy = Game.Classes.buyAbility(c, 'conjurer', 'conjurer_pact_water');
  assert(buy.ok === true, 'Pact of Tides purchased: ' + buy.message);
  assert(c.techs.indexOf('tech_summon_water') !== -1 && c.techs.indexOf('tech_cmd_renewing_tide') !== -1,
    "buying a Pact grants BOTH its Bind and command tech (js/core/classes.js buyAbility's techIds-array handling)");
  c.techSets[0][0] = 'tech_summon_water';
  c.techSets[0][1] = 'tech_cmd_renewing_tide';
  c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;

  setRng(fixedRng(0.99));
  var b = Game.Battle.start('plains_field_rat');
  assert(b.companion === null, 'battle starts with no companion view (none bound yet)');
  Game.Battle.useTech('tech_summon_water');
  assert(c.companion !== null && c.companion.kindId === 'comp_water', 'casting the Bind tech sets character.companion');
  assert(b.companion !== null && b.companion.kindId === 'comp_water' && b.companion.hp === Game.Companion.hpMaxFor(c),
    'the SAME battle already sees the new companion at full HP (useTech rebuilds battle.companion immediately)');
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

// =================== Test 3: the companion's basic fires automatically and pays the player's Energy ===================
console.log("\n=== Test 3: Game.Companion.act() fires the companion's basic each round and pays battle.player.energy ===");
(function () {
  var c = makeCharacter({ name: 'BasicActTest' });
  setLevel(c, 60);
  c.intelligence = 50;
  Game.Character.recalcDerived(c);
  Game.Companion.summon(c, 'comp_fire');
  c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
  setRng(fixedRng(0.99));
  var b = Game.Battle.start('plains_field_rat');
  b.monster.hp = b.monster.hpMax = 999999; b.monster.magicArmor = 0; b.monster.resistances = {};
  var energyBefore = c.energy;
  var hpBefore = b.monster.hp;
  Game.Battle.defend(); // any player action -> finishRound -> Game.Companion.act() fires FIRST
  var fireBasic = Game.Companion.getKind('comp_fire').basic;
  assert(c.energy === energyBefore - BALANCE.DEFEND_ENERGY_COST - fireBasic.energyCost,
    "the companion's basic paid its own energyCost on top of Defend's own cost, energy " + energyBefore + ' -> ' + c.energy);
  assert(b.monster.hp < hpBefore, "the companion's automatic basic already struck the monster this round, hp " + hpBefore + ' -> ' + b.monster.hp);
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

// =================== Test 4: energy-starve -> idle (no roll, no damage, no Energy spent beyond the player's own action) ===================
console.log('\n=== Test 4: insufficient player Energy makes the companion idle for the round ===');
(function () {
  var c = makeCharacter({ name: 'IdleTest' });
  setLevel(c, 60);
  Game.Companion.summon(c, 'comp_wind'); // no DoT/taunt rider — an unambiguous "zero damage" check
  c.hitPoints = c.hitPointsMax;
  setRng(fixedRng(0.99));
  var b = Game.Battle.start('plains_field_rat');
  b.monster.hp = b.monster.hpMax = 999999;
  c.energy = 2; // >= Defend's own cost (2) but < the Sylph's basic energyCost (6)
  var hpBefore = b.monster.hp;
  Game.Battle.defend();
  assert(c.energy === 0, "Defend spent its own 2 Energy; the companion's own cost (6) was NOT deducted (idled), energy=" + c.energy);
  assert(b.monster.hp === hpBefore, 'an idled companion deals NO damage this round, hp unchanged at ' + b.monster.hp);
  assert(b.log.some(function (l) { return /starved of Anima and holds back/.test(l); }), 'an idle round logs the starved-of-Anima message: ' + b.log.join(' | '));
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

// =================== Test 5: Fire's Burn DoT applies and ticks (Fire-resisted, floored at 1) ===================
console.log("\n=== Test 5: the Fire companion's Ember Lash applies a Burn DoT that ticks (and expires) on schedule ===");
(function () {
  var c = makeCharacter({ name: 'BurnTest' });
  setLevel(c, 60);
  c.intelligence = 50;
  Game.Character.recalcDerived(c);
  Game.Companion.summon(c, 'comp_fire');
  c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
  setRng(fixedRng(0.99));
  var b = Game.Battle.start('plains_field_rat');
  b.monster.hp = b.monster.hpMax = 999999; b.monster.magicArmor = 0; b.monster.resistances = {};
  Game.Battle.defend();
  var burn = b.monster.statuses.filter(function (st) { return st.type === 'debuff' && st.debuffKind === 'burn'; });
  assert(burn.length === 1, 'Ember Lash applied exactly one Burn debuff entry, got ' + JSON.stringify(b.monster.statuses));
  assert(burn[0].turnsLeft === BALANCE.BURN_TURNS - 1, 'Burn already ticked once this same round (apply-then-tick convention), turnsLeft=' + burn[0].turnsLeft);
  var hpBeforeSecondTick = b.monster.hp;
  Game.Battle.defend(); // Ember Lash refreshes Burn to a fresh BURN_TURNS again; the OLD entry's final tick also fires first
  assert(b.monster.hp < hpBeforeSecondTick, 'the Burn DoT dealt further damage on its next tick, hp ' + hpBeforeSecondTick + ' -> ' + b.monster.hp);
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

// =================== Test 6: Earth's Taunt redirects the monster's plain BASIC attack onto the companion ===================
console.log("\n=== Test 6: an active Taunt (js/core/companion.js setTaunt/tauntActive) redirects a monster's basic attack onto the companion ===");
(function () {
  var c = makeCharacter({ name: 'TauntTest' });
  setLevel(c, 60);
  Game.Companion.summon(c, 'comp_earth');
  c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
  setRng(fixedRng(0.99)); // constant stub: no dodge/glancing anywhere, regardless of call count
  var b = Game.Battle.start('plains_field_rat');
  b.monster.techs = []; // basic attacks only
  b.monster.hp = b.monster.hpMax = 999999;
  b.monster.damage = 400; // big enough that armor doesn't flatten the split and the full hit to the same number
  b.player.hitPoints = b.player.hitPointsMax = 5000; // ...and enough HP that neither hit is lethal
  Game.Companion.setTaunt(b, BALANCE.COMPANION_TAUNT_TURNS_BASIC);
  assert(Game.Companion.tauntActive(b) === true, 'Taunt is active on the companion');
  var playerHpBefore = b.player.hitPoints;
  var companionHpBefore = b.companion.hp;
  Game.Battle.defend();
  // docs/SPEC-COMPANION-BOSS-COST.md: Taunt SPLITS the basic attack (BALANCE.COMPANION_TAUNT_SHARE to the companion,
  // the rest to the player), so the player takes a smaller hit instead of none.
  var tauntedLoss = playerHpBefore - b.player.hitPoints;
  Game.Battle.flee();
  Game.Battle.endBattle();
  // Same hit with no companion (so no Stone Fist taunt either), for comparison.
  c.companion = null;
  c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
  var b2 = Game.Battle.start('plains_field_rat');
  b2.monster.techs = []; b2.monster.hp = b2.monster.hpMax = 999999; b2.monster.damage = 400; b2.player.hitPoints = b2.player.hitPointsMax = 5000;
  var fullLoss = b2.player.hitPoints;
  Game.Battle.defend();
  fullLoss -= b2.player.hitPoints;
  assert(tauntedLoss > 0 && tauntedLoss < fullLoss, "while Taunt is active the player takes only part of the basic attack: lost " + tauntedLoss + ' (vs ' + fullLoss + ' untaunted)');
  assert(b.companion.hp < companionHpBefore, "the taunting companion takes its share of the basic attack, hp " + companionHpBefore + ' -> ' + b.companion.hp);
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

// =================== Test 7: a monster tech with target:'both' (mon_cleaving_roar) hits player AND companion ===================
console.log("\n=== Test 7: a monster tech's target:'both' field (js/core/battle.js monsterAct) hits the player AND the companion independently ===");
(function () {
  var c = makeCharacter({ name: 'TargetBothTest' });
  setLevel(c, 60);
  Game.Companion.summon(c, 'comp_water');
  c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
  var cleavingRoar = Game.Battle.getTech('mon_cleaving_roar');
  assert(cleavingRoar && cleavingRoar.target === 'both' && cleavingRoar.effect === 'damage', "mon_cleaving_roar exists with target 'both'");
  setRng(fixedRng(0.99));
  var b = Game.Battle.start('plains_field_rat');
  b.monster.techs = ['mon_cleaving_roar'];
  b.monster.energy = 999999;
  b.monster.hp = b.monster.hpMax = 999999;
  c.energy = 2; // < the Undine's basic energyCost (4) -> idles this round, isolating the monster's own action
  var playerHpBefore = b.player.hitPoints;
  var companionHpBefore = b.companion.hp;
  // rng sequence for monsterAct: [0] tech-inclination roll (<0.5 -> pick a tech), [1] tech-array
  // index pick (only 1 affordable tech), [2]/[3] the companion's own glancing/variance roll,
  // [4]/[5]/[6] the player's own dodge/glancing/variance roll — kept away from proc thresholds.
  setRng(seqRng([0.1, 0.1, 0.9, 0.5, 0.9, 0.9, 0.5]));
  Game.Battle.defend();
  assert(b.player.hitPoints < playerHpBefore, "target:'both' hit the PLAYER, hp " + playerHpBefore + ' -> ' + b.player.hitPoints);
  assert(b.companion.hp < companionHpBefore, "target:'both' ALSO hit the COMPANION independently, hp " + companionHpBefore + ' -> ' + b.companion.hp);
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

// =================== Test 8: companion death mid-battle disperses it (nulls character.companion at battle end) ===================
console.log('\n=== Test 8: a companion driven to 0 HP mid-battle is dispersed — battle.companionDispersed + battle-end nulling + command-tech refusal ===');
(function () {
  var c = makeCharacter({ name: 'DeathTest' });
  setLevel(c, 60);
  // v1.11 Hero Tree: Conjurer joins the lineage (Wizard -> Conjurer, auto-active). The shared XP
  // pool splits across Wizard + Conjurer, so grant twice the amount to give the Conjurer the same
  // class-level-20 share the old Primary-slot setup produced.
  Game.Classes.obtainClass(c, 'wizard');
  Game.Classes.obtainClass(c, 'conjurer');
  Game.Classes.addClassXp(c, 2 * Game.Classes.classXpForLevel(20) / BALANCE.CLASS_XP_POOL_FRACTION);
  Game.Classes.buyAbility(c, 'conjurer', 'conjurer_pact_fire');
  c.techSets[0][0] = 'tech_summon_fire';
  c.techSets[0][1] = 'tech_cmd_conflagration';
  Game.Companion.summon(c, 'comp_fire'); // pre-summon directly so the field rat's tiny HP survives to the scripted redirect
  c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
  setRng(fixedRng(0.99));
  var b = Game.Battle.start('plains_field_rat');
  b.monster.techs = [];
  b.monster.hp = b.monster.hpMax = 999999;
  b.monster.damage = 999999; // guaranteed one-shot on the companion once redirected
  var normalMax = b.player.hitPointsMax;
  b.player.hitPoints = b.player.hitPointsMax = 99999999; // the player survives its share of the split hit (SPEC-COMPANION-BOSS-COST)
  Game.Companion.setTaunt(b, 5);
  Game.Battle.defend();
  assert(b.companion.hp === 0, "the companion's HP is driven to exactly 0 by the redirected hit");
  assert(b.companionDispersed === true, "battle.companionDispersed is set once the companion's hp reaches 0");
  assert(b.log.some(function (l) { return /is destroyed/.test(l); }), 'a destruction log line was recorded: ' + b.log.join(' | '));
  var logLenBefore = b.log.length;
  Game.Battle.useTech('tech_cmd_conflagration');
  assert(b.log.length === logLenBefore + 1 && /requires a bound/.test(b.log[b.log.length - 1]),
    'a command tech refuses to cast once its companion has been dispersed mid-battle: ' + b.log[b.log.length - 1]);
  b.player.hitPoints = b.player.hitPointsMax = normalMax;
  Game.Battle.flee();
  Game.Battle.endBattle();
  assert(c.companion === null, 'battle end nulls character.companion once it was dispersed mid-battle — must be re-summoned');
})();

// =================== Test 9: HP carries across two sequential battles (semi-permanent, D3: not restored between) ===================
console.log('\n=== Test 9: companion HP carries across two sequential battles (write-back on win, rehydrated on the next start) ===');
(function () {
  var c = makeCharacter({ name: 'PersistTest' });
  setLevel(c, 60);
  Game.Companion.summon(c, 'comp_earth');
  var hpMax = Game.Companion.hpMaxFor(c);
  c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
  setRng(fixedRng(0.99));
  var b1 = Game.Battle.start('plains_field_rat');
  assert(b1.companion && b1.companion.hp === hpMax, 'first battle rehydrates the companion at full HP');
  b1.monster.hp = b1.monster.hpMax = 999999; b1.monster.energy = 999999; b1.monster.damage = 0;
  b1.companion.hp = Math.max(1, b1.companion.hp - 20); // simulate damage taken this battle
  setRng(fixedRng(0.01)); // comfortably below fleeChance -> flee succeeds
  Game.Battle.flee();
  assert(b1.phase === 'fled', 'sanity: battle 1 resolved as fled, phase=' + b1.phase);
  assert(c.companion.hp === b1.companion.hp, "fleeing writes the companion's current (damaged) HP back to character.companion");
  Game.Battle.endBattle();
  var hpAfter1 = c.companion.hp;
  assert(hpAfter1 < hpMax, 'sanity: the persisted HP is indeed reduced from max, got ' + hpAfter1 + ' / ' + hpMax);

  setRng(fixedRng(0.99));
  var b2 = Game.Battle.start('plains_field_rat');
  assert(b2.companion && b2.companion.hp === hpAfter1,
    'the SECOND battle rehydrates the companion at the SAME persisted (damaged) HP — semi-permanent, not restored between battles (D3)');
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

// =================== Test 10: disperse on player defeat (D6) — unconditional, even at full companion HP ===================
console.log('\n=== Test 10: a lost battle disperses the companion unconditionally (D6), even if it is still alive at full HP ===');
(function () {
  var c = makeCharacter({ name: 'LossTest' });
  setLevel(c, 60);
  Game.Companion.summon(c, 'comp_wind'); // no self-taunt rider, so the monster's counter always targets the player
  c.hitPoints = 1; c.energy = c.energyMax;
  setRng(fixedRng(0.99)); // no dodge
  var b = Game.Battle.start('plains_field_rat');
  assert(c.companion !== null, 'sanity: the companion is bound and alive before the loss');
  b.monster.techs = [];
  b.monster.hp = b.monster.hpMax = 999999; // survives the companion's own automatic hit
  b.monster.damage = 999999; // guaranteed lethal counter-attack
  Game.Battle.defend();
  assert(b.phase === 'lost', 'sanity: the battle resolved as lost, phase=' + b.phase);
  assert(c.companion === null, 'onLoss disperses the companion unconditionally (D6), even though it was still alive at full HP');
  Game.Battle.endBattle();
})();

console.log('\n=== Test 11: 5-down Fear cutoff (lead sim ratchet) — a companion idles when the player is >= COMPANION_FEAR_SUPPRESS_LEVELS below the enemy ===');
(function () {
  var c = makeCharacter({ name: 'FearCutoffTest' });
  setLevel(c, 60);
  c.dexterity = 999; // player-first so the +6 monster does not one-shot before the companion ever acts
  Game.Character.recalcDerived(c);
  Game.Companion.summon(c, 'comp_fire'); // Fire so we can also assert NO Burn is applied while idling
  c.hitPoints = c.hitPointsMax;
  c.energy = c.energyMax; // plenty of Energy: any idle must be the Fear cutoff, not an Energy shortfall
  setRng(fixedRng(0.5));
  var b = Game.Battle.start('ukai_cave_warden'); // L66 vs player L60 => 6 levels down, >= the 5-level cutoff
  assert(Game.Battle.fearLevels(b) >= BALANCE.COMPANION_FEAR_SUPPRESS_LEVELS,
    'sanity: this cell is at/beyond the Fear cutoff, fearLevels=' + Game.Battle.fearLevels(b));
  var monsterHpBefore = b.monster.hp;
  b.monster.techs = []; // isolate: the monster's own counter cannot add a Burn or touch its own HP
  b.monster.damage = 0;  // and cannot kill the player before the round's companion action resolves
  Game.Battle.defend(); // player does nothing offensive; finishRound() still fires Game.Companion.act()
  assert(b.monster.hp === monsterHpBefore,
    'the companion idled: it dealt the monster no damage at the cutoff (hp ' + monsterHpBefore + ' -> ' + b.monster.hp + ')');
  assert(!(b.monster.statuses || []).some(function (st) { return st.debuffKind === 'burn'; }),
    'the idling Fire companion applied NO Burn at the cutoff');
  assert(b.log.join(' ').indexOf('overwhelmed') !== -1, 'the idle is logged as the companion being overwhelmed');
  Game.Battle.endBattle();
})();

console.log('\n=== Test 12: the eight Conjurer companion techs are linked to the Conjuration skill and flag it for win-XP ===');
(function () {
  // (a) every summon + command tech carries skill 'Conjuration' (grants Conjuration XP on a win via
  //     js/core/battle.js techsUsedThisBattle -> onWin addSkillXp; damage techs also skill-scale).
  ['tech_summon_fire','tech_summon_water','tech_summon_earth','tech_summon_wind',
   'tech_cmd_conflagration','tech_cmd_renewing_tide','tech_cmd_bulwark','tech_cmd_tailwind'].forEach(function (id) {
    var def = Game.Battle.getTech(id);
    assert(def && def.skill === 'Conjuration', id + " is linked to the Conjuration skill, got " + (def && def.skill));
  });
  assert(BALANCE.SKILLS.indexOf('Conjuration') !== -1, 'Conjuration is a real skill (BALANCE.SKILLS)');

  // (b) casting a Bind tech flags Conjuration on the battle so onWin awards Conjuration skill XP.
  var c = makeCharacter({ name: 'ConjXpTest' });
  setLevel(c, 60);
  Game.Classes.obtainClass(c, 'wizard');
  Game.Classes.obtainClass(c, 'conjurer');
  Game.Classes.addClassXp(c, 2 * Game.Classes.classXpForLevel(20) / BALANCE.CLASS_XP_POOL_FRACTION);
  Game.Classes.buyAbility(c, 'conjurer', 'conjurer_pact_fire');
  c.techSets[0][0] = 'tech_summon_fire';
  c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
  setRng(fixedRng(0.99));
  var b = Game.Battle.start('plains_field_rat');
  assert(!b.techsUsedThisBattle['Conjuration'], 'sanity: Conjuration not yet flagged before casting');
  Game.Battle.useTech('tech_summon_fire');
  assert(b.techsUsedThisBattle['Conjuration'] === true,
    'casting a Bind tech flags Conjuration for the onWin skill-XP award (js/core/battle.js useTech)');
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

console.log('\n=== Test 13: legacy Conjurer cleanup (docs/SPEC-LEGACY-CONJURER-CLEANUP.md C1-C5) — retired Summon Elemental swept + refunded on load ===');
(function () {
  var NOTE = "Summon Elemental has been retired from the Conjurer's teachings. The 5 Class Levels you spent on it have been returned \u2014 visit an Academy to learn a Pact.";
  function legacyChar(classId, spent, withLegacy) {
    var o = JSON.parse(JSON.stringify(makeCharacter({ name: 'LegacyConj' })));
    delete o.lineage; delete o.legendaryClass; delete o.companion; // pre-v11/v12 shape
    o.classes = {};
    o.classes[classId] = { classXp: 0, classLevelsEarned: 8, classLevelsSpent: spent, abilities: withLegacy ? ['conjurer_summon_elemental'] : [] };
    o.primaryClass = classId; o.secondaryClass = null; o.legendaryUnlocked = false;
    o.techs = (o.techs || []).slice();
    if (withLegacy) {
      o.techs.push('tech_summon_elemental');
      o.techSets = [[], [], []];
      o.techSets[0][0] = 'tech_summon_elemental';
      o.techSets[2][3] = 'tech_summon_elemental';
    }
    return o;
  }
  function loadV(version, o) {
    localStorageStore['herorpg_save'] = JSON.stringify({ version: version, state: { character: o } });
    return Game.Save.load();
  }

  // (a) v10 legacy Conjurer through the full chain to v12
  var a = loadV(10, legacyChar('conjurer', 8, true));
  assert(a !== null && a.character.lineage !== undefined && a.character.companion === null, '(a) the v10 save migrates through the chain to the v12 shape');
  var ac = a.character;
  assert(ac.techs.indexOf('tech_summon_elemental') === -1, '(a) retired tech gone from c.techs');
  assert(ac.techSets[0][0] === null && ac.techSets[2][3] === null, '(a) both tech-set slots are now null');
  assert(ac.classes.conjurer.abilities.indexOf('conjurer_summon_elemental') === -1, '(a) retired ability gone');
  assert(ac.classes.conjurer.classLevelsSpent === 3, '(a) 5 Class Levels refunded: 8 -> 3, got ' + ac.classes.conjurer.classLevelsSpent);
  var notes = Game.Save.getLastLoadNotes();
  assert(notes.length === 1 && notes[0] === NOTE, '(a) exactly one note with the spec text, got ' + JSON.stringify(notes));
  notes.push('mutated');
  assert(Game.Save.getLastLoadNotes().length === 1, '(a) getLastLoadNotes returns a copy (read-only)');

  // (b) idempotent: re-save and reload
  Game.state = a; Game.persist();
  assert(localStorageStore['herorpg_save'].indexOf('lastLoadNotes') === -1, '(b) lastLoadNotes is never persisted');
  var before = JSON.stringify(a.character);
  var b = Game.Save.load();
  assert(JSON.stringify(b.character) === before, '(b) loading the cleaned save again changes nothing');
  assert(Game.Save.getLastLoadNotes().length === 0, '(b) ...and yields no note');
  assert(b.character.classes.conjurer.classLevelsSpent === 3, '(b) no second refund');

  // (c) a Conjurer who never bought it is untouched
  var cc = legacyChar('conjurer', 3, false);
  var cBefore = JSON.stringify(cc.classes);
  var c3 = loadV(10, cc);
  assert(c3.character.classes.conjurer.classLevelsSpent === 3 && JSON.stringify(c3.character.classes) === cBefore, '(c) an unaffected Conjurer keeps its class entry untouched');
  assert(Game.Save.getLastLoadNotes().length === 0, '(c) no note');

  // (d) a non-Conjurer save is untouched
  var d = loadV(10, legacyChar('warrior', 8, false));
  assert(d.character.classes.warrior.classLevelsSpent === 8 && d.character.classes.warrior.abilities.length === 0, '(d) a non-Conjurer is untouched');
  assert(Game.Save.getLastLoadNotes().length === 0, '(d) no note');

  // (e) spent 2 with the ability floors at 0
  var e = loadV(10, legacyChar('conjurer', 2, true));
  assert(e.character.classes.conjurer.classLevelsSpent === 0, '(e) classLevelsSpent floors at 0, got ' + e.character.classes.conjurer.classLevelsSpent);
  assert(e.character.classes.conjurer.abilities.indexOf('conjurer_summon_elemental') === -1, '(e) ability still removed');
  assert(Game.Save.getLastLoadNotes().length === 1, '(e) still one note');

  // (f) the sweep is version-independent: a current-version (v12) save with leftovers is cleaned too
  var f = JSON.parse(JSON.stringify(makeCharacter({ name: 'V12Legacy' })));
  f.classes = { conjurer: { classXp: 0, classLevelsEarned: 8, classLevelsSpent: 8, abilities: ['conjurer_summon_elemental'] } };
  f.techs = ['tech_summon_elemental'];
  f.techSets = [['tech_summon_elemental', null], [], []];
  var fl = loadV(12, f);
  assert(fl.character.techs.indexOf('tech_summon_elemental') === -1 && fl.character.techSets[0][0] === null, '(f) v12 save: retired tech swept');
  assert(fl.character.classes.conjurer.abilities.length === 0 && fl.character.classes.conjurer.classLevelsSpent === 3, '(f) v12 save: ability removed, levels refunded');
  assert(Game.Save.getLastLoadNotes().length === 1, '(f) v12 save: one note');

  // the import path goes through migrate() too
  var imp = Game.Save.importString(window.btoa(JSON.stringify({ version: 12, state: { character: JSON.parse(JSON.stringify(f)) } })));
  assert(imp !== null && Game.Save.getLastLoadNotes().length === 1, 'importString sweeps and records the note too');
})();

var BossFixture = require('./boss_fixture.js'); // shared prepared-hero boss sim (docs/SPEC-BOSS-SIM-TECHS.md)

// =================== Test 14: every Conjurer pact wins with its companion; companion lowers the cost ===================
console.log('\n=== Test 14: SPEC-BOSS-SIM-TECHS — each Conjurer pact beats estari_warden_prime with its companion ===');
// docs/SPEC-BOSS-SIM-TECHS.md §3.1 / §4: Water must meet the B2 cost floor since docs/SPEC-WATER-PACT-COST.md
// (it spends ~56% here). The other pacts are logged, not asserted: Earth/Wind with some Legendaries sit near 35%.
var noCompanionSim = BossFixture.simulate(Game, 'estari_warden_prime', 80, 30, { lineage: 'conjurer', seed: 7000 });
console.log(BossFixture.describe('estari_warden_prime (Conjurer, no companion)', noCompanionSim));
['comp_fire', 'comp_water', 'comp_earth', 'comp_wind'].forEach(function (pact) {
  var pactSim = BossFixture.simulate(Game, 'estari_warden_prime', 80, 30, { lineage: 'conjurer', pact: pact, policy: 'techs', seed: 7000 });
  console.log(BossFixture.describe('estari_warden_prime (Conjurer ' + pact + ')', pactSim));
  assert(pactSim.winRate >= 0.85, 'Conjurer ' + pact + ' beats estari_warden_prime (win rate ' + (pactSim.winRate * 100).toFixed(1) + '%, want >= 85%)');
  assert(pactSim.avgConsumed <= 0.5 * pactSim.stock, 'Conjurer ' + pact + ' is not ruined by the boss (avg ' + pactSim.avgConsumed.toFixed(1) + ' of ' + pactSim.stock + ')');
  if (pact === 'comp_water') assert(pactSim.avgHpSpent >= 0.35 || pactSim.avgConsumed >= 3, 'the Water pact pays at estari_warden_prime (avg HP spent ' + (pactSim.avgHpSpent * 100).toFixed(0) + '%, want >= 35%, or >= 3 consumables)');
  assert(pactSim.avgHpSpent < noCompanionSim.avgHpSpent, 'the ' + pact + ' companion takes part in the fight: HP spent ' + (pactSim.avgHpSpent * 100).toFixed(0) + '% < ' + (noCompanionSim.avgHpSpent * 100).toFixed(0) + '% without a companion');
});

// =================== Test 15: the Undine heals only below its healBelow line; the chip always lands ===================
console.log('\n=== Test 15: SPEC-WATER-PACT-COST — Soothing Spray heals only below 60% HP; the chip and Energy cost apply every round ===');
(function () {
  var c = makeCharacter({ name: 'WaterLineTest' });
  setLevel(c, 60);
  Game.Companion.summon(c, 'comp_water');
  var kind = Game.Companion.getKind('comp_water');
  assert(kind.basic.healBelow === 0.6, 'comp_water heals below 60% HP (healBelow ' + kind.basic.healBelow + ')');
  setRng(fixedRng(0.5));
  var b = Game.Battle.start('plains_field_rat');
  b.monster.hp = b.monster.hpMax = 999999;

  function spray(hp) {
    b.player.hitPoints = hp;
    var energy = b.player.energy, monsterHp = b.monster.hp;
    Game.Companion.act(b);
    return { healed: b.player.hitPoints - hp, energy: energy - b.player.energy, chip: monsterHp - b.monster.hp };
  }
  var max = b.player.hitPointsMax;
  var full = spray(max);
  assert(full.healed === 0, 'at full HP the Undine does not heal (healed ' + full.healed + ')');
  assert(full.chip > 0, 'at full HP the chip still lands (' + full.chip + ' damage)');
  assert(full.energy === kind.basic.energyCost, 'at full HP the Energy cost is still paid (' + full.energy + ')');
  var atLine = spray(Math.ceil(max * 0.6));
  assert(atLine.healed === 0, 'at exactly 60% HP the Undine still holds (healed ' + atLine.healed + ')');
  var below = spray(Math.floor(max * 0.6) - 1);
  assert(below.healed > 0, 'below 60% HP the Undine heals (healed ' + below.healed + ')');
  assert(below.chip > 0, 'below 60% HP the chip lands too (' + below.chip + ' damage)');
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

// =================== Test 16: SPEC-COMPANION-SPELLPOWER — half Armor on graded hits; no Attunement / Spell Power ===================
console.log('\n=== Test 16: graded companion attacks pay Magic Armor + 0.5 x Armor; Attunement and Spell Power never feed them ===');
(function () {
  var c = makeCharacter({ name: 'CompSpellPowerTest' });
  setLevel(c, 60);
  Game.Companion.summon(c, 'comp_wind'); // Gale Slash: plain graded damage, no DoT/taunt rider
  var kind = Game.Companion.getKind('comp_wind');
  assert(kind.basic.grade, 'comp_wind attack is graded (grade ' + kind.basic.grade + ')');
  setRng(fixedRng(0.5)); // variance-neutral, no glancing
  var b = Game.Battle.start('plains_field_rat');
  b.monster.hp = b.monster.hpMax = 999999;
  b.monster.resistances = {};
  b.monster.statuses = [];

  function tick(armor, magicArmor) {
    b.monster.armor = armor; b.monster.magicArmor = magicArmor;
    b.monster.hp = b.monster.hpMax;
    b.player.energy = b.player.energyMax; b.player.hitPoints = b.player.hitPointsMax;
    setRng(fixedRng(0.5));
    Game.Companion.act(b);
    return b.monster.hpMax - b.monster.hp;
  }

  // (a) mitigation = M + TECH_PHYSICAL_DEFENSE_SHARE x A. raw is independent of armor and the armor
  // terms here are integers (M=4, 0.5 x 10 = 5), so the loss is exactly 9 vs a naked monster.
  var A = 10, M = 4;
  assert(BALANCE.TECH_PHYSICAL_DEFENSE_SHARE === 0.5, 'TECH_PHYSICAL_DEFENSE_SHARE is 0.5 (arithmetic below assumes it)');
  var naked = tick(0, 0);
  var armored = tick(A, M);
  var expectedLoss = M + BALANCE.TECH_PHYSICAL_DEFENSE_SHARE * A;
  assert(naked - armored === expectedLoss, 'graded companion hit loses Magic Armor + 0.5 x Armor = ' + expectedLoss + ' (naked ' + naked + ', armored ' + armored + ')');
  var magicOnly = tick(0, M);
  assert(naked - magicOnly === M, 'Magic Armor alone still subtracts M=' + M + ' (naked ' + naked + ', got ' + magicOnly + ')');

  // (b) the same hit with Attunement running and Spell Power on the hero is identical.
  var plain = tick(A, M);
  var savedStatuses = b.playerStatuses;
  var savedShrine = c.shrineBuffs;
  b.playerStatuses = (b.playerStatuses || []).concat([{ type: 'buff', statKind: 'spellpower', power: 40, turnsLeft: 5, name: 'Attunement' }]);
  c.shrineBuffs = [{ id: 'shrine_anima_kindling', battlesLeft: 5 }];
  var sp = Game.Character.getSecondaryStat(c, 'spellPower');
  assert(sp > 0, 'the Anima Kindling shrine gives the hero Spell Power (' + sp + ')');
  assert(Game.Battle.techEffectivePower(c, { effect: 'damage', power: 20 }) > Game.Battle.techEffectivePower(c, { effect: 'damage', power: 20, companion: true }), 'a hero spell gains from Attunement + Spell Power; a companion-flagged one does not');
  var boosted = tick(A, M);
  b.playerStatuses = savedStatuses;
  c.shrineBuffs = savedShrine;
  assert(boosted === plain, 'companion hit with Attunement + Spell Power (' + boosted + ') equals the hit without (' + plain + ')');
  assert(tick(A, M) === plain, 'state restored: the hit is back to ' + plain);
  Game.Battle.flee();
  Game.Battle.endBattle();
})();

// =================== Test 17: SPEC-CONTRACT-FIXES-V19-QUEUE §3 — command techs refused while Fear overwhelms the companion ===================
console.log('\n=== Test 17: a command tech is refused at >= COMPANION_FEAR_SUPPRESS_LEVELS below the enemy (no cost, no buff), works 4 below ===');
(function () {
  function setup(levelsAbove) {
    var c = makeCharacter({ name: 'CmdFearTest' });
    setLevel(c, 60);
    Game.Classes.obtainClass(c, 'wizard');
    Game.Classes.obtainClass(c, 'conjurer');
    Game.Classes.addClassXp(c, 2 * Game.Classes.classXpForLevel(20) / BALANCE.CLASS_XP_POOL_FRACTION);
    c.techSets[0][0] = 'tech_cmd_tailwind';
    Game.Companion.summon(c, 'comp_wind');
    c.hitPoints = c.hitPointsMax; c.energy = c.energyMax;
    setRng(fixedRng(0.5));
    var b = Game.Battle.start('plains_field_rat');
    b.monster.level = c.level + levelsAbove;
    b.monster.techs = [];
    return b;
  }
  function hasTailwind(b) {
    return b.playerStatuses.some(function (st) { return st.type === 'buff' && st.name === 'Tailwind' && st.turnsLeft > 0; });
  }
  assert(BALANCE.COMPANION_FEAR_SUPPRESS_LEVELS === 5, 'COMPANION_FEAR_SUPPRESS_LEVELS is 5 (the cells below assume it)');

  var b = setup(5);
  assert(Game.Companion.isSuppressed(b) === true, 'isSuppressed is true 5 levels below the enemy');
  var e0 = b.player.energy;
  Game.Battle.useTech('tech_cmd_tailwind');
  assert(b.player.energy === e0, 'refused cast spends no Energy (' + e0 + ' -> ' + b.player.energy + ')');
  assert(!hasTailwind(b), 'no Tailwind buff is applied');
  assert(b.log.some(function (l) { return /overwhelmed and cannot answer your command/.test(l); }), 'the refusal is logged: ' + b.log.join(' | '));
  Game.Battle.flee(); Game.Battle.endBattle();

  b = setup(4);
  assert(Game.Companion.isSuppressed(b) === false, 'isSuppressed is false 4 levels below the enemy');
  e0 = b.player.energy;
  Game.Battle.useTech('tech_cmd_tailwind');
  assert(b.player.energy < e0, 'the cast at 4 levels below spends Energy (' + e0 + ' -> ' + b.player.energy + ')');
  assert(hasTailwind(b), 'the Tailwind buff is applied at 4 levels below');
  Game.Battle.flee(); Game.Battle.endBattle();

  var c2 = makeCharacter({ name: 'NoCompFear' });
  setLevel(c2, 60);
  var b2 = Game.Battle.start('plains_field_rat');
  b2.monster.level = c2.level + 9;
  assert(Game.Companion.isSuppressed(b2) === false, 'isSuppressed is false with no companion bound, even at 9 levels below');
  Game.Battle.flee(); Game.Battle.endBattle();
})();

// =================== Test 18: SPEC-COMPANION-TARGET-SPECIALS — vsCompanion gating + boss Banish backlash ===================
console.log('\n=== Test 18: companion-only specials are pooled only with a live un-suppressed companion; a BOSS Banish Conduit lashes the summoner for 30% max HP, unmitigated ===');
(function () {
  assert(BALANCE.COMPANION_BACKLASH_BOSS_FRAC === 0.30, 'COMPANION_BACKLASH_BOSS_FRAC is 0.30 (the cells below assume it)');
  var banish = Game.Battle.getTech('mon_banish_conduit');
  assert(banish && banish.vsCompanion === true && banish.backlash === true, 'mon_banish_conduit is vsCompanion + backlash');
  var roar = Game.Battle.getTech('mon_cleaving_roar');
  assert(roar && roar.vsCompanion === true && !roar.backlash, 'mon_cleaving_roar is vsCompanion, no backlash');
  var arcanist = Game.Battle.getMonsterDef('society_arcanist_prime');
  assert(arcanist.techs.indexOf('mon_banish_conduit') === arcanist.techs.length - 1 && arcanist.techs[0] === 'mon_static_arc',
    'society_arcanist_prime keeps mon_static_arc first, Banish appended last');

  // Tech roll passes (0.1), index pick lands on the LAST pooled entry (0.99); the rest stay clear
  // of every proc threshold.
  function drive(monsterId, mode) {
    var c = makeCharacter({ name: 'BacklashTest' });
    setLevel(c, 60);
    if (mode.companion) Game.Companion.summon(c, 'comp_water');
    c.hitPoints = c.hitPointsMax = 5000; c.energy = c.energyMax;
    setRng(fixedRng(0.99)); // any opening strike is a plain, harmless basic attack
    var b = Game.Battle.start(monsterId);
    b.monster.level = c.level + (mode.levelsAbove || 0);
    b.monster.behavior = undefined;
    b.monster.energy = 999999;
    b.monster.hp = b.monster.hpMax = 999999;
    if (mode.deadCompanion) b.companion.hp = 0;
    b._starve = !!mode.starve;
    if (mode.starve) c.energy = 2; // < the Undine's basic energyCost -> it idles, isolating the monster's own action (as Test 7)
    return b;
  }
  function turn(b, defend) {
    b.monster.energy = 999999;
    if (!b._starve) b.player.energy = b.player.energyMax; // keep the hero from running dry
    setRng(seqRng([0.1, 0.99, 0.9, 0.5, 0.9, 0.9, 0.5]));
    if (defend) Game.Battle.defend(); else Game.Battle.attack();
  }
  function usedBanish(b) {
    return b.log.some(function (l) { return /Banish Conduit/.test(l); });
  }

  // Regular carrier: never pooled without a live, un-suppressed companion.
  [
    { name: 'no companion', mode: {} },
    { name: 'dead companion', mode: { companion: true, deadCompanion: true } },
    { name: 'companion suppressed (monster 5 levels above)', mode: { companion: true, levelsAbove: 5 } }
  ].forEach(function (cell) {
    var b = drive('society_arcanist_prime', cell.mode);
    for (var k = 0; k < 6 && !Game.Battle.getBattle().over; k++) { turn(b, true); }
    assert(!usedBanish(b), 'Banish Conduit is never chosen with ' + cell.name + ': ' + b.log.slice(-3).join(' | '));
    Game.Battle.flee(); Game.Battle.endBattle();
  });
  var bLive = drive('society_arcanist_prime', { companion: true, starve: true });
  var hpBeforeReg = bLive.player.hitPoints, compBeforeReg = bLive.companion.hp;
  turn(bLive, true);
  assert(usedBanish(bLive) && bLive.companion.hp < compBeforeReg, 'with a live at-level companion Banish Conduit CAN be chosen and hits it: ' + bLive.log.slice(-2).join(' | '));
  assert(bLive.player.hitPoints === hpBeforeReg, 'a regular monster\'s Banish costs the hero no HP (' + hpBeforeReg + ' -> ' + bLive.player.hitPoints + ')');
  assert(!bLive.log.some(function (l) { return /severed bond/.test(l); }), 'no backlash line from a regular monster');
  Game.Battle.flee(); Game.Battle.endBattle();

  // Boss: companion hit + flat unmitigated lash, Defending or not.
  [true].forEach(function (defending) { // Defending: the case the spec calls out (a plain attack() burns extra rng draws, so is not driven here)
    var b = drive('society_anima_horror', { companion: true, starve: true });
    var max = b.player.hitPointsMax, before = b.player.hitPoints, compBefore = b.companion.hp;
    var lash = Math.round(0.30 * max);
    turn(b, defending);
    assert(usedBanish(b) && b.companion.hp < compBefore, 'boss Banish hit the companion (' + (defending ? 'Defending' : 'not defending') + '): hp ' + compBefore + ' -> ' + b.companion.hp);
    assert(b.player.hitPoints === before - lash, 'hero lost exactly round(0.30 x max HP) = ' + lash + ' (' + (defending ? 'Defend does not reduce it' : 'plain') + '): ' + before + ' -> ' + b.player.hitPoints);
    assert(b.log.some(function (l) { return /severed bond lashes back at you for /.test(l); }), 'the "severed bond" line is logged');
    Game.Battle.flee(); Game.Battle.endBattle();
  });

  // Boss Taunt-split basic attack (no tech): never a backlash.
  (function () {
    var b = drive('society_anima_horror', { companion: true });
    Game.Companion.setTaunt(b, BALANCE.COMPANION_TAUNT_TURNS_BASIC);
    var compBefore = b.companion.hp;
    setRng(fixedRng(0.99)); // tech roll fails -> basic attack, taunt-split
    Game.Battle.defend();
    assert(b.companion.hp < compBefore, 'the Taunt-split basic attack still hit the companion');
    assert(!usedBanish(b) && !b.log.some(function (l) { return /severed bond/.test(l); }), 'a Taunt-split basic from a boss causes no backlash');
    Game.Battle.flee(); Game.Battle.endBattle();
  })();
})();

console.log('\n=== Every Bind technique\'s information window shows its companion, with the numbers a fight uses ===');
(function () {
  var c = makeCharacter({ name: 'BindWindowTest' });
  setLevel(c, 60);
  function windowRows(tech) {
    var before = document.body.children.length;
    Game.Infobox.openTech(tech, c);
    var overlay = document.body.children[before], rows = {};
    overlay.queryAllByClass('stat-row').forEach(function (row) {
      rows[row.children[0].textContent] = row.children[row.children.length - 1].textContent;
    });
    Game.Infobox.close();
    return rows;
  }
  Game.Data.companions.forEach(function (kind) {
    var rows = windowRows(Game.Data.techs.filter(function (t) { return t.summonKind === kind.id; })[0]);
    var all = JSON.stringify(rows);
    assert(rows.Companion === kind.name && !/undefined|NaN|null/.test(all), kind.name + ' window: ' + all);
    assert(rows.Health === String(Game.Companion.hpMaxFor(c, kind.id)), kind.name + ' window shows its health');

    Game.Companion.summon(c, kind.id);
    setRng(fixedRng(0.5)); // the middle of the damage roll, no glancing blow
    var b = Game.Battle.start('plains_field_rat');
    b.monster.hp = b.monster.hpMax = 999999;
    b.monster.armor = b.monster.magicArmor = 0;
    b.monster.resistances = {};
    b.env = null;
    b.player.hitPoints = 1;
    Game.Companion.act(b);
    var hit = 999999 - b.monster.hp, range = rows['Effective Damage'].match(/^(\d+)–(\d+)/);
    assert(hit >= +range[1] && hit <= +range[2] && Math.abs(hit - (+range[1] + +range[2]) / 2) <= 1, kind.name + ' hits for ' + hit + ', the middle of ' + range[0]);
    if (kind.basic.effect === 'heal') assert(rows['Effective Healing'].indexOf((b.player.hitPoints - 1) + ' ') === 0, kind.name + ' heals the shown amount');
    if (kind.basic.dotKind) assert(rows.Burn.indexOf(b.monster.statuses[0].power + ' damage/turn') === 0, kind.name + ' burns for the shown amount');
    Game.Battle.flee(); Game.Battle.endBattle();
  });
})();

console.log('\n===================================');
if (failures === 0) {
  console.log('ALL TESTS PASSED');
} else {
  console.log(failures + ' FAILURE(S)');
}
process.exit(failures ? 1 : 0);
