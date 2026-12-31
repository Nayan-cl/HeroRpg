// Status effects in a fight (docs/SPEC-STATUS-EFFECTS.md).
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const HOME = Data.areas.find(a => (a.monsters || []).length);
const buff = Data.techs.find(t => t.effect === 'buff' && !t.classOnly && !t.requiresShield && !t.requiresArmorClass && !t.shardCost && t.rank === 1);
const row = (game, whose) => game.page.locator('.bscene .fx-list[title^="Effects on ' + whose + '"]');

// A fight in which everything that can be in effect is. Returns nothing.
function crowded(game) {
  return game.page.evaluate(id => {
    const G = window.Game;
    const c = G.state.character;
    c.afflictions = [{ id: 'haunting' }];
    c.shrineBuffs = [{ id: G.Data.shrine[0].id, battlesLeft: 3 }];
    c.companion = { kindId: G.Data.companions[0].id, hp: 100 };
    G.state.battle = null;
    const b = G.Battle.start(id, { champion: true });
    b.monster.level = c.level + 2;
    b.playerStatuses = [{ type: 'poison', name: 'Poison', turnsLeft: 2 }, { type: 'curse', name: 'Curse', turnsLeft: 3 }]
      .concat(['armor', 'dodge', 'double_attack', 'spellpower'].map(k => ({ type: 'buff', name: 'Buff ' + k, statKind: k, power: 1, turnsLeft: 4 })));
    b.monster.statuses = ['bleed', 'burn', 'armor', 'damage'].map(k => ({ type: 'debuff', debuffKind: k, name: 'Debuff ' + k, power: 5, applied: 5, turnsLeft: 3 }));
    b.monster.affix = 'frenzied';
    b.monster.dodgeDebuff = 0.02;
    b.charge = { mult: 2 };
    G.Screens.navigate('battle');
  }, HOME.monsters[0]);
}

test('a technique shows its effect, counts down and is explained on a tap', { tag: '@phone' }, async ({ game }) => {
  await game.hero({ level: 60, at: HOME.id, techs: [buff.id] });
  await game.page.evaluate(id => {
    const G = window.Game;
    const b = G.Battle.start(id);
    b.monster.hp = b.monster.hpMax = 1000000;
    G.Screens.navigate('battle');
  }, HOME.monsters[0]);
  await expect(row(game, 'you')).toHaveCount(0);
  await game.button('Techniques', game.page.locator('.bscene')).click();
  await game.page.locator('.tech-slot', { hasText: buff.name }).click();
  const turns = Number(await row(game, 'you').locator('.fx b').first().textContent());
  expect(turns).toBeGreaterThan(0);
  await row(game, 'you').click();
  await expect(game.window).toContainText(buff.name);
  await expect(game.window).toContainText(turns + (turns === 1 ? ' turn left' : ' turns left'));
  await game.closeWindow();
  await game.button('Defend', game.page.locator('.bscene')).click();
  if (turns > 1) await expect(row(game, 'you').locator('.fx b').first()).toHaveText(String(turns - 1));
  else await expect(row(game, 'you')).toHaveCount(0);
});

for (const [name, width, height] of [['a phone upright', 390, 844], ['a phone sideways', 844, 390],
  ['a phone sideways with its browser bars', 1003, 255], ['a computer', 1440, 900]]) {
  test('with everything in effect no window covers another on ' + name, async ({ game }) => {
    await game.page.setViewportSize({ width, height });
    await game.hero({ level: 60, at: HOME.id, classes: ['warrior'], more: { fury: 20 } });
    await crowded(game);
    await expect(row(game, 'you')).toBeVisible();
    await game.checkScreen('battle');
    const box = async s => game.page.locator(s).boundingBox();
    const windows = [];
    for (const s of ['.bscene-plate', '.bscene-hero', '.bscene-menu', '.bscene-warn']) windows.push([s, await box(s)]);
    for (const [s, a] of windows) {
      expect(a.y, s).toBeGreaterThanOrEqual(0);
      expect(a.y + a.height, s).toBeLessThanOrEqual(height);
      for (const [t, b] of windows) {
        if (s === t) continue;
        const apart = a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1;
        expect(apart, s + ' lies over ' + t).toBe(true);
      }
    }
    await row(game, 'the ').click();
    await expect(game.window).toContainText('Debuff bleed');
    await expect(game.window).toContainText('Gathering force');
    await game.closeWindow();
  });
}
