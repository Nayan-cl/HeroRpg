// Every town and every facility in it, opened in each of the three ways a player has.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

// What the player reads: on the town list, on the building, in the Actions panel, and a sign that the
// right panel is open.
const FACILITIES = {
  shop: { list: 'Shop', sign: /Sell \(your inventory\)/ },
  exchange: { list: 'AA Exchange', sign: /Buy with Advantage Points/ },
  synthesis: { list: 'Synthesis Shop', building: 'Synthesis', action: 'Synthesis', sign: /Synthesize/ },
  inn: { list: 'Inn', sign: /Rest Fee/ },
  vault: { list: 'Vault', sign: /Vault Gold/ },
  academy: { list: 'Academy', sign: /Training Points/ },
  shrine: { list: 'Spirit Shrine', sign: /Anima Shards/ },
  tavern: { list: 'Tavern', sign: /Accept|has work for you/ },
  colosseum: { list: 'Colosseum', sign: /The Colosseum is an arena/ }
};

const towns = Data.areas.filter(area => area.type === 'town');

async function openEveryWay(game, town) {
  const listRow = facility => game.main.locator('.facility-name', { hasText: new RegExp('^▸ ' + facility.list + '$') });
  const back = game.main.locator('.facility-name', { hasText: 'back to all facilities' });

  await game.go('Town');
  await expect(game.main).toContainText(town.name);
  await expect(game.main.locator('.facility-name')).toHaveCount(town.facilities.length);
  await expect(game.main.locator('.town-place'), town.name + ': buildings in the picture').toHaveCount(town.facilities.length);
  await game.checkScreen(town.name);

  for (const { type } of town.facilities) {
    const facility = FACILITIES[type];
    const what = town.name + ', ' + type;
    expect(facility, what + ': a facility this test does not know yet').toBeTruthy();
    const ways = {
      'building in the picture': () => game.main.locator('.town-place').filter({ hasText: new RegExp('^' + (facility.building || facility.list) + '$') }).click(),
      'row in the Facilities list': () => listRow(facility).click(),
      'link in the Actions panel': () => game.action(facility.action || facility.list)
    };
    for (const [way, open] of Object.entries(ways)) {
      await open();
      await expect(back, what + ' through the ' + way).toHaveText('◂ ' + facility.list + ' — back to all facilities');
      await expect(game.main, what + ' through the ' + way).toContainText(facility.sign);
      if (way === 'link in the Actions panel') await game.checkScreen(what);
      await back.click();
      await expect(listRow(facility), what + ': the way back').toBeVisible();
    }
  }
}

for (const town of towns) {
  test(town.name + ': every facility opens from the picture, the list and the Actions panel', { tag: ['@phone'] }, async ({ game }) => {
    await game.hero({ level: 100, at: town.id });
    await openEveryWay(game, town);
  });
}

test('a new hero finds the facilities of Eldor', { tag: ['@live'] }, async ({ game }) => {
  await game.hero({});
  await openEveryWay(game, towns.find(town => town.id === 'eldor'));
});
