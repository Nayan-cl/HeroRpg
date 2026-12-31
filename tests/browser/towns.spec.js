// Every town and every facility in it, opened in each of the three ways a player has.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

// What the player reads: on the town list, on the building, in the row over an open place, and a sign that the
// right panel is open.
const FACILITIES = {
  shop: { list: 'Shop', sign: /Sell \(your inventory\)/ },
  exchange: { list: 'AA Exchange', sign: /Buy with Advantage Points/ },
  synthesis: { list: 'Synthesis Shop', building: 'Synthesis', sign: /Synthesize/ },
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
      'row over another open place': async () => {
        const other = town.facilities.find(f => f.type !== type);
        await listRow(FACILITIES[other.type]).click();
        await game.main.locator('.town-tabs').getByText(facility.building || facility.list, { exact: true }).click();
      }
    };
    for (const [way, open] of Object.entries(ways)) {
      await open();
      await expect(game.openPlace, what + ' through the ' + way).toHaveText(facility.building || facility.list);
      await expect(game.main, what + ' through the ' + way).toContainText(facility.sign);
      if (way === 'row over another open place') await game.checkScreen(what);
      await game.backToTown.click();
      await expect(listRow(facility), what + ': the way back').toBeVisible();
    }
  }
}

for (const town of towns) {
  test(town.name + ': every facility opens from the picture, the list and the row over an open place', { tag: ['@phone'] }, async ({ game }) => {
    await game.hero({ level: 100, at: town.id });
    await openEveryWay(game, town);
  });
}

test('a new hero finds the facilities of Eldor', { tag: ['@live'] }, async ({ game }) => {
  await game.hero({});
  await openEveryWay(game, towns.find(town => town.id === 'eldor'));
});

test('the Town button always opens the overview, with the picture in sight', { tag: ['@phone'] }, async ({ game }) => {
  await game.hero({ level: 100, at: 'skyspire_landing', gold: 500 });
  // A low window, so that being scrolled down would hide the picture.
  await game.page.setViewportSize({ width: game.page.viewportSize().width, height: 560 });
  const overview = async () => {
    await expect(game.openPlace).toHaveCount(0);
    await expect(game.main.locator('.town-map')).toBeInViewport();
    expect(await game.page.evaluate(() => window.scrollY), 'at the top of the page').toBe(0);
  };

  await game.place('Academy');
  await expect(game.openPlace).toBeVisible();
  await game.page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await game.go('Town'); // while the Academy is open
  await overview();

  await game.place('Shop');
  await game.go('Status');
  await game.go('Town'); // coming back from another screen
  await overview();

  await game.place('Shop');
  await game.page.evaluate(() => window.Game.refreshCurrentScreen()); // as after every purchase
  await expect(game.openPlace, 'an open shop stays open when the screen is drawn again').toBeVisible();
  await game.go('Explore');
  await game.main.locator('.place-here .place-press').click();
  await overview();

});

test('away from a town the Town button says that there is no town', async ({ game }) => {
  await game.hero({ level: 5, at: 'eldor_plains' });
  await game.go('Town');
  await expect(game.main).toContainText('There is no town here.');
});
