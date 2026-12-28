// Weapon oils and weather (docs/SPEC-OILS-WEATHER.md).
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const oils = Data.items.filter(i => i.oil);
const regulars = Data.monsters.filter(m => !m.boss);
const boss = Data.monsters.find(m => m.boss);
const huntingFor = id => Data.areas.find(a => (a.monsters || []).indexOf(id) !== -1);
const weakTo = element => regulars.find(m => (m.resistances || {})[element] < 0);
const skies = Object.keys(Data.elements.areas);
const HOME = Data.areas.find(a => (a.monsters || []).length);

const command = (game, name) => game.button(name, game.page.locator('.bscene'));
const messages = game => game.page.locator('.bscene-messages');
const oilRow = (game, oil) => game.page.locator('.oil-row')
  .filter({ has: game.page.getByText(oil.name, { exact: true }) });

// The list stays open from one fight to the next unless it was used.
async function openOils(game) {
  await expect(command(game, 'Oils')).toBeVisible();
  if (!(await game.page.locator('.oil-list').count())) await command(game, 'Oils').click();
}

// A fight against a monster that survives anything (or with its own HP).
function fight(game, monsterId, hp) {
  return game.page.evaluate(([id, health]) => {
    const G = window.Game;
    G.state.battle = null;
    const b = G.Battle.start(id);
    b.monster.hp = health;
    b.monster.hpMax = Math.max(b.monster.hpMax, health);
    b.player.hitPoints = b.player.hitPointsMax;
    G.Screens.navigate('battle');
  }, [monsterId, hp || 1000000]);
}

test.describe('weapon oils', () => {
  test('every oil can be put on the weapon', { tag: '@phone' }, async ({ game }) => {
    await game.hero({ level: 100, at: HOME.id, items: oils.map(o => o.id) });
    for (const oil of oils) {
      await fight(game, HOME.monsters[0]);
      await command(game, 'Oils').click();
      await expect(oilRow(game, oil), oil.name).toContainText('5 coatings');
      await oilRow(game, oil).getByRole('button', { name: 'Coat', exact: true }).click();
      await expect(messages(game), oil.name).toContainText('You coat your weapon with ' + oil.name);
      await expect(game.page.locator('.battle-coat'), oil.name).toContainText(oil.name);
      const hero = await game.stats();
      expect(hero.inventory.indexOf(oil.id), oil.name + ': the flask is opened').toBe(-1);
      expect(hero.oils.open[oil.id], oil.name + ': coatings left').toBe(4);
    }
    await game.page.locator('.bscene').getByTitle('About Attack', { exact: true }).click();
    await expect(game.window).toContainText('Weapon coat');
    await game.closeWindow();
  });

  test('one flask coats a weapon five times', async ({ game }) => {
    const oil = oils[0];
    await game.hero({ level: 100, at: HOME.id, items: [oil.id] });
    for (let left = 5; left > 0; left--) {
      await fight(game, HOME.monsters[0]);
      await command(game, 'Oils').click();
      await expect(oilRow(game, oil)).toContainText(left + (left === 1 ? ' coating' : ' coatings'));
      await oilRow(game, oil).getByRole('button', { name: 'Coat', exact: true }).click();
      await expect(messages(game)).toContainText('You coat your weapon with ' + oil.name);
      if (left > 1) {
        await command(game, 'Oils').click();
        await expect(oilRow(game, oil)).toContainText('on your weapon');
        await expect(oilRow(game, oil).getByRole('button', { name: 'Coat', exact: true })).toBeDisabled();
        await command(game, 'Oils').click();
      }
    }
    await fight(game, HOME.monsters[0]);
    await expect(command(game, 'Attack')).toBeVisible();
    await expect(command(game, 'Oils')).toHaveCount(0);
  });

  test('an automatic oil goes on by itself against a weak monster', async ({ game }) => {
    const found = oils.filter(o => weakTo(o.oil.element));
    expect(found.length).toBeGreaterThan(0);
    for (const element of new Set(found.map(o => o.oil.element))) {
      const oil = found.filter(o => o.oil.element === element).pop();
      const foe = weakTo(element);
      await game.hero({ level: 100, at: huntingFor(foe.id).id, items: [oil.id] });
      await fight(game, foe.id);
      await openOils(game);
      const auto = oilRow(game, oil).getByRole('button', { name: 'Automatic' });
      await auto.click();
      await expect(auto, oil.name).toHaveAttribute('aria-pressed', 'true');
      await fight(game, foe.id);
      await expect(messages(game), oil.name + ' against ' + foe.name).toContainText('You coat your weapon with ' + oil.name);
    }
  });

  test('oils are refused at a boss, with a reason', { tag: '@phone' }, async ({ game }) => {
    await game.hero({ level: 100, at: HOME.id, items: [oils[0].id] });
    await fight(game, boss.id);
    await expect(command(game, 'Oils')).toBeDisabled();
    await expect(command(game, 'Oils')).toHaveAttribute('title', 'No oil takes hold against so great a foe.');
  });

  test('oils are refused to an overwhelmed hero, with a reason', async ({ game }) => {
    await game.hero({ level: 30, at: HOME.id, items: [oils[0].id] });
    await fight(game, regulars.find(m => m.level >= 36).id);
    await expect(command(game, 'Oils')).toBeDisabled();
    await expect(command(game, 'Oils')).toHaveAttribute('title', /hands shake/);
  });

  test('a strong oil says which level it needs', async ({ game }) => {
    const oil = oils.find(o => o.levelReq > 1);
    await game.hero({ level: 1, at: HOME.id, items: [oil.id] });
    await fight(game, HOME.monsters[0]);
    await command(game, 'Oils').click();
    await expect(oilRow(game, oil)).toContainText('needs Level ' + oil.levelReq);
    await expect(oilRow(game, oil).getByRole('button', { name: 'Coat', exact: true })).toBeDisabled();
  });
});

test.describe('weather', () => {
  // Stands in an area at a moment when this weather is there.
  async function standIn(game, weather) {
    await game.hero({ level: 100, stats: 5000 });
    const where = await game.page.evaluate(([id, areas]) => {
      const G = window.Game;
      const c = G.state.character;
      for (let ahead = 0; ahead < 200; ahead++) {
        for (const area of areas) {
          const found = G.Elements.weatherAt(c, area, ahead);
          if (found.id !== id) continue;
          c.weatherTurn = ahead * window.BALANCE.WEATHER_PERIOD;
          c.currentLocation = area;
          G.persist();
          return { area, name: found.name };
        }
      }
      return null;
    }, [weather, skies]);
    expect(where, 'no area ever has ' + weather).toBeTruthy();
    await game.go('Explore');
    return where;
  }

  for (const weather of Object.values(Data.elements.weathers)) {
    test(weather.name + ' shows on Explore and in a fight', { tag: weather.id === 'rain' ? ['@phone'] : [] }, async ({ game }) => {
      const where = await standIn(game, weather.id);
      await expect(game.main.locator('.here-weather')).toContainText('Weather: ' + where.name);
      await expect(game.main.locator('.here-element')).toContainText('Home element');
      for (let i = 0; i < 5 && !(await game.page.locator('.bscene').count()); i++) await game.button('Hunt').click();
      // The hunt itself takes one turn of the weather's eight, so it is still the same.
      const sign = game.page.locator('.battle-weather');
      await expect(sign).toContainText(where.name);
      await sign.click();
      await expect(game.window).toContainText(where.name);
      await expect(game.window).toContainText('Home element');
      for (const element of weather.up) await expect(game.window).toContainText(element);
      await game.closeWindow();
    });
  }

  test('every hunting area shows its weather, and it changes after some turns', async ({ game }) => {
    await game.hero({ level: 100, stats: 5000 });
    for (const id of skies) {
      await game.page.evaluate(area => {
        window.Game.state.character.currentLocation = area;
        window.Game.Screens.navigate('explore');
      }, id);
      await expect(game.main.locator('.here-weather'), id).toContainText(/Weather: \S.*Changes in \d+ turns?/);
    }
    const line = game.main.locator('.here-weather');
    const left = async () => +(/Changes in (\d+)/.exec(await line.textContent()))[1];
    const before = await left();
    const next = /Next: (.*)\./.exec(await line.textContent())[1];
    for (let i = 0; i < before; i++) {
      await game.button('Hunt').click();
      if (await game.page.locator('.bscene').count()) {
        await game.attackToTheEnd(8);
        await game.leaveBattle();
      }
    }
    await expect(line).toContainText('Weather: ' + next + '.');
  });

  test('a boss fight has no weather', async ({ game }) => {
    await game.hero({ level: 100, at: skies[0] });
    await fight(game, boss.id);
    await expect(game.page.locator('.bscene')).toBeVisible();
    await expect(game.page.locator('.battle-weather')).toHaveCount(0);
  });
});
