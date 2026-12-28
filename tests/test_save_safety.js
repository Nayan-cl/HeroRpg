// docs/SPEC-UNREADABLE-SAVES.md: a save the game can't open is never silently replaced.
// Each page() is a fresh "tab": index.html's own script list and inline boot script, run in
// fakedom against a localStorage that can be shared between pages (reload / old-tab cases).
var vm = require('vm');
var fs = require('fs');
var path = require('path');
var FakeDom = require('./fakedom.js');

var root = path.resolve(__dirname, '..');
var indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
var scripts = [];
var re = /<script src="([^"?]+)[^"]*"><\/script>/g, m;
while ((m = re.exec(indexHtml))) scripts.push(m[1]);
var bootScript = /<script>\n([\s\S]*?)<\/script>/.exec(indexHtml)[1];
var compiled = scripts.map(function (s) {
  return new vm.Script(fs.readFileSync(path.join(root, s), 'utf8'), { filename: s });
});
var compiledBoot = new vm.Script(bootScript, { filename: 'index.html(inline)' });

var checks = 0;
function assert(cond, msg) {
  checks++;
  if (!cond) throw new Error('SAVE SAFETY TEST FAILED: ' + msg);
}

var KEY = 'herorpg_save';
var KEPT = 'herorpg_save_kept_';

function makeStorage() {
  var data = {};
  var s = {
    data: data,
    failWrite: false,
    failRead: false,
    getItem: function (k) {
      if (s.failRead) throw new Error('read refused');
      return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null;
    },
    setItem: function (k, v) {
      if (s.failWrite) throw new Error('quota');
      data[k] = String(v);
    },
    removeItem: function (k) { delete data[k]; }
  };
  return s;
}

function find(node, pred) {
  if (pred(node)) return node;
  for (var i = 0; i < node.children.length; i++) {
    var hit = find(node.children[i], pred);
    if (hit) return hit;
  }
  return null;
}

// The two DOM features fakedom lacks and the overlay panels need.
FakeDom.FakeNode.prototype.removeChild = function (child) {
  this.children.splice(this.children.indexOf(child), 1);
  child.parent = null;
};
Object.defineProperty(FakeDom.FakeNode.prototype, 'parentNode', { get: function () { return this.parent; } });
FakeDom.FakeNode.prototype.focus = function () {};
FakeDom.FakeNode.prototype.select = function () {};

function page(storage) {
  var document = new FakeDom.FakeDocument();
  var create = document.createElement.bind(document);
  document.createElement = function (tag) { var n = create(tag); n.style = {}; return n; };
  document.body = document.createElement('body');
  var byRegistry = document.getElementById.bind(document);
  document.getElementById = function (id) {
    return byRegistry(id) || find(document.body, function (n) { return n.id === id; });
  };
  ['statusbars', 'navlist', 'mobiletabs', 'actionswrap', 'actionspanel', 'savepanel', 'maincontent', 'versionloglink']
    .forEach(function (id) {
      var n = document.createElement('div');
      document.registerId(id, n);
      document.body.appendChild(n);
    });

  var ctx = {
    document: document,
    localStorage: storage,
    alerts: [], confirms: [], errors: [], confirmAnswer: true, reloads: 0,
    btoa: function (s) {
      if (/[^\x00-\xff]/.test(s)) throw new Error('InvalidCharacterError');
      return Buffer.from(s, 'binary').toString('base64');
    },
    atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); },
    setTimeout: function () { return 0; },
    clearTimeout: function () {}
  };
  ctx.window = ctx;
  ctx.console = { log: function () {}, warn: function () {}, error: function () { ctx.errors.push([].slice.call(arguments).join(' ')); } };
  ctx.alert = function (msg) { ctx.alerts.push(msg); };
  ctx.confirm = function (msg) { ctx.confirms.push(msg); return ctx.confirmAnswer; };
  ctx.location = { reload: function () { ctx.reloads++; } };
  vm.createContext(ctx);
  compiled.forEach(function (s) { s.runInContext(ctx); });
  compiledBoot.runInContext(ctx);

  var p = {
    ctx: ctx,
    Game: ctx.Game,
    Save: ctx.Game.Save,
    screen: function () { return ctx.Game.Screens.getCurrentScreen(); },
    text: function (id) { return document.getElementById(id).textContent; },
    overlay: function () { return document.getElementById('infobox-overlay'); },
    button: function (label, scope) {
      var from = scope === 'overlay' ? p.overlay() : document.getElementById(scope || 'maincontent');
      return from && find(from, function (n) { return n.tagName === 'BUTTON' && n.textContent === label; });
    },
    click: function (label, scope) {
      var b = p.button(label, scope);
      assert(b, 'button "' + label + '" exists in ' + (scope || 'maincontent'));
      b.click();
    },
    textarea: function () { return find(p.overlay(), function (n) { return n.tagName === 'TEXTAREA'; }); },
    paste: function (text) {
      p.textarea().value = text;
      p.click('Import', 'overlay');
    }
  };
  return p;
}

function b64(text) { return Buffer.from(unescape(encodeURIComponent(text)), 'binary').toString('base64'); }
function json(version, state) { return JSON.stringify({ version: version, state: state }); }

// A real character made by the real game, as stored text.
var goodText = (function () {
  var s = makeStorage();
  var p = page(s);
  var skills = {};
  vm.runInContext('BALANCE.SKILLS', p.ctx).forEach(function (k) { skills[k] = 0; });
  p.Game.state.character = p.Game.Character.create({ race: 'Human', name: 'Alice', gender: 'Female', skillPoints: skills });
  assert(p.Game.persist() === true, 'a normal save succeeds');
  assert(p.Save.getLastSaveProblem() === null, 'U6: null after a good save');
  return s.data[KEY];
})();
var CURRENT = JSON.parse(goodText).version;

function named(name) {
  var payload = JSON.parse(goodText);
  payload.state.character.name = name;
  return JSON.stringify(payload);
}

var NEWER = '{"version":' + (CURRENT + 1) + ',"state":{"character":{"name":"Zed \u00e9","level":9}},  "extra": true}';

var DAMAGED = {
  'not JSON': '{"version":12,"state":',
  'JSON null': 'null',
  'JSON array': '[1,2]',
  'no version': JSON.stringify({ state: { character: null } }),
  'string version': JSON.stringify({ version: '12', state: {} }),
  'fractional version': json(11.5, {}),
  'version zero': json(0, { character: {} }),
  'no state': JSON.stringify({ version: CURRENT }),
  'state is a string': json(CURRENT, 'x'),
  'state is an array': json(CURRENT, []),
  'character is a number': json(CURRENT, { character: 5 }),
  'character is an array': json(CURRENT, { character: [] }),
  'migrate throws': json(6, { character: { classes: { rogue: null } } })
};

// ---- U1 / U2: classification; load() never writes ----
(function () {
  Object.keys(DAMAGED).concat(['newer']).forEach(function (label) {
    var raw = label === 'newer' ? NEWER : DAMAGED[label];
    var s = makeStorage();
    s.data[KEY] = raw;
    var p = page(s);
    var problem = p.Save.getLoadProblem();
    assert(problem && problem.kind === (label === 'newer' ? 'newer' : 'damaged'), 'U1 kind for ' + label);
    assert(problem.raw === raw, 'U2 raw for ' + label);
    assert(p.Save.load() === null, 'U2 load returns null: ' + label);
    assert(Object.keys(s.data).length === 1 && s.data[KEY] === raw, 'U2 boot and load never write: ' + label);
    assert(p.screen() === 'saveproblem', 'recovery screen for ' + label);
    assert(p.Save.importString(b64(raw)) === null, 'import refuses ' + label);
    assert(p.Save.getLastImportProblem() === problem.kind, 'U11 import problem: ' + label);
  });
  var v = page((function () { var s = makeStorage(); s.data[KEY] = NEWER; return s; })());
  assert(v.Save.getLoadProblem().version === CURRENT + 1, 'U2 version recorded');

  [undefined, '', json(CURRENT, {}), json(CURRENT, { character: null })].forEach(function (raw) {
    var s = makeStorage();
    if (raw !== undefined) s.data[KEY] = raw;
    var p = page(s);
    assert(p.Save.getLoadProblem() === null && p.screen() === 'creation', 'U1 "no save": ' + raw);
  });
})();

// ---- The recovery screen (section 3), U3, U4, U9, U10 ----
(function () {
  var s = makeStorage();
  s.data[KEY] = NEWER;
  var p = page(s);
  var main = p.text('maincontent');
  assert(main.indexOf('Your saved character could not be opened') !== -1, 'title');
  assert(main.indexOf('made by a newer version of HeroRPG than the one running here') !== -1, 'newer wording');
  assert(main.indexOf('Nothing has been deleted') !== -1 && main.indexOf('Kept Saves') !== -1, 'reassurance');
  assert(!p.button('Kept Saves', 'savepanel'), 'no Kept Saves button without one');
  p.click('Reload the Page');
  assert(p.ctx.reloads === 1, 'reload button');
  p.Game.Screens.navigate('creation');
  assert(p.screen() === 'saveproblem', 'no path reaches the wizard while a problem is pending');

  p.click('Copy Save Text');
  var copied = p.textarea().value;
  assert(copied === b64(NEWER), 'U10 import string format');
  assert(Buffer.from(copied, 'base64').toString('utf8') === NEWER, 'U10 round trip');

  // U9: reading kept or imported text leaves the main problem alone.
  s.data[KEPT + '3'] = 'junk';
  p.Save.readKept(KEPT + '3');
  p.Save.importString(b64(goodText));
  p.Save.importString('%%%');
  p.Save.listKept();
  assert(p.Save.getLoadProblem().kind === 'newer' && p.Save.getLoadProblem().raw === NEWER, 'U9');
  delete s.data[KEPT + '3'];

  p.click('Start a New Character');
  assert(p.screen() === 'creation', 'start new goes to creation');
  assert(p.ctx.confirms.length === 0, 'no confirm when the save can be set aside');
  assert(s.data[KEPT + '1'] === NEWER && s.data[KEY] === undefined, 'U4 moved byte for byte');
  assert(p.Save.getLoadProblem() === null, 'problem cleared');
  assert(p.button('Kept Saves', 'savepanel'), 'Kept Saves appears');
})();

// ---- U3: save() itself sets the old save aside, whoever calls it ----
(function () {
  var s = makeStorage();
  s.data[KEY] = DAMAGED['not JSON'];
  var p = page(s);
  assert(p.Save.save({ character: null }) === true, 'U3 save succeeds');
  assert(s.data[KEPT + '1'] === DAMAGED['not JSON'], 'U3 old text kept first');
  assert(JSON.parse(s.data[KEY]).version === CURRENT, 'U3 then written');
})();

// ---- U4: slots ----
(function () {
  var s = makeStorage();
  s.data[KEY] = 'broken-new';
  s.data[KEPT + '1'] = 'other';
  s.data[KEPT + '2'] = 'broken-new';
  var p = page(s);
  assert(p.Save.keepUnreadable() === true, 'identical copy reused');
  assert(s.data[KEPT + '3'] === undefined && s.data[KEY] === undefined, 'no second copy');

  s = makeStorage();
  for (var i = 1; i <= 10; i++) s.data[KEPT + i] = 'old' + i;
  s.data[KEY] = 'broken';
  p = page(s);
  assert(p.Save.keepUnreadable() === false, 'U4 full slots');
  assert(p.Game.persist() === false && p.Save.getLastSaveProblem() === 'unkept', 'U3/U6 unkept');
  p.Game.persist();
  assert(p.ctx.alerts.length === 1 && /could not be set aside/.test(p.ctx.alerts[0]), 'U6 warns once, worded');
  assert(s.data[KEY] === 'broken' && p.Save.getLoadProblem(), 'original untouched');

  p.ctx.confirmAnswer = false;
  p.click('Start a New Character');
  assert(p.ctx.confirms.length === 1 && s.data[KEY] === 'broken' && p.screen() === 'saveproblem', 'declined delete');
  p.ctx.confirmAnswer = true;
  p.click('Start a New Character');
  assert(s.data[KEY] === undefined && p.screen() === 'creation', 'confirmed delete');
  assert(s.data[KEPT + '10'] === 'old10', 'kept saves untouched');
})();

// ---- U4 / U6: storage that throws on write, and a copy that reads back differently ----
(function () {
  var s = makeStorage();
  s.data[KEY] = 'broken';
  var p = page(s);
  s.failWrite = true;
  assert(p.Game.persist() === false && p.Save.getLastSaveProblem() === 'unkept', 'write throws');
  assert(s.data[KEY] === 'broken' && Object.keys(s.data).length === 1, 'nothing lost');
  s.failWrite = false;
  var set = s.setItem;
  s.setItem = function (k, v) { set(k, String(v).slice(1)); };
  assert(p.Save.keepUnreadable() === false && s.data[KEY] === 'broken', 'read-back mismatch keeps original');
  s.setItem = set;

  s = makeStorage();
  p = page(s);
  s.failWrite = true;
  assert(p.Game.persist() === false && p.Save.getLastSaveProblem() === 'storage', 'U6 storage');
  assert(/browser storage may be full or disabled/.test(p.ctx.alerts[0]), 'U6 storage wording');
  s.failWrite = false;
  s.failRead = true;
  assert(p.Save.save({ character: null }) === true, 'U5 check survives a throwing getItem');
  assert(p.Save.listKept().length === 0, 'listKept survives it too');
})();

// ---- U5: old tab ----
(function () {
  var s = makeStorage();
  s.data[KEY] = goodText;
  var p = page(s);
  assert(p.screen() === 'status', 'good save boots');
  s.data[KEY] = NEWER; // a newer tab saves
  assert(p.Game.persist() === false && p.Save.getLastSaveProblem() === 'newer', 'U5 refused');
  assert(s.data[KEY] === NEWER && Object.keys(s.data).length === 1, 'U5 nothing moved or written');
  assert(/newer version/.test(p.ctx.alerts[0]), 'U6 newer wording');
})();

// ---- U7: wipe ----
(function () {
  var s = makeStorage();
  s.data[KEY] = 'broken';
  s.data[KEPT + '1'] = 'kept';
  var p = page(s);
  p.Save.wipe();
  assert(s.data[KEY] === undefined && s.data[KEPT + '1'] === 'kept' && p.Save.getLoadProblem() === null, 'U7');
})();

// ---- New Game ----
(function () {
  var s = makeStorage();
  s.data[KEY] = DAMAGED['no state'];
  var p = page(s);
  p.click('New Game', 'savepanel');
  assert(p.screen() === 'creation' && s.data[KEPT + '1'] === DAMAGED['no state'], 'New Game keeps the old save');
  assert(p.ctx.confirms.length === 0, 'same as Start a New Character');

  s = makeStorage();
  s.data[KEY] = goodText;
  p = page(s);
  p.click('New Game', 'savepanel');
  assert(p.screen() === 'creation' && Object.keys(s.data).length === 0, 'New Game with no problem deletes as before');
  assert(p.ctx.confirms.length === 1, 'after confirming');

  // During a battle: the battle (and a Colosseum run) goes with the hero, and no list stays open.
  s = makeStorage();
  s.data[KEY] = goodText;
  p = page(s);
  p.Game.Battle.start('plains_field_rat');
  p.Game.state.arena = { active: true };
  p.Game.Screens.navigate('battle');
  p.ctx.confirmAnswer = false;
  p.click('New Game', 'savepanel');
  assert(p.screen() === 'battle' && p.Game.state.battle && p.Game.state.character && s.data[KEY], 'New Game refused: the battle goes on');
  p.ctx.confirmAnswer = true;
  p.click('New Game', 'savepanel');
  assert(p.screen() === 'creation', 'New Game during a battle opens character creation');
  assert(!p.Game.state.battle && !p.Game.state.arena && !p.Game.state.character, 'nothing of the old game is left');
  assert(Object.keys(s.data).length === 0, 'the save is deleted');
})();

// ---- U11: import ----
(function () {
  var s = makeStorage();
  s.data[KEY] = DAMAGED['not JSON'];
  var p = page(s);
  p.click('Import Save');
  p.paste(b64(NEWER));
  assert(p.overlay().textContent.indexOf('made by a newer version of HeroRPG. Reload the page to update') !== -1, 'U11 newer');
  p.paste('%%%');
  assert(p.overlay().textContent.indexOf('Import failed: invalid save string.') !== -1, 'U11 other');
  assert(s.data[KEY] === DAMAGED['not JSON'], 'failed imports write nothing');

  s.failWrite = true;
  p.paste(b64(goodText));
  assert(p.overlay() && p.screen() === 'saveproblem' && !p.Game.state.character, 'unsaved import changes nothing');
  s.failWrite = false;
  p.paste(b64(goodText));
  assert(p.screen() === 'status' && p.Game.state.character.name === 'Alice', 'import works while pending');
  assert(s.data[KEPT + '1'] === DAMAGED['not JSON'], 'U11 old save set aside');
  assert(p.button('Kept Saves', 'savepanel'), 'Kept Saves appears after import');
})();

// ---- U8: a character the Status screen cannot show ----
(function () {
  var bad = json(CURRENT, { character: { name: 'Broken', skills: null } });
  var s = makeStorage();
  s.data[KEY] = bad;
  var p = page(s);
  assert(p.screen() === 'saveproblem', 'U8 recovery screen');
  assert(p.Save.getLoadProblem().kind === 'damaged' && p.Save.getLoadProblem().raw === bad, 'U8 recorded');
  assert(p.Game.state.character === null, 'U8 state reset');
  assert(s.data[KEY] === bad && Object.keys(s.data).length === 1, 'U8 nothing persisted');
  assert(p.ctx.errors.length > 0, 'U8 logged');
  assert(p.text('maincontent').indexOf('damaged') !== -1, 'damaged wording');
  p.click('Start a New Character');
  assert(s.data[KEPT + '1'] === bad, 'U8 save kept');

  // Opening it again from Kept Saves must not lose the copy.
  p.click('Kept Saves', 'savepanel');
  p.click('Open', 'overlay');
  assert(p.screen() === 'saveproblem' && s.data[KEPT + '1'] === bad, 'kept copy survives a save that cannot show');
})();

// ---- Kept Saves panel ----
(function () {
  var older = named('Bob');
  var s = makeStorage();
  s.data[KEY] = goodText;
  s.data[KEPT + '1'] = older;
  s.data[KEPT + '2'] = NEWER;
  s.data[KEPT + '4'] = 'junk \ud800';
  s.data[KEPT + '5'] = 'null';
  s.data[KEPT + '6'] = '{"version":12,"state":{"character":{"name":{},"level":"x"}}}';
  var p = page(s);
  var list = p.Save.listKept();
  assert(list.length === 5, 'listKept lists every slot, junk included');
  assert(list[0].name === 'Bob' && list[0].level === 1 && list[0].version === CURRENT, 'readable entry');
  assert(list[2].name === null && list[4].name === null && list[4].level === null, 'unreadable entries');
  assert(p.Save.readKept(KEPT + '2').problem === 'newer' && p.Save.readKept(KEPT + '4').problem === 'damaged', 'readKept');
  assert(p.Save.keptText(KEPT + '4') === 'junk \ud800', 'U10 unencodable text shown raw');
  assert(p.Save.deleteKept(KEY) === false && s.data[KEY] === goodText, 'deleteKept only touches kept keys');

  p.click('Kept Saves', 'savepanel');
  var shown = p.overlay().textContent;
  assert(shown.indexOf('Bob — Level 1') !== -1 && shown.indexOf('Unreadable save') !== -1, 'panel labels');

  function entry(i) { return p.overlay().queryAllByClass('btn-row')[i]; }
  function press(i, label) {
    find(entry(i), function (n) { return n.textContent === label && n.tagName === 'BUTTON'; }).click();
  }

  press(1, 'Open');
  assert(p.overlay().textContent.indexOf('made by a newer version') !== -1, 'Open says why (newer)');
  press(2, 'Open');
  assert(p.overlay().textContent.indexOf('damaged') !== -1, 'Open says why (damaged)');
  assert(s.data[KEY] === goodText, 'failed opens write nothing');

  p.ctx.confirmAnswer = false;
  press(0, 'Open');
  assert(s.data[KEY] === goodText && s.data[KEPT + '1'] === older, 'declined overwrite');
  p.ctx.confirmAnswer = true;
  s.failWrite = true;
  press(0, 'Open');
  assert(s.data[KEPT + '1'] === older && p.Game.state.character.name === 'Alice', 'kept until the write succeeds');
  s.failWrite = false;
  press(0, 'Open');
  assert(p.screen() === 'status' && p.Game.state.character.name === 'Bob', 'opened');
  assert(JSON.parse(s.data[KEY]).state.character.name === 'Bob' && s.data[KEPT + '1'] === undefined, 'copy removed');

  p.click('Kept Saves', 'savepanel');
  press(0, 'Copy Text');
  assert(p.textarea().value === b64(NEWER), 'kept Copy Text');

  p.click('Kept Saves', 'savepanel');
  p.ctx.confirmAnswer = false;
  press(0, 'Delete');
  assert(s.data[KEPT + '2'] === NEWER, 'declined delete');
  p.ctx.confirmAnswer = true;
  while (p.Save.listKept().length) press(0, 'Delete');
  assert(!p.overlay() && !p.button('Kept Saves', 'savepanel'), 'button and panel go with the last one');
})();

console.log('SAVE SAFETY TESTS PASSED (' + checks + ' assertions)');
