// Charms (docs/SPEC-CHARMS.md): the Inventory's second tab, wearing one, and Open Notebook in a fight.
const { test, expect } = require('./game.js');

async function openCharms(game) {
  await game.go('Inventory');
  await game.main.locator('.infobox-tab', { hasText: 'Charms' }).click();
}
const card = (game, name) => game.main.locator('.charm-card', { hasText: name });

test('locked and earned Charms, wearing and taking off', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 20, more: { honor: 100 } });
  await expect(game.toast).toContainText('New Charm: Gambler\'s Die.');
  await openCharms(game);
  await expect(game.main.locator('.charm-card')).toHaveCount(15);
  await expect(game.main).toContainText('1 of 15 Charms.');
  await expect(game.main.locator('.charm-card').first()).toContainText('Gambler\'s Die');
  await expect(card(game, 'Rabbit\'s Foot')).toContainText('0 of 10');
  await expect(card(game, 'Rabbit\'s Foot')).not.toContainText('escape attempt');
  await expect(card(game, 'Rabbit\'s Foot').getByRole('button')).toHaveCount(0);
  await game.checkScreen('locked and earned Charms');
  await game.button('Wear', card(game, 'Gambler\'s Die')).click();
  await expect(card(game, 'Gambler\'s Die')).toContainText('(worn)');
  await game.checkScreen('a worn Charm');
  await game.reload();
  expect((await game.stats()).charms.worn).toBe('charm_gamblers_die');
  await openCharms(game);
  await game.button('Take Off', card(game, 'Gambler\'s Die')).click();
  await expect(card(game, 'Gambler\'s Die')).not.toContainText('(worn)');
  await game.main.locator('.infobox-tab', { hasText: 'Items' }).click();
  await expect(game.main.locator('.equip-row').last()).toContainText('Charm');
  await game.button('Choose', game.main.locator('.equip-row').last()).click();
  await expect(game.main.locator('.charm-card')).toHaveCount(15);
});

test('Open Notebook shows the next move in a fight', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 3, at: 'plains_of_averast', more: { charms: { owned: { charm_open_notebook: true }, worn: 'charm_open_notebook' } } });
  await game.page.evaluate(() => {
    window.Game.Battle.start('plains_field_rat');
    window.Game.Screens.navigate('battle');
  });
  await expect(game.page.locator('.next-move')).toHaveText(/^Next: \S/);
  await expect(game.page.locator('.next-move')).toBeVisible();
  await game.checkScreen('a fight with Open Notebook');
  await game.button('Attack').click();
  await game.checkScreen('after a round');
});
