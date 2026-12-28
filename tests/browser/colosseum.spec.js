// The Colosseum (docs/SPEC-ENDGAME-LOOP.md): the gate, runs, Trials, Relics, Bounties and the Codex.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const ARENA = Data.areas.find(a => (a.facilities || []).some(f => f.type === 'colosseum'));
const potions = Data.items.filter(i => i.combatUsable && (i.heal || i.energyRestore));

const command = (game, name) => game.button(name, game.page.locator('.bscene'));
const outcome = game => game.page.locator('.arena-outcome');
const relicRow = (game, name) => game.main.locator('.arena-relic')
  .filter({ has: game.page.getByText(new RegExp('^' + name + ' — ')) });
const summary = game => game.main.locator('.arena-summary');

async function openColosseum(game) {
  await game.go('Town');
  await game.action('Colosseum');
  await expect(game.main).toContainText(/Honor/);
}

// A hero at the gate. Returns the numbers of BALANCE.
async function champion(game, options) {
  await game.open();
  const balance = await game.page.evaluate(() => ({
    quest: window.BALANCE.ARENA_ENTRY_QUEST, level: window.BALANCE.ARENA_MIN_LEVEL,
    honor: window.BALANCE.HONOR_PER_CLEAR, shards: window.BALANCE.RELIC_SHARDS_PER_CLEAR,
    lost: window.BALANCE.HONOR_PER_FIGHT_LOST_RUN, supplies: window.BALANCE.ARENA_SUPPLY_LIMIT,
    trials: window.BALANCE.TRIAL_LIMIT, trialBonus: window.BALANCE.TRIAL_HONOR_BONUS
  }));
  await game.hero(Object.assign({
    level: balance.level, stats: 5000, at: ARENA.id, quests: { [balance.quest]: 'completed' }
  }, options || {}));
  await openColosseum(game);
  return balance;
}

async function enter(game) {
  await game.button('Enter the Colosseum').click();
  await expect(game.page.locator('.bscene')).toBeVisible();
}

// Wins `count` fights of the run that is under way.
async function win(game, count) {
  for (let i = 0; i < count; i++) {
    if (i) await game.button('Next Fight', outcome(game)).click();
    await expect(command(game, 'Attack')).toBeVisible();
    const said = await game.attackToTheEnd(10);
    expect(said, 'fight ' + (i + 1)).toMatch(/Fight won!|cleared!/);
  }
}

async function back(game) {
  await game.button('Back to the Colosseum').click();
  await expect(summary(game)).toBeVisible();
}

test('the gate stays closed below the highest level, and says why', async ({ game }) => {
  await game.hero({ level: 90, at: ARENA.id });
  await game.go('Town');
  await game.action('Colosseum');
  await expect(game.main.locator('.arena-panel')).toContainText(/gate requires Level 100 and the quest ".+" completed/);
  await expect(game.button('Enter the Colosseum')).toHaveCount(0);
  await game.hero({ level: 100, at: ARENA.id });
  await game.go('Town');
  await game.action('Colosseum');
  await expect(game.main.locator('.arena-panel')).toContainText(/gate requires the quest ".+" completed/);
  await expect(game.button('Enter the Colosseum')).toHaveCount(0);
});

test('a run of five fights is won, pays Honor and Relic Shards and opens the next tier', { tag: '@phone' }, async ({ game }) => {
  const potion = potions[0];
  const balance = await champion(game, { items: [potion.id, potion.id, potion.id] });
  await game.page.evaluate(() => {
    const c = window.Game.state.character;
    c.inventory.push(window.Game.Data.items.find(i => i.oil).id);
  });
  await expect(summary(game)).toContainText('Highest tier cleared: none');
  await expect(game.button('More tier')).toBeDisabled();
  const chosen = game.main.locator('.arena-chosen');
  const carried = (await game.stats()).inventory;
  const usable = carried.filter(id => potions.some(p => p.id === id)).length;
  const own = carried.filter(id => id === potion.id).length;
  await expect(chosen).toContainText(usable + ' of ' + balance.supplies + ' chosen');
  await game.button('Less ' + potion.name).click();
  await expect(chosen).toContainText((usable - 1) + ' of ' + balance.supplies + ' chosen');
  await expect(game.main).toContainText(balance.honor + ' Honor and ' + balance.shards + ' Relic Shard');
  await game.checkScreen('Colosseum');

  await enter(game);
  await expect(command(game, 'Oils')).toBeDisabled();
  await expect(command(game, 'Oils')).toHaveAttribute('title', 'Oils are not allowed in the Colosseum.');
  await expect(game.page.locator('.battle-weather')).toHaveCount(0);
  await command(game, 'Items').click();
  const row = game.page.locator('.bscene-list .stat-row', { hasText: potion.name });
  await expect(row).toContainText(potion.name + ' x' + (own - 1));
  await row.getByRole('button', { name: 'Use' }).click();
  await expect(game.page.locator('.bscene-messages')).toContainText('You use ' + potion.name);
  await win(game, 5);
  await expect(outcome(game)).toContainText('Tier 1 cleared!');
  await expect(outcome(game)).toContainText('Fights won: 5 of 5');
  await expect(outcome(game)).toContainText('Honor: +' + balance.honor + ', Relic Shards: +' + balance.shards);
  await back(game);
  await expect(summary(game)).toContainText('Highest tier cleared: 1');
  await expect(summary(game)).toContainText('Relic Shards: ' + balance.shards);
  const hero = await game.stats();
  expect(hero.honor).toBeGreaterThanOrEqual(balance.honor);
  await expect(summary(game)).toContainText('Honor: ' + hero.honor);
  await expect(game.button('Less tier')).toBeEnabled();
  await expect(game.main).toContainText('Tier 2');
  await expect(game.main).toContainText(/Opponents have \+\d+% health and damage/);
  await enter(game);
  await expect(game.page.locator('.bscene-plate')).toContainText('Round 1');
});

test('runs under every Trial can be won', async ({ game }) => {
  const balance = await champion(game);
  for (let from = 0; from < Data.trials.length; from += balance.trials) {
    const trials = Data.trials.slice(from, from + balance.trials);
    await game.hero({ level: balance.level, stats: 5000, at: ARENA.id, quests: { [balance.quest]: 'completed' } });
    await openColosseum(game);
    for (const trial of trials) {
      const row = game.main.locator('.arena-trial', { hasText: trial.name });
      await row.getByRole('button', { name: 'Choose' }).click();
      await expect(row.getByRole('button', { name: 'Remove' })).toHaveAttribute('aria-pressed', 'true');
    }
    const honor = Math.round(balance.honor * (1 + balance.trialBonus * trials.length));
    await expect(game.main).toContainText('Win all five fights: ' + honor + ' Honor');
    if (trials.length === balance.trials) {
      await expect(game.main.locator('.arena-trial button:enabled', { hasText: 'Choose' })).toHaveCount(0);
    }
    await enter(game);
    for (const trial of trials) await expect(game.page.locator('.bscene-plate'), trial.name).toContainText(trial.name);
    await win(game, 5);
    await expect(outcome(game), trials.map(t => t.name).join(' and ')).toContainText('cleared!');
    await expect(outcome(game)).toContainText('Honor: +' + honor);
    await back(game);
  }
});

test('a run can be left after two fights', async ({ game }) => {
  const balance = await champion(game);
  await enter(game);
  await win(game, 2);
  const pay = balance.lost * 2;
  await game.button('Leave with ' + pay + ' Honor').click();
  expect(game.dialogs.pop()).toContain('Leave the Colosseum now');
  await expect(outcome(game)).toContainText('Your run is over');
  await expect(outcome(game)).toContainText('Fights won: 2 of 5');
  await expect(outcome(game)).toContainText('Honor: +' + pay + ', Relic Shards: +0');
  await back(game);
  await expect(summary(game)).toContainText('Highest tier cleared: none');
});

test('a lost run costs only the run', async ({ game }) => {
  await champion(game, { gold: 500, items: [potions[0].id] });
  const before = await game.stats();
  await enter(game);
  for (let i = 0; i < 20 && !(await outcome(game).count()); i++) {
    await game.page.evaluate(() => {
      window.Game.state.battle.player.hitPoints = 1;
      window.Game.Screens.navigate('battle');
    });
    await command(game, 'Defend').click();
  }
  await expect(outcome(game)).toContainText('Your run is over');
  await expect(outcome(game)).toContainText('Nothing else was lost.');
  await back(game);
  const after = await game.stats();
  expect([after.gold, after.platinum, after.inventory, after.deaths]).toEqual([before.gold, before.platinum, before.inventory, before.deaths]);
});

test('every Relic can be forged, improved, worn and taken off', { tag: '@phone' }, async ({ game }) => {
  await champion(game, { more: { relicShards: 1000 } });
  const max = await game.page.evaluate(() => window.BALANCE.RELIC_MAX_RANK);
  const slots = await game.page.evaluate(() => window.BALANCE.RELIC_SLOTS);
  for (const relic of Data.relics) {
    await relicRow(game, relic.name).getByRole('button', { name: /^Forge/ }).click();
    expect(game.dialogs.pop()).toContain('Forge ' + relic.name);
    await expect(relicRow(game, relic.name)).toContainText('rank I');
  }
  const first = Data.relics[0];
  for (let rank = 2; rank <= max; rank++) {
    await relicRow(game, first.name).getByRole('button', { name: /^Improve/ }).click();
    await expect.poll(async () => (await game.stats()).relics.owned[first.id], first.name).toBe(rank);
  }
  await expect(relicRow(game, first.name).getByRole('button', { name: /^Improve/ })).toHaveCount(0);

  const worn = game.main.locator('.arena-slot');
  for (let i = 0; i < slots; i++) {
    await relicRow(game, Data.relics[i].name).getByRole('button', { name: 'Wear', exact: true }).click();
    await expect(worn.nth(i)).toContainText(Data.relics[i].name);
  }
  const extra = Data.relics[slots];
  await relicRow(game, extra.name).getByRole('button', { name: 'Wear instead of ' + first.name }).click();
  await expect(worn.nth(0)).toContainText(extra.name);
  await game.checkScreen('Relics');
  for (let i = 0; i < slots; i++) {
    await worn.nth(i).getByRole('button', { name: 'Take Off' }).click();
    await expect(worn.nth(i)).toContainText('empty');
  }
});

test('a Bounty can be swapped once until a run is cleared', async ({ game }) => {
  await champion(game);
  const rows = game.main.locator('.arena-bounty');
  await expect(rows).toHaveCount(3);
  const before = await rows.first().innerText();
  await rows.first().getByRole('button', { name: 'Swap' }).click();
  expect(game.dialogs.pop()).toContain('Swap the Bounty');
  await expect(rows.first()).not.toHaveText(before, { useInnerText: true });
  await expect(rows).toHaveCount(3);
  for (let i = 0; i < 3; i++) await expect(rows.nth(i).getByRole('button', { name: 'Swap' })).toBeDisabled();
  await expect(game.main).toContainText('Clear a run to swap again.');
  await enter(game);
  await win(game, 5);
  await back(game);
  await expect(rows.first().getByRole('button', { name: 'Swap' })).toBeEnabled();
});

test('every Codex group opens and lists its deeds', async ({ game }) => {
  await champion(game);
  const groups = Array.from(new Set(Data.codex.map(d => d.group)));
  await expect(game.main.locator('.arena-codex-group')).toHaveCount(groups.length);
  for (const group of groups) {
    const box = game.main.locator('.arena-codex-group').filter({ has: game.page.getByText(new RegExp('^' + group + ': \\d+ of \\d+$')) });
    await box.locator('summary').click();
    for (const deed of Data.codex.filter(d => d.group === group)) {
      await expect(box.getByText(deed.text, { exact: true }).first(), deed.name).toBeVisible();
    }
  }
  await game.checkScreen('Codex');
});
