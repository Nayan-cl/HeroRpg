// Cursed items: putting one on, its quest, and the Spirit Shrine (docs/SPEC-CURSED-QUESTS.md).
const { test, expect } = require('./game.js');
const Data = require('./content.js');
const { item, block, tab, goTo, doStep, progress } = require('./journeys.js');

const TOWN = Data.areas.find(a => (a.facilities || []).some(f => f.type === 'shrine')).id;

// A hero who wins any fight, with the item in the backpack.
const carrying = (game, id) => game.hero({ level: 100, stats: 5000, gold: 100000, at: TOWN, items: [id] });

async function equip(game, id) {
  await game.go('Inventory');
  const row = game.main.locator('.item-row')
    .filter({ has: game.page.locator('.item-name', { hasText: item(id).name }) });
  await game.button('Equip', row).click();
}

async function openShrine(game) {
  await goTo(game, TOWN);
  await game.action('Spirit Shrine');
  await expect(game.main).toContainText('back to all facilities');
}

for (const curse of Data.curses) {
  const worn = item(curse.itemId);
  const pure = item(curse.pureId);
  test(worn.name + ' can be put on, its curse broken, and becomes ' + pure.name, async ({ game }) => {
    await carrying(game, worn.id);
    const fullHp = (await game.stats()).hitPointsMax;
    await equip(game, worn.id);
    expect(game.dialogs.at(-1), 'the question before it goes on').toContain(worn.name + ' is cursed.');
    await expect(game.toast).toContainText('Quest started: ' + curse.name + '.');
    expect((await game.stats()).equipment[worn.slot]).toBe(worn.id);
    expect((await game.stats()).hitPointsMax, 'maximum HP while worn').toBeLessThan(fullHp);

    await game.go('Journal');
    await expect(block(game, curse)).toContainText(curse.intro);
    for (const step of curse.steps) {
      for (const line of progress(step, false)) await expect(block(game, curse), curse.name + ': progress').toContainText(line);
    }
    for (const step of curse.steps) await doStep(game, step, 'Curses');
    await game.go('Journal');
    for (const step of curse.steps) {
      for (const line of progress(step, true)) await expect(block(game, curse), curse.name + ': progress').toContainText(line);
    }
    await expect(block(game, curse)).toContainText('Go to a Spirit Shrine to break the curse: Royal City of Eldor');

    await openShrine(game);
    await game.button('Break the curse').click();
    await expect(game.window).toContainText(curse.completionText);
    await expect(game.window).toContainText(pure.name);
    await game.button('Continue', game.window).click();
    const hero = await game.stats();
    expect(hero.equipment[pure.slot], 'the purified item in the slot').toBe(pure.id);
    // The level may have grown on the way, which leaves maximum HP alone.
    expect(hero.hitPointsMax, 'maximum HP is back').toBe(fullHp);

    await game.go('Journal');
    await expect(block(game, curse), curse.name + ' left the Active tab').toHaveCount(0);
    await tab(game, 'Completed').click();
    await expect(block(game, curse)).toContainText(curse.completionText);
    await game.checkScreen(curse.name);
  });
}

test('a cursed item can be taken off for a fee and its quest goes on later', async ({ game }) => {
  const curse = Data.curses.find(c => c.steps[0].kind === 'kill');
  const worn = item(curse.itemId);
  await carrying(game, worn.id);
  await equip(game, worn.id);
  await game.page.evaluate(id => window.Game.Curses.recordKill(id), curse.steps[0].monsterId);
  await openShrine(game);
  await game.button('Take off').click();
  await expect(game.main).toContainText('No cursed items.');
  await game.go('Journal');
  await expect(block(game, curse)).toContainText('Put the ' + worn.name + ' on to go on with this quest.');
  await equip(game, worn.id);
  await game.go('Journal');
  await expect(block(game, curse)).toContainText('slain: 1/' + curse.steps[0].count);
});

test('saying no leaves the cursed item in the backpack', async ({ game }) => {
  const curse = Data.curses[0];
  await carrying(game, curse.itemId);
  game.answerNext(false);
  await equip(game, curse.itemId);
  const hero = await game.stats();
  expect(hero.inventory).toContain(curse.itemId);
  expect(hero.equipment[item(curse.itemId).slot]).not.toBe(curse.itemId);
  await game.go('Journal');
  await expect(block(game, curse)).toHaveCount(0);
});
