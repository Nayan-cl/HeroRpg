// The clickable town picture (docs/SPEC-TOWN-MAP.md), through fakedom.
var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var repoRoot = path.resolve(__dirname, '..');
var document = new FakeDom.FakeDocument();
['maincontent', 'navlist', 'statusbars', 'savepanel'].forEach(function (id) {
  var node = document.createElement('div');
  node.style = {};
  document.registerId(id, node);
});
document.body = document.createElement('body');
global.document = document;
global.window = { document: document, localStorage: { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} } };
global.alert = global.confirm = function () { return true; };

fs.readFileSync(path.join(repoRoot, 'index.html'), 'utf8').match(/js\/[\w/-]+\.js(?=\?v=)/g).forEach(function (file) {
  if (/debug|keyboard|dragdrop|ui\/tutorial/.test(file)) return;
  vm.runInThisContext(fs.readFileSync(path.join(repoRoot, file), 'utf8'), { filename: file });
});
Game.renderNav = Game.renderStatusBars = Game.persist = function () {};

var failures = 0;
function assert(ok, label) {
  if (ok) console.log('PASS: ' + label);
  else { failures++; console.error('FAIL: ' + label); }
}

var towns = Game.Data.battleScenes.towns;
var main = document.getElementById('maincontent');
function byClass(name) { return main.queryAllByClass(name); }

// ---------- Data ----------
var withMap = Object.keys(towns).filter(function (id) { return towns[id].map; });
assert(withMap.length > 0, 'there is a town with a map');
withMap.forEach(function (id) {
  var map = towns[id].map, W = map.size[0], H = map.size[1];
  var types = Object.keys(map.places);
  var facilities = Game.World.getArea(id).facilities.map(function (f) { return f.type; });
  assert(types.slice().sort().join() === facilities.slice().sort().join(), id + ': one building for every facility, and no other');
  (map.fronts || []).forEach(function (f) {
    assert(f.shape.length > 2 && f.shape.every(inside) && f.base > 0 && f.base <= H, id + ': an outline lies inside the picture');
    var crossed = types.some(function (t) { return map.places[t].path.some(function (p) { return p[1] < f.base; }); });
    assert(crossed, id + ': the hero can pass behind an outline');
  });
  function inside(p) { return p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H; }
  types.forEach(function (type) {
    var b = map.places[type].box, way = map.places[type].path;
    assert(b[0] >= 0 && b[1] >= 0 && b[0] + b[2] <= W && b[1] + b[3] <= H, id + '/' + type + ': inside the picture');
    // 324 px is the picture on a 360 px phone; 44 px is the usual smallest touch target.
    assert(Math.min(b[2], b[3]) * 324 / W >= 44, id + '/' + type + ': large enough for a finger');
    assert(way.every(inside) && way[0].join() === map.places[types[0]].path[0].join(), id + '/' + type + ': the path starts on the square');
    var end = way[way.length - 1];
    assert(end[0] > b[0] && end[0] < b[0] + b[2] && Math.abs(end[1] - b[1] - b[3]) < 60, id + '/' + type + ': the path ends at the entrance');
    types.forEach(function (other) {
      var o = map.places[other].box;
      var shared = Math.max(0, Math.min(b[0] + b[2], o[0] + o[2]) - Math.max(b[0], o[0])) *
        Math.max(0, Math.min(b[1] + b[3], o[1] + o[3]) - Math.max(b[1], o[1]));
      if (other > type) assert(shared < 0.2 * Math.min(b[2] * b[3], o[2] * o[3]), id + ': ' + type + ' and ' + other + ' hardly overlap');
    });
  });
});

// ---------- Routes ----------
var fork = { start: [0, 0], places: { a: { path: [[1, 1], [2, 2], [3, 3]] }, b: { path: [[1, 1], [2, 2], [4, 4]] }, c: { path: [[1, 1], [5, 5]] } } };
function way(from, to) { return JSON.stringify(Game.UI.TownMap.route(fork, from, to)); }
assert(way(null, 'a') === '[[0,0],[1,1],[2,2],[3,3]]', 'from the square along the path');
assert(way('a', 'b') === '[[3,3],[2,2],[4,4]]', 'back only to where the paths part');
assert(way('a', 'c') === '[[3,3],[2,2],[1,1],[5,5]]', 'back to the square for another path');
assert(way('a', 'a') === '[[3,3]]', 'no walk to the same door');

// ---------- Screen ----------
var c = Game.Character.create({ name: 'Test', race: 'Human', gender: 'Female', profession: 'Warrior', alignment: 'Lawful Good' });
c.currentLocation = 'eldor';
Game.state = { character: c };
Game.Screens.navigate('town');
assert(byClass('town-map').length === 1 && byClass('company-hero').length === 1 && byClass('town-view').length === 0, 'the map replaces the plain picture and shows the hero');
assert(byClass('town-place').length === 7 && byClass('facility-name').length === 7, 'every facility is in the picture and in the list');
assert(byClass('company-eidolon').length === 0, 'no Eidolon without one that walks along');

// Without animations (fakedom, reduced motion) a press opens at once.
byClass('town-place').filter(function (n) { return n.getAttribute('data-tip') === 'inn'; })[0].click();
assert(/Inn/.test(byClass('town-tabs')[0].children.filter(function (n) { return /active/.test(n.className); })[0].textContent) && byClass('town-map').length === 0, 'a building opens its facility, and the picture makes room');
byClass('town-tabs')[0].children[0].click();
assert(byClass('town-map').length === 1, 'back in the picture');

var before = JSON.stringify(c), rng = Game.Battle._rng, rolls = 0;
Game.Battle._rng = function () { rolls++; return 0.5; };
Game.Screens.navigate('town');
Game.Battle._rng = rng;
assert(rolls === 0 && JSON.stringify(c) === before, 'the picture makes no roll and writes nothing');

byClass('town-map-back')[0].onerror();
assert(byClass('town-map').length === 0 && byClass('facility-name').length === 7, 'without the picture the list still works');

c.currentLocation = 'laik';
delete towns.laik.map;
Game.Screens.navigate('town');
assert(byClass('town-map').length === 0 && byClass('town-view').length === 1, 'a town without a map keeps its plain picture');

if (failures) { console.error(failures + ' FAILED'); process.exit(1); }
console.log('All town map tests passed.');
