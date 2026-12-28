// The published game keeps itself on the device: playing without a connection, and getting a new version.
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, expect } = require('./game.js');
const server = require('./server.js');

test.use({ serviceWorkers: 'allow' });

const ROOT = path.resolve(__dirname, '..', '..');
const ready = page => page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
const controlled = page => page.waitForFunction(() => navigator.serviceWorker.controller);

test('the game opens and plays without a connection', { tag: ['@live'] }, async ({ game, page, context }) => {
  await game.hero({ name: 'Diver', at: 'plains_of_averast', stats: 5000 });
  await ready(page);
  await controlled(page);
  // Seen once with a connection: this screen and one fight.
  await game.reload();
  await game.go('Explore');
  await game.checkScreen('Explore');
  await game.button('Hunt').click();
  await game.attackToTheEnd();
  await game.leaveBattle();
  await context.setOffline(true);
  game.allow(/Could not load|ERR_INTERNET_DISCONNECTED/); // places not seen before have no picture yet
  await game.reload();
  await expect(game.main).toContainText('Diver the Human');
  await game.go('Explore');
  const kills = (await game.stats()).monsterKills;
  await game.page.evaluate(() => window.testSeed(1));
  await game.button('Hunt').click();
  await game.attackToTheEnd();
  await game.leaveBattle();
  await game.reload();
  expect((await game.stats()).monsterKills).toBe(kills + 1);
});

test('a new version shows at the first visit and keeps the hero', async ({ game, page }) => {
  // The next version: this checkout with one more entry in the Version Log, built the same way.
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'herorpg-next-'));
  const site = await server.start(process.env.GAME_SITE);
  try {
    const copy = path.join(work, 'copy');
    fs.mkdirSync(copy);
    for (const name of ['index.html', 'wiki.html', 'changelog.html', 'js', 'css', 'assets', 'tools']) {
      fs.cpSync(path.join(ROOT, name), path.join(copy, name), { recursive: true });
    }
    const log = path.join(copy, 'js', 'data', 'changelog.js');
    const text = fs.readFileSync(log, 'utf8');
    const next = text.replace(/version: 'v[\d.]+'/, "version: 'v99.0.0'");
    expect(next).not.toBe(text);
    fs.writeFileSync(log, next);
    execFileSync(process.execPath, [path.join(copy, 'tools', 'build_site.js'), path.join(work, 'site')]);

    game.url = site.url;
    await game.hero({ name: 'Keeper', level: 12 });
    await ready(page);
    await controlled(page);
    await game.reload();
    await expect(page.locator('#versionloglink')).not.toContainText('v99.0.0');
    site.root = path.join(work, 'site');
    await game.reload();
    await expect(page.locator('#versionloglink')).toContainText('v99.0.0');
    await expect(game.main).toContainText('Keeper the Human');
    // The kept copy is replaced too, so the new version also opens without a connection.
    await expect.poll(() => page.evaluate(async () => {
      const cache = await caches.open('herorpg');
      const kept = await cache.match(new URL('index.html', location.href).href);
      return kept ? (await kept.text()).includes(document.querySelector('meta[name=build]').content) : false;
    })).toBe(true);
    game.allow(/Could not load/);
    site.down = true;
    await game.reload();
    await expect(page.locator('#versionloglink')).toContainText('v99.0.0');
  } finally {
    await site.close();
    fs.rmSync(work, { recursive: true, force: true });
  }
});
