// The game with animations on (every other file plays with them off).
const { test, expect } = require('./game.js');
const Data = require('./content.js');

test.use({ contextOptions: { reducedMotion: 'no-preference' } });

const regulars = Data.monsters.filter(m => !m.boss);
const nearest = level => regulars.reduce((a, b) => Math.abs(b.level - level) < Math.abs(a.level - level) ? b : a);
const huntingFor = id => Data.areas.find(a => (a.monsters || []).indexOf(id) !== -1);
const spell = Data.techs.find(t => t.effect === 'damage' && t.rank === 1 && t.grade && !t.classOnly && !t.weaponTech);
const volley = Data.techs.find(t => t.classOnly && t.classId === 'ranger');

const heroes = [
  { kind: 'a fighter with a sword', options: { level: 20, classes: ['warrior'] } },
  { kind: 'a spell caster', options: { level: 20, classes: ['magician'], skills: { Evocation: 3, Rods: 2 }, techs: [spell.id] }, tech: spell },
  { kind: 'an archer', options: { level: 60, classes: ['thief', 'mercenary', 'ranger'], abilities: true, techs: [volley.id] }, tech: volley }
];

// A short fingerprint of what the canvas shows now.
const picture = game => game.page.evaluate(() => {
  const canvas = document.querySelector('.bscene-canvas');
  const small = document.createElement('canvas');
  small.width = small.height = 64;
  const g = small.getContext('2d');
  g.drawImage(canvas, 0, 0, 64, 64);
  return small.toDataURL();
});

for (const { kind, options, tech } of heroes) {
  test(kind + ' wins a fight by clicking as fast as possible', async ({ game }) => {
    const foe = nearest(options.level);
    await game.hero(Object.assign({ at: huntingFor(foe.id).id, stats: 100 + 3 * options.level }, options));
    await game.hunt();
    const command = name => game.button(name, game.page.locator('.bscene'));
    await expect(command('Attack')).toBeVisible();

    // The scene moves even while nothing happens, once its pictures are there.
    await expect.poll(async () => (await picture(game)).length, 'the scene is drawn').toBeGreaterThan(2000);
    const still = await picture(game);
    await expect.poll(() => picture(game), 'the scene moves').not.toBe(still);

    const result = game.page.locator('.bscene-outcome b');
    if (tech) await command('Techniques').click();
    const before = await picture(game);
    for (let i = 0; i < 40 && !(await result.count()); i++) {
      const slot = game.page.locator('.tech-slot.castable');
      if (tech && i % 2 === 0 && await slot.count()) await slot.click();
      else await command('Attack').click();
      if (i === 0) await expect.poll(() => picture(game), 'the attack is drawn').not.toBe(before);
    }
    await expect(result).toHaveText('Victory!');
    await game.leaveBattle();
    await expect(game.main.locator('.trip-panel')).toBeVisible();
  });
}

test('blocks close in on the foe and open on the battle', { tag: '@phone' }, async ({ game, page }) => {
  await game.hero({ level: 30, stats: 5000, at: 'kuraan_border_woods' });
  const blocks = page.locator('#intobattle');
  const battle = page.locator('.bscene');
  await game.hunt(true);
  await expect(blocks).toHaveCount(1);
  await expect(battle).toBeVisible();
  await expect(blocks).toHaveCount(0);
  await game.attackToTheEnd(8);
  await game.leaveBattle();

  // Closing: the trip is still there and a click shows the battle at once, without pressing anything in it.
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await game.hunt(true);
  await expect(battle).toHaveCount(0);
  const log = () => page.evaluate(() => window.Game.state.battle.log.length);
  const lines = await log();
  await page.mouse.click(100, 100);
  await page.mouse.click(100, 100); // the pictures it may wait for
  await expect(battle).toBeVisible();
  expect(await log(), 'lines in the log').toBe(lines);
  await expect(blocks).toHaveCSS('pointer-events', 'none');
});

test('the hero walks to a building in town and it opens', async ({ game }) => {
  const town = Data.areas.find(a => a.type === 'town' && a.facilities.length > 3);
  await game.hero({ level: 100, at: town.id });
  await game.go('Town');
  const places = game.main.locator('.town-place');
  await expect(places).toHaveCount(town.facilities.length);
  const back = game.main.getByText('back to all facilities');
  for (let i = 0; i < town.facilities.length; i++) {
    const name = await places.nth(i).innerText();
    await places.nth(i).click();
    await expect(back, name).toContainText(name);
    await back.click();
    await expect(places).toHaveCount(town.facilities.length);
  }
});
