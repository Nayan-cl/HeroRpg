// What a player does on the way through a quest's steps, for the quest and the cursed item tests.
const { expect } = require('./game.js');
const Data = require('./content.js');

const REAL_FIGHTS = 3; // kills of one step that are really fought; the rest are only written down
const area = id => Data.areas.find(a => a.id === id);
const item = id => Data.items.find(i => i.id === id) || { name: 'missing item ' + id };
const monster = id => Data.monsters.find(m => m.id === id) || { name: 'missing monster ' + id };
const exact = text => new RegExp('^' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');

// The block of one quest in the Tavern or the Journal.
const block = (game, q) => game.main.locator('div.mt8')
  .filter({ has: game.page.locator(':scope > div > b', { hasText: exact(q.name) }) });
const tab = (game, name) => game.main.locator('.infobox-tab', { hasText: new RegExp('^' + name) });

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

// rules: 'Quests' or 'Curses', whose kill counter takes the kills that are not fought.
async function doStep(game, step, rules) {
  if (step.kind === 'kill') {
    const real = Math.min(step.count, REAL_FIGHTS);
    for (let n = 0; n < real; n++) await fight(game, step.monsterId);
    await game.page.evaluate(({ id, n, rules }) => {
      for (let i = 0; i < n; i++) window.Game[rules].recordKill(id);
    }, { id: step.monsterId, n: step.count - real, rules: rules || 'Quests' });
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
      await game.go('Explore'); // the hero may have been there already, on another screen
      await game.button('Set out').click();
      // It turns up by itself within 8 turns; here without the waiting and the fights on the way.
      await game.page.evaluate(() => {
        const G = window.Game;
        const t = G.Trip.get();
        for (let i = 0; i < 8 && !(t.waiting && t.waiting.kind === 'touch'); i++) {
          t.sinceEvent = 0;
          t.phase = 'walk';
          t.waiting = null;
          G.Trip.advance(G.Trip.turnMs(t));
        }
        G.Screens.navigate('explore');
      });
      await expect(game.main.locator('#huntwaiting'), token.label).toContainText(token.label);
      await game.button(token.verb || 'Touch it').click();
      await game.button('Walk on').click(); // what happened there stays until it is read
      await expect(game.main.locator('#huntwaiting'), token.label + ' touched').toHaveCount(0);
      await game.button('Go back').click();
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

module.exports = { area, item, monster, exact, block, tab, goTo, fight, doStep, progress };
