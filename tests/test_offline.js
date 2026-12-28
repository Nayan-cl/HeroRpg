// The published game's service worker (docs/SPEC-LOAD-SPEED.md, S3): tools/sw.template.js with its
// lists filled in, run against a fake cache, network, clock and page list. No build, no npm.

require('./strict_assert.js');
var vm = require('vm');
var fs = require('fs');
var path = require('path');

var finished = false;
process.on('exit', function () {
  if (!finished) { console.error('FAIL: suite ended before its last check'); process.exitCode = 1; }
});
var failures = 0, passes = 0;
function assert(cond, msg) {
  if (!cond) { failures++; console.error('FAIL: ' + msg); } else { passes++; }
}

var template = fs.readFileSync(path.resolve(__dirname, '..', 'tools', 'sw.template.js'), 'utf8');

var SCOPE = 'https://example.test/HeroRpg/';
var CORE = ['index.html', 'js/page-index.js?v=aaaa', 'css/theme.css?v=bbbb'];
var VERSIONED = CORE.slice(1).concat('js/page-wiki.js?v=cccc');
var PICTURES = { 'assets/icons/sword.png': '11111111', 'assets/scenes/plains.webp': '22222222' };
var SWORD = SCOPE + 'assets/icons/sword.png';
var KEPT_SWORD = SWORD + '?h=11111111';

function response(body, status, extra) {
  var r = { body: body, status: status || 200, ok: (status || 200) < 300, redirected: false, url: '' };
  for (var k in extra) r[k] = extra[k];
  r.clone = function () { return response(body, r.status, extra); };
  r.text = function () { return Promise.resolve(body); };
  return r;
}
function pageBody(build, what) { return '<meta name="build" content="' + build + '">' + (what || ''); }

// A fresh worker. `server` maps a full address to a body, a response, 'offline' or a promise.
function worker() {
  var w = { listeners: {}, stores: {}, server: {}, asked: [], timers: [], claimed: 0, skipped: 0, broken: {} };
  function store(name) {
    var map = w.stores[name] || (w.stores[name] = new Map());
    function guard(what) { if (w.broken[what]) throw new Error('cache ' + what + ' fails'); }
    return {
      match: async function (key) { guard('match'); key = key.url || key; return map.has(key) ? map.get(key).clone() : undefined; },
      put: async function (key, answer) { guard('put'); map.set(key, answer); },
      keys: async function () { return Array.from(map.keys()).map(function (url) { return { url: url }; }); },
      delete: async function (request) { return map.delete(request.url); }
    };
  }
  var sandbox = {
    URL: URL,
    Response: { redirect: function (url) { return response('', 302, { location: url }); } },
    setTimeout: function (fn, ms) { w.timers.push({ fn: fn, ms: ms }); },
    caches: { open: async function (name) { if (w.broken.open) throw new Error('no cache'); return store(name); } },
    fetch: function (input, init) {
      var url = typeof input === 'string' ? input : input.url;
      w.asked.push({ url: url, cache: init && init.cache });
      var a = Object.prototype.hasOwnProperty.call(w.server, url) ? w.server[url] : response('', 404);
      if (a === 'offline') return Promise.reject(new TypeError('offline'));
      if (typeof a === 'string') return Promise.resolve(response(a));
      return Promise.resolve(a);
    },
    self: {
      registration: { scope: SCOPE },
      clients: { claim: async function () { w.claimed++; } },
      skipWaiting: async function () { w.skipped++; },
      addEventListener: function (type, fn) { w.listeners[type] = fn; }
    }
  };
  var source = template
    .replace(/__BUILD__/g, 'build-now')
    .replace(/__PICTURES__/g, JSON.stringify(PICTURES))
    .replace(/__CORE__/g, JSON.stringify(CORE))
    .replace(/__VERSIONED__/g, JSON.stringify(VERSIONED));
  vm.runInNewContext(source, sandbox, { filename: 'sw.js' });
  w.cache = function () { return w.stores.herorpg || (w.stores.herorpg = new Map()); };
  w.body = function (key) { var r = w.cache().get(key); return r && r.body; };
  w.put = function (key, body) { w.cache().set(key, response(body)); };
  return w;
}

function tick() { return new Promise(function (done) { setImmediate(done); }); }

// Runs one event. `answer` is what respondWith got (null when the worker left the request alone);
// `done` settles when everything passed to waitUntil has.
function dispatch(w, type, request) {
  var waits = [], answer = null;
  w.listeners[type]({
    request: request,
    respondWith: function (p) { answer = Promise.resolve(p); },
    waitUntil: function (p) { waits.push(p); }
  });
  return {
    answer: answer,
    done: async function () {
      if (answer) await answer.catch(function () {});
      for (var i = 0; i < waits.length; i++) await waits[i];
    }
  };
}
function request(url, mode, method) { return { url: url, mode: mode || 'no-cors', method: method || 'GET' }; }
async function get(w, url, mode, method) {
  var run = dispatch(w, 'fetch', request(url, mode, method));
  var answer = run.answer && await run.answer;
  await run.done();
  return answer;
}
function navigate(w, name) { return get(w, SCOPE + name, 'navigate'); }

async function main() {
  var w, answer, run;

  // ---------- Install ----------
  w = worker();
  w.server[SCOPE + 'index.html'] = pageBody('build-now');
  w.server[SCOPE + CORE[1]] = 'script';
  w.server[SCOPE + CORE[2]] = 'style';
  await dispatch(w, 'install').done();
  assert(CORE.every(function (p) { return w.cache().has(SCOPE + p); }) && w.cache().size === 3, 'install keeps the page, its script and its style');
  assert(w.asked.filter(function (a) { return a.url === SCOPE + 'index.html'; })[0].cache === 'no-cache', 'the page is asked of the server');
  assert(w.skipped === 1, 'the new worker takes over at once');

  w = worker();
  w.server[SCOPE + 'index.html'] = pageBody('build-now');
  w.server[SCOPE + CORE[1]] = 'script';
  var failedInstall = false;
  try { await dispatch(w, 'install').done(); } catch (e) { failedInstall = true; }
  assert(failedInstall && w.skipped === 0 && !w.cache().has(SCOPE + CORE[2]), 'a file that is not there stops the install and is not kept');

  w = worker();
  w.server[SCOPE + 'index.html'] = pageBody('build-old');
  w.server[SCOPE + CORE[1]] = 'script';
  w.server[SCOPE + CORE[2]] = 'style';
  failedInstall = false;
  try { await dispatch(w, 'install').done(); } catch (e) { failedInstall = true; }
  assert(failedInstall && w.skipped === 0 && !w.cache().has(SCOPE + 'index.html'), 'nor is the page of another build installed');

  w = worker();
  w.broken.put = true;
  w.server[SCOPE + 'index.html'] = pageBody('build-now');
  w.server[SCOPE + CORE[1]] = 'script';
  w.server[SCOPE + CORE[2]] = 'style';
  await dispatch(w, 'install').done();
  assert(w.skipped === 1, 'a full cache does not stop the new worker');

  // ---------- Pages ----------
  w = worker();
  w.put(SCOPE + 'index.html', pageBody('build-now', 'kept'));
  w.server[SCOPE + 'index.html'] = pageBody('build-now', 'fresh');
  answer = await navigate(w, 'index.html');
  assert(answer.body === pageBody('build-now', 'fresh'), 'a fresh page wins over the kept one');
  assert(w.asked[0].cache === 'no-cache' && w.body(SCOPE + 'index.html') === answer.body, 'it was asked of the server and is kept');
  w.server[SCOPE] = pageBody('build-now', 'folder');
  w.server[SCOPE + 'index.html?from=home'] = pageBody('build-now', 'query');
  answer = await navigate(w, '');
  assert(answer.body === pageBody('build-now', 'folder') && w.body(SCOPE + 'index.html') === answer.body, 'the folder address is the game page');
  answer = await navigate(w, 'index.html?from=home#top');
  assert(w.body(SCOPE + 'index.html') === pageBody('build-now', 'query') && w.cache().size === 1, 'query and hash do not make another page');

  w.server[SCOPE + 'index.html'] = 'offline';
  answer = await navigate(w, 'index.html');
  assert(answer.body === pageBody('build-now', 'query'), 'without a connection the kept page is shown');

  w.server[SCOPE + 'index.html'] = response('broken', 503);
  answer = await navigate(w, 'index.html');
  assert(answer.body === pageBody('build-now', 'query') && w.body(SCOPE + 'index.html') === answer.body, 'a server error shows the kept page and is not kept');

  w.server[SCOPE + 'wiki.html'] = response('missing', 404);
  answer = await navigate(w, 'wiki.html');
  assert(answer.status === 404 && !w.cache().has(SCOPE + 'wiki.html'), 'an error page is shown when nothing is kept, and is not kept');
  w.server[SCOPE + 'changelog.html'] = response('elsewhere', 200, { redirected: true, url: 'https://login.test/' });
  answer = await navigate(w, 'changelog.html');
  assert(answer.location === 'https://login.test/' && !w.cache().has(SCOPE + 'changelog.html'), 'a redirected answer is passed on and not kept');
  assert(await navigate(w, 'other.html') === null && await navigate(w, 'docs/index.html') === null, 'other pages are left alone');

  // A slow server: the kept page is shown, and the late answer is still kept.
  w = worker();
  w.put(SCOPE + 'index.html', pageBody('build-now', 'kept'));
  var arrive;
  w.server[SCOPE + 'index.html'] = new Promise(function (done) { arrive = done; });
  run = dispatch(w, 'fetch', request(SCOPE + 'index.html', 'navigate'));
  var shown = null;
  run.answer.then(function (a) { shown = a; });
  await tick();
  assert(shown === null && w.timers.length === 1 && w.timers[0].ms === 2500, 'the server gets 2.5 seconds');
  w.timers[0].fn();
  await tick();
  assert(shown && shown.body === pageBody('build-now', 'kept'), 'after that the kept page is shown');
  arrive(response(pageBody('build-now', 'late')));
  await run.done();
  assert(w.body(SCOPE + 'index.html') === pageBody('build-now', 'late'), 'the late answer is kept for next time');
  w.put(KEPT_SWORD, 'kept sword');
  w.server[SWORD] = 'server sword';
  assert((await get(w, SWORD)).body === 'kept sword', 'and does not change the build of the page that is shown');

  // No kept page: there is nothing to fall back on, so no time limit.
  w = worker();
  w.server[SCOPE + 'index.html'] = pageBody('build-now');
  await navigate(w, 'index.html');
  assert(w.timers.length === 0, 'a first visit waits for the server');

  // ---------- Scripts and styles ----------
  w = worker();
  var script = SCOPE + 'js/page-index.js?v=aaaa';
  w.server[script] = 'script';
  assert((await get(w, script)).body === 'script' && w.body(script) === 'script', 'a script is fetched and kept');
  w.server[script] = 'other';
  w.asked.length = 0;
  assert((await get(w, script)).body === 'script' && w.asked.length === 0, 'then it comes from the device');
  var style = SCOPE + 'css/theme.css?v=bbbb';
  w.server[style] = response('gone', 404);
  assert((await get(w, style)).status === 404 && !w.cache().has(style), 'an error is not kept');
  assert(await get(w, SCOPE + 'js/balance.js') === null, 'a script without ?v= is left alone');

  // ---------- Pictures ----------
  w = worker();
  w.server[SWORD] = 'sword';
  assert((await get(w, SWORD)).body === 'sword' && w.body(KEPT_SWORD) === 'sword', 'a picture is kept by its hash');
  assert(w.asked[0].cache === 'no-cache', 'and never taken from the browser cache unchecked');
  w.server[SWORD] = 'changed';
  w.asked.length = 0;
  assert((await get(w, SWORD)).body === 'sword' && w.asked.length === 0, 'then it comes from the device');
  var plains = SCOPE + 'assets/scenes/plains.webp';
  w.server[plains] = response('gone', 404);
  assert((await get(w, plains)).status === 404 && w.cache().size === 1, 'a missing picture is not kept');
  assert(await get(w, SCOPE + 'assets/icons/unlisted.png') === null, 'an unlisted picture is left alone');

  // A page of another build gets its pictures from the server.
  w.server[SCOPE + 'index.html'] = pageBody('build-later');
  await navigate(w, 'index.html');
  assert(!w.cache().has(SCOPE + 'index.html'), 'a page of another build is not kept: its script may never arrive');
  w.asked.length = 0;
  answer = await get(w, SWORD);
  assert(answer.body === 'changed' && w.asked[0].cache === 'no-cache', 'a page of another build gets the server\'s picture');
  assert(w.body(KEPT_SWORD) === 'sword', 'which is not stored under this build\'s hash');
  w.server[plains] = 'plains';
  await get(w, plains);
  assert(!w.cache().has(plains + '?h=22222222'), 'nor is a new one');
  w.server[SCOPE + 'index.html'] = pageBody('build-now');
  await navigate(w, 'index.html');
  assert((await get(w, SWORD)).body === 'sword', 'a page of this build uses the kept picture again');
  // The same when the kept page is the one shown.
  w.put(SCOPE + 'index.html', pageBody('build-old'));
  w.server[SCOPE + 'index.html'] = 'offline';
  await navigate(w, 'index.html');
  w.server[SWORD] = 'changed';
  assert((await get(w, SWORD)).body === 'changed', 'a kept page of another build gets no kept picture');

  // ---------- Activate ----------
  w = worker();
  var keepThese = CORE.concat('index.html', 'wiki.html', 'changelog.html', VERSIONED,
    'assets/icons/sword.png?h=11111111', 'assets/scenes/plains.webp?h=22222222').map(function (p) { return SCOPE + p; });
  var dropThese = ['js/page-index.js?v=0000', 'css/theme.css?v=0000', 'assets/icons/sword.png?h=00000000',
    'assets/icons/removed.png?h=33333333', 'assets/icons/sword.png'].map(function (p) { return SCOPE + p; });
  keepThese.concat(dropThese).forEach(function (key) { w.put(key, pageBody('build-now')); });
  w.stores['another-app'] = new Map([['https://example.test/x', response('x')]]);
  await dispatch(w, 'activate').done();
  assert(keepThese.every(function (key) { return w.cache().has(key); }), 'activate keeps what this version uses');
  assert(dropThese.every(function (key) { return !w.cache().has(key); }), 'and removes the rest');
  assert(w.stores['another-app'].size === 1 && Object.keys(w.stores).length === 2, 'other caches are not touched');
  assert(w.claimed === 1, 'open pages are taken over');

  w = worker();
  w.put(SCOPE + 'index.html', pageBody('build-now'));
  w.put(SCOPE + 'wiki.html', pageBody('build-old'));
  await dispatch(w, 'activate').done();
  assert(w.cache().size === 1 && w.cache().has(SCOPE + 'index.html'), 'a kept page of an older build goes, because its script goes too');

  // ---------- A failing cache never breaks an answer ----------
  for (var what of ['open', 'match', 'put']) {
    w = worker();
    w.broken[what] = true;
    w.server[SCOPE + 'index.html'] = pageBody('build-now');
    w.server[script] = 'script';
    w.server[SWORD] = 'sword';
    assert((await navigate(w, 'index.html')).body === pageBody('build-now'), 'the page arrives when cache ' + what + ' fails');
    assert((await get(w, script)).body === 'script' && (await get(w, SWORD)).body === 'sword', 'so do scripts and pictures: ' + what);
  }
  w = worker();
  w.broken.open = true;
  await dispatch(w, 'activate').done();
  assert(w.claimed === 1, 'a failing cache does not stop activate');

  // ---------- Left alone ----------
  w = worker();
  assert(await get(w, 'https://other.test/HeroRpg/assets/icons/sword.png') === null, 'another origin is left alone');
  assert(await get(w, 'https://example.test/assets/icons/sword.png') === null, 'so is the same origin outside the game\'s folder');
  assert(await get(w, SWORD, 'cors', 'POST') === null && await get(w, SCOPE + 'index.html', 'navigate', 'POST') === null, 'and anything but GET');
  assert(w.asked.length === 0, 'none of these was fetched by the worker');
}

main().then(function () {
  finished = true;
  if (failures) { console.error(failures + ' failure(s)'); process.exitCode = 1; }
  else console.log('All offline tests passed (' + passes + ' checks).');
}, function (e) {
  console.error(e);
  process.exitCode = 1;
});
