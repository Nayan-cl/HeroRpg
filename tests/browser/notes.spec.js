// Hunter's Notes (docs/SPEC-HUNTERS-NOTES.md): the chapters, a chapter, a monster's page, and what a fight adds.
const { test, expect } = require('./game.js');

const place = 'plains_of_averast';

async function openNotes(game) {
  await game.go('Journal');
  await game.main.locator('.infobox-tab', { hasText: 'Notes' }).click();
}
const rat = game => game.main.locator('.notes-cell', { hasText: 'Field Rat' });

test('chapters, a chapter and a page', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 3, at: place, more: { notes: { monsters: { plains_field_rat: { wins: 1, champions: 0, found: [] } }, paid: {} } } });
  await openNotes(game);
  await expect(game.main).toContainText('more chapters open as you travel.');
  await game.checkScreen('chapters');
  await game.main.locator('.notes-chapter', { hasText: 'Plains of Averast' }).click();
  await expect(game.main.locator('.notes-cell')).toHaveCount(6);
  await expect(game.main.locator('.notes-cell', { hasText: 'Not met yet' })).toHaveCount(5);
  await game.checkScreen('a chapter');
  await rat(game).press('Enter');
  await expect(game.main).toContainText('How it fights');
  await expect(game.main).toContainText('Wins: 1');
  await game.checkScreen('a page');
  await game.main.locator('.notes-back-button').click();
  await game.main.locator('.notes-cell', { hasText: 'Not met yet' }).first().click();
  await expect(game.main.locator('.notes-unmet')).toBeVisible();
  await game.checkScreen('an unmet page');
});

test('a mastered page, and the rank on the Status screen', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 100, at: place });
  await game.page.evaluate(() => {
    const G = window.Game;
    G.Notes.allPages().slice(0, 10).forEach(id => {
      const e = G.Notes.meet(G.state.character, id);
      e.wins = 30;
      e.champions = 3;
    });
    G.Screens.navigate('status');
  });
  await expect(game.main).toContainText('Hunter rank');
  await openNotes(game);
  await expect(game.main).toContainText('Rank: Tracker.');
  await game.checkScreen('all chapters');
  await game.main.locator('.notes-chapter', { hasText: 'Plains of Averast' }).click();
  await game.checkScreen('a mastered chapter');
  await rat(game).click();
  await expect(game.main.locator('.notes-stamp')).toBeVisible();
  await expect(game.main).toContainText('Your own note');
  await game.checkScreen('a mastered page');
});

test('a won fight is noted and the page grows', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 3, stats: 5000, at: place });
  await game.page.evaluate(() => {
    window.Game.Battle.start('plains_field_rat');
    window.Game.Screens.navigate('battle');
  });
  expect(await game.attackToTheEnd(8)).toBe('Victory!');
  await expect(game.page.locator('.notes-news')).toContainText('Field Rat: how it fights.');
  await game.checkScreen('victory with news');
  await game.leaveBattle();
  await openNotes(game);
  await game.main.locator('.notes-chapter', { hasText: 'Plains of Averast' }).click();
  await rat(game).click();
  await expect(game.main).toContainText('Wins: 1');
  await expect(game.main).not.toContainText('You have not seen enough of it yet.');
});
