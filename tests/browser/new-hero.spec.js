// A new player: making a hero, the first quest, the tutorial.
const { test, expect } = require('./game.js');

async function create(game, race, points, name, gender) {
  await game.main.locator('.race-choice').filter({ has: game.page.getByRole('heading', { name: race, exact: true }) }).click();
  await game.button('Next').click();
  for (const [skill, n] of points) {
    const row = game.main.locator('.skillpoint-row').filter({ has: game.page.locator('.sp-name', { hasText: new RegExp('^' + skill + '$') }) });
    for (let i = 0; i < n; i++) await game.button('+', row).click();
  }
  await expect(game.main).toContainText('All points spent.');
  await game.button('Next').click();
  await game.main.getByRole('textbox').fill(name);
  await game.main.getByRole('combobox').selectOption(gender);
  await game.button('Create').click();
}

test('a Human is made, keeps after a reload, and starts in Eldor', { tag: ['@phone', '@live'] }, async ({ game }) => {
  await game.open();
  await expect(game.button('Next')).toBeDisabled();
  await create(game, 'Human', [['Swords', 3], ['Heavy Armor', 2]], 'Anna!7', 'Female');
  await expect(game.main).toContainText('Anna7 the Human (Female)');
  await game.checkScreen('Status');
  await game.reload();
  await expect(game.main).toContainText('Anna7 the Human (Female)');
  await game.page.getByRole('button', { name: 'No thanks' }).click();
  await game.go('Town');
  await expect(game.main).toContainText('Royal City of Eldor');
});

test('an Arkan mage starts in Saratus with a spell', async ({ game }) => {
  await game.open();
  await create(game, 'Arkan', [['Evocation', 3], ['Rods', 2]], 'Mage', 'Male');
  await expect(game.main).toContainText('Mage the Arkan (Male)');
  await game.go('Techs');
  await expect(game.main).toContainText('Firebolt I');
  await game.go('Town');
  await expect(game.main).toContainText('Saratus');
});

// Presses what each tip points at, and otherwise plays on, until the tutorial says it is over.
test('the tutorial leads a new hero to the end', { tag: ['@phone'] }, async ({ game }) => {
  test.setTimeout(180000);
  // The tips end at level 5, so the hero starts just below it.
  await game.hero({ tutorial: true, level: 4 });
  await game.page.getByRole('button', { name: 'Show me the basics' }).click();
  await expect(game.page.locator('#tutorial-tip')).toBeVisible();
  const button = game.page.locator('#tutorialbtn');
  const seen = [];
  for (let step = 0; step < 400 && await button.textContent() === 'Stop Tutorial'; step++) {
    await game.arrive();
    // The card follows the screen a moment later.
    await game.page.evaluate(() => new Promise(done => setTimeout(done, 5)));
    const tip = await game.page.evaluate(() => {
      const card = document.querySelector('#tutorial-tip .tip-title');
      return card && { title: card.textContent, points: !!document.querySelector('.tip-target') };
    });
    if (tip && seen.indexOf(tip.title) === -1) seen.push(tip.title);
    if (await game.window.isVisible()) await game.button('Continue', game.window).click();
    else if (tip && tip.title === 'Quest done.' && (await game.stats()).currentLocation !== 'eldor') await game.travel('Royal City of Eldor');
    else if (tip && tip.points) await game.page.locator('.tip-target').click();
    else if (await game.main.locator('.bscene-outcome').isVisible()) await game.leaveBattle();
    else if (await game.main.locator('.bscene').isVisible()) {
      await (await game.button('Attack').isEnabled() ? game.button('Attack') : game.button(/^Escape/)).click();
    } else if ((await game.stats()).currentLocation === 'eldor') {
      await game.travel('Plains of Averast');
    } else {
      const hero = await game.stats();
      if (await game.page.locator('#huntwaiting button').count()) { await game.page.locator('#huntwaiting button').first().click(); continue; }
      if (hero.energy < hero.energyMax / 2 || hero.hitPoints < hero.hitPointsMax / 2) { await game.go('Explore'); await game.button('Camp').click(); }
      else await game.hunt();
    }
  }
  await expect(button).toHaveText('Start Tutorial');
  for (const title of ['Monsters live outside town.', 'Find a monster.', 'Watch your Energy.', 'Block a heavy blow.', 'Time to rest.']) {
    expect(seen, 'tips shown').toContain(title);
  }
});
