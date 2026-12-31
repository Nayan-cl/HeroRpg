// Oil and weather screens (docs/SPEC-OILS-WEATHER.md section 7), through fakedom.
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
  'data/codex', 'data/eidolons', 'data/elements', 'data/battlescenes', 'core/character',
  'core/inventory', 'core/battle', 'core/companion', 'core/world', 'core/trip', 'core/quests', 'core/classes',
  'core/relics', 'core/bounties', 'core/codex', 'core/eidolons', 'core/elements', 'core/effects', 'core/arena', 'core/save', 'ui/icons',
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
  if (!finished) { console.error('FAIL: test_ui_elements ended early'); process.exitCode = 1; }
});

var mc = document.getElementById('maincontent');
function has(s) { return mc.textContent.indexOf(s) !== -1; }
function rows(cls) { return mc.queryAllByClass(cls); }
function button(label, node) {
  return (node || mc).queryAllByTag('button').filter(function (b) { return b.textContent === label; })[0] || null;
}
function lastWindow() { return document.body.children[document.body.children.length - 1].textContent; }
function oilRow(name) { return rows('oil-row').filter(function (r) { return r.textContent.indexOf(name) === 0; })[0]; }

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
function turnFor(c, areaId, weather) {
  for (var p = 0; p < 500; p++) {
    c.weather = { period: p, left: 6 };
    if (Game.Elements.weatherAt(c, areaId).id === weather) return;
  }
  throw new Error('no ' + weather + ' in ' + areaId);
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

// ---- The Oils command, in both layouts ----
['scene', 'plain'].forEach(function (layout) {
  var c = hero(30, 'gares_riverbanks');
  if (layout === 'plain') Game.UI.BattleScene.element = function () { return null; };
  turnFor(c, 'gares_riverbanks', 'calm');
  fight(c, 'gares_shellback');
  var oilsLabel = layout === 'scene' ? 'Oils' : '🧪 Oils';
  var itemsLabel = layout === 'scene' ? 'Items' : '👜 Item';
  assert((rows('bscene').length === 1) === (layout === 'scene'), layout + ': the expected layout');
  assert(!button(oilsLabel), layout + ': no Oils command without oils');

  c.inventory.push('oil_fire', 'oil_water_weak');
  var b = fight(c, 'gares_shellback');
  button(oilsLabel).click();
  assert(rows('oil-row').length === 2, layout + ': one row per oil');
  assert(button(oilsLabel).className.indexOf('active') !== -1 || layout === 'plain', layout + ': Oils is marked as open');
  assert(oilRow('Fire Oil').textContent.indexOf('5 coatings') !== -1, layout + ': coatings shown');
  assert(oilRow('Weak Water Oil').textContent.indexOf('−') !== -1, layout + ': a resisted element shows a minus');

  if (layout === 'scene') {
    button(itemsLabel).click();
    assert(button(itemsLabel).className.indexOf('active') !== -1 && button('Oils').className.indexOf('active') === -1 &&
      !rows('oil-row').length, 'opening Items marks Items only');
    button('Techniques').click();
    button('Oils').click();
  }

  var auto = button('Automatic', oilRow('Fire Oil'));
  assert(auto.getAttribute('aria-pressed') === 'false', layout + ': Automatic starts off');
  auto.click();
  assert(button('Automatic', oilRow('Fire Oil')).getAttribute('aria-pressed') === 'true' &&
    c.oils.auto.indexOf('oil_fire') !== -1, layout + ': Automatic switches on');
  button('Automatic', oilRow('Fire Oil')).click();

  var before = [c.hitPoints, c.energy, b.monster.hp, b.round].join();
  button('Coat', oilRow('Fire Oil')).click();
  assert(b.coat === 'oil_fire' && [c.hitPoints, c.energy, b.monster.hp, b.round].join() === before,
    layout + ': coating takes no turn');
  assert(!rows('oil-row').length, layout + ': the list closes');
  assert(rows('fx').filter(function (n) { return n.getAttribute('data-fx') === 'coat' && /^[+−]\d+(\.\d)?%$/.test(n.textContent); }).length === 1 &&
    rows('fx-list')[rows('fx-list').length - 1].getAttribute('aria-label').indexOf('Fire Oil') !== -1,
    layout + ': the coat stands on the hero window');
  button(oilsLabel).click();
  var again = button('Coat', oilRow('Fire Oil'));
  assert(again.disabled && again.title.indexOf('already coated') !== -1, layout + ': the current coat is disabled');
  assert(oilRow('Fire Oil').textContent.indexOf('4 coatings') !== -1, layout + ': one coating used');
  assert(Game.Screens.closeBattleItems() && !rows('oil-row').length, layout + ': Escape closes the list');

  mc.queryAllByClass('info-btn').filter(function (n) { return n.title === 'About Attack'; })[0].click();
  assert(lastWindow().indexOf('Weapon coat') !== -1 && lastWindow().indexOf('Fire Oil') !== -1, layout + ': Attack information names the coat');
  leave();

  // A boss: there, but refused with the reason.
  c.level = 40;
  c.currentLocation = 'kastengard_ruins';
  if (layout === 'plain') Game.UI.BattleScene.element = function () { return null; };
  fight(c, 'kastengard_custodian');
  assert(button(oilsLabel).disabled && button(oilsLabel).title === Game.Elements.oilsAllowed(Game.state.battle).message,
    layout + ': Oils is disabled at a boss');
  leave();
});

// ---- Weather sign ----
['scene', 'plain'].forEach(function (layout) {
  if (layout === 'plain') Game.UI.BattleScene.element = function () { return null; };
  var c = hero(30, 'plains_of_averast');
  fight(c, 'plains_wild_boar');
  assert(!rows('battle-weather').length, layout + ': no sign where there is no weather');
  c.currentLocation = 'gares_riverbanks';
  turnFor(c, 'gares_riverbanks', 'rain');
  var b = fight(c, 'gares_shellback');
  var sign = rows('battle-weather');
  assert(sign.length === 1 && sign[0].textContent.indexOf('Rain') === 0, layout + ': the sign names the weather');
  sign[0].click();
  var text = lastWindow();
  assert(text.indexOf('Home element') !== -1 && text.indexOf(Game.Elements.modText(b.env.mods)) !== -1,
    layout + ': its information lists home element and changes');
  leave();
});

// ---- Explore ----
var c = hero(30, 'gares_riverbanks');
turnFor(c, 'gares_riverbanks', 'rain');
Game.Screens.navigate('explore');
var line = rows('here-weather')[0].textContent;
assert(line.indexOf('Weather: Rain') === 0 && line.indexOf('Water +15%') !== -1 && line.indexOf('The sky is changing') === -1 &&
  line.indexOf('Next: ' + Game.Elements.weatherAt(c, 'gares_riverbanks', 1).name) !== -1, 'the current place: ' + line);
c.weather.left = 2;
Game.Screens.navigate('explore');
assert(rows('here-weather')[0].textContent.indexOf('The sky is changing') !== -1, 'the last turns are announced');
assert(rows('here-element')[0].textContent.indexOf('Star is stronger') !== -1, 'and its home element');
var cards = rows('dest-card');
var woods = cards.filter(function (n) { return n.textContent.indexOf('Kuraan Border Woods') === 0; })[0];
assert(woods.textContent.indexOf('Now: ') !== -1 && woods.textContent.indexOf('Next: ') !== -1 &&
  woods.textContent.indexOf('Home element: Earth') !== -1, 'a wilds card shows weather and home element');
assert(cards.filter(function (n) { return n.textContent.indexOf('Plains of Averast') === 0; })[0].textContent.indexOf('Now:') === -1,
  'a place without weather shows nothing');
c.currentLocation = 'eldor';
Game.Screens.navigate('explore');
assert(!rows('here-weather').length && !rows('here-element').length, 'a town has no weather line');

// ---- Item information and Synthesis ----
Game.Infobox.open(Game.Inventory.getItem('oil_fire_weak'), c);
assert(/ElementFire.*Strengthhalf.*Coatings5/.test(lastWindow()), 'oil information: element, strength, coatings');
Game.Infobox.open(Game.Inventory.getItem('oil_dark'), c);
assert(lastWindow().indexOf('Strengthfull') !== -1, 'a brewed oil is full strength');
Game.Infobox.open(Game.Inventory.getItem('essence_water'), c);
assert(lastWindow().indexOf('Used forWater Oil') !== -1, 'essence information says what it is for');
Game.Screens.openTownFacility('synthesis');
var fireOil = rows('recipe-row').filter(function (r) { return r.getAttribute('data-recipe') === 'synth_oil_fire'; })[0];
assert(has('Weapon Oils') && /Fire Essence \d+\/2/.test(fireOil.textContent) && fireOil.textContent.indexOf('Fire Oil') === 0 &&
  fireOil.textContent.indexOf(BALANCE.FULL_OIL_GOLD + 'g') !== -1, 'the Synthesis Shop lists the oils');

// ---- Inventory categories ----
c.inventory = ['oil_fire', 'essence_fire', 'essence_water', 'essence_dark', 'crystal_pure_anima', 'oil_dark'];
Game.Screens.navigate('inventory');
var tabs = rows('infobox-tab').map(function (t) { return t.textContent; }).join();
assert(tabs.indexOf('Materials (3)') !== -1 && tabs.indexOf('Consumables (3)') !== -1, 'oils are consumables, essences materials: ' + tabs);

// ---- Wiki ----
assert(Game.Wiki.itemWeatherForageSources('essence_water').join().indexOf('Glacial Approach (Snow)') !== -1,
  'essences list the weather they are foraged in');
var itemsText = Game.Wiki.renderItemsSection().textContent;
assert(itemsText.indexOf('Found in weather: ') !== -1 && itemsText.indexOf('Fire oil, half strength') !== -1, 'item rows cover oils and essences');
var weather = Game.Wiki.renderWeatherSection();
assert(weather.queryAllByTag('tr').length === 6 && weather.textContent.indexOf('Fire or Earth') !== -1 &&
  weather.textContent.indexOf('Glacial Approach (as Snow)') !== -1, 'the Weather table');
assert(Game.Wiki.renderAreasSection().textContent.indexOf('Star stronger, Fire weaker') !== -1, 'Areas show the home element');

// ---- The drawn scene: every weather draws, rolls nothing and changes nothing ----
var frames = [], clockMs = 0;
withCanvas = true;
global.window.requestAnimationFrame = function (fn) { frames.push(fn); };
global.window.Image = function () {
  var img = this;
  img.width = 100; img.height = 100;
  Object.defineProperty(img, 'src', { set: function () { setImmediate(function () {}); img.onload(); } });
};
function run(seconds) {
  for (var i = 0; i < seconds * 20; i++) {
    var due = frames; frames = [];
    clockMs += 50;
    due.forEach(function (fn) { fn(clockMs); });
  }
}
var errors = [];
global.window.console = { error: function (e) { errors.push(e); } };
var rolls = 0, realRandom = Math.random;
[['gares_riverbanks', 'calm'], ['gares_riverbanks', 'rain'], ['gares_riverbanks', 'heat'], ['eidas_sanctum', 'storm'],
  ['eidas_sanctum', 'redmoon'], ['first_circle', 'golden'], ['glacial_approach', 'rain'], ['ukai_undercaverns', 'storm'],
  ['anima_wellspring', 'golden']].forEach(function (pair) {
  var h = hero(100, pair[0]);
  turnFor(h, pair[0], pair[1]);
  var b = fight(h, Game.World.getArea(pair[0]).monsters[0]);
  var before = JSON.stringify(b);
  Game.Battle._rng = Math.random = function () { rolls++; return 0.5; };
  drawn = 0;
  run(8);
  Math.random = realRandom;
  assert(drawn > 0 && !errors.length && JSON.stringify(b) === before, pair.join(' ') + ' draws and only reads' + (errors[0] ? ': ' + errors[0].stack : ''));
  errors.length = 0;
  leave();
});
assert(rolls === 0, 'the weather rolls nothing');

finished = true;
if (failures) process.exit(1);
console.log('All elements screen tests passed.');
