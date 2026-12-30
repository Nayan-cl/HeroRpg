// Eidolons (docs/SPEC-EIDOLONS.md): the screen, the Spirit Shrine, walking along, hunting gifts, rivals, finding one.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const all = Data.eidolons;
const area = id => Data.areas.find(a => a.id === id);
const monster = id => Data.monsters.find(m => m.id === id);
const SHRINE = Data.areas.find(a => (a.facilities || []).some(f => f.type === 'shrine'));
const scout = all.find(e => e.gift.effect === 'huntChoice');
const herald = all.find(e => e.second.effect === 'championSeen');

const card = (game, name) => game.main.locator('.eido-card').filter({ has: game.page.locator('b', { hasText: name }) });
const shrineRow = (game, name) => game.main.locator('.eido-shrine-row')
  .filter({ has: game.page.locator('b', { hasText: name }) });

// Gives the hero these Eidolons: { rank, bound, memories: true }.
async function own(game, ids, how) {
  await game.page.evaluate(([list, o]) => {
    const G = window.Game;
    const c = G.state.character;
    list.forEach(id => {
      const def = G.Data.eidolons.find(e => e.id === id);
      c.eidolons.owned[id] = { rank: o.rank || 1, name: '', deed: 0, seen: [], memories: o.memories ? def.memories.map(m => m.area) : [] };
    });
    if (o.bound) {
      c.eidolons.bound = list.slice();
      c.eidolons.walking = list[0];
    }
    G.persist();
    G.Screens.navigate(G.Screens.getCurrentScreen());
  }, [ids, how || {}]);
}

async function openShrine(game) {
  await game.go('Town');
  await game.action('Spirit Shrine');
  await expect(game.main.locator('.eido-shrine-row').first()).toBeVisible();
}

test('the Eidolons screen shows every one that was found, with its picture', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 100 });
  await own(game, all.map(e => e.id));
  await game.go('Eidolons');
  await expect(game.main.locator('.eido-card')).toHaveCount(all.length);
  for (const def of all) {
    await expect(card(game, def.name).locator('img.eido-figure'), def.name).toBeVisible();
    await expect(card(game, def.name)).toContainText('Rank I Found');
  }
  await expect(game.main.locator('.eido-silhouette')).toHaveCount(0);
  await game.checkScreen('Eidolons');
});

test('one that was not found yet is a silhouette', async ({ game }) => {
  await game.hero({ level: 100 });
  await own(game, all.slice(1).map(e => e.id));
  await game.go('Eidolons');
  const lost = game.main.locator('.eido-lost');
  await expect(lost).toHaveCount(1);
  await expect(lost.locator('img.eido-silhouette')).toBeVisible();
  await expect(lost).toContainText('???');
  await expect(lost).toContainText('Somewhere in ' + area(all[0].home).name);
  await expect(lost).not.toContainText(all[0].name);
  await game.checkScreen('Eidolons');
});

test('binding at a Spirit Shrine stops at the number of slots', { tag: '@phone' }, async ({ game }) => {
  for (const [level, slots] of [[10, 1], [100, 4]]) {
    await game.hero({ level, at: SHRINE.id });
    await own(game, all.map(e => e.id));
    await openShrine(game);
    for (const def of all.slice(0, slots)) {
      await shrineRow(game, def.name).getByRole('button', { name: 'Bind', exact: true }).click();
      await expect(shrineRow(game, def.name).getByRole('button', { name: 'Unbind' })).toBeVisible();
    }
    await expect(game.main).toContainText('Slots used: ' + slots + ' of ' + slots);
    const next = shrineRow(game, all[slots].name);
    await expect(next.getByRole('button', { name: 'Bind', exact: true })).toBeDisabled();
    await expect(next).toContainText('All your slots are in use');
    await shrineRow(game, all[0].name).getByRole('button', { name: 'Unbind' }).click();
    await next.getByRole('button', { name: 'Bind', exact: true }).click();
    await expect(next.getByRole('button', { name: 'Unbind' })).toBeVisible();
    const bound = (await game.stats()).eidolons.bound;
    expect(bound.length, 'level ' + level).toBe(slots);
    expect(bound).not.toContain(all[0].id);
  }
});

test('"Walk with me" puts the Eidolon beside the hero on Explore and in town', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 100, at: SHRINE.id });
  await own(game, [all[0].id, all[1].id], { bound: true });
  await game.go('Eidolons');
  await card(game, all[1].name).getByRole('button', { name: 'Walk with me' }).click();
  await expect(card(game, all[1].name)).toContainText('Walks beside you.');
  // Explore shows the company out in the wild, the Town screen in town.
  for (const [screen, at] of [['Explore', all[0].home], ['Town', SHRINE.id]]) {
    await game.page.evaluate(id => { window.Game.state.character.currentLocation = id; }, at);
    await game.go('Status');
    await game.go(screen);
    await expect(game.main.locator('img.company-eidolon'), screen).toHaveAttribute('src', new RegExp(all[1].id));
    await expect(game.main.locator('img.company-hero'), screen).toBeVisible();
    await game.checkScreen(screen);
  }
});

test('every Eidolon is drawn walking in the wild', async ({ game }) => {
  await game.hero({ level: 100, at: all[0].home });
  for (const def of all) {
    await own(game, [def.id], { bound: true });
    await game.go('Explore');
    await expect(game.main.locator('img.company-eidolon'), def.name).toHaveAttribute('src', new RegExp(def.id));
    await game.checkScreen(def.name);
  }
});

test('an Eidolon can be renamed, also with odd characters', async ({ game }) => {
  const def = all[0];
  const odd = '<b>"Bo" & \'x\'';
  await game.hero({ level: 100, at: SHRINE.id });
  await own(game, [def.id], { bound: true });
  await game.go('Eidolons');
  const box = game.main.getByRole('textbox', { name: 'Name for ' + def.name });
  await box.fill(odd);
  await game.button('Save').click();
  await expect(game.main.locator('.eido-card').first()).toContainText(odd + ' (' + def.name + ')');
  await openShrine(game);
  await expect(game.main.locator('.eido-shrine-row b')).toHaveText(odd);
  await game.reload();
  await game.go('Eidolons');
  await expect(game.main.locator('.eido-card').first()).toContainText(odd);
  await expect(game.main.locator('.eido-card b b')).toHaveCount(0);
  await box.fill('');
  await box.press('Enter');
  await expect(game.main.locator('.eido-card b').first()).toHaveText(def.name);
});

test('Scout Swift lets the hero choose the prey', { tag: '@phone' }, async ({ game }) => {
  const home = area(scout.home);
  await game.hero({ level: 100, stats: 5000, at: home.id });
  for (const [rank, count] of [[1, 2], [3, new Set(home.monsters).size]]) {
    await own(game, [scout.id], { bound: true, rank });
    await game.hunt();
    await expect(game.main).toContainText('Choose your prey:');
    const choices = game.main.locator('.eido-choice');
    await expect(choices).toHaveCount(count);
    const picked = (await choices.last().innerText()).split(',')[0].trim();
    await choices.last().click();
    await expect(game.page.locator('.bscene-plate')).toContainText(picked);
    await game.attackToTheEnd(8);
    await game.leaveBattle();
  }
});

test('a Champion that was seen first can be fought or let pass', async ({ game }) => {
  await game.hero({ level: 100, stats: 5000, at: herald.home });
  await own(game, [herald.id], { bound: true, rank: 3 });
  for (const answer of ['Let it pass', 'Fight']) {
    const offer = game.main.locator('.eido-hunt');
    for (let i = 0; i < 150 && !(await offer.count()); i++) {
      await game.hunt();
      if (await game.page.locator('.bscene').count()) {
        await game.attackToTheEnd(8);
        await game.leaveBattle();
      }
    }
    await expect(offer).toContainText(/Champion .+Lv \d+/);
    await game.button(answer, offer).click();
    if (answer === 'Fight') {
      await expect(game.page.locator('.bscene-plate')).toContainText('[CHAMPION - ');
    } else {
      await expect(offer).toHaveCount(0);
    }
  }
});

test('every old rival can be faced, and beating it wakes the Eidolon', async ({ game }) => {
  await game.hero({ level: 100, stats: 5000 });
  for (const def of all) {
    await game.page.evaluate(at => {
      const c = window.Game.state.character;
      c.currentLocation = at;
      c.animaShards = 0;
    }, def.rival.area);
    await own(game, [def.id], { bound: true, rank: 2, memories: true });
    await game.go('Explore');
    const rival = game.main.locator('.eido-rival');
    await expect(rival, def.name).toContainText('old rival');
    await expect(game.button('Face', rival), def.name + ' without shards').toBeDisabled();
    await expect(rival).toContainText('more Anima Shard');
    await game.page.evaluate(() => { window.Game.state.character.animaShards = 1000; });
    await game.go('Status');
    await game.go('Explore');
    await game.button('Face', rival).click();
    await expect(game.page.locator('.bscene-plate'), def.name).toContainText('Champion ' + monster(def.rival.monsterId).name);
    expect(await game.attackToTheEnd(8), def.name).toBe('Victory!');
    await game.leaveBattle();
    await expect(game.main.locator('.eido-news'), def.name).toContainText('is whole again');
    await game.button('Continue', game.main.locator('.eido-news')).click();
    await expect(game.main.locator('.eido-news')).toHaveCount(0);
    expect((await game.stats()).eidolons.owned[def.id].rank, def.name).toBe(3);
  }
});

test('an Eidolon is found by foraging, winning and camping, and a news card says so', { tag: '@phone' }, async ({ game }) => {
  const def = all.find(e => e.find.kind === 'camp');
  const home = area(def.home);
  const strongest = Math.max(...home.monsters.map(id => monster(id).level));
  await game.hero({ level: Math.max(10, strongest), stats: 5000, at: home.id });
  await game.go('Eidolons');
  await expect(game.main.locator('.eido-lost', { hasText: 'Somewhere in ' + home.name })).toContainText('Find something here (0 of 5)');
  await game.go('Explore');

  const news = game.main.locator('.eido-news');
  // Clicks a command of the Explore screen; a fight that comes of it is won.
  async function press(name) {
    await game.page.evaluate(() => {
      const c = window.Game.state.character;
      c.hitPoints = c.hitPointsMax;
      c.energy = c.energyMax;
    });
    if (name === 'Camp') await game.button(name).click();
    else await game.hunt();
    if (await game.page.locator('.bscene').count()) {
      await game.attackToTheEnd(8);
      await game.leaveBattle();
    }
  }
  for (let i = 0; i < 12; i++) await press('Fight');
  // Five finds: turns in which every fight is walked past.
  await game.page.evaluate(() => {
    const G = window.Game;
    const t = G.Trip.get();
    G.Trip.setPaused(false);
    G.Data.roadEvents.forEach(e => { t.roadPassed[e.id] = true; }); // they would ask again every turn
    for (let found = 0; found < 5;) {
      t.sinceEvent = 0;
      if (G.Trip.advance(G.Trip.turnMs(t))[0].kind === 'find') found++;
      t.phase = 'walk';
      t.waiting = null;
    }
    G.Trip.setPaused(true);
  });
  for (let i = 0; i < def.find.need && !(await news.count()); i++) await press('Camp');
  await expect(news).toContainText(def.name + ' joins you');
  await expect(news).toContainText(def.joined);
  await game.checkScreen('news card');
  await game.button('Continue', news).click();
  await expect(news).toHaveCount(0);
  await game.go('Eidolons');
  await expect(card(game, def.name)).toContainText('Walks beside you.');
});
