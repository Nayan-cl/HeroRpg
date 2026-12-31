// Hunting trips (docs/SPEC-HUNTING-TRIPS.md): the clock, the choices, the Lair and the calls from elsewhere.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const place = 'kuraan_border_woods';
const lair = Data.areas.find(a => a.lair);
const panel = game => game.main.locator('.trip-panel');
const areaName = id => Data.areas.find(a => a.id === id).name;
const waiting = game => game.main.locator('#huntwaiting');
const turns = async game => +(await panel(game).locator('.trip-counters b').first().innerText());

// Lets something wait for an answer, as a turn would.
function wait(game, w) {
  return game.page.evaluate(w => {
    const t = window.Game.Trip.get();
    t.phase = 'choice';
    t.waiting = w;
    window.Game.Screens.navigate('explore');
  }, w);
}

test('time passes by itself, in the length of the stance', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 30, stats: 5000, at: place, more: { gold: 0 } });
  await game.go('Explore');
  await game.checkScreen('before the trip');
  await game.button(/^Gather/).click();
  await expect(game.button(/^Gather/)).toHaveAttribute('aria-pressed', 'true');
  await game.button('Set out').click();
  await game.checkScreen('on the trip');
  const start = Date.now();
  await expect.poll(async () => await waiting(game).count() ? 1 : await turns(game), { timeout: 9000 }).toBe(1);
  expect(Date.now() - start, 'Gather takes 5 seconds').toBeGreaterThan(3500);
  if (!(await waiting(game).count())) {
    await game.button('Pause').click();
    const stood = await turns(game);
    await game.page.waitForTimeout(5500);
    expect(await turns(game), 'a pause').toBe(stood);
    await game.button('Go back').click();
    await expect(game.main).toContainText('Back from the hunt');
    await expect(game.button('Set out')).toBeVisible();
  }
});

test('a fight opens by itself and the trip goes on after it', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 30, stats: 5000, at: place, items: ['hunters_bait'] });
  await game.go('Explore');
  await game.button(/^Stalk/).click();
  await game.button('Set out').click();
  await game.button(/^Hunter/).click();
  await expect(game.button(/^Hunter/)).toContainText('3 fights left');
  await expect(game.page.locator('.bscene')).toBeVisible({ timeout: 9000 });
  expect(await game.attackToTheEnd(8)).toBe('Victory!');
  await game.leaveBattle();
  await expect(panel(game)).toContainText('You beat');
});

test('escaping a fight ends the trip', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 30, stats: 5000, at: place, items: ['hunters_bait'] });
  await game.go('Explore');
  await game.button(/^Stalk/).click();
  await game.button('Set out').click();
  await game.button(/^Hunter/).click();
  await expect(game.page.locator('.bscene')).toBeVisible({ timeout: 9000 });
  const escape = game.page.getByRole('button', { name: /^Escape/ });
  await expect(escape).toContainText('ends trip');
  await game.page.evaluate(() => { Game.Battle._rng = () => 0; });
  await escape.click();
  await expect(game.page.locator('.bscene-outcome')).toContainText('Your trip is over');
  await game.leaveBattle();
  await expect(game.page.getByText('You escaped, and your trip is over')).toBeVisible();
  await expect(game.button('Set out')).toBeVisible();
});

test('every choice can be read and answered', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 30, stats: 5000, at: place, gold: 1000 });
  await game.go('Explore');
  await game.button('Set out').click();
  const beast = await game.page.evaluate(() => window.Game.Trip.beastId(window.Game.World.currentArea()));

  await wait(game, { kind: 'track', title: 'Fresh tracks', monsterId: beast, above: 2 });
  await game.checkScreen('tracks');
  await expect(waiting(game)).toContainText('2 levels above you');
  await game.button('Follow the tracks').click();
  await expect(panel(game)).toContainText('Following tracks');
  game.answerNext(false);
  await game.button('Go back').click();
  await expect(panel(game)).toBeVisible();
  expect(game.dialogs[0]).toContain('you lose them');

  await wait(game, { kind: 'thief', title: 'Someone is following you', stolen: 0, toll: 50, loss: 150 });
  await game.checkScreen('thief');
  await game.button('Drop 50 gold and get away').click();
  await expect.poll(async () => { const c = await game.stats(); return c.gold + 100 * c.platinum; }).toBe(950);
  await wait(game, { kind: 'thief', title: 'The thief again', stolen: 150 });
  await game.button('Confront the thief').click();
  await expect(game.page.locator('.bscene-plate')).toContainText('Road Thief');
  await game.checkScreen('fight with the thief');
  expect(await game.attackToTheEnd(8)).toBe('Victory!');
  await game.leaveBattle();
});

test('a Lair: the way there, a rest and the boss', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 100, stats: 5000, at: lair.id });
  await game.go('Explore');
  await expect(game.main).toContainText('0 of 3 clues');
  await game.button('Set out').click();
  await wait(game, { kind: 'found', title: 'You have found the way to a Lair', monsterId: lair.lair.monsterId, lair: lair.lair.name });
  await game.checkScreen('Lair found');
  await game.page.evaluate(id => { window.Game.Trip.knowLair(window.Game.state.character, id); }, lair.id);
  await game.button('Go there now').click();
  await expect(panel(game)).toContainText('5 turns to go');
  await wait(game, { kind: 'lair', title: lair.lair.name, monsterId: lair.lair.monsterId, rested: false });
  await game.checkScreen('Lair entrance');
  await game.page.evaluate(() => { window.Game.state.character.hitPoints = 1; });
  await game.button('Rest: restore all HP and Energy').click();
  await expect(game.button('Rest: restore all HP and Energy')).toHaveCount(0);
  const c = await game.stats();
  expect(c.hitPoints).toBe(c.hitPointsMax);
  await game.button('Fight the boss').click();
  await expect(game.page.locator('.bscene')).toBeVisible();
});

test('the game calls on another screen and in a hidden tab', { tag: '@phone' }, async ({ game, page, context }) => {
  await context.grantPermissions(['notifications']);
  await page.addInitScript(() => {
    window.sent = [];
    window.Notification = class { constructor(title) { window.sent.push(title); } close() {} };
    window.Notification.permission = 'granted';
    window.Notification.requestPermission = () => Promise.resolve('granted');
  });
  await game.hero({ level: 30, stats: 5000, at: place });
  await game.go('Explore');
  await game.button('Set out').click();
  await game.button('Notifications: off').click();
  await expect(game.button('Notifications: on')).toBeVisible();
  await game.go('Inventory');
  await page.evaluate(() => {
    const T = window.Game.Trip;
    T.get().sinceEvent = 0;
    T.get().bait = 3;
    T.get().progress = 0.9;
  });
  const call = page.locator('#tripcall');
  await expect(call).toContainText('Fight! ');
  await game.checkScreen('call on the Inventory');
  await expect(page.locator('.bscene')).toHaveCount(0);

  const hide = on => page.evaluate(on => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => on });
    document.dispatchEvent(new Event('visibilitychange'));
  }, on);
  const title = await page.title();
  await hide(true);
  await expect(page).toHaveTitle(/^Fight! /);
  await hide(false);
  await expect(page).toHaveTitle(title);
  await call.getByRole('button', { name: 'Go there' }).click();
  await expect(page.locator('.bscene')).toBeVisible();
  await game.attackToTheEnd(8);
  await game.leaveBattle();

  // Hidden from the start: the notification goes out once.
  await hide(true);
  await wait(game, { kind: 'track', title: 'Fresh tracks', monsterId: 'kuraan_bramble_stalker', above: 0 });
  await expect.poll(() => page.evaluate(() => window.sent)).toEqual(['Fresh tracks']);
  await hide(false);
  await expect(page).toHaveTitle(title);
});

test('a road quest met with a full Journal says so, and opens once there is room', { tag: '@phone' }, async ({ game }) => {
  const event = Data.roadEvents.find(e => e.id === 'torn_letter');
  const running = Data.quests.filter(q => !q.road && !q.requiresRace).slice(0, 4);
  await game.hero({ level: 10, at: event.areaId, quests: Object.fromEntries(running.map(q => [q.id, 'active'])) });
  await game.go('Explore');
  await game.button('Set out').click();
  await wait(game, { kind: 'road', eventId: event.id, title: event.title });
  await expect(game.main).toContainText('Your journal is full (4/4 active).');
  for (const choice of event.choices) await expect(game.button(choice.label)).toBeDisabled();
  await game.checkScreen('road event with a full Journal');
  await game.go('Journal');
  await game.button('Cancel').first().click();
  await game.go('Explore');
  await expect(game.main).not.toContainText('Your journal is full');
  await game.button(event.choices[0].label).click();
  await expect(panel(game)).toContainText('Quest accepted: ');
});

test('a quest that begins on the road goes into the Journal', { tag: '@phone' }, async ({ game }) => {
  const event = Data.roadEvents.find(e => e.id === 'torn_letter');
  const q = Data.quests.find(x => x.id === event.choices[0].questId);
  await game.hero({ level: event.levelMin, stats: 5000, at: event.areaId });
  await game.go('Explore');
  await game.button('Set out').click();
  await wait(game, { kind: 'road', eventId: event.id, title: event.title });
  await expect(waiting(game)).toContainText(event.text);
  await game.checkScreen('road event');
  await game.button(event.choices[0].label).click();
  await expect(waiting(game)).toContainText('Quest accepted: ' + q.name + '.');
  await expect(waiting(game)).toContainText(q.intro);
  await game.checkScreen('the story of the quest');
  await game.button('Walk on').click();
  await game.go('Journal');
  await expect(game.main).toContainText(q.name);
  await expect(game.main).toContainText(q.giver.npc);
  await game.button('Read the story').click();
  await expect(game.window).toContainText(q.intro);
  await game.closeWindow();
});

test('a sign of a legend stays until it is read', { tag: '@phone' }, async ({ game }) => {
  const legend = Data.legends[0];
  await game.hero({ level: 30, stats: 5000, at: legend.areaId });
  await game.go('Explore');
  await game.button('Set out').click();
  await game.page.evaluate(() => { const t = window.Game.Trip.get(); t.merchantMet = t.placeMet = true; t.turns = 8; });
  await turn(game);
  await game.page.evaluate(() => window.Game.Trip.setPaused(false));
  await game.go('Inventory');
  const call = game.page.locator('#tripcall');
  await expect(call).toContainText('A sign of a legend');
  await game.checkScreen('call for a sign');
  await call.getByRole('button', { name: 'Go there' }).click();
  await expect(waiting(game)).toContainText(legend.signs[0]);
  await expect(waiting(game)).toContainText('Sign 1 of 3');
  await game.checkScreen('a sign of a legend');
  await game.button('Walk on').click();
  await expect(waiting(game)).toHaveCount(0);
  await game.go('Journal');
  await game.main.locator('.infobox-tab', { hasText: 'Notes' }).click();
  await game.main.locator('.notes-chapter', { hasText: areaName(legend.areaId) }).click();
  await game.button('Read it').click();
  await expect(game.window).toContainText(legend.signs[0]);
  await game.closeWindow();
});

test('Marked Bait brings fights with the chosen monster', { tag: '@phone' }, async ({ game }) => {
  const monster = Data.monsters.find(m => m.id === Data.areas.find(a => a.id === place).monsters[0]);
  await game.hero({ level: 30, stats: 5000, at: place, items: ['marked_bait', 'hunters_bait', 'herb_pouch'] });
  await game.go('Explore');
  await game.button('Set out').click();
  await game.button(/^Marked Bait/).click();
  await game.checkScreen('picking for Marked Bait');
  await game.button(monster.name).click();
  await expect(game.button(/^Marked Bait/)).toContainText(monster.name + ', 3 fights left');
  await game.checkScreen('Marked Bait laid out');
  await expect(game.page.locator('.bscene')).toBeVisible({ timeout: 9000 });
  await expect(game.page.locator('.bscene-plate').filter({ hasText: monster.name })).toBeVisible();
});

// Lets one turn of the trip pass at once. The trip stands still before and after, so nothing else happens.
function turn(game) {
  return game.page.evaluate(() => {
    const T = window.Game.Trip;
    const t = T.get();
    T.setPaused(false);
    t.sinceEvent = t.progress = 0;
    T.advance(T.turnMs(t));
    T.setPaused(true);
    window.Game.Screens.navigate('explore');
  });
}

test('the merchant sells and buys', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 30, stats: 5000, at: place, gold: 200, items: ['herb_ember_thistle'] });
  await game.go('Explore');
  await game.button('Set out').click();
  await game.page.evaluate(() => { window.Game.Trip.get().finds = { herb_ember_thistle: 1 }; });
  await wait(game, { kind: 'merchant', title: 'A travelling merchant', friend: false, note: '',
    wares: [{ itemId: 'marked_bait', price: 90 }, { itemId: 'herb_pouch', price: 550 }, { itemId: 'travellers_brew', price: 120 }] });
  await game.checkScreen('the merchant');
  await expect(game.button(/^Herb Pouch/)).toBeDisabled();
  await expect(game.button(/^Herb Pouch/)).toContainText('You cannot afford it.');
  await game.button(/^Marked Bait/).click();
  await expect(waiting(game)).toContainText('You buy Marked Bait for 90 gold.');
  await expect(waiting(game)).toContainText('You have 110 gold');
  await game.button(/^Sell Ember Thistle/).click();
  await expect(waiting(game)).toContainText('You sold Ember Thistle');
  await expect(game.button(/^Sell Ember Thistle/)).toHaveCount(0);
  await game.button('Say goodbye').click();
  await expect(waiting(game)).toHaveCount(0);
  const c = await game.stats();
  expect(c.inventory).toContain('marked_bait');
  expect(c.inventory).not.toContain('herb_ember_thistle');
  expect(c.gold + 100 * c.platinum).toBeGreaterThan(110);
});

test('after a thief to the hideout', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 30, stats: 5000, at: place, gold: 1000 });
  await game.go('Explore');
  await game.button('Set out').click();
  await game.page.evaluate(() => { const t = window.Game.Trip.get(); t.thief = { stolen: 150 }; t.merchantMet = true; window.Game.Trip.setPaused(true); });
  await wait(game, { kind: 'robbed', title: 'The thief runs', stolen: 150 });
  await game.checkScreen('the thief runs');
  await game.button('Follow the trail').click();
  await expect(panel(game)).toContainText('After the thief with your 150 gold');
  await game.page.evaluate(() => { window.Game.Trip.get().hideout.step = 1; });
  const before = await game.stats();
  for (const foe of ['Road Thief', 'Thief Leader']) {
    await turn(game);
    await expect(waiting(game)).toContainText(foe);
    await game.checkScreen(foe + ' in the hideout');
    await game.button('Fight').click();
    await expect(game.page.locator('.bscene-plate').filter({ hasText: foe })).toBeVisible();
    await game.checkScreen('fight with the ' + foe);
    expect(await game.attackToTheEnd(12)).toBe('Victory!');
    await game.leaveBattle();
    if (foe === 'Road Thief') await turn(game);
  }
  await expect(panel(game)).toContainText('chest in the hideout');
  const after = await game.stats();
  expect(after.gold + 100 * after.platinum).toBeGreaterThan(before.gold + 100 * before.platinum + 150);
});

test('a fight can be slipped past', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 30, stats: 5000, at: place });
  await game.page.evaluate(() => { window.Game.state.character.skills.Thievery.level = 20; });
  await game.go('Explore');
  await game.button('Set out').click();
  await game.page.evaluate(() => { const t = window.Game.Trip.get(); t.merchantMet = true; t.bait = 1; });
  await turn(game);
  await game.checkScreen('slip past');
  await game.button('Slip past').click();
  await expect(panel(game)).toContainText('You slip past');
  await game.page.waitForTimeout(3000);
  await expect(game.page.locator('.bscene')).toHaveCount(0);
});

test('a place is found and kept in the Journal', { tag: '@phone' }, async ({ game }) => {
  const plains = 'plains_of_averast';
  await game.hero({ level: 1, at: plains });
  await game.go('Explore');
  await game.button('Set out').click();
  await game.page.evaluate(() => { window.Game.Trip.get().turns = 11; });
  await turn(game);
  const name = (await waiting(game).locator('b').first().innerText()).trim();
  const found = Data.places[plains].find(p => p.name === name);
  expect(found, 'a place of the plains').toBeTruthy();
  await expect(waiting(game)).toContainText(found.text);
  await expect(waiting(game)).toContainText('gold.');
  await game.checkScreen('a place');
  await game.button('Walk on').click();
  await game.go('Journal');
  await game.main.locator('.infobox-tab', { hasText: 'Notes' }).click();
  await expect(game.main).toContainText('Places found: 1 of 66. Trophies: 0 of 10.');
  await game.checkScreen('chapters with a place');
  await game.main.locator('.notes-chapter', { hasText: areaName(plains) }).click();
  await game.checkScreen('a chapter with a place');
  await game.button(name).click();
  await expect(game.window).toContainText(found.text);
  await game.closeWindow();
});

test('a legend is hunted to its trophy', { tag: '@phone' }, async ({ game }) => {
  const legend = Data.legends[0];
  const name = Data.monsters.find(m => m.id === legend.monsterId).name;
  await game.hero({ level: 30, stats: 5000, at: legend.areaId });
  await game.page.evaluate(id => { window.Game.state.character.wilds.signs[id] = 3; }, legend.areaId);
  await game.go('Explore');
  await game.button('Set out').click();
  await game.page.evaluate(() => { const t = window.Game.Trip.get(); t.merchantMet = t.placeMet = true; t.turns = 7; });
  await turn(game);
  await expect(waiting(game)).toContainText(name + ' has passed here');
  await game.checkScreen('tracks of a legend');
  await game.button('Follow the tracks').click();
  await expect(panel(game)).toContainText('Following ' + name);
  await game.page.evaluate(() => { window.Game.Trip.get().track.signs = 3; });
  await turn(game);
  await expect(waiting(game)).toContainText(name);
  await game.checkScreen('the legend');
  await game.button('Fight').click();
  await expect(game.page.locator('.bscene-plate').filter({ hasText: name })).toBeVisible();
  await game.checkScreen('fight with the legend');
  expect(await game.attackToTheEnd(8)).toBe('Victory!');
  await expect(game.log).toContainText('Trophy: ' + legend.trophy);
  await game.leaveBattle();
  await expect(panel(game)).toContainText('+');
  await game.go('Journal');
  await game.main.locator('.infobox-tab', { hasText: 'Notes' }).click();
  await expect(game.main).toContainText('Trophies: 1 of 10.');
  await game.main.locator('.notes-chapter', { hasText: areaName(legend.areaId) }).click();
  await expect(game.main).toContainText(legend.trophyText);
  await game.checkScreen('a trophy in the Notes');
});
