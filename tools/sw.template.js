// Service worker of the published game (docs/SPEC-LOAD-SPEED.md, S3): keeps on the device what has
// been loaded. tools/build_site.js fills in the lists below and writes sw.js; the repository itself
// runs without a worker. tests/test_offline.js checks every rule here.

const BUILD = '__BUILD__';      // the same number as in <meta name="build"> of this build's pages
const PICTURES = __PICTURES__;  // published path -> hash of the content
const CORE = __CORE__;          // fetched at install: the game page, its script and its style
const VERSIONED = __VERSIONED__; // every script and style address with ?v= that this build uses

const CACHE = 'herorpg';
const PAGES = ['index.html', 'wiki.html', 'changelog.html'];
const PAGE_WAIT_MS = 2500; // [invented] how long a page may take before the kept one is shown

// Whether the page last shown belongs to this build. New code must never meet an old picture.
let matches = true;

const at = path => new URL(path, self.registration.scope).href;
const good = answer => answer.status === 200 && !answer.redirected;

const ours = async answer => (await answer.clone().text()).includes(BUILD);

// The cache may fail (storage full or switched off); that must never break an answer.
async function kept(key) {
  try {
    return await (await caches.open(CACHE)).match(key);
  } catch (e) {
    return undefined;
  }
}
async function keep(key, answer) {
  try {
    await (await caches.open(CACHE)).put(key, answer);
  } catch (e) { /* not kept; the next visit fetches it again */ }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const [home, ...files] = CORE;
    await Promise.all(files.map(async path => {
      const key = at(path);
      // An address with ?v= names its content, so a kept one is still right.
      if (await kept(key)) return;
      const answer = await fetch(key);
      if (!good(answer)) throw new Error('not available: ' + path);
      await keep(key, answer);
    }));
    // The page comes last, so a kept page always has its files. The server may still send the page of
    // another build for a moment; the browser then installs this worker at a later visit.
    const answer = await fetch(at(home), { cache: 'no-cache' });
    if (!good(answer) || !await ours(answer)) throw new Error('not available: ' + home);
    await keep(at(home), answer);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const used = new Set(CORE.concat(PAGES, VERSIONED,
      Object.keys(PICTURES).map(path => path + '?h=' + PICTURES[path])).map(at));
    try {
      const cache = await caches.open(CACHE);
      for (const request of await cache.keys()) {
        // A kept page of another build has lost its script.
        const old = PAGES.map(at).includes(request.url) && !await ours(await cache.match(request));
        if (old || !used.has(request.url)) await cache.delete(request);
      }
    } catch (e) { /* swept at the next release */ }
    await self.clients.claim();
  })());
});

// A page asks the server first; the kept one stands in when the server is slow, away or failing.
async function page(event, url, key) {
  const old = await kept(key);
  const network = fetch(url, { cache: 'no-cache' }).then(async answer => {
    const mine = await ours(answer);
    // A page of a newer build is kept by that build's own worker, together with its script.
    return { answer, mine, copy: mine && good(answer) ? answer.clone() : null };
  });
  // Also keeps an answer that comes too late to be shown.
  event.waitUntil(network.then(got => got.copy && keep(key, got.copy)).catch(() => {}));
  const got = old
    ? await Promise.race([network.catch(() => null), new Promise(done => setTimeout(done, PAGE_WAIT_MS))])
    : await network;
  if (old && (!got || got.answer.status >= 500)) {
    matches = await ours(old);
    return old;
  }
  matches = got.mine;
  // A navigation may not be answered with a followed redirect.
  return got.answer.redirected ? Response.redirect(got.answer.url) : got.answer;
}

async function cacheFirst(event, key, url, init) {
  const hit = await kept(key);
  if (hit) return hit;
  const answer = await fetch(url, init);
  if (good(answer)) event.waitUntil(keep(key, answer.clone()));
  return answer;
}

// A notification of a hunting trip (js/ui/trip.js) brings the game back to the front.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
    const game = windows.find(w => w.url.startsWith(self.registration.scope));
    return game ? game.focus() : self.clients.openWindow(self.registration.scope);
  }));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const scope = self.registration.scope;
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  url.hash = '';
  const path = url.pathname.slice(new URL(scope).pathname.length);

  if (request.mode === 'navigate') {
    const name = path || 'index.html';
    if (PAGES.includes(name)) event.respondWith(page(event, url.href, at(name)));
  } else if (/\.(js|css)$/.test(path) && url.searchParams.has('v')) {
    event.respondWith(cacheFirst(event, url.href, request));
  } else if (Object.prototype.hasOwnProperty.call(PICTURES, path)) {
    event.respondWith(matches
      ? cacheFirst(event, at(path + '?h=' + PICTURES[path]), url.href, { cache: 'no-cache' })
      : fetch(url.href, { cache: 'no-cache' }));
  }
});
