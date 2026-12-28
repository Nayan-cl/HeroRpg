// Every quest from the Tavern to the reward, and the Journal.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const REAL_FIGHTS = 3; // kills of one step that are really fought; the rest are only written down
const quest = id => Data.quests.find(q => q.id === id);
const area = id => Data.areas.find(a => a.id === id);
const item = id => Data.items.find(i => i.id === id) || { name: 'missing item ' + id };
const monster = id => Data.monsters.find(m => m.id === id) || { name: 'missing monster ' + id };
const cls = id => Data.classes.find(c => c.id === id) || { name: 'missing class ' + id };
const exact = text => new RegExp('^' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');
const before = q => [].concat(q.requiresQuest || []);
const allBefore = q => before(q).flatMap(id => allBefore(quest(id)).concat(id));

function heroFor(q) {
  return {
    race: q.requiresRace || 'Human',
    level: q.levelMin || 1,
    stats: 5000,
    at: q.giver.areaId,
    classes: q.requiresAdvancedClass ? ['warrior', 'gladiator'] : q.requiresBaseClass ? ['warrior'] : [],
    quests: Object.fromEntries(allBefore(q).map(id => [id, 'completed']))
  };
}

// The block of one quest in the Tavern or the Journal.
const block = (game, q) => game.main.locator('div.mt8')
  .filter({ has: game.page.locator(':scope > div > b', { hasText: exact(q.name) }) });
const tab = (game, name) => game.main.locator('.infobox-tab', { hasText: new RegExp('^' + name) });

async function openTavern(game) {
  await game.action('Tavern');
  await expect(game.main).toContainText('back to all facilities');
}

// Travels like a player, after growing the hero to the level the place asks for.
async function goTo(game, areaId) {
  const place = area(areaId);
  const hero = await game.stats();
  if (hero.currentLocation === areaId) return;
  if (hero.level < place.minLevel) {
    await game.page.evaluate(level => {
      const c = window.Game.state.character;
      c.level = level;
      c.xp = window.BALANCE.XP_TO_LEVEL(level);
    }, place.minLevel);
  }
  await game.go('Explore');
  const card = game.main.locator('.dest-card')
    .filter({ has: game.page.locator('.place-name', { hasText: exact(place.name) }) });
  await game.button('Explore', card).click();
  await expect(game.main.locator('.place-here .place-name')).toHaveText(place.name);
}

// A real battle, fought in the place where the monster lives.
async function fight(game, monsterId) {
  const home = Data.areas.find(a => (a.monsters || []).includes(monsterId) || (a.lair && a.lair.monsterId === monsterId));
  expect(home, 'a place where ' + monster(monsterId).name + ' lives').toBeTruthy();
  await game.page.evaluate(({ id, at }) => {
    window.Game.state.character.currentLocation = at;
    window.Game.Battle.start(id);
    window.Game.Screens.navigate('battle');
  }, { id: monsterId, at: home.id });
  expect(await game.attackToTheEnd(), 'fight against ' + monster(monsterId).name).toContain('Victory');
  await game.leaveBattle();
}

async function doStep(game, step) {
  if (step.kind === 'kill') {
    const real = Math.min(step.count, REAL_FIGHTS);
    for (let n = 0; n < real; n++) await fight(game, step.monsterId);
    await game.page.evaluate(({ id, n }) => {
      for (let i = 0; i < n; i++) window.Game.Quests.recordKill(id);
    }, { id: step.monsterId, n: step.count - real });
  } else if (step.kind === 'collect') {
    await game.page.evaluate(({ id, count }) => {
      const pack = window.Game.state.character.inventory;
      while (pack.filter(i => i === id).length < count) pack.push(id);
      window.Game.persist();
    }, { id: step.itemId, count: step.count });
  } else if (step.kind === 'visit') {
    await goTo(game, step.areaId);
  } else if (step.kind === 'touch') {
    for (const token of step.tokens) {
      await goTo(game, token.areaId);
      const line = game.main.locator('div.mt8').filter({ has: game.page.locator(':scope > b', { hasText: exact(token.label) }) });
      await game.button('Touch', line).click();
      await expect(line, token.label + ' touched').toHaveCount(0);
    }
  } else {
    throw new Error('a kind of quest step this test does not know: ' + step.kind);
  }
}

// What the Journal says about a step, before (done = false) or after it.
function progress(step, done) {
  if (step.kind === 'kill') return [monster(step.monsterId).name + (step.count > 1 ? 's' : '') + ' slain: ' + (done ? step.count : 0) + '/' + step.count];
  if (step.kind === 'collect') return done ? [item(step.itemId).name + ' carried: ' + step.count + '/' + step.count] : [item(step.itemId).name + ' carried: '];
  if (step.kind === 'visit') return ['Visit ' + area(step.areaId).name + ': ' + (done ? 'done' : '')];
  return step.tokens.map(t => (done ? '[x] ' : '[ ] ') + t.label);
}

// The classes a quest offers to the hero of heroFor().
function classChoices(q) {
  const choice = q.rewards.classChoice;
  if (choice === 'advanced') return Data.classes.filter(c => c.tier === 2 && c.baseClass === 'warrior').map(c => c.id);
  if (choice === 'tier3') return Data.classes.filter(c => c.tier === 3 && c.baseClass === 'gladiator').map(c => c.id);
  return choice || [];
}

async function turnIn(game, q) {
  const classes = classChoices(q);
  const items = q.rewards.itemChoice || [];
  const entry = block(game, q);
  if (classes.length) {
    for (const id of classes) await expect(game.button(cls(id).name, entry), q.name + ': choice of class').toBeVisible();
    await game.button(cls(classes[0]).name, entry).click();
  } else if (items.length) {
    for (const id of items) await expect(game.button('Take ' + item(id).name, entry), q.name + ': choice of item').toBeVisible();
    await game.button('Take ' + item(items[0]).name, entry).click();
  } else {
    await game.button('Turn In', entry).click();
  }
  return { classId: classes[0], itemIds: (q.rewards.items || []).concat(items.slice(0, 1)) };
}

const gold = async game => {
  const hero = await game.stats();
  return hero.platinum * 100 + hero.gold;
};

for (const q of Data.quests) {
  test('quest "' + q.name + '" (' + q.id + ') can be done and pays its reward', async ({ game }) => {
    const race = q.requiresRace || 'Human';
    const own = (q.byRace && q.byRace[race]) || {};
    await game.hero(heroFor(q));
    await openTavern(game);
    await expect(block(game, q), q.name + ': the story in the Tavern').toContainText(own.intro || q.intro);
    await game.button('Accept', block(game, q)).click();
    await expect(game.toast).toContainText('Quest accepted: ' + q.name + '.');
    await expect(block(game, q)).toContainText('Already accepted');

    await game.go('Journal');
    for (const step of q.steps) {
      // A visit to the place the hero stands in counts at once.
      if (step.kind === 'visit' && step.areaId === q.giver.areaId) continue;
      for (const line of progress(step, false)) await expect(block(game, q), q.name + ': progress').toContainText(line);
    }
    for (const step of q.steps) await doStep(game, step);
    await goTo(game, q.giver.areaId);
    await game.go('Journal');
    for (const step of q.steps) {
      for (const line of progress(step, true)) await expect(block(game, q), q.name + ': progress').toContainText(line);
    }

    const goldBefore = await gold(game);
    const packBefore = (await game.stats()).inventory;
    const reward = await turnIn(game, q);
    await expect(game.window, q.name + ': reward window').toContainText('Quest complete: ' + q.name + '.');
    await expect(game.window).toContainText(own.completionText || q.completionText);
    const promised = [
      q.rewards.gold && q.rewards.gold + ' gold',
      q.rewards.xp && q.rewards.xp + ' XP',
      q.rewards.trainingPoints && q.rewards.trainingPoints + ' Training Point',
      reward.classId && 'Class: ' + cls(reward.classId).name
    ].filter(Boolean).concat(reward.itemIds.map(id => item(id).name));
    for (const text of promised) await expect(game.window, q.name + ': reward shown').toContainText(text);
    await game.button('Continue', game.window).click();

    expect(await gold(game) - goldBefore, q.name + ': gold paid').toBe(q.rewards.gold || 0);
    const hero = await game.stats();
    const count = (list, id) => list.filter(i => i === id).length;
    for (const id of reward.itemIds) {
      expect(count(hero.inventory, id) - count(packBefore, id), q.name + ': ' + item(id).name + ' received').toBeGreaterThan(0);
    }
    if (reward.classId) expect(Object.keys(hero.classes), q.name + ': class received').toContain(reward.classId);

    await expect(block(game, q), q.name + ' left the Active tab').toHaveCount(0);
    await tab(game, 'Completed').click();
    await expect(block(game, q), q.name + ' in the Completed tab').toContainText(own.completionText || q.completionText);
    await game.checkScreen(q.name);
  });
}

test('a quest can be cancelled after asking', async ({ game }) => {
  const q = Data.quests.find(x => !x.requiresQuest && !x.requiresRace && x.steps[0].kind === 'kill');
  await game.hero(heroFor(q));
  await openTavern(game);
  await game.button('Accept', block(game, q)).click();
  await game.go('Journal');
  game.answerNext(false);
  await game.button('Cancel', block(game, q)).click();
  expect(game.dialogs.at(-1)).toContain('Cancel "' + q.name + '"?');
  await expect(block(game, q)).toBeVisible();
  await game.button('Cancel', block(game, q)).click();
  await expect(game.main).toContainText('No active quests.');
  await openTavern(game);
  await expect(game.button('Accept', block(game, q))).toBeVisible();
});

test('no more than three quests can be active', async ({ game }) => {
  // Two quests of other towns are running; this town has at least two more to offer.
  const open = Data.quests.filter(q => !q.requiresQuest && !q.requiresRace && !q.requiresBaseClass && !q.requiresAdvancedClass);
  const town = open.map(q => q.giver.areaId).find(id => open.filter(q => q.giver.areaId === id).length > 1);
  const [third, fourth] = open.filter(q => q.giver.areaId === town);
  const running = Data.quests.filter(q => q.giver.areaId !== town).slice(0, 2);
  await game.hero({ level: Math.max(third.levelMin, fourth.levelMin), at: town,
    quests: Object.fromEntries(running.map(q => [q.id, 'active'])) });
  await openTavern(game);
  await game.button('Accept', block(game, third)).click();
  await expect(block(game, fourth)).toContainText('Your journal is full (3/3 active).');
  await expect(game.button('Accept'), 'Accept with a full journal').toHaveCount(0);
  await game.go('Journal');
  await expect(tab(game, 'Active')).toHaveText('Active (3/3)');
});

test('the Story tab opens every chapter', async ({ game }) => {
  const needed = Data.story.filter(c => c.requiresQuest).map(c => c.requiresQuest);
  await game.hero({ level: 100 });
  await game.go('Journal');
  await tab(game, 'Story').click();
  await expect(game.button('Read'), 'chapters open from the start').toHaveCount(Data.story.length - needed.length);

  await game.hero({ level: 100, quests: Object.fromEntries(needed.map(id => [id, 'completed'])) });
  await game.go('Journal');
  await expect(game.button('Read')).toHaveCount(Data.story.length);
  for (const chapter of Data.story) {
    const line = game.main.locator('.stat-row').filter({ has: game.page.locator('.stat-name', { hasText: exact(chapter.title) }) });
    await game.button('Read', line).click();
    for (const paragraph of chapter.text.split('\n\n')) await expect(game.main, chapter.title).toContainText(paragraph);
    await game.checkScreen(chapter.title);
    await game.button('Back to chapters').click();
  }
});
