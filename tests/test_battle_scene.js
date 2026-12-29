// Drawn battle scene (docs/SPEC-BATTLE-SCENE.md §5): data against the game and the art, the
// log-line parser against real battles, the battle screen with and without a scene, playback that
// only reads the battle, and the single-file build.

require('./strict_assert.js');
var vm = require('vm');
var fs = require('fs');
var path = require('path');
var childProcess = require('child_process');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');
var sceneDir = path.join(repoRoot, 'assets', 'scenes');

var finished = false;
process.on('exit', function () {
  if (!finished) { console.error('FAIL: suite ended before its last check'); process.exitCode = 1; }
});
var failures = 0, passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { passes++; }
}

// ---------- A fake page that can also "draw" ----------
var document = new FakeDom.FakeDocument();
var rawCreate = document.createElement;
var drawn = 0, texts = [], sources = null;
var ctx = new Proxy({}, {
  get: function (o, k) {
    if (k === 'createRadialGradient' || k === 'createLinearGradient') return function () { return { addColorStop: function () {} }; };
    if (k === 'measureText') return function () { return { width: 20 }; };
    if (k === 'drawImage') return function (im) { drawn++; if (sources) sources.push(im); };
    if (k === 'fillText') return function (s) { texts.push(s); };
    if (k in o) return o[k];
    return function () {};
  }
});
var withCanvas = false;
document.createElement = function (tag) {
  var n = rawCreate.call(document, tag);
  if (tag === 'canvas' && withCanvas) {
    n.getContext = function () { return ctx; };
    n.getBoundingClientRect = function () { return { width: 390, height: 320 }; };
  }
  return n;
};
var maincontent = document.createElement('div');
document.registerId('maincontent', maincontent);
var app = document.createElement('div');
document.registerId('app', app);
global.document = document;
var store = {};
global.window = {
  document: document,
  localStorage: {
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
    setItem: function (k, v) { store[k] = String(v); },
    removeItem: function (k) { delete store[k]; }
  },
  confirm: function () { return true; }
};

var indexHtml = fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
var srcs = (indexHtml.match(/<script src="[^"]+"/g) || []).map(function (tag) {
  return tag.replace(/^<script src="/, '').replace(/(\?[^"]*)?"$/, '');
});
assert(srcs.indexOf('js/data/battlescenes.js') > srcs.indexOf('js/data/companions.js') &&
  srcs.indexOf('js/ui/battlescene.js') > srcs.indexOf('js/ui/icons.js'), 'index.html loads both scene scripts');
srcs.forEach(function (src) {
  vm.runInThisContext(fs.readFileSync(path.join(repoRoot, src), 'utf8'), { filename: src });
});
var Game = global.window.Game;
Game.state = { character: null };
Game.persist = function () {};
Game.renderNav = function () {};
Game.renderStatusBars = function () {};
Game.renderActions = function () {};
var Scene = Game.UI.BattleScene;
var data = Game.Data.battleScenes;

// ---------- Data and art ----------
function pngSize(file) {
  var b = fs.readFileSync(path.join(sceneDir, file));
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}
var areaIds = Game.Data.areas.map(function (a) { return a.id; });
Object.keys(data.areas).forEach(function (id) {
  assert(areaIds.indexOf(id) !== -1, 'scene area exists in the game: ' + id);
  assert(fs.existsSync(path.join(sceneDir, data.areas[id].file)), 'backdrop file exists: ' + id);
});
Object.keys(data.monsters).forEach(function (id) {
  assert(!!Game.Battle.getMonsterDef(id), 'scene monster exists in the game: ' + id);
  var d = data.monsters[id];
  assert(fs.existsSync(path.join(sceneDir, d.file)) && pngSize(d.file).join() === d.size.join(), 'sprite size matches: ' + id);
  assert(d.feet > 0 && d.feet < d.size[0], 'feet are inside the picture: ' + id);
  assert(d.eye[0] >= 0 && d.eye[0] < d.size[0] && d.eye[1] >= 0 && d.eye[1] < d.size[1], 'eyes are inside the picture: ' + id);
  assert(!!d.boss === !!Game.Battle.getMonsterDef(id).boss, 'bosses stand where bosses stand: ' + id);
  assert(d.size[1] <= 235 && (!d.boss || d.size[1] >= 120), 'a boss towers over the hero and still fits: ' + id);
});
Game.Data.areas.filter(function (a) { return data.areas[a.id]; }).forEach(function (a) {
  a.monsters.concat(a.lair ? a.lair.monsterId : []).forEach(function (id) {
    assert(!!data.monsters[id], 'every monster of a scene area has art: ' + id);
  });
});
assert(data.heroKeys.join() === 'Human_Male,Human_Female,Arkan_Male,Arkan_Female', 'four heroes');
Object.keys(data.heroes).forEach(function (id) {
  var def = Game.Data.classes.filter(function (d) { return d.id === id; })[0];
  assert(id === 'none' || (def && !def.legendary), 'hero art is for a Hero Tree class: ' + id);
  data.heroKeys.forEach(function (key, i) {
    var m = data.heroes[id][i], f = 'hero_' + key.toLowerCase() + (id === 'none' ? '' : '_' + id);
    assert(fs.existsSync(path.join(sceneDir, f + '.png')) && pngSize(f + '.png').join() === m[0] + ',' + m[1], 'hero picture exists with its size: ' + f);
    assert(m[2] > 15 && m[2] < m[0] - 15, 'feet are inside the picture: ' + f);
    poseFits(f + (data.casters.indexOf(id) === -1 ? '_hit' : '_cast') + '.png', m, m[4], m[5], 'hero');
  });
});
assert(data.casters.every(function (id) { return !!data.heroes[id]; }), 'every caster class is drawn');

assert(Game.Data.classes.every(function (d) {
  return d.legendary ? !!data.legends[d.id] : !!data.heroes[d.id];
}), 'every class has its picture');
Object.keys(data.legends).forEach(function (id) {
  assert(pngSize('legend_' + id + '.png').join() === data.legends[id].join(), 'Legendary detail exists with its size: ' + id);
});

assert(Game.Data.areas.every(function (area) {
  var foes = (area.monsters || []).concat(area.lair ? area.lair.monsterId : []);
  return !foes.length || (!!data.areas[area.id] && foes.every(function (id) { return !!data.monsters[id]; }));
}), 'every hunting area and everything that lives there is drawn');

Object.keys(data.towns).forEach(function (id) {
  assert(fs.existsSync(path.join(sceneDir, data.towns[id].file)), 'town picture exists: ' + id);
});
assert(Game.Data.areas.every(function (area) { return area.type !== 'town' || !!data.towns[area.id]; }), 'every town is drawn');
assert(fs.existsSync(path.join(sceneDir, data.arena.file)), 'the Colosseum backdrop exists');
Game.Data.companions.forEach(function (kind) {
  var d = data.companions[kind.id];
  assert(d && pngSize(d.file).join() === d.size.join(), 'companion picture exists with its size: ' + kind.id);
});

// ---------- Attack and casting poses ----------
function poseFits(f, standing, x, y, what) {
  assert(fs.existsSync(path.join(sceneDir, f)), 'pose picture exists: ' + f);
  var s = pngSize(f);
  assert(x >= 0 && x < s[0] && y > 0 && y < s[1] + 1, what + ' hand is inside the picture: ' + f);
  assert(s[1] < standing[1] * 1.45 && s[1] > standing[1] * 0.5, 'the pose has the size of the figure: ' + f);
}
[data.monsters, data.companions].forEach(function (set) {
  Object.keys(set).forEach(function (id) {
    var d = set[id];
    assert(d.blow && d.blow.length === 4, 'has an attack pose: ' + id);
    poseFits(d.file.replace('.png', '_hit.png'), d.size, d.blow[1], d.blow[2] - d.blow[3], 'monster');
    assert(d.float ? d.blow[3] > 0 : d.blow[3] === 0, 'only floating figures float in their pose: ' + id);
  });
});
Game.Data.techs.forEach(function (t) { assert(!t.grade || !!data.spells[t.grade], 'every Anima grade has a spell look: ' + t.grade); });

// ---------- sceneFor ----------
function hero(extra) {
  var c = Game.Character.create({ name: 'Scene', race: 'Human', gender: 'Female', skillPoints: {} });
  c.currentLocation = 'plains_of_averast';
  for (var k in extra) c[k] = extra[k];
  return c;
}
var boar = { monster: { id: 'plains_wild_boar' } };
var sc = Scene.sceneFor(boar, hero());
assert(sc && sc.hero.file === 'hero_human_female.png' && sc.area.file === 'plains_of_averast.webp', 'plains monster on the plains has a scene');
assert(Scene.sceneFor(boar, hero({ currentLocation: 'eldor' })) === null, 'none for the same monster elsewhere');
assert(Scene.sceneFor({ monster: { id: 'plains_wild_boar' }, arena: {} }, hero({ currentLocation: 'skyspire_landing' })).area.file === 'colosseum.webp',
  'a Colosseum fight has the Colosseum behind it');
assert(Scene.parseLine('Your Granite Golem is destroyed.').kind === 'allyLost', 'the companion can fall');
assert(Scene.sceneFor({ monster: { id: 'no_art_yet' } }, hero()) === null, 'none for an unlisted monster on the plains');
assert(Scene.sceneFor({ monster: { id: 'kastengard_custodian' } }, hero({ currentLocation: 'kastengard_ruins' })).area.wet === true,
  'the Custodian has a scene in the Ruins of Kastengard');
assert(Scene.sceneFor(boar, hero({ race: 'Estari' })).hero.file === 'hero_human_male.png', 'unknown race falls back to Human Male');
var tree = { tier1: 'warrior', tier2: null, tier3: null };
assert(Scene.sceneFor(boar, hero({ lineage: tree })).hero.file === 'hero_human_female_warrior.png', 'a Warrior wears Warrior clothes');
tree = { tier1: 'warrior', tier2: 'crusader', tier3: 'paladin' };
var paladin = Scene.sceneFor(boar, hero({ lineage: tree, race: 'Arkan', gender: 'Male' }));
assert(paladin.hero.file === 'hero_arkan_male_paladin.png', 'the highest class counts, for each race and gender');
assert(paladin.hero.strike.dx === data.heroes.paladin[2][2] - data.heroes.paladin[2][3], 'the feet stay on the same spot in both pictures');
assert(paladin.hero.strike.file === 'hero_arkan_male_paladin_hit.png' && !paladin.hero.cast, 'a Paladin has an attack pose and no casting pose');
assert(Scene.sceneFor(boar, hero({ lineage: { tier1: 'magician' } })).hero.cast.file === 'hero_human_female_magician_cast.png', 'a Magician has a casting pose');
assert(sc.hero.strike.file === 'hero_human_female_hit.png' && sc.monster.strike.file === 'plains_wild_boar_hit.png', 'the classless hero and the monster have attack poses');
assert(Scene.parseLine('You cast Firebolt I (critical) for 7 damage.').spell === 'Firebolt I', 'a line names its spell');
assert(Scene.parseLine('The X avoids your Curse I!').spell === 'Curse I' && Scene.parseLine('X uses Static Arc — a glancing blow — for 7 damage.').spell === 'Static Arc',
  'also on a miss and for a monster');
assert(!paladin.legend, 'no detail without a Legendary class');
assert(Scene.sceneFor(boar, hero({ lineage: tree, legendaryClass: 'vaultbreaker' })).legend.file === 'legend_vaultbreaker.png',
  'a Legendary class adds its detail to any class');
assert(Scene.sceneFor(boar, hero({ legendaryClass: 'vaultbreaker' })).hero.file === 'hero_human_female.png', 'and to a hero without a class');

// ---------- Parser, against lines from real battles ----------
var realRng = Game.Battle._rng;
function seeded(seed) {
  return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}
function fixedRng(values, rest) {
  return function () { return values.length ? values.shift() : rest; };
}
function fight(monsterId, setup, actions, rng, options) {
  var c = hero();
  c.level = 30;
  c.hitPointsMax = c.hitPoints = 4000;
  c.energyMax = c.energy = 4000;
  if (setup) setup(c);
  Game.state = { character: c };
  Game.Battle._rng = rng;
  var battle = Game.Battle.start(monsterId, options);
  actions.forEach(function (a) { if (battle.phase === 'active') a(battle, c); });
  return battle;
}
var attack = function () { Game.Battle.attack(); };
var defend = function () { Game.Battle.defend(); };
var all = [];
function collect(battle) { all = all.concat(battle.log); return battle; }
function parsed(battle) { return battle.log.map(function (l) { return { line: l, e: Scene.parseLine(l) }; }); }
function find(battle, re) { return parsed(battle).filter(function (p) { return re.test(p.line); }); }
function expect(battle, re, kind, who, label) {
  var found = find(battle, re);
  assert(found.length > 0, label + ': the battle produced the line');
  found.forEach(function (p) {
    assert(p.e && p.e.kind === kind && (who === null || p.e.who === who),
      label + ': "' + p.line + '" -> ' + JSON.stringify(p.e));
    var n = /(\d+)( HP| Energy| damage)/.exec(p.line);
    if (p.e && n && p.e.amount !== null) assert(p.e.amount === Number(n[1]), label + ': amount of "' + p.line + '"');
  });
}

// Plain hits (0.5 everywhere: no dodge, no crit), then a win.
var won = collect(fight('plains_field_rat', null, [attack, attack, attack, attack, attack, attack, attack, attack], seeded(7)));
assert(won.phase === 'won', 'the hero beats the rat');
expect(won, /^(Critical strike! )?You strike /, 'strike', 'hero', 'weapon hit');
expect(won, /has been defeated!$/, 'win', 'monster', 'win');

var normal = collect(fight('plains_wild_boar', null, [attack], fixedRng([], 0.5)));
expect(normal, /^Wild Boar (attacks|uses).* for \d+ damage\.$/, 'strike', 'monster', 'monster attack');

var lost = collect(fight('plains_wild_boar', function (c) { c.hitPoints = 1; }, [attack], fixedRng([], 0.5)));
expect(lost, /^You have been defeated/, 'loss', 'hero', 'loss');

// Every other line: many seeded fights with varied actions, monsters and affixes.
var champs = ['plains_field_rat', 'plains_wild_boar', 'plains_vermin_swarm', 'plains_windrunner_kestrel', 'plains_cutpurse_vole'];
var dmgTech = Game.Data.techs.filter(function (t) { return t.id === 'tech_firebolt_1'; })[0];
var weaponTech = Game.Data.techs.filter(function (t) { return t.weaponTech && !t.monsterOnly && !t.requiresShield && !t.requiresArmorClass && !t.requiresOffhandWeapon; })[0];
var healTech = Game.Data.techs.filter(function (t) { return t.effect === 'heal' && !t.monsterOnly && !t.classOnly; })[0];
var buffTech = Game.Data.techs.filter(function (t) { return t.effect === 'buff' && !t.monsterOnly && !t.classOnly && !t.shardCost && !t.requiresShield && !t.requiresArmorClass; })[0];
var debuffTech = Game.Data.techs.filter(function (t) { return t.effect === 'debuff' && !t.monsterOnly && !t.classOnly; })[0];
var drainTech = Game.Data.techs.filter(function (t) { return t.effect === 'drain' && !t.monsterOnly && !t.classOnly; })[0];
var techList = [dmgTech, weaponTech, healTech, buffTech, debuffTech, drainTech];
assert(techList.every(Boolean), 'found one tech of each sort');
var shield = Game.Data.items.filter(function (i) { return i.slot === 'offhand' && i.damage === undefined && i.bonuses && i.bonuses.block; })[0];
// Weapon techs belong to classes; let the hero use them without one.
var realUsable = Game.Classes.isClassTechUsable;
Game.Classes.isClassTechUsable = function () { return true; };
var seen = {};
for (var seed = 1; seed <= 400; seed++) {
  var mid = champs[seed % champs.length];
  var battle = fight(mid, function (c) {
    if (seed % 3 === 0) c.hitPoints = c.hitPointsMax = 60;
    if (seed % 4 === 0 && shield) c.equipment.offhand = shield.id;
    c.techSets[0] = techList.map(function (t) { return t.id; });
    c.inventory.push('potion_minor_healing', 'potion_minor_healing');
  }, (function () {
    var list = [];
    var choose = seeded(seed * 31 + 1);
    for (var i = 0; i < 14; i++) {
      (function (pick) {
        if (pick === 0) list.push(defend);
        else if (pick === 1) list.push(function () { Game.Battle.flee(); });
        else if (pick <= 7) list.push(function () { Game.Battle.useTech(techList[pick - 2].id); });
        else list.push(attack);
      })(Math.floor(choose() * 12));
    }
    return list;
  })(), seeded(seed), seed % 2 ? { champion: true } : {});
  collect(battle);
  seen[battle.phase] = true;
}
Game.Classes.isClassTechUsable = realUsable;
// Charged blow, interrupt, companion, and monster energy running out.
var charged = collect(fight('plains_wild_boar', null, [], fixedRng([], 0.5)));
charged.monster.behavior = 'telegraph';
Game.Battle._rng = fixedRng([], 0.01);
Game.Battle.defend();
Game.Battle._rng = fixedRng([], 0.5);
Game.Battle.defend();
collect(charged);
expect(charged, /gathering force!$/, 'charge', 'monster', 'charge announcement');
expect(charged, /unleashes its charged blow/, 'strike', 'monster', 'charged blow');
assert(find(charged, /unleashes its charged blow/).every(function (p) { return p.e.heavy; }), 'the charged blow is heavy');
var tired = collect(fight('plains_field_rat', function (c) { c.level = 1; }, [], fixedRng([], 0.5)));
tired.monster.energy = 1;
Game.Battle.defend();
collect(tired);
expect(tired, /escapes from battle/, 'monsterFled', 'monster', 'monster escape');
['fire', 'water', 'earth', 'wind'].forEach(function (element) {
  var kind = Game.Data.companions.filter(function (k) { return k.element.toLowerCase() === element; })[0];
  assert(!!kind, 'companion kind for ' + element);
  var b = collect(fight('plains_wild_boar', function (c) {
    Game.Companion.summon(c, kind.id);
    c.hitPoints = 100;
  }, [defend, attack, defend, attack], fixedRng([], 0.5)));
  find(b, / at your /).forEach(function (p) {
    assert(p.e && p.e.kind === 'allyHit' && p.e.amount > 0, 'a blow on the companion lands on the companion: ' + p.line);
  });
  find(b, /^Your .+ (uses .+ on|also chips) /).forEach(function (p) {
    assert(p.e && p.e.kind === 'companion', 'companion hit is not the hero\'s or monster\'s: ' + p.line);
  });
  find(b, /you recover \d+ HP\.$/).forEach(function (p) { assert(p.e && p.e.kind === 'heal' && p.e.who === 'hero', 'companion heal: ' + p.line); });
});
Game.Battle._rng = realRng;

var battleAll = { log: all };
assert(seen.fled, 'some fight ended in escape');
expect(battleAll, /^You escape from the battle/, 'fled', 'hero', 'escape');
expect(battleAll, /^(Critical strike! )?You strike with /, 'strike', 'hero', 'weapon tech hit');
expect(battleAll, /^You cast .+ for \d+ damage\./, 'strike', 'hero', 'spell hit');
expect(battleAll, /^Critical strike! You strike /, 'strike', 'hero', 'critical');
assert(find(battleAll, /^Critical strike!|\(critical\)/).every(function (p) { return p.e.crit; }), 'criticals are flagged');
assert(all.indexOf('Double attack!') === -1 || Scene.parseLine('Double attack!') === null, 'the double attack marker plays nothing itself');
expect(battleAll, /^You dodge /, 'dodge', 'monster', 'dodge');
expect(battleAll, / on your shield! You take /, 'block', 'monster', 'block');
expect(battleAll, /(dodges|avoids) your |fails to take hold| misses /, 'miss', 'hero', 'miss');
expect(battleAll, /^You (cast|use) .+ and recover \d+ HP/, 'heal', 'hero', 'healing');
expect(battleAll, /^You absorb \d+ HP/, 'heal', 'hero', 'drain');
expect(battleAll, /^You brace behind/, 'guard', 'hero', 'defend');
expect(battleAll, /^You cast .+ — /, 'buff', 'hero', 'buff');
expect(battleAll, / drinks your blood/, 'heal', 'monster', 'vampiric heal');
expect(battleAll, /^Champion .+ (attacks|uses).* for \d+ damage\.$/, 'strike', 'monster', 'champion attack');
find(battleAll, /appears!$|^You gain |^You are poisoned|wears off|^Your [^.]+ fades\.$|^You fail to escape|^Your Thievery|is faster/).forEach(function (p) {
  assert(p.e === null, 'plays nothing: ' + p.line);
});

// ---------- The battle screen ----------
function startOn(monsterId, location, companion) {
  var c = hero({ currentLocation: location });
  if (companion) Game.Companion.summon(c, companion);
  Game.state = { character: c };
  Game.Battle._rng = fixedRng([], 0.5);
  var b = Game.Battle.start(monsterId);
  Game.Screens.navigate('battle');
  return b;
}
function byClass(cls) { return maincontent.queryAllByClass(cls); }
function buttonLabels() { return maincontent.queryAllByTag('button').map(function (b) { return b.textContent; }).join('|'); }

startOn('plains_wild_boar', 'eldor');
assert(byClass('battle-layout').length === 1 && byClass('battlefield').length === 1 && byClass('bscene').length === 0,
  'without a scene the old layout renders');
assert(byClass('tcat')[0].textContent === 'Battle — Wild Boar (Lv ' + Game.state.battle.monster.level + ')', 'old title');
assert((app.className || '').indexOf('battle-scene') === -1, 'no scene class without a scene');
var oldButtons = buttonLabels();
Game.state.battle.monster.element = 'Dark';
Game.state.battle.monster.resistances = { Dark: 0.5, Light: -0.3 };
Game.Screens.navigate('battle');
assert(['Element: Dark', 'Weak to: Light (+30% damage)', 'Resists: Dark (−50% damage)'].every(function (t) { return byClass('battlefield')[0].textContent.indexOf(t) !== -1; }),
  'the old panel shows element, weakness and resistance');
assert(byClass('bscene-cell').length === 0 && byClass('bscene-simple').length === 0, 'old layout gains nothing');

startOn('plains_wild_boar', 'plains_of_averast');
assert(byClass('bscene-stage').length === 1 && byClass('battlefield').length === 0, 'a scene battle shows the stage');
assert(byClass('bscene-plate')[0].textContent.indexOf('Wild Boar') !== -1, 'plate names the monster');
// The monster's information: element, weaknesses, resistances, in the scene's window and in the old panel.
function monsterInfoText() {
  var texts = [], open = Game.Infobox.openPanel;
  Game.Infobox.openPanel = function (title, build) { var body = document.createElement('div'); build(body); texts.push(title + ' ' + body.textContent); };
  byClass('bscene-plate')[0].queryAllByTag('button').concat(byClass('bscene-plate')[0].queryAllByTag('span')).forEach(function (n) {
    if (n.getAttribute('aria-label') === 'About ' + Game.state.battle.monster.name || n.title === 'About ' + Game.state.battle.monster.name) n.click();
  });
  Game.Infobox.openPanel = open;
  return texts[0] || '';
}
var foe = Game.state.battle.monster, foeWas = { element: foe.element, resistances: foe.resistances };
foe.element = 'Star'; foe.resistances = { Star: 0.5, Dark: 0.25, Earth: -0.5 };
var foeInfo = monsterInfoText();
assert(['Star', 'Earth (+50% damage)', 'Star (−50% damage), Dark (−25% damage)'].every(function (t) { return foeInfo.indexOf(t) !== -1; }),
  'the information names element, weakness and resistances, got ' + foeInfo);
foe.resistances = { Star: 0.5 };
assert(/Weak to\s*Nothing/.test(monsterInfoText()), 'an element without a weakness says so');
foe.element = null; foe.resistances = {};
foeInfo = monsterInfoText();
assert(/Element\s*None/.test(foeInfo) && foeInfo.indexOf('Weak to') === -1, 'a monster without an element, got ' + foeInfo);
foe.element = foeWas.element; foe.resistances = foeWas.resistances;
assert(byClass('tcat').length === 0 && app.className.indexOf('battle-scene') !== -1, 'no title, scene mode on');
function menu(label) { return maincontent.queryAllByClass('battle-action').filter(function (b) { return b.textContent.indexOf(label) === 0; })[0]; }
assert(oldButtons.split('|').every(function (label) { return !!menu(label.replace(/^[^A-Za-z]+/, '').replace('Item', 'Items')); }),
  'the menu over the scene has every command of the old layout');
assert(byClass('bscene-hero').length === 1 && byClass('bscene-hero')[0].textContent.indexOf('Scene') !== -1, 'the hero has a window with name and bars');
assert(byClass('bscene-list').length === 0 && byClass('tech-slot').length === 0, 'the lists start closed');
assert(menu('Techniques').disabled && menu('Techniques').getAttribute('data-tip') === null, 'no list to open without techniques');
menu('Items').click();
assert(byClass('bscene-list').length === 1 && menu('Items').className.indexOf('active') !== -1, 'Items opens a list beside the menu');
Game.state.character.techSets[0][2] = 'tech_firebolt_1';
Game.state.character.techs.push('tech_firebolt_1');
Game.Screens.navigate('battle');
menu('Techniques').click();
assert(byClass('bscene-list').length === 1 && byClass('tech-slot').length === 1 && byClass('bscene-tech-name')[0].textContent === 'Firebolt I',
  'Techniques replaces it and names every technique, without empty places');
byClass('tech-slot')[0].click();
assert(byClass('bscene-wait').length === 1, 'the list makes way for the picture after a technique');
Game.Screens.navigate('battle');
assert(byClass('bscene-wait').length === 0 && byClass('bscene-list').length === 1, 'and is still open for the next one');
menu('Techniques').click();
assert(byClass('bscene-list').length === 0, 'a second tap closes it');
var shown = byClass('bscene-messages')[0];
var shownLines = shown.queryAllByTag('span').map(function (s) { return s.textContent; });
assert(shownLines.length > 0 && shownLines.join('|') === Game.state.battle.log.join('|'), 'the messages on the picture hold the whole log, so they can be scrolled back');
assert(byClass('battle-log').length === 0, 'the whole log is closed');
shown.click();
assert(byClass('bscene-simple').length === 1 && byClass('battle-log')[0].children.length === Game.state.battle.log.length, 'a tap on the messages opens the whole log, with the checkbox');
Game.Battle._rng = fixedRng([], 0.5);
var stageNode = byClass('bscene-stage')[0];
menu('Attack').click();
assert(byClass('bscene-stage')[0] === stageNode && byClass('bscene-plate').length === 1, 'the stage node is reused after an action');
var checkbox = byClass('bscene-simple')[0].queryAllByTag('input')[0];
checkbox.checked = true;
checkbox.dispatch('change');
assert(store.herorpg_simple_graphics === '1', 'Simple graphics is remembered');
Game.Battle._rng = fixedRng([], 0.5);
Game.state.battle.monster.hp = 1;
menu('Attack').click();
assert(Game.state.battle.phase === 'won' && buttonLabels().indexOf('Continue') !== -1, 'outcome panel under a scene');
maincontent.queryAllByTag('button').filter(function (b) { return b.textContent === 'Continue'; })[0].click();
assert((app.className || '').indexOf('battle-scene') === -1, 'leaving the battle clears scene mode');

// A scene error falls back to the old panel.
var realElement = Scene.element;
Scene.element = function () { throw new Error('broken scene'); };
startOn('plains_wild_boar', 'plains_of_averast');
assert(byClass('battlefield').length === 1 && byClass('bscene').length === 0, 'a scene error keeps the old battle screen');
Scene.element = realElement;
Game.state.battle = null;

// ---------- Playback only reads ----------
var frames = [], imagesAsked = [], failNext = false;
withCanvas = true;
global.window.requestAnimationFrame = function (fn) { frames.push(fn); };
global.window.Image = function () {
  var img = this;
  img.width = 100; img.height = 100;
  Object.defineProperty(img, 'src', { set: function (v) { imagesAsked.push([v, img]); } });
};
var clockMs = 0;
function run(seconds) {
  for (var i = 0; i < seconds * 25; i++) {
    var due = frames; frames = [];
    clockMs += 40;
    due.forEach(function (fn) { fn(clockMs); });
  }
}
var live = startOn('plains_windrunner_kestrel', 'plains_of_averast');
assert(imagesAsked.length === 5 && imagesAsked[0][0] === 'assets/scenes/plains_of_averast.webp', 'pictures load when a scene battle starts');
imagesAsked.forEach(function (a) { a[1].onload(); });
live.charge = { mult: 2 };
var realRandom = Math.random;
var rolls = 0;
Game.Battle._rng = function () { rolls++; return 0.5; };
Math.random = function () { rolls++; return 0.5; };
Game.Screens.navigate('battle');
assert(byClass('bscene-warn')[0].textContent === 'It gathers force. Defend now!', 'charge warning line');
live.charge = null;
['You strike the X for 7 damage.', 'X attacks for 3 damage.', 'You dodge the X\'s attack!', 'You brace behind your guard.',
  'You use Potion and recover 9 HP.', 'The X has been defeated!'].forEach(function (l) { live.log.push(l); });
var before = JSON.stringify(live);
drawn = 0;
Scene.sync(live);
run(6);
assert(drawn > 100, 'the scene draws');
assert(texts.indexOf('7') !== -1 && texts.indexOf('Dodge') !== -1 && texts.indexOf('+9') !== -1, 'numbers are shown: ' + texts.slice(-5));
assert(rolls === 0, 'playing the scene rolls nothing');
assert(JSON.stringify(live) === before, 'playing the scene does not change the battle');
Math.random = realRandom;
// A companion: its picture is fetched next to the scene's, and the fight does not wait for it.
Game.state.battle = null;
imagesAsked.length = 0;
var allied = startOn('plains_windrunner_kestrel', 'plains_of_averast', 'comp_earth');
assert(allied.companion && imagesAsked.map(function (a) { return a[0]; }).join() === 'assets/scenes/comp_earth.png,assets/scenes/comp_earth_hit.png', 'only the companion is new');
function play(lines) { lines.forEach(function (l) { allied.log.push(l); }); texts.length = 0; drawn = 0; Scene.sync(allied); run(2); }
var blow = 'The X attacks at your Granite Golem for 6 damage.';
play([blow]);
assert(drawn > 0 && texts.indexOf('6') === -1, 'without its picture the fight goes on and the blow is left out');
imagesAsked[0][1].onload();
play([blow]);
assert(texts.indexOf('6') !== -1, 'with its picture the blow shows');
var withAlly = (run(1), drawn = 0, run(1), drawn);
allied.companion.hp = 0;
play(['Your Granite Golem is destroyed.']);
drawn = 0; run(1);
assert(drawn <= withAlly, 'a fallen companion adds nothing');
Game.state.battle = null;
// The Custodian's hall: same playback, with a reflection and glowing eyes.
imagesAsked.length = 0;
var boss = startOn('kastengard_custodian', 'kastengard_ruins');
assert(imagesAsked.map(function (a) { return a[0]; }).join() === 'assets/scenes/kastengard_ruins.webp,assets/scenes/kastengard_custodian.png,assets/scenes/kastengard_custodian_hit.png',
  'the hall and the Custodian with its attack pose load, the hero is kept');
assert(byClass('bscene-plate')[0].textContent.indexOf('[BOSS]') !== -1, 'the plate marks the boss');
imagesAsked.forEach(function (a) { a[1].onload(); });
var bossBefore = JSON.stringify(boss);
Scene.setSimple(false); // Simple graphics draws no reflections
run(3); // the Custodian's opening blow is over
drawn = 0;
run(1);
var wetDraws = drawn;
Game.Data.battleScenes.areas.kastengard_ruins.wet = false;
drawn = 0;
run(1);
Game.Data.battleScenes.areas.kastengard_ruins.wet = true;
assert(wetDraws > drawn && drawn > 0, 'a wet floor adds a reflection');
assert(JSON.stringify(boss) === bossBefore, 'drawing the hall does not change the battle');
// Frame rates. `step` is one screen refresh `ms` later and returns how much it drew.
function step(ms) {
  drawn = 0;
  clockMs += ms;
  frames.splice(0).forEach(function (fn) { fn(clockMs); });
  return drawn;
}
run(3);
step(40);
assert(step(16) === 0 && frames.length === 1, 'while nothing plays, a frame 16 ms after the last is skipped and the loop goes on');
assert(step(16) > 0, 'the one after it is drawn');
// A 120 Hz screen while something plays: every other frame is skipped.
boss.log.push('You strike the X for 7 damage.');
Scene.sync(boss);
step(40);
assert(step(8) === 0 && frames.length === 1, 'a frame 8 ms after the last is skipped and the loop goes on');
assert(step(8) > 0, 'the next one is drawn');
assert(step(16) > 0, 'while something plays every 16 ms frame is drawn');
run(3);
// Falling rain and storms keep the full rate; snow and weather under a roof do not.
function rateIn(env, location) {
  boss.env = env;
  Game.state.character.currentLocation = location || 'kastengard_ruins';
  Scene.element(boss, Game.state.character);
  step(40);
  return step(16) > 0;
}
var hallArea = Game.Data.elements.areas.kastengard_ruins, underWas = hallArea.under;
hallArea.under = false;
assert(rateIn({ weather: 'rain', name: 'Rain' }), 'falling rain is drawn at the full rate');
assert(rateIn({ weather: 'storm', name: 'Storm' }), 'so is a storm');
assert(!rateIn({ weather: 'rain', name: 'Snow' }), 'snow is not');
hallArea.under = true;
assert(!rateIn({ weather: 'rain', name: 'Rain' }), 'rain over a roof is not');
hallArea.under = underWas;
assert(!rateIn(null), 'calm weather is not');
// Backdrop, glow and fog are composed on a canvas of their own, at most every MIX_MS.
sources = [];
function composed(ms) {
  sources.length = 0;
  step(ms);
  // Three fog banks and the lamp are only ever drawn while composing: 256 px radius glows.
  return sources.filter(function (im) { return im.width === 512 && im.height === 512; }).length;
}
step(100);
assert(composed(100) === 4, 'a composition draws the lamp and three fog banks');
assert(composed(33) === 0 && sources.length > 0, 'a frame 33 ms later uses the composed picture');
assert(composed(33) === 4, 'after 66 ms it is composed again');
// A loop that starts again may begin with an earlier time than the last composition.
byClass('bscene-canvas')[0].isConnected = false;
step(40);
byClass('bscene-canvas')[0].isConnected = true;
Scene.element(boss, Game.state.character);
assert(composed(-500) === 4, 'and also when the clock went back');
Scene.setSimple(true);
assert(composed(100) === 0 && sources.length > 0, 'Simple graphics draws no glow or fog');
var plainBack = sources[0];
Scene.setSimple(false);
step(100);
sources.length = 0;
step(33);
assert(sources[0] !== plainBack && sources[0].width === plainBack.width && sources[0].height === plainBack.height,
  'Simple graphics draws the backdrop itself, not the composed one, and switching works in a fight');
sources = null;

// Leaving the page stops the loop.
byClass('bscene-canvas')[0].isConnected = false;
run(1);
assert(frames.length === 0, 'the draw loop stops when the canvas is gone');
// A failed picture: back to the old panel.
Game.state.battle = null;
imagesAsked.length = 0;
startOn('plains_field_rat', 'plains_of_averast');
assert(imagesAsked.map(function (a) { return a[0]; }).join() === 'assets/scenes/plains_field_rat.png,assets/scenes/plains_field_rat_hit.png',
  'only the new pictures are fetched');
imagesAsked[0][1].onerror();
assert(byClass('bscene').length === 0 && byClass('battlefield').length === 1, 'a failed picture falls back to the old panel');

// Any screen in a hunting area fetches what its fights need; the hero is loaded already.
Game.state.battle = null;
Game.state.character.currentLocation = 'saratus_plains';
imagesAsked.length = 0;
Game.Screens.navigate('status');
Game.Screens.navigate('explore');
var wanted = [Game.Data.battleScenes.areas.saratus_plains.file].concat(Game.World.getArea('saratus_plains').monsters
  .filter(function (id) { return Game.Data.battleScenes.monsters[id]; })
  .map(function (id) { return Game.Data.battleScenes.monsters[id].file; }))
  .map(function (f) { return 'assets/scenes/' + f; });
var askedNow = imagesAsked.map(function (a) { return a[0]; });
assert(wanted.length > 2 && askedNow[0] === wanted[0], 'the backdrop is fetched first');
assert(askedNow.every(function (f, i) { return wanted.indexOf(f) !== -1 && askedNow.indexOf(f) === i; }) &&
  askedNow.indexOf('assets/scenes/saratus_wardframe.png') !== -1, 'then the monsters of the area, each once');
imagesAsked.forEach(function (a) { a[1].onerror(); });
Game.state.character.currentLocation = 'eldor';
imagesAsked.length = 0;
Game.Screens.navigate('explore');
assert(imagesAsked.length === 0, 'an area without art loads nothing');
Game.Battle._rng = realRng;

// ---------- The town screen ----------
// The plain picture is what a town without a map shows; test_ui_townmap.js covers the map.
delete Game.Data.battleScenes.towns.laik.map;
Game.state = { character: hero({ currentLocation: 'laik' }) };
Game.Screens.navigate('town');
assert(byClass('town-view').length === 1 && byClass('town-view')[0].src === 'assets/scenes/town_laik.webp', 'a town shows its picture');
byClass('town-view')[0].onerror();
assert(byClass('town-view').length === 0, 'a picture that fails goes away');
Game.Screens.navigate('town');
maincontent.queryAllByClass('stat-row')[0].click();
assert(byClass('town-view').length === 0, 'an open facility gets the room');

// ---------- The hero on the Status screen ----------
function portrait(over) {
  Game.state = { character: hero(over) };
  Game.Screens.navigate('status');
  return byClass('status-hero').map(function (n) { return n.queryAllByClass('company-sprite').map(function (i) { return i.src; }).join(); }).join('|');
}
assert(portrait({ lineage: {} }) === 'assets/scenes/hero_human_female.png', 'a hero without a class has a picture');
assert(portrait({ race: 'Arkan', gender: 'Female', lineage: { tier1: 'magician' } }) === 'assets/scenes/hero_arkan_female_magician.png',
  'the picture follows race, gender and class');
assert(portrait({ lineage: { tier1: 'warrior', tier2: 'crusader', tier3: 'paladin' }, legendaryClass: 'vaultbreaker' }) ===
  'assets/scenes/legend_vaultbreaker.png,assets/scenes/hero_human_female_paladin.png', 'the highest class counts, with the Legendary detail');
byClass('company-sprite')[1].onerror();
assert(byClass('status-hero').length === 0, 'a hero picture that fails goes away');

// ---------- Single-file build ----------
childProcess.execFileSync(process.execPath, [path.join(repoRoot, 'tools', 'build_artifact.js')], { stdio: 'pipe' });
var out = fs.readFileSync(path.join(repoRoot, 'tools', 'herorpg_artifact.html'), 'utf8');
fs.readdirSync(sceneDir).forEach(function (f) {
  var mime = /\.webp$/.test(f) ? 'image/webp' : 'image/png';
  var uri = 'data:' + mime + ';base64,' + fs.readFileSync(path.join(sceneDir, f)).toString('base64');
  assert(out.indexOf(JSON.stringify(f) + ':"' + uri + '"') !== -1, 'the build embeds ' + f);
});
assert(out.indexOf('window.HERORPG_SCENES[file]') !== -1, 'the build patches sceneSrc');

finished = true;
if (failures) { console.error(failures + ' failure(s)'); process.exitCode = 1; }
else console.log('All battle scene tests passed (' + passes + ' checks).');
