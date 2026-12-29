// Wide windows (docs/SPEC-WIDE-LAYOUT.md): menu left, the hero's bars right, both in sight while scrolling.
const { test, expect } = require('./game.js');

const box = (page, id) => page.locator(id).boundingBox();

// 1520 is a full HD screen at 125%, without the scroll bar 1505.
for (const [width, height] of [[1400, 650], [1505, 692], [1920, 950]]) {
  test('menu and bars stand beside every screen at ' + width + ' pixels', async ({ game, page }) => {
    await page.setViewportSize({ width, height });
    await game.open();
    await game.hero({ level: 100, classes: ['magician', 'conjurer'], abilities: true, gold: 1000000, items: (await game.data('items')).map(i => i.id) });
    for (const screen of ['Status', 'Inventory', 'Techs', 'Eidolons', 'Explore', 'Town', 'Journal']) {
      await game.go(screen);
      await game.checkScreen(screen);
      await page.mouse.move(width / 2, height / 2);
      await page.mouse.wheel(0, 5000);
      const [menu, main, bars] = [await box(page, '#navwrap'), await box(page, '#maincol'), await box(page, '#statusbars')];
      expect(menu.x + menu.width, screen).toBeLessThan(main.x);
      expect(main.x + main.width, screen).toBeLessThan(bars.x);
      expect(main.width, screen).toBeGreaterThan(850);
      await expect(page.locator('#statusbars')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('#navwrap')).toBeInViewport({ ratio: 1 });
      await page.evaluate(() => window.scrollTo(0, 0));
    }
  });
}

test('the wide menu opens the tabs of Status and Journal', async ({ game, page }) => {
  await page.setViewportSize({ width: 1505, height: 692 });
  await game.hero({ level: 30 });
  const menu = page.locator('#navlist');
  for (const [entry, tab] of [['Classes', 'Classes'], ['Completed Quests', 'Completed'], ['Story', 'Story'], ['Active Quests', 'Active (0/3)'], ['Stats & Skills', 'Stats & Skills']]) {
    await menu.getByText(entry, { exact: true }).click();
    await expect(game.main.locator('.infobox-tab.active')).toHaveText(tab);
    await expect(menu.locator('.nav-here')).toHaveText(entry);
  }
  // Pressing a tab on the screen itself moves the mark in the menu too.
  await game.main.locator('.infobox-tab', { hasText: 'Classes' }).click();
  await expect(menu.locator('.nav-here')).toHaveText('Classes');
});

test('a drawn battle still fills a wide window', async ({ game, page }) => {
  await page.setViewportSize({ width: 1920, height: 950 });
  await game.hero({ level: 100, stats: 5000 });
  await game.travel('Plains of Averast');
  await expect(async () => {
    await game.button('Hunt').click();
    await expect(game.main.locator('.bscene')).toBeVisible({ timeout: 500 });
  }).toPass();
  const scene = await box(page, '.bscene');
  expect([scene.x, scene.y, scene.width, scene.height]).toEqual([0, 0, 1920, 950]);
  await expect(page.locator('#statusbars')).toBeHidden();
  await game.attackToTheEnd();
  await game.leaveBattle();
  await expect(page.locator('#statusbars')).toBeVisible();
});

test('a narrower window keeps the bars on top and the short menu', async ({ game, page }) => {
  await page.setViewportSize({ width: 1399, height: 768 });
  await game.hero();
  await expect(page.locator('#navlist').getByText('Classes', { exact: true })).toBeHidden();
  const [bars, main] = [await box(page, '#statusbars'), await box(page, '#maincol')];
  expect(bars.y + bars.height).toBeLessThanOrEqual(main.y);
  await expect(page.locator('#statusbars .charinfo-row')).toHaveText(/ — No calling — Level 1 — Kills: 0$/);
});
