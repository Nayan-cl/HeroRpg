// The Conjurer's four companions.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const conjurer = Data.classes.find(c => c.abilities.some(a => (a.techIds || []).some(id => Data.techs.find(t => t.id === id).summonKind)));
const line = cls => (cls.baseClass ? line(Data.classes.find(c => c.id === cls.baseClass)) : []).concat(cls.id);
const classTechs = conjurer.abilities.reduce((all, a) => all.concat(a.techIds || (a.techId ? [a.techId] : [])), []);
const HOME = Data.areas.find(a => (a.monsters || []).length);
// A monster with a technique that aims at companions.
const hunter = Data.monsters.find(m => !m.boss && (m.techs || []).some(id => Data.techs.find(t => t.id === id).vsCompanion));

const command = (game, name) => game.button(name, game.page.locator('.bscene'));
const messages = game => game.page.locator('.bscene-messages');
const ally = game => game.page.locator('.bscene-hero .statbar-row', { hasText: 'Ally' });

async function hunt(game) {
  await game.go('Explore');
  for (let i = 0; i < 5 && !(await game.page.locator('.bscene').count()); i++) await game.button('Hunt').click();
  await expect(game.page.locator('.bscene')).toBeVisible();
}

function refresh(game, values) {
  return game.page.evaluate(v => {
    const b = window.Game.state.battle;
    b.player.hitPoints = b.player.hitPointsMax;
    b.player.energy = b.player.energyMax;
    if (v.monsterHp !== undefined) { b.monster.hp = v.monsterHp; b.monster.hpMax = Math.max(b.monster.hpMax, v.monsterHp); }
    if (v.allyHp !== undefined) b.companion.hp = v.allyHp;
    window.Game.Screens.navigate('battle');
  }, values);
}

async function cast(game, tech) {
  if (!(await game.page.locator('.tech-slot').count())) await command(game, 'Techniques').click();
  await game.page.locator('.bscene-list .tech-slot')
    .filter({ has: game.page.getByText(tech.name, { exact: true }) }).click();
}

for (const kind of Data.companions) {
  const bind = Data.techs.find(t => t.summonKind === kind.id);
  const order = Data.techs.find(t => t.requiresCompanion === kind.id);

  test('the ' + kind.name + ' is bound, fights, obeys and comes along', { tag: kind === Data.companions[0] ? ['@phone'] : [] }, async ({ game }) => {
    await game.hero({ level: 60, at: HOME.id, classes: line(conjurer), abilities: true, techs: classTechs });
    await hunt(game);
    await refresh(game, { monsterHp: 1000000 });
    await expect(ally(game)).toHaveCount(0);
    await cast(game, bind);
    await expect(messages(game)).toContainText('You bind a ' + kind.name);
    await expect(ally(game)).toBeVisible();
    expect((await game.stats()).companion.kindId).toBe(kind.id);

    await refresh(game, {});
    await command(game, 'Attack').click();
    await expect(messages(game), kind.name + ' acts').toContainText('Your ' + kind.name);

    await refresh(game, {});
    await cast(game, order);
    await expect(messages(game)).toContainText(order.name);
    await expect(messages(game)).not.toContainText(/requires|Not enough|cannot answer/);

    await refresh(game, { monsterHp: 1 });
    expect(await game.attackToTheEnd(10)).toBe('Victory!');
    await game.leaveBattle();
    await hunt(game);
    await expect(ally(game), 'in the next fight').toBeVisible();
    await refresh(game, { monsterHp: 1 });
    await game.attackToTheEnd(10);
    await game.leaveBattle();

    await game.reload();
    expect((await game.stats()).companion.kindId, 'after a reload').toBe(kind.id);
    await hunt(game);
    await expect(ally(game)).toBeVisible();
  });

  test('the ' + kind.name + ' can fall and be bound again', async ({ game }) => {
    await game.hero({ level: 60, at: HOME.id, classes: line(conjurer), abilities: true, techs: classTechs });
    await hunt(game);
    await refresh(game, { monsterHp: 1000000 });
    await cast(game, bind);
    await expect(ally(game)).toBeVisible();
    await game.page.evaluate(id => {
      const G = window.Game;
      G.state.battle = null;
      const b = G.Battle.start(id);
      b.monster.hp = b.monster.hpMax = 1000000;
      G.Screens.navigate('battle');
    }, hunter.id);
    const fallen = game.page.locator('.bscene-hero').getByText(/^Destroyed/);
    for (let i = 0; i < 60 && !(await fallen.count()); i++) {
      await refresh(game, { allyHp: 1 });
      await command(game, 'Defend').click();
    }
    await expect(fallen, hunter.name + ' never felled the ' + kind.name).toBeVisible();
    await refresh(game, {});
    await cast(game, order);
    await expect(messages(game)).toContainText('requires a bound ' + kind.element + ' companion');
    await refresh(game, {});
    await cast(game, bind);
    await expect(fallen).toHaveCount(0);
    await expect(ally(game)).toBeVisible();
    const hp = await game.page.evaluate(() => window.Game.state.battle.companion);
    expect(hp.hp).toBeGreaterThan(1);
  });
}
