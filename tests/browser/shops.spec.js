// Buying, selling, trading and learning in every town that offers it.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const towns = Data.areas.filter(area => area.type === 'town');
const facility = (town, type) => town.facilities.find(f => f.type === type);
const having = type => towns.filter(town => facility(town, type));
const item = id => Data.items.find(i => i.id === id) || { id, name: 'missing item ' + id };
const learnable = Data.techs.filter(tech => !tech.monsterOnly && !tech.classOnly);
const skills = Object.fromEntries(['Swords', 'Polearms', 'Knives', 'Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields',
  'Rods', 'Evocation', 'Conjuration', 'Alteration', 'Absorption', 'Abjuration', 'Dodge', 'Thievery', 'Dual Wield',
  'Double Attack', 'Hand to Hand'].concat(learnable.map(t => t.skill)).map(name => [name, 100]));

// A rich, strong hero standing in front of the open facility.
async function enter(game, town, type, options) {
  await game.hero(Object.assign({ level: 100, stats: 5000, gold: 10000000, at: town.id }, options));
  // A new hero carries a starter kit; keep only what the test asked for.
  await change(game, items => { window.Game.state.character.inventory = items; }, (options && options.items) || []);
  await game.action({ shop: 'Shop', exchange: 'AA Exchange', synthesis: 'Synthesis', inn: 'Inn', vault: 'Vault',
    academy: 'Academy', shrine: 'Spirit Shrine' }[type]);
}

// Changes the hero in ways that hero() cannot, then draws the screen again.
async function change(game, fn, argument) {
  await game.page.evaluate(fn, argument);
  await game.page.evaluate(() => { window.Game.persist(); window.Game.refreshCurrentScreen(); });
}

const inPack = async (game, id) => (await game.stats()).inventory.filter(i => i === id).length;

// Plain gold, also once the game writes it as "9p 50g (950g total)".
async function goldShown(game) {
  const text = await game.page.locator('.gold-readout').innerText();
  const total = /\((\d+)g total\)/.exec(text) || /(\d+)g/.exec(text);
  return Number(total[1]);
}

// Presses `button` once on the row of every name, and reads money before and after each press.
// money: 'gold' from the status bar, or 'ap' from the Exchange panel.
function pressEach(game, names, button, money) {
  return game.page.evaluate(({ names, button, money }) => {
    const read = () => {
      if (money === 'ap') return Number(/You have (\d+) Advantage Points/.exec(document.querySelector('#maincontent').textContent)[1]);
      const text = document.querySelector('.gold-readout').textContent;
      return Number((/\((\d+)g total\)/.exec(text) || /(\d+)g/.exec(text))[1]);
    };
    return names.map(name => {
      const find = () => Array.from(document.querySelectorAll('#maincontent .item-row')).find(row =>
        row.querySelector('.item-name').firstChild.textContent === name &&
        Array.from(row.querySelectorAll('button')).some(b => b.textContent === button));
      const row = find();
      if (!row) return { name, problem: 'no row with a ' + button + ' button' };
      const price = (/(\d+)(g| AP)/.exec(row.querySelector('.item-actions').textContent) || [])[1];
      const before = read();
      const press = Array.from(row.querySelectorAll('button')).find(b => b.textContent === button);
      if (press.disabled) return { name, problem: button + ' is disabled' };
      press.click();
      return { name, price: Number(price), paid: before - read() };
    });
  }, { names, button, money });
}

for (const town of having('shop')) {
  const stock = facility(town, 'shop').stock.map(item);

  test(town.name + ' shop: every item can be bought and has its information', async ({ game }) => {
    await enter(game, town, 'shop');
    // A real click first; the rest are pressed inside the page.
    const first = game.main.locator('.item-row').filter({ has: game.page.getByRole('button', { name: 'Buy', exact: true }) });
    await expect(first).toHaveCount(stock.length);
    await game.button('Info', first.first()).click();
    await game.closeWindow();

    const bought = await pressEach(game, stock.map(i => i.name), 'Buy', 'gold');
    for (const [n, result] of bought.entries()) {
      expect(result, town.name + ': buying ' + stock[n].name).toEqual({ name: stock[n].name, price: stock[n].value, paid: stock[n].value });
    }
    const pack = (await game.stats()).inventory;
    expect(pack.slice().sort(), town.name + ': what is in the pack').toEqual(stock.map(i => i.id).sort());

    const windows = await game.page.evaluate(names => names.map(name => {
      const row = Array.from(document.querySelectorAll('#maincontent .item-row')).find(r => r.querySelector('.item-name').firstChild.textContent === name);
      Array.from(row.querySelectorAll('button')).find(b => b.textContent === 'Info').click();
      const box = document.querySelector('.infobox');
      const text = box ? box.textContent : '';
      if (box) box.querySelector('.infobox-close').click();
      return text;
    }), stock.map(i => i.name));
    stock.forEach((i, n) => expect(windows[n], 'information about ' + i.name).toContain(i.name));
    await expect(game.window).toHaveCount(0);
    await game.checkScreen(town.name + ' shop');
  });

  test(town.name + ' shop: selling pays the price, and an empty purse cannot buy', async ({ game }) => {
    const goods = stock.find(i => i.value > 1 && !(i.tags || []).includes('unique'));
    await enter(game, town, 'shop', { gold: 0, items: [goods.id, goods.id, goods.id] });
    const rows = game.main.locator('.item-row');
    for (const i of stock) {
      const row = rows.filter({ has: game.page.getByRole('button', { name: 'Buy', exact: true }) })
        .filter({ has: game.page.locator('.item-name', { hasText: new RegExp('^' + i.name + '( Lv \\d+)?$') }) });
      if (i.value > 0) await expect.soft(row, i.name + ' with no gold').toContainText('Need ' + i.value + 'g more');
    }
    await expect(game.main.getByRole('button', { name: 'Buy', exact: true, disabled: false }), town.name + ': Buy without gold').toHaveCount(0);

    const own = rows.filter({ has: game.page.getByRole('button', { name: 'Sell', exact: true }) });
    const price = Number(/(\d+)g/.exec(await own.locator('.item-actions').innerText())[1]);
    await game.button('Sell', own).click();
    await expect(own).toContainText(goods.name + ' x2');
    expect(await goldShown(game), town.name + ': gold after selling one ' + goods.name).toBe(price);

    game.answerNext(false);
    await game.button('Sell all (' + 2 * price + 'g)', own).click();
    await expect(own).toContainText(goods.name + ' x2');
    await game.button('Sell all (' + 2 * price + 'g)', own).click();
    await expect(game.main).toContainText('Nothing to sell.');
    expect(await goldShown(game), town.name + ': gold after selling all').toBe(3 * price);
    expect(await inPack(game, goods.id)).toBe(0);
  });
}

for (const town of having('exchange')) {
  test(town.name + ' AA Exchange: every item can be bought with Advantage Points', async ({ game }) => {
    const stock = facility(town, 'exchange').stock.map(entry => Object.assign({ costAp: entry.costAp }, item(entry.itemId)));
    await enter(game, town, 'exchange', { ap: 100000 });
    await game.button('Info', game.main.locator('.item-row').first()).click();
    await game.closeWindow();
    const bought = await pressEach(game, stock.map(i => i.name), 'Buy', 'ap');
    stock.forEach((i, n) => expect(bought[n], town.name + ': buying ' + i.name).toEqual({ name: i.name, price: i.costAp, paid: i.costAp }));
    expect((await game.stats()).inventory.slice().sort()).toEqual(stock.map(i => i.id).sort());
    await game.checkScreen(town.name + ' AA Exchange');

    await enter(game, town, 'exchange');
    await expect(game.main.getByRole('button', { name: 'Buy', exact: true, disabled: false }), 'Buy without points').toHaveCount(0);
    for (const i of stock) await expect.soft(game.main, i.name + ' without points').toContainText('Need ' + i.costAp + ' AP more');
  });
}

for (const town of having('synthesis')) {
  const rowOf = (game, recipe) => game.main.locator('.recipe-row[data-recipe="' + recipe.id + '"]');

  test(town.name + ' Synthesis Shop: every recipe can be made', async ({ game }) => {
    await enter(game, town, 'synthesis', { items: Data.recipes.flatMap(r => r.inputs) });
    for (const recipe of Data.recipes) {
      const name = item(recipe.output).name;
      const count = list => list.filter(id => id === recipe.output).length;
      const before = (await game.stats()).inventory;
      const gold = await goldShown(game);
      const button = game.button('Synthesize', rowOf(game, recipe));
      await expect(rowOf(game, recipe).locator('.item-name'), 'recipe for ' + name).toContainText(name);
      await expect(rowOf(game, recipe).locator('.item-actions'), 'price of ' + name).toContainText(recipe.gold + 'g');
      await expect(button, 'recipe for ' + name).toBeEnabled();
      await button.dispatchEvent('click');
      const after = (await game.stats()).inventory;
      expect(count(after) - count(before), name + ' made').toBe(1);
      expect(after.length, 'ingredients used for ' + name).toBe(before.length - recipe.inputs.length + 1);
      expect(gold - await goldShown(game), 'gold paid for ' + name).toBe(recipe.gold);
    }
    await game.checkScreen('Synthesis Shop');
  });

  test(town.name + ' Synthesis Shop: nothing can be made without ingredients or gold', async ({ game }) => {
    await enter(game, town, 'synthesis');
    for (const recipe of Data.recipes) {
      const name = item(recipe.output).name;
      await expect(game.button('Synthesize', rowOf(game, recipe)), name).toBeDisabled();
      for (const id of new Set(recipe.inputs)) {
        const need = recipe.inputs.filter(x => x === id).length;
        await expect(rowOf(game, recipe).locator('.recipe-need.req-bad').filter({ hasText: item(id).name + ' 0/' + need }), name).toHaveCount(1);
      }
    }
    await enter(game, town, 'synthesis', { gold: 0, items: Data.recipes.flatMap(r => r.inputs) });
    for (const recipe of Data.recipes.filter(r => r.gold > 0)) {
      await expect(rowOf(game, recipe), item(recipe.output).name + ' with no gold').toContainText('Need ' + recipe.gold + 'g more');
    }
  });

  test(town.name + ' Synthesis Shop: "Can make now" lists what can be made and shrinks', async ({ game }) => {
    const [blade, potion] = ['synth_soldiers_blade', 'synth_healing_potion'].map(id => Data.recipes.find(r => r.id === id));
    await enter(game, town, 'synthesis', { items: blade.inputs.concat(potion.inputs, potion.inputs) });
    const tab = name => game.main.locator('.itemlist-bar .infobox-tab', { hasText: name });
    const rows = game.main.locator('.recipe-row');
    await expect(rows).toHaveCount(Data.recipes.length);
    await tab('Can make now (2)').click();
    await expect(rows).toHaveCount(2);
    await game.button('Synthesize', rowOf(game, blade)).click();
    await expect(rows).toHaveCount(1);
    await game.button('Synthesize', rowOf(game, potion)).click();
    await expect(rows).toHaveCount(1);
    await game.button('Synthesize', rowOf(game, potion)).click();
    await expect(rows).toHaveCount(0);
    await expect(tab('Can make now (0)')).toHaveClass(/active/);
    await expect(game.main).toContainText('for any recipe right now');
    await game.checkScreen('Synthesis Shop, Can make now');
  });
}

for (const town of having('inn')) {
  test(town.name + ' Inn: resting restores HP and Energy for the fee', async ({ game }) => {
    await enter(game, town, 'inn');
    await change(game, () => Object.assign(window.Game.state.character, { hitPoints: 1, energy: 0 }));
    const fee = Number(/(\d+) gold/.exec(await game.main.innerText())[1]);
    const gold = await goldShown(game);
    await game.button('Rest').click();
    await expect(game.toast).toContainText('You rest at the Inn for ' + fee + ' gold');
    expect(gold - await goldShown(game), town.name + ': fee paid').toBe(fee);
    const hero = await game.stats();
    expect([hero.hitPoints, hero.energy], town.name + ': HP and Energy').toEqual([hero.hitPointsMax, hero.energyMax]);

    await enter(game, town, 'inn', { gold: 0 });
    await game.button('Rest').click();
    await expect(game.toast).toContainText('cannot afford the Inn');
  });
}

for (const town of having('vault')) {
  test(town.name + ' Vault: gold and items go in and come back', async ({ game }) => {
    const [first, second] = ['potion_minor_healing', 'tent_ragged_bedroll'].map(item);
    await enter(game, town, 'vault', { gold: 500, items: [first.id, first.id, first.id, second.id] });
    const amount = game.main.getByRole('textbox');
    const inVault = async () => {
      const vault = (await game.stats()).vault;
      return { gold: vault.platinum * 100 + vault.gold, items: vault.items.slice().sort() };
    };

    await amount.fill('200');
    await game.button('Deposit').first().click();
    expect([await goldShown(game), (await inVault()).gold], town.name + ': after Deposit 200').toEqual([300, 200]);
    await game.button('Withdraw').first().click();
    expect([await goldShown(game), (await inVault()).gold], town.name + ': after Withdraw 200').toEqual([500, 0]);
    await game.button('Deposit all gold').click();
    expect([await goldShown(game), (await inVault()).gold]).toEqual([0, 500]);
    await game.button('Withdraw all gold').click();
    expect([await goldShown(game), (await inVault()).gold]).toEqual([500, 0]);
    await amount.fill('');
    await game.button('Deposit').first().click();
    await expect(game.toast).toContainText('Enter a positive amount.');

    const row = i => game.main.locator('.item-row').filter({ hasText: i.name });
    await game.button('Deposit', row(first)).click();
    expect((await inVault()).items).toEqual([first.id]);
    await game.button('All', row(first).first()).click();
    await expect(game.toast).toContainText('Deposited 2 items into the Vault.');
    await game.button('Deposit all').click();
    await expect(game.main).toContainText('Nothing to deposit.');
    expect((await inVault()).items).toEqual([first.id, first.id, first.id, second.id].sort());

    await game.button('Withdraw', row(second)).click();
    expect((await game.stats()).inventory).toEqual([second.id]);
    await game.button('All', row(first)).click();
    await expect(game.toast).toContainText('Withdrew 3 items.');
    await expect(game.main).toContainText('Your Vault is empty.');
    await game.button('Deposit all').click();
    await game.button('Withdraw all').click();
    await expect(game.toast).toContainText('Withdrew 4 items.');
    await game.checkScreen(town.name + ' Vault');
  });

  test(town.name + ' Vault: what is too heavy stays in the Vault', async ({ game }) => {
    const heavy = Data.items.reduce((a, b) => (b.weight > a.weight ? b : a));
    await enter(game, town, 'vault', { level: 1, stats: 1, more: { vault: { gold: 0, platinum: 0, items: Array(30).fill(heavy.id) } } });
    await game.button('Withdraw all').click();
    await expect(game.toast).toContainText('left in the Vault: too heavy to carry.');
    const hero = await game.stats();
    expect(hero.inventory.length + hero.vault.items.length, 'nothing lost').toBe(30);
    await game.button('Withdraw', game.main.locator('.item-row').filter({ has: game.page.getByRole('button', { name: 'Withdraw', exact: true }) })).click();
    await expect(game.toast).toContainText(/carry|weight|heavy/i);
  });
}

const lastAcademy = having('academy')[having('academy').length - 1];

test('An Academy list is grouped by skill and can show one skill', { tag: '@phone' }, async ({ game }) => {
  await enter(game, towns.find(t => t.id === 'eldor'), 'academy', { skills: { Swords: 3 } });
  const headings = () => game.main.locator('.tech-skill').evaluateAll(list => Array.from(new Set(list.map(h => h.firstChild.textContent))));
  const all = Array.from(new Set(learnable.map(t => t.skill)));
  expect((await headings()).sort()).toEqual(all.slice().sort());
  // Every technique stands under the heading of its own skill.
  const placed = await game.page.evaluate(() => {
    let skill = '';
    const wrong = [];
    document.querySelectorAll('#maincontent .tech-skill, #maincontent .stat-row').forEach(node => {
      if (node.classList.contains('tech-skill')) { skill = node.firstChild.textContent; return; }
      if (!node.querySelector('.info-btn')) return;
      const text = node.querySelector('.stat-name').textContent;
      const tech = window.Game.Data.techs.find(t => t.chain && text.endsWith('(' + t.chain + ' ' + t.rank + ')'));
      if (tech && tech.skill !== skill) wrong.push(text + ' under ' + skill);
    });
    return wrong;
  });
  expect(placed).toEqual([]);

  const rows = game.main.locator('.stat-row', { has: game.page.locator('.info-btn') });
  const choice = game.main.getByLabel('Skill', { exact: true });
  for (const skill of all) {
    await choice.selectOption(skill);
    expect(await headings()).toEqual([skill]);
    await expect(rows, skill).toHaveCount(learnable.filter(t => t.skill === skill).length);
  }
  // Skill and type together, also when nothing fits both.
  await choice.selectOption('Swords');
  await game.main.locator('.infobox-tab', { hasText: 'Debuff' }).click();
  await expect(rows).toHaveCount(learnable.filter(t => t.skill === 'Swords' && t.effect === 'debuff').length);
  await game.main.locator('.infobox-tab', { hasText: 'Heal' }).click();
  await expect(rows).toHaveCount(0);
  await expect(game.main).toContainText('There are no techniques of this type for this skill.');
  await game.checkScreen('Academy with one skill');
  await choice.selectOption('all');
  await game.main.locator('.infobox-tab', { hasText: 'All' }).click();
  await expect(rows).toHaveCount(learnable.length);
});

test('the Techs screen is grouped by skill and class and can show one of them', { tag: '@phone' }, async ({ game }) => {
  const own = Data.techs.filter(t => t.classOnly && !t.monsterOnly && !t.skill)[0];
  const known = learnable.filter(t => t.rank === 1);
  await game.hero({ level: 40, techs: known.map(t => t.id).concat(own.id) });
  await game.go('Techs');
  const hero = await game.stats();
  const all = learnable.filter(t => hero.techs.includes(t.id));
  const rows = game.main.locator('.tech-row');
  const headings = game.main.locator('.tech-skill');
  await expect(rows).toHaveCount(all.length + 1);
  await expect(headings).toHaveCount(new Set(all.map(t => t.skill)).size + 1);
  await expect(headings.last(), 'a class technique stands under its class').not.toContainText('skill level');

  const choice = game.main.getByLabel('Skill', { exact: true });
  await choice.selectOption('Swords');
  await expect(rows).toHaveCount(all.filter(t => t.skill === 'Swords').length);
  await expect(headings).toHaveText(/^Swords — your skill level: \d+$/);
  await rows.first().click();
  await expect(game.main.locator('.tech-row.selected')).toHaveCount(1);
  await game.main.locator('.infobox-tab', { hasText: 'Heal' }).click();
  await expect(rows).toHaveCount(0);
  await expect(game.main).toContainText('You know no techniques of this type for this skill.');
  await game.checkScreen('Techs with one skill');

  // Another hero without that skill sees the whole list again.
  await game.main.locator('.infobox-tab', { hasText: 'All' }).click();
  await game.hero({ techs: ['tech_firebolt_1'], skills: { Evocation: 3 } });
  await change(game, () => { window.Game.state.character.techs = ['tech_firebolt_1']; });
  await game.go('Techs');
  await expect(rows).toHaveCount(1);
});

for (const town of having('academy')) {
  test(town.name + ' Academy: learn everything it teaches, and a class ability', async ({ game }) => {
    await enter(game, town, 'academy', { tp: 100000, skills, classes: ['warrior'] });
    // One row per technique: no loose text between the rows.
    const loose = () => game.page.evaluate(() => Array.from(document.querySelectorAll('#maincontent .stat-row + .tinyfont'))
      .filter(line => line.previousElementSibling.querySelector('.info-btn') && !line.querySelector('b')).map(line => line.textContent));
    expect(await loose(), town.name + ': text between the techniques').toEqual([]);
    const before = await game.stats();
    await game.button('Learn').first().click();
    // Each lesson opens the next rank, so keep pressing until no Learn button is left.
    await game.page.evaluate(() => {
      for (let i = 0; i < 1000; i++) {
        const button = Array.from(document.querySelectorAll('#maincontent button')).find(b => b.textContent === 'Learn');
        if (!button) return;
        button.click();
      }
    });
    await expect(game.button('Learn')).toHaveCount(0);

    const hero = await game.stats();
    const elsewhere = learnable.filter(t => !hero.techs.includes(t.id));
    const here = learnable.filter(t => hero.techs.includes(t.id));
    const cost = here.filter(t => !before.techs.includes(t.id)).reduce((sum, t) => sum + t.trainingCost, 0);
    expect(before.trainingPoints - hero.trainingPoints, town.name + ': Training Points spent').toBe(cost);
    await expect(game.main.locator('.stat-row', { hasText: ' TP' }).filter({ hasText: 'Known' }), town.name + ': rows marked Known').toHaveCount(here.length);
    await expect(game.main.locator('.stat-row.greyed', { hasText: ' TP' }), town.name + ': every technique listed').toHaveCount(learnable.length);
    if (town === lastAcademy) {
      expect(elsewhere.map(t => t.name), town.name + ': not taught in the last town').toEqual([]);
    }
    await expect(game.main.getByText('Taught elsewhere', { exact: true })).toHaveCount(elsewhere.length ? 1 : 0);
    if (town === having('academy')[0]) expect(elsewhere.length, town.name + ': techniques taught elsewhere').toBeGreaterThan(0);
    await game.checkScreen(town.name + ' Academy');

    await change(game, () => { window.Game.state.character.classes.warrior.classLevelsEarned = 99; });
    const ability = Data.classes.find(c => c.id === 'warrior').abilities[0];
    const row = game.main.locator('.stat-row').filter({ has: game.page.locator('.stat-name', { hasText: ability.name }) })
      .filter({ hasText: 'Class Lv' });
    await game.button('Buy', row).click();
    await expect(row, ability.name + ' bought').toContainText('Owned');
  });
}

for (const town of having('shrine')) {
  test(town.name + ' Spirit Shrine: every blessing can be bought and shows as active', async ({ game }) => {
    await enter(game, town, 'shrine', { shards: 100000 });
    let shards = 100000;
    for (const buff of Data.shrine) {
      const rows = game.main.locator('.stat-row').filter({ has: game.page.locator('.stat-name', { hasText: new RegExp('^' + buff.name + '$') }) });
      await game.button('Buy', rows).dispatchEvent('click');
      shards -= buff.shardCost;
      await expect(rows.filter({ hasText: 'battles left' }), buff.name + ' active').toContainText(buff.battles + ' battles left');
      expect((await game.stats()).animaShards, 'shards after ' + buff.name).toBe(shards);
    }
    await game.checkScreen(town.name + ' Spirit Shrine');
    await enter(game, town, 'shrine');
    await expect(game.main.getByRole('button', { name: 'Buy', exact: true, disabled: false }), 'Buy without shards').toHaveCount(0);
  });

  test(town.name + ' Spirit Shrine: cursed items come off and a Haunting is cleansed', async ({ game }) => {
    const cursed = Data.items.filter(i => (i.tags || []).includes('cursed'));
    for (const i of cursed) {
      await enter(game, town, 'shrine', { wear: [i.id] });
      const gold = await goldShown(game);
      await game.button('Take off').click();
      await expect(game.main, i.name + ' removed').toContainText('No cursed items.');
      expect(gold - await goldShown(game), 'fee to take off ' + i.name).toBe(Math.ceil(i.value / 2));
      expect((await game.stats()).inventory, i.name + ' back in the pack').toContain(i.id);
    }

    await enter(game, town, 'shrine');
    await expect(game.button('Cleanse')).toHaveCount(0);
    await change(game, () => window.Game.Character.addAffliction(window.Game.state.character, 'haunting'));
    const gold = await goldShown(game);
    await game.button('Cleanse').click();
    await expect(game.button('Cleanse')).toHaveCount(0);
    expect((await game.stats()).afflictions).toEqual([]);
    expect(await goldShown(game)).toBeLessThan(gold);
  });
}
