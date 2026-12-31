// Interface pass over creation, techs, shrine, synthesis, class-tech labels and data text
// (docs/REVIEW-2026-07-11.md UX #12, #16, #18, #19, #21). DOM checks run on tests/fakedom.js.

var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');
var base = path.join(repoRoot, 'js');

var document = new FakeDom.FakeDocument();
var maincontent = document.createElement('div');
document.registerId('maincontent', maincontent);
global.document = document;

var store = {};
var confirms = [];
var confirmAnswer = true;
global.window = {
  document: document,
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  },
  confirm: function (m) { confirms.push(m); return confirmAnswer; }
};

// The suite must not pass by ending early.
var finished = false;
process.on('exit', function () {
  if (!finished) { console.error('FAIL: suite ended before its last check'); process.exitCode = 1; }
});

['balance.js', 'data/items.js', 'data/monsters.js', 'data/techs.js', 'data/areas.js',
  'data/changelog.js', 'data/recipes.js', 'data/quests.js', 'data/roadquests.js', 'data/curses.js', 'data/story.js', 'data/classes.js',
  'data/statinfo.js', 'data/companions.js', 'data/shrine.js', 'core/character.js',
  'core/inventory.js', 'core/battle.js', 'core/companion.js', 'core/classes.js', 'core/quests.js', 'core/curses.js',
  'core/world.js', 'core/trip.js', 'core/save.js', 'ui/icons.js'].concat(require('./screen_files.js'), ['ui/infobox.js', 'ui/wiki.js'
]).forEach(function (rel) {
  vm.runInThisContext(fs.readFileSync(path.join(base, rel), 'utf8'), { filename: rel });
});

var Game = global.window.Game;
var toasts = [];
Game.UI.toast = function (m) { toasts.push(m); };
Game.state = { character: null };
Game.persist = function () { Game.Save.save(Game.state); };
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};

var failures = 0;
var passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { passes++; console.log('PASS: ' + msg); }
}
function buttons(label, node) {
  return (node || maincontent).queryAllByTag('button').filter(function (b) { return b.textContent === label; });
}
function text() { return maincontent.textContent; }

// ---------------------------------------------------------------------------
console.log('\n=== Creation: skills explained ===');

BALANCE.SKILLS.forEach(function (skill) {
  var info = Game.Data.skillInfo[skill];
  var group = info && Game.Data.skillGroups.filter(function (g) { return g.name === info.group; })[0];
  assert(!!(info && info.summary && group), 'skillInfo has a summary and a known group for ' + skill);
});

Game.Screens.navigate('creation');
maincontent.queryAllByClass('race-choice')[0].click();
buttons('Next')[0].click();

function skillRow(skill) {
  return maincontent.queryAllByClass('skillpoint-row').filter(function (r) {
    return r.queryAllByClass('sp-name')[0].textContent === skill;
  })[0];
}
function plus(skill) { buttons('+', skillRow(skill))[0].click(); }
function starter() { return maincontent.queryAllByClass('starter-weapon')[0].textContent; }

assert(maincontent.queryAllByClass('skillpoint-row').length === BALANCE.SKILLS.length, 'one row per skill');
assert(skillRow('Heavy Armor').textContent.indexOf(Game.Data.skillInfo['Heavy Armor'].summary) !== -1,
  'summary is in the row, not behind a tap');
assert(starter() === 'Starting weapon: Rusty Shortblade', 'no weapon points: sword, got ' + starter());
assert(text().indexOf('Spend 5 more points to continue.') !== -1, 'says why Next is disabled');
plus('Knives'); plus('Knives');
assert(starter().indexOf(Game.Inventory.getItem('knife_worn_dagger').name) !== -1, 'starter weapon follows the points');
plus('Rods'); plus('Rods'); plus('Rods');
assert(starter().indexOf(Game.Inventory.getItem('rod_apprentice_wand').name) !== -1, 'highest weapon skill wins');
assert(text().indexOf('All points spent.') !== -1 && !buttons('Next')[0].disabled, 'Next enabled when spent');

// The helper and grantStarterKit agree, including ties and the no-weapon fallback.
[{}, { 'Dodge': 3 }, { 'Polearms': 2, 'Knives': 2 }, { 'Hand to Hand': 3, 'Swords': 2 }, { 'Rods': 1 }].forEach(function (points) {
  var c = Game.Character.create({ race: 'Human', name: 'T', gender: 'Male', skillPoints: points });
  if (!c.equipment.weapon) Game.Inventory.grantStarterKit(c);
  assert(c.equipment.weapon === Game.Inventory.starterWeaponId(points),
    'kit weapon matches helper for ' + JSON.stringify(points) + ': ' + c.equipment.weapon);
});

// ---------------------------------------------------------------------------
console.log('\n=== Techs: move/swap, in set, unsaved ===');

var hero = Game.Character.create({ race: 'Human', name: 'T', gender: 'Male', skillPoints: { 'Swords': 3 } });
Game.state.character = hero;
hero.techs = ['tech_cleave_1', 'tech_impale_1', 'tech_firebolt_1'];
hero.techSets[0] = ['tech_cleave_1', 'tech_impale_1', null, null, null, null, null, null];
Game.persist();
Game.Screens.navigate('techs');

function techRow(id) {
  var name = Game.Data.techs.filter(function (t) { return t.id === id; })[0].name;
  return maincontent.queryAllByClass('tech-row').filter(function (r) {
    return r.queryAllByClass('stat-name')[0].textContent === name;
  })[0];
}
function assign(id, slot) { techRow(id).click(); maincontent.queryAllByClass('tech-slot')[slot].click(); }
function set() { return hero.techSets[0].slice(0, 4).join(); }

assert(!!techRow('tech_cleave_1').queryAllByClass('in-set').length, 'slotted tech is marked in set');
assert(!techRow('tech_firebolt_1').queryAllByClass('in-set').length, 'unslotted tech is not marked');
assert(text().indexOf('Unsaved changes') === -1, 'nothing unsaved at first');

assign('tech_cleave_1', 2);
assert(set() === ',tech_impale_1,tech_cleave_1,', 'assigning again moves it, got ' + set());
assert(text().indexOf('Unsaved changes') !== -1, 'change is flagged as unsaved');
assign('tech_cleave_1', 1);
assert(set() === ',tech_cleave_1,tech_impale_1,', 'moving onto a filled slot swaps, got ' + set());
assign('tech_firebolt_1', 1);
assert(set() === ',tech_firebolt_1,tech_impale_1,', 'a tech not in the set replaces the slot, got ' + set());

toasts.length = 0;
buttons('Save Settings')[0].click();
assert(toasts[0] === 'Settings saved.', 'save is confirmed by toast');
assert(text().indexOf('Unsaved changes') === -1, 'flag clears after saving');
maincontent.queryAllByClass('tech-slot')[1].click(); // clear a slot
assert(text().indexOf('Unsaved changes') !== -1, 'clearing a slot is flagged');
Game.persist(); // any other autosave stores the sets too
Game.Screens.navigate('techs');
assert(text().indexOf('Unsaved changes') === -1, 'no flag once an autosave stored the change');

// An old save with a duplicate still renders, and re-assigning tidies it.
hero.techSets[0] = ['tech_cleave_1', 'tech_cleave_1', null, null, null, null, null, null];
Game.Screens.navigate('techs');
assert(set() === 'tech_cleave_1,tech_cleave_1,,', 'duplicate set is left alone on render');
assign('tech_cleave_1', 3);
assert(set() === ',,,tech_cleave_1', 'moving a duplicated tech leaves one copy, got ' + set());

// ---------------------------------------------------------------------------
console.log('\n=== Shrine and synthesis ===');

hero.currentLocation = 'eldor';
hero.animaShards = 1;
hero.gold = 0;
hero.platinum = 0;
Game.Screens.navigate('town');

var buff = Game.Data.shrine.filter(function (b) { return b.shardCost >= 2; })[0];
var body = document.createElement('div');
document.registerId('maincontent', body);
function openFacility(type) { Game.Screens.openTownFacility(type); return body.textContent; }

var shrine = openFacility('shrine');
assert(shrine.indexOf('Need ' + (buff.shardCost - 1) + ' more shard') !== -1, 'unaffordable blessing says how short');

hero.animaShards = 20;
openFacility('shrine');
function buyRow() {
  return body.queryAllByClass('wrap-row').filter(function (r) {
    return r.queryAllByClass('stat-name')[0] && r.queryAllByClass('stat-name')[0].textContent === buff.name;
  })[0];
}
confirmAnswer = false;
buttons('Buy', buyRow())[0].click();
var q = confirms[confirms.length - 1];
assert(hero.animaShards === 20 && hero.shrineBuffs.length === 0, 'declining the confirm spends nothing');
assert(q.indexOf(buff.name) !== -1 && q.indexOf(buff.shardCost + ' Anima Shards') !== -1 &&
  q.indexOf(buff.battles + ' battles') !== -1 && q.indexOf('after: ' + (20 - buff.shardCost)) !== -1,
  'confirm names blessing, cost, duration and shards left: ' + q);
assert(q.indexOf('Already active') === -1, 'no active note for a new blessing');
confirmAnswer = true;
buttons('Buy', buyRow())[0].click();
assert(hero.animaShards === 20 - buff.shardCost, 'accepting buys');
hero.shrineBuffs[0].battlesLeft = 2;
hero.animaShards = 100;
openFacility('shrine');
buttons('Buy', buyRow())[0].click();
q = confirms[confirms.length - 1];
assert(q.indexOf('Already active (2 battles left)') !== -1 && q.indexOf('does not stack') !== -1, 're-buy is explained');
assert(hero.shrineBuffs.length === 1 && hero.shrineBuffs[0].battlesLeft === buff.battles, 're-buy resets, as said');

openFacility('synthesis');
var blade = body.queryAllByClass('recipe-row').filter(function (r) {
  return r.getAttribute('data-recipe') === 'synth_soldiers_blade';
})[0];
var carried = hero.inventory.filter(function (id) { return id === 'sword_rusty_shortblade'; }).length;
var need = blade.queryAllByClass('recipe-need')[0];
assert(carried < 2 && need.textContent === Game.Inventory.getItem('sword_rusty_shortblade').name + ' ' + carried + '/2' &&
  need.className.indexOf('req-bad') !== -1, 'synthesis says what is missing');
assert(blade.textContent.indexOf('Need 40g more') !== -1, 'synthesis says how much gold is missing');
assert(buttons('Synthesize', blade)[0].disabled, 'and Synthesize is disabled');

document.registerId('maincontent', maincontent);

// ---------------------------------------------------------------------------
console.log('\n=== Status: Double Attack chance among the combat stats ===');

function combatStat(label) {
  Game.Screens.navigate('status');
  var row = maincontent.queryAllByClass('stat-row').filter(function (r) { return r.textContent.indexOf(label) === 0; })[0];
  return row ? row.queryAllByClass('stat-value')[0].textContent : null;
}
var statDex = hero.dexterity, statSkill = hero.skills['Double Attack'].level, statBonus = Game.Classes.classBonus;
hero.dexterity = 12;
hero.skills['Double Attack'].level = 3;
Game.Classes.classBonus = function () { return 0; };
assert(combatStat('Double Attack Chance') === '6.6%', 'Dexterity 12 and skill 3 show 6.6%, got ' + combatStat('Double Attack Chance'));
assert(text().indexOf('6.6% Double Attack chance') !== -1, 'the skill list shows the same number');
Game.Classes.classBonus = function (c, effect) { return effect === 'double_attack_flat' ? 0.1 : 0; };
assert(combatStat('Double Attack Chance') === '16.6%', 'class abilities count, got ' + combatStat('Double Attack Chance'));
hero.dexterity = 500;
assert(combatStat('Double Attack Chance') === '35%', 'the shown chance stops at the cap, got ' + combatStat('Double Attack Chance'));
assert(!!Game.Data.statInfo.doubleAttack, 'the row has an information window');
var heads = maincontent.queryAllByClass('tcat').map(function (n) { return n.textContent; });
assert(heads.filter(function (h) { return h === 'Combat Stats'; }).length === 1 && heads.indexOf('Derived Stats') === -1,
  'one Combat Stats panel, no Derived Stats: ' + heads.join(', '));
['Damage', 'Armor', 'Magic Armor', 'Hit Points', 'Energy', 'Critical Strike Chance'].forEach(function (label) {
  assert(combatStat(label) !== null, 'the status page shows ' + label);
});
var keepStat = Game.Character.getSecondaryStat, keepBlock = Game.Character.getBlockChance;
Game.Character.getSecondaryStat = Game.Character.getBlockChance = function () { return 0; };
[['Accuracy', '0%'], ['Armor Penetration', '0%'], ['Block Chance', '0%'], ['Spell Power', '0'], ['Luck', '0']].forEach(function (row) {
  assert(combatStat(row[0]) === row[1], row[0] + ' shows at ' + row[1] + ', got ' + combatStat(row[0]));
});
Game.Character.getSecondaryStat = keepStat;
Game.Character.getBlockChance = keepBlock;
var statColumns = maincontent.queryAllByClass('combat-stats')[0].children;
maincontent.queryAllByClass('combat-stats')[0].queryAllByClass('stat-row').forEach(function (row) {
  var label = row.queryAllByClass('stat-name')[0].textContent;
  var opened = null;
  var body = document.body;
  document.body = { appendChild: function (n) { opened = n; return n; }, removeChild: function () {} };
  row.queryAllByClass('info-btn')[0].click();
  document.body = body;
  assert(!!opened && opened.textContent.indexOf(label) === 0, label + ' opens its information window');
  if (/^(Damage|Armor|Magic Armor)$/.test(label)) {
    assert(opened.textContent.indexOf('Current' + row.queryAllByClass('stat-value')[0].textContent) !== -1, label + ' window shows the current value');
  }
});
var columnNames = statColumns.map(function (col) {
  return col.queryAllByClass('stat-name').map(function (n) { return n.textContent; }).join(', ');
});
assert(columnNames.length === 2 && columnNames[0] === 'Damage, Accuracy, Armor, Magic Armor, Block Chance, Hit Points, Energy',
  'left column: ' + columnNames[0]);
assert(columnNames[1] === 'Critical Strike Chance, Critical Strike Damage, Double Attack Chance, Armor Penetration, Spell Power, Luck',
  'right column: ' + columnNames[1]);
hero.dexterity = statDex;
hero.skills['Double Attack'].level = statSkill;

// One row per technique, with a choice between the known ranks.
hero.techs = ['tech_firebolt_1', 'tech_cleave_1', 'tech_firebolt_2', 'tech_firebolt_3'];
hero.techSets[0] = ['tech_firebolt_1', null, null, null, null, null, null, null];
Game.Screens.navigate('techs');
function row(name) {
  return maincontent.queryAllByClass('tech-row').filter(function (r) { return r.queryAllByClass('stat-name')[0].textContent === name; })[0];
}
function rankOf(r) { return r.queryAllByClass('tech-rank')[0]; }
function chooseRank(id) { rankOf(row('Firebolt')).dispatch('change', { target: { value: id } }); }
function options() { return rankOf(row('Firebolt')).children.map(function (o) { return o.textContent + (o.getAttribute('selected') ? '*' : ''); }).join(); }
assert(maincontent.queryAllByClass('tech-row').length === 2, 'three ranks of one technique share a row');
assert(options() === 'Rank III*,Rank II,Rank I', 'known ranks only, highest first and chosen, got ' + options());
assert(!rankOf(row('Cleave I')), 'one known rank needs no choice');
assert(row('Firebolt').textContent.indexOf('in set: I') !== -1, 'a rank in the set is named');
chooseRank('tech_firebolt_2');
assert(options() === 'Rank III,Rank II*,Rank I', 'the chosen rank stays, got ' + options());
maincontent.queryAllByClass('tech-slot')[1].click();
assert(set() === 'tech_firebolt_1,tech_firebolt_2,,', 'the chosen rank goes into the slot beside another rank, got ' + set());
chooseRank('tech_firebolt_3');
hero.techs.push('tech_firebolt_4');
Game.Screens.navigate('techs');
assert(options().indexOf('Rank IV*') === 0, 'a newly learned rank is shown, got ' + options());
maincontent.queryAllByClass('tech-slot')[2].click();
assert(set() === 'tech_firebolt_1,tech_firebolt_2,,', 'a rank no longer shown is not selected, got ' + set());
Game.Classes.classBonus = statBonus;

// ---------------------------------------------------------------------------
console.log('\n=== Class technique labels, wiki, data text ===');

hero.techs = ['tech_crushing_blow'];
hero.techSets[0] = [null, null, null, null, null, null, null, null];
Game.Screens.navigate('techs');
assert(maincontent.queryAllByClass('tech-skill').some(function (h) { return h.textContent === 'Warrior'; }), 'class tech stands under its class');
Game.Data.techs.filter(function (t) { return t.classOnly; }).forEach(function (t) {
  var label = Game.UI.techSkillLabel(t);
  if (!label || label === '?' || label === 'Class technique') assert(false, 'no class found for ' + t.id);
});
assert(Game.UI.techSkillLabel({ id: 'nope', classOnly: true }) === 'Class technique', 'unknown class tech falls back');

var appended = null;
document.body = { appendChild: function (n) { appended = n; return n; }, removeChild: function () {} };
Game.Infobox.openTech(Game.Data.techs.filter(function (t) { return t.id === 'tech_crushing_blow'; })[0], hero);
assert(!!appended && appended.textContent.indexOf('ClassWarrior') !== -1, 'tech info window shows the class');

var wikiTechs = Game.Wiki.renderTechsSection().textContent;
var wikiItems = Game.Wiki.renderItemsSection().textContent;
assert(wikiTechs.indexOf('Warrior') !== -1, 'wiki names the class');
assert(wikiItems.indexOf('synth_') === -1, 'wiki shows no recipe ids');
assert(wikiItems.indexOf('Synthesized') !== -1 && wikiItems.indexOf("Recipe input: Soldier's Blade") !== -1,
  'wiki names synthesis output');
assert(/classes\.js/.test(fs.readFileSync(path.join(repoRoot, 'wiki.html'), 'utf8')), 'wiki page loads the class data');

// No source notes in anything a player can read (`cite` keys are provenance, never shown).
var SOURCE_NOTE = /\.md\b|DESIGN|reference\/|\b[Aa]rchived\b|\b[Ff]orum\b|[Ww]ayback/;
var leaks = [];
var seen = [];
(function walk(value, where) {
  if (typeof value === 'string') {
    if (SOURCE_NOTE.test(value)) leaks.push(where + ': ' + value);
    return;
  }
  if (!value || typeof value !== 'object' || seen.indexOf(value) !== -1) return;
  seen.push(value);
  Object.keys(value).forEach(function (k) { if (k !== 'cite') walk(value[k], where + '.' + k); });
})(Game.Data, 'Data');
assert(leaks.length === 0, 'no archive references in data text: ' + leaks.join(' | '));

// The same for the messages written in the code itself.
var codeLeaks = [];
['js/core', 'js/ui'].forEach(function (dir) {
  fs.readdirSync(path.join(repoRoot, dir)).forEach(function (file) {
    var code = fs.readFileSync(path.join(repoRoot, dir, file), 'utf8');
    // Comments are matched first, so that quotes inside them are skipped.
    (code.match(/\/\/[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g) || []).forEach(function (token) {
      if (token[0] !== '/' && SOURCE_NOTE.test(token)) codeLeaks.push(file + ': ' + token);
    });
  });
});
assert(codeLeaks.length === 0, 'no archive references in game messages: ' + codeLeaks.join(' | '));

// Class ability texts: every number is the real one, and no notes from development.
var STAT_WORDS = {
  damage_pct: '% weapon Damage', armor_flat: ' Armor', magic_armor_flat: ' Magic Armor', hp_max_flat: ' max HP',
  energy_max_flat: ' max Energy', gold_pct: '% Gold', double_attack_flat: '% chance of a Double Attack',
  dodge_pct: '% more effective', spell_power_flat: ' Spell Power', luck_flat: ' Luck', crit_chance_flat: '% chance to land a critical',
  crit_damage_flat: '% Critical Strike Damage', accuracy_flat: '% less likely to dodge', armor_pen_flat: '% of an enemy', block_flat: '% chance to block'
};
Game.Data.classes.forEach(function (cls) {
  cls.abilities.forEach(function (a) {
    if (/retuned|tuned|nuke|-oriented|\btier\b|provisional|class technique|\bflat\b/i.test(a.desc)) assert(false, a.id + ' reads like a development note: ' + a.desc);
    if (a.kind !== 'passive') return;
    [a].concat(a.bonusEffects || []).forEach(function (e) {
      var words = STAT_WORDS[e.effect];
      var number = words && words[0] === '%' ? Math.round(e.power * 1000) / 10 : e.power;
      if (!words || !new RegExp('(^|[^\\d.])' + String(number).replace('.', '\\.') + words).test(a.desc)) {
        assert(false, a.id + ' should say ' + number + (words || ' ' + e.effect) + ': ' + a.desc);
      }
    });
  });
});
assert(true, 'class ability texts checked');

// ---------------------------------------------------------------------------
finished = true;
console.log('\n' + passes + ' passed, ' + failures + ' failed');
if (failures) process.exit(1);
