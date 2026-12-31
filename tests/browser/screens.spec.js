// Every screen and every place: it opens, its pictures load, and nothing sticks out sideways.
const { test, expect } = require('./game.js');

const SCREENS = ['Status', 'Inventory', 'Techs', 'Eidolons', 'Explore', 'Town', 'Journal'];
const HEROES = {
  'a new hero': {},
  'a level 30 Arkan': { race: 'Arkan', gender: 'Female', level: 30, classes: ['magician', 'wizard'], gold: 5000, tp: 20, more: { statPoints: 5 } },
  'a level 100 hero with a full pack': { level: 100, classes: ['warrior', 'crusader', 'paladin'], abilities: true, gold: 1000000, shards: 500, full: true }
};

for (const name of Object.keys(HEROES)) {
  test('all screens for ' + name, { tag: ['@phone', '@live'] }, async ({ game }) => {
    const options = Object.assign({}, HEROES[name]);
    await game.open();
    if (options.full) {
      options.items = (await game.data('items')).map(i => i.id);
      options.techs = (await game.data('techs')).filter(t => t.trainingCost && !t.classOnly).map(t => t.id);
    }
    await game.hero(options);
    for (const screen of SCREENS) {
      await game.go(screen);
      await expect(game.main).not.toBeEmpty();
      await game.checkScreen(screen);
      if (screen === 'Techs') await expect(game.main.locator('.tech-row + .tinyfont'), 'loose text between the techniques').toHaveCount(0);
      // The tabs of the screen, such as Classes on Status and Story in the Journal.
      const tabs = game.main.locator('.infobox-tab');
      const count = await tabs.count();
      for (let i = 0; i < count; i++) {
        await game.page.evaluate(name => window.Game.Screens.openFromMenu(name), screen.toLowerCase()); // a tab can take others away
        const label = await tabs.nth(i).innerText();
        await tabs.nth(i).click();
        await game.checkScreen(screen + ', tab ' + label);
      }
    }
  });
}

test('a new hero cannot enter places above their level', async ({ game }) => {
  await game.hero();
  await game.go('Explore');
  const areas = await game.data('areas');
  for (const area of areas.filter(a => a.id !== 'eldor')) {
    const card = game.placeCard(area.name);
    await expect(card).toHaveCount(1);
    if (area.minLevel > 1) await expect(card).toContainText('Requires Level ' + area.minLevel);
    else await expect(game.button('Explore', card)).toBeVisible();
  }
});

test('every place can be visited, and its picture and story open', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 100 });
  const areas = await game.data('areas');
  for (const area of areas.slice(1).concat(areas[0])) {
    await game.travel(area.name);
    await game.checkScreen(area.name);
    await game.button('About ' + area.name, game.main.locator('.place-here')).click();
    await expect(game.window).toContainText(area.desc.slice(0, 40));
    await game.closeWindow();
    if (area.type === 'hunting') await expect(game.button('Set out')).toBeVisible();
    else await expect(game.button('Set out')).toHaveCount(0);
  }
});

test('hunting finds the monsters of the place', async ({ game }) => {
  await game.hero({ level: 100, stats: 5000 });
  const monsters = await game.data('monsters');
  const names = id => monsters.find(m => m.id === id).name;
  for (const area of (await game.data('areas')).filter(a => a.type === 'hunting')) {
    await game.travel(area.name);
    await game.hunt();
    await expect(game.main.locator('.bscene')).toBeVisible();
    const met = await game.page.evaluate(() => window.Game.state.battle.monster.id);
    expect(area.monsters, area.name).toContain(met);
    await expect(game.main.locator('.bscene')).toContainText(names(met));
    await game.attackToTheEnd();
    await game.leaveBattle();
  }
});

test('the wiki and the Version Log', { tag: ['@phone', '@live'] }, async ({ game, page }) => {
  await game.open();
  const version = (await page.locator('#versionloglink').innerText()).split(' ')[0];
  await page.locator('#versionloglink').click();
  await expect(page).toHaveURL(/changelog\.html$/);
  await expect(page.locator('body')).toContainText(version);
  await game.open('wiki.html');
  await expect(page.locator('body')).toContainText('Royal City of Eldor');
});
