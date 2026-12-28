// Everything in the game's own lists has its picture and its place in the wiki. New content is covered by itself.
const { test, expect } = require('./game.js');

const LISTS = ['items', 'monsters', 'techs', 'relics', 'companions', 'eidolons'];

test('every item, monster, technique, Relic, companion and Eidolon has an icon that loads', { tag: '@live' }, async ({ game }) => {
  await game.open();
  const failed = await game.page.evaluate(async lists => {
    const Game = window.Game;
    const bad = [];
    for (const list of lists) {
      await Promise.all(Game.Data[list].map(async entry => {
        const src = 'assets/icons/' + entry.id + '.png';
        const img = new Image();
        img.src = src;
        await img.decode().catch(() => {});
        // Techniques that only monsters use have no icon.
        const needed = list !== 'techs' || entry.trainingCost || entry.classOnly;
        if (!img.naturalWidth && needed) bad.push(list + ': ' + entry.id);
      }));
    }
    return bad;
  }, LISTS);
  game.allow(/^404 for .*assets\/icons\//); // reported above, by name
  expect(failed).toEqual([]);
});

test('every picture named in the battle and town data loads', async ({ game }) => {
  await game.open();
  const failed = await game.page.evaluate(async () => {
    const files = new Set();
    const walk = node => {
      if (typeof node === 'string') { if (/^[\w-]+\.(png|webp)$/.test(node)) files.add(node); } else if (node && typeof node === 'object') Object.values(node).forEach(walk);
    };
    walk(window.Game.Data.battleScenes);
    const bad = [];
    await Promise.all(Array.from(files).map(async file => {
      const img = new Image();
      img.src = window.Game.UI.sceneSrc(file);
      await img.decode().catch(() => {});
      if (!img.naturalWidth) bad.push(file);
    }));
    return { bad, count: files.size };
  });
  game.allow(/^404 for .*assets\/scenes\//);
  expect(failed.bad).toEqual([]);
  expect(failed.count).toBeGreaterThan(30);
});

test('the wiki names everything and its pictures load', { tag: '@phone' }, async ({ game, page }) => {
  await game.open();
  const names = {};
  for (const list of ['items', 'monsters', 'areas', 'relics', 'trials', 'eidolons']) names[list] = (await game.data(list)).map(e => e.name);
  await game.open('wiki.html');
  const missing = await page.evaluate(lists => {
    const text = document.body.textContent;
    return Object.keys(lists).flatMap(k => lists[k].filter(n => text.indexOf(n) === -1).map(n => k + ': ' + n));
  }, names);
  expect(missing).toEqual([]);
  // Icons load when they come near the screen; ask for all of them.
  const broken = await page.evaluate(async () => {
    const images = Array.from(document.images);
    images.forEach(i => { i.loading = 'eager'; });
    await Promise.all(images.map(i => i.decode().catch(() => {})));
    return images.filter(i => !i.naturalWidth).map(i => i.src);
  });
  expect(broken).toEqual([]);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(wide, 'pixels sticking out sideways').toBeLessThanOrEqual(1);
});
