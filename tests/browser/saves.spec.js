// Saving, loading, moving a hero to another device, and saves from every older version.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('./game.js');

const KEY = 'herorpg_save';
// Written by the game of that time: one file for every save version since 8, the first in this repository
// (older ones never left the maker's computer). A new save version adds a file, see docs/SPEC-BROWSER-TESTS.md.
const OLD = fs.readdirSync(path.join(__dirname, 'saves')).sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10));

const panel = game => game.page.locator('#savepanel');

async function exportText(game) {
  await game.button('Export Save', panel(game)).click();
  const text = await game.window.getByRole('textbox').inputValue();
  await game.closeWindow();
  return text;
}
async function importText(game, text) {
  await game.button('Import Save', panel(game)).click();
  await game.window.getByRole('textbox').fill(text);
  await game.button('Import', game.window).click();
}
async function startWith(game, text) {
  await game.open();
  await game.page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, text]);
  await game.reload();
}

test('a hero moves to another device with Export and Import', { tag: ['@phone', '@live'] }, async ({ game }) => {
  await game.hero({ name: 'Mover', level: 42, gold: 1234, items: ['potion_healing'], at: 'jumak_village' });
  await game.reload();
  const before = await game.stats();
  const text = await exportText(game);
  await game.page.evaluate(() => localStorage.clear());
  await game.reload();
  await expect(game.main).toContainText('Choose your race.');
  await importText(game, text);
  await expect(game.main).toContainText('Mover the Human (Male)');
  expect(await game.stats()).toEqual(before);
  await game.reload();
  expect(await game.stats()).toEqual(before);
});

test('a wrong Import text is refused and the hero stays', async ({ game }) => {
  await game.hero({ name: 'Stayer' });
  game.allow(/import decode failed/); // the game writes the reason to the console
  await importText(game, 'this is not a save');
  await expect(game.window).toContainText('Import failed');
  await game.closeWindow();
  // A good text, but the player says no to replacing the hero.
  const text = await exportText(game);
  await game.hero({ name: 'Other' });
  game.answerNext(false);
  await importText(game, text);
  await game.closeWindow();
  expect((await game.stats()).name).toBe('Other');
});

test('New Game asks first and then starts over', async ({ game }) => {
  await game.hero({ name: 'Leaver' });
  game.answerNext(false);
  await game.button('New Game', panel(game)).click();
  await expect(game.main).toContainText('Leaver');
  await game.button('New Game', panel(game)).click();
  await expect(game.main).toContainText('Choose your race.');
  expect(game.dialogs).toHaveLength(2);
});

test('New Game during a battle ends the battle', async ({ game }) => {
  await game.hero({ level: 50, at: 'plains_of_averast' });
  await game.page.evaluate(() => {
    window.Game.Battle.start('plains_field_rat');
    window.Game.Screens.navigate('battle');
  });
  await expect(game.main).toContainText('Field Rat');
  // The scene lies over the Game panel here; the keyboard still reaches it.
  await game.button('New Game', panel(game)).press('Enter');
  await expect(game.main).toContainText('Choose your race.');
  await expect(game.main).not.toContainText('Field Rat');
});

for (const file of OLD) {
  test('a save of version ' + file.slice(1, -5) + ' opens and plays on', async ({ game }) => {
    const text = fs.readFileSync(path.join(__dirname, 'saves', file), 'utf8').trim();
    const old = JSON.parse(text).state.character;
    await startWith(game, text);
    await expect(game.main).toContainText(old.name + ' the ' + old.race);
    const now = await game.stats();
    for (const key of ['level', 'xp', 'gold', 'animaShards', 'monsterKills', 'inventory', 'equipment', 'vault', 'currentLocation', 'strength']) {
      expect(now[key], key).toEqual(old[key]);
    }
    expect(Object.keys(now.classes).sort(), 'classes').toEqual(Object.keys(old.classes).sort());
    expect(now.techs, 'techniques').toEqual(expect.arrayContaining(old.techs));
    for (const screen of ['Inventory', 'Techs', 'Eidolons', 'Journal', 'Town', 'Explore']) {
      await game.go(screen);
      await game.checkScreen(screen);
    }
    await game.go('Journal');
    await expect(game.main).toContainText('Active (1/');
    await game.go('Explore');
    await game.page.evaluate(() => window.testSeed(3));
    await game.button('Hunt').click();
    await game.attackToTheEnd();
    await game.leaveBattle();
    await game.reload();
    expect((await game.stats()).monsterKills, 'kills after a fight and a reload').toBe(old.monsterKills + 1);
    const version = await game.page.evaluate(key => JSON.parse(localStorage.getItem(key)).version, KEY);
    expect(version, 'saved again in the newest version').toBeGreaterThanOrEqual(parseInt(file.slice(1), 10));
  });
}

test('the newest save version has an example in tests/browser/saves', async ({ game }) => {
  await game.hero();
  const version = await game.page.evaluate(key => JSON.parse(localStorage.getItem(key)).version, KEY);
  expect(OLD).toContain('v' + version + '.json');
});

test('a damaged save is kept, not thrown away', async ({ game }) => {
  game.allow(/HeroRPG/); // the game writes the reason to the console
  await startWith(game, '{"version":17,"state":{"char');
  await expect(game.main).toContainText('Your saved character could not be opened');
  await game.button('Start a New Character').click();
  await expect(game.main).toContainText('Choose your race.');
  await game.button('Kept Saves', panel(game)).click();
  await expect(game.window).toContainText('Unreadable save');
  await game.button('Copy Text', game.window).click();
  await expect(game.window.getByRole('textbox')).not.toHaveValue('');
});

test('a save from a newer version is not overwritten', async ({ game }) => {
  game.allow(/HeroRPG/);
  const text = JSON.stringify({ version: 9999, state: { character: { name: 'Future' } } });
  await startWith(game, text);
  await expect(game.main).toContainText('made by a newer version');
  expect(await game.page.evaluate(key => localStorage.getItem(key), KEY)).toBe(text);
});
