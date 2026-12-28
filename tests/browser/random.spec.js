// Presses buttons at random, thousands of times, to find what nobody thought of. The choices are seeded,
// so a failure comes back every time; the report names the last presses before it.
const { test, expect } = require('./game.js');

const HEROES = {
  'a new hero': { tutorial: true },
  'a level 12 Arkan thief': { race: 'Arkan', level: 12, skills: { Knives: 3, Thievery: 2 }, classes: ['thief'], gold: 3000, shards: 40, tp: 30, at: 'laik' },
  'a level 40 knight': { level: 40, classes: ['warrior', 'crusader'], abilities: true, gold: 50000, shards: 100, tp: 60, at: 'saratus', more: { statPoints: 30, fury: 6 } },
  'a level 70 conjurer': { level: 70, gender: 'Female', skills: { Conjuration: 3, Rods: 2 }, classes: ['magician', 'wizard', 'conjurer'], abilities: true, techs: ['tech_summon_fire', 'tech_cmd_conflagration', 'tech_firebolt_1'], gold: 90000, shards: 200, tp: 90, at: 'frosthold_waystation' },
  'a level 100 hero at the Colosseum': { level: 100, stats: 400, classes: ['thief', 'rogue', 'assassin'], abilities: true, gold: 1000000, shards: 900, tp: 200, ap: 500, at: 'skyspire_landing', items: Array(8).fill('potion_greater_healing'), more: { relicShards: 60, honor: 500 } }
};
const PRESSES = 1500;

// Runs in the page: one press after another, and after each a look at the hero.
async function pressAround([presses, seed]) {
  const Game = window.Game;
  // Not through these: they leave the hero or the page.
  const never = /^(New Game|Import|Import Save|Start a New Character|Reload the Page|Delete|Full screen)$/i;
  let state = seed;
  const pick = n => { state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff; return Math.floor(state / 0x80000000 * n); };
  const trail = [];
  const problem = text => ({ problem: text, trail: trail.slice(-15) });

  for (let i = 0; i < presses; i++) {
    const open = document.querySelector('.infobox');
    const all = Array.from((open || document.getElementById('app')).querySelectorAll('button, [role=button], select, input, summary, .infobox-tab, .stat-row, .tech-slot, .race-choice, #navlist a, #mobiletabs a, #actionspanel a'))
      .concat(open ? [] : Array.from(document.querySelectorAll('#tutorial-tip button')))
      .filter(n => !n.disabled && n.getClientRects().length && !never.test(n.textContent.trim()));
    if (!all.length) return problem('nothing to press');
    const node = all[pick(all.length)];
    const label = (node.getAttribute('aria-label') || node.textContent || node.placeholder || node.tagName).trim().slice(0, 50);
    trail.push(Game.Screens.getCurrentScreen() + ': ' + label);
    if (node.tagName === 'SELECT') {
      node.selectedIndex = pick(node.options.length);
      node.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (node.tagName === 'INPUT') {
      node.value = ['', '5', '-3', 'abc', '99999999', '<b>x</b>'][pick(6)];
      node.dispatchEvent(new Event('input', { bubbles: true }));
    } else {
      node.click();
    }
    if (i % 5 === 0) await new Promise(done => setTimeout(done, 0));

    if (!document.getElementById('maincontent').children.length) return problem('the screen is empty');
    const c = Game.state.character;
    if (!c) return problem('the hero is gone');
    for (const key of ['hitPoints', 'energy', 'gold', 'platinum', 'animaShards', 'trainingPoints', 'statPoints', 'xp', 'level', 'ap', 'honor', 'relicShards', 'fury']) {
      if (!Number.isFinite(c[key]) || c[key] < 0) return problem(key + ' is ' + c[key]);
    }
    if (!Number.isInteger(c.gold)) return problem('gold is ' + c.gold);
    if (c.energy > c.energyMax) return problem('Energy ' + c.energy + ' of ' + c.energyMax);
    const unknown = c.inventory.concat(c.vault.items, Object.values(c.equipment).filter(Boolean)).filter(id => !Game.Inventory.getItem(id));
    if (unknown.length) return problem('unknown item ' + unknown[0]);
  }
  Game.persist();
  return { problem: null, trail: [], screens: new Set(trail.map(t => t.split(':')[0])).size };
}

for (const name of Object.keys(HEROES)) {
  test('random presses with ' + name, { tag: '@phone' }, async ({ game }) => {
    // Known bug, B21 in the open points: the window of a summoning technique. Take this line out with it.
    game.allow(/Strange text on the page: (undefined|NaN–NaN)/);
    await game.hero(HEROES[name]);
    const seed = 11 + Object.keys(HEROES).indexOf(name);
    const result = await game.page.evaluate(pressAround, [PRESSES, seed]);
    expect(result.problem, 'after ' + result.trail.join(' > ')).toBeNull();
    expect(result.screens, 'different screens seen').toBeGreaterThan(4);
    // What was played can be loaded again.
    const before = await game.stats();
    await game.reload();
    await expect(game.main).toContainText('Tester the');
    const after = await game.stats();
    for (const key of ['level', 'xp', 'gold', 'inventory', 'equipment', 'quests', 'classes', 'vault']) expect(after[key], key).toEqual(before[key]);
  });
}
