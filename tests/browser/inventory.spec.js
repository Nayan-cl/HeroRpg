// The backpack, the Techs screen and the Status screen.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const SLOTS = { weapon: 'Weapon', offhand: 'Offhand', head: 'Head', body: 'Body', legs: 'Legs', feet: 'Feet' };
const STATS = ['Strength', 'Vitality', 'Dexterity', 'Intelligence', 'Endurance'];
const wearable = Data.items.filter(i => i.slot !== 'none');
const cursed = item => (item.tags || []).includes('cursed');
const item = id => Data.items.find(i => i.id === id);
const exact = text => new RegExp('^' + text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$');

// A hero with exactly this backpack and nothing worn, looking at it.
async function backpack(game, ids, options) {
  await game.hero(Object.assign({ level: 100, stats: 5000 }, options));
  await game.page.evaluate(ids => {
    const c = window.Game.state.character;
    Object.keys(c.equipment).forEach(slot => { c.equipment[slot] = null; });
    c.inventory = ids;
    c.techSets = [0, 1, 2].map(() => Array(8).fill(null)); // a technique in a set comments on the gear
    window.Game.Inventory.refreshWeaponBonus(c);
    window.Game.Character.recalcDerived(c);
    window.Game.persist();
  }, ids);
  await game.go('Inventory');
}

const row = (game, name) => game.main.locator('.item-row').filter({ has: game.page.locator('.item-name', { hasText: exact(name) }) });
const slotRow = (game, slot) => game.main.locator('.equip-row').filter({ has: game.page.locator('.stat-name', { hasText: exact(SLOTS[slot]) }) });
const dropBox = (game, name) => game.main.locator('.dropbox', { hasText: name });

for (const slot of Object.keys(SLOTS)) {
  // The cursed ones last: they stay on, so the test clears the slot itself before the next one.
  const items = wearable.filter(i => i.slot === slot).sort((a, b) => cursed(a) - cursed(b));
  test(SLOTS[slot] + ': every item can be put on and taken off', async ({ game }) => {
    await backpack(game, items.map(i => i.id));
    await game.button('Equip', row(game, items[0].name)).click();
    await expect(slotRow(game, slot)).toContainText(items[0].name);
    await game.button('Unequip', slotRow(game, slot)).click();
    await expect(slotRow(game, slot)).toContainText('empty');

    const results = await game.page.evaluate(({ names, label, slot }) => {
      const find = (selector, part, text) => Array.from(document.querySelectorAll('#maincontent ' + selector))
        .find(n => n.querySelector(part) && n.querySelector(part).textContent === text);
      const press = (within, text) => Array.from(within.querySelectorAll('button')).find(b => b.textContent === text).click();
      const worn = () => find('.equip-row', '.stat-name', label).querySelector('.equip-slot-label').textContent;
      return names.map(name => {
        press(find('.item-row', '.item-name', name), 'Equip');
        const on = worn();
        document.getElementById('toastbar').textContent = '';
        press(find('.equip-row', '.stat-name', label), 'Unequip');
        const result = { on, after: worn(), back: !!find('.item-row', '.item-name', name), said: document.getElementById('toastbar').textContent };
        window.Game.state.character.equipment[slot] = null;
        return result;
      });
    }, { names: items.map(i => i.name), label: SLOTS[slot], slot });

    items.forEach((i, n) => {
      const got = results[n];
      expect(got.on, i.name + ' put on').toBe(i.name);
      if (cursed(i)) {
        expect(got.after, i.name + ' stays on').toBe(i.name);
        expect(got.said, i.name).toContain('cursed');
      } else {
        expect([got.after, got.back, got.said], i.name + ' taken off').toEqual(['empty', true, '']);
      }
    });
    await game.checkScreen('Inventory, ' + SLOTS[slot]);
  });
}

test('a beginner is told why an item cannot be worn', async ({ game }) => {
  const tooGood = wearable.filter(i => i.levelReq > 1 || Object.values(i.statReqs || {}).some(n => n > 30));
  await backpack(game, tooGood.map(i => i.id), { level: 1, stats: 1 });
  await game.button('Equip', row(game, tooGood[0].name)).click();
  await expect(game.toast).toContainText('Cannot equip: Requires');
  const said = await game.page.evaluate(names => names.map(name => {
    const found = Array.from(document.querySelectorAll('#maincontent .item-row')).find(r => r.querySelector('.item-name').textContent === name);
    document.getElementById('toastbar').textContent = '';
    Array.from(found.querySelectorAll('button')).find(b => b.textContent === 'Equip').click();
    return document.getElementById('toastbar').textContent;
  }), tooGood.map(i => i.name));
  tooGood.forEach((i, n) => expect(said[n], i.name).toContain('Cannot equip: Requires'));
  expect((await game.stats()).inventory, 'everything still in the pack').toHaveLength(tooGood.length);
});

test('a cursed item cannot be swapped out for another', async ({ game }) => {
  for (const bad of wearable.filter(cursed)) {
    const other = wearable.find(i => i.slot === bad.slot && !cursed(i));
    await backpack(game, [other.id], { wear: [bad.id] });
    await backpack(game, [bad.id, other.id]);
    await game.button('Equip', row(game, bad.name)).click();
    await game.button('Equip', row(game, other.name)).click();
    await expect(slotRow(game, bad.slot), bad.name + ' stays on').toContainText(bad.name);
    await expect(game.page.locator('body'), 'the reason is shown').toContainText('Cannot equip: ' + bad.name + ' is cursed');
  }
});

const PARTS = 3;
for (let part = 0; part < PARTS; part++) {
  const items = Data.items.filter((_, n) => n % PARTS === part);
  test('every item has an information window with both tabs, part ' + (part + 1), async ({ game }) => {
    await backpack(game, items.map(i => i.id));
    await game.button('Info', row(game, items[0].name)).click();
    await expect(game.window).toContainText(items[0].name);
    await game.closeWindow();

    const windows = await game.page.evaluate(names => {
      const rows = Array.from(document.querySelectorAll('#maincontent .item-row'));
      return names.map(name => {
        const found = rows.find(r => r.querySelector('.item-name').textContent === name);
        Array.from(found.querySelectorAll('button')).find(b => b.textContent === 'Info').click();
        const box = document.querySelector('.infobox');
        if (!box) return {};
        const tab = text => Array.from(box.querySelectorAll('.infobox-tab')).find(t => t.textContent === text);
        const title = box.querySelector('.tcat').textContent;
        const info = box.querySelector('.infobox-body').textContent;
        tab('Reqs').click();
        const reqs = box.querySelector('.infobox-body').textContent;
        tab('Info').click();
        const again = box.querySelector('.infobox-body').textContent;
        box.querySelector('.infobox-close').click();
        return { title, info, reqs, again, open: document.querySelectorAll('.infobox').length };
      });
    }, items.map(i => i.name));

    items.forEach((i, n) => {
      const got = windows[n];
      expect(got.title, i.name + ': title').toContain(i.name);
      expect(got.info, i.name + ': Info tab').toContain(i.desc);
      expect(got.info, i.name + ': weight').toContain('Weight' + i.weight);
      expect(got.reqs, i.name + ': Reqs tab').toContain(i.levelReq ? 'Level' + i.levelReq : i.statReqs ? '' : 'No requirements.');
      expect(got.again, i.name + ': back to Info').toBe(got.info);
      expect(got.open, i.name + ': window closed').toBe(0);
    });
  });
}

const names = game => game.main.locator('.item-row .item-name').allTextContents();

test('the filter tabs together show every item once', async ({ game }) => {
  const twice = Data.items[0];
  await backpack(game, Data.items.map(i => i.id).concat(twice.id));
  const tabs = game.main.locator('.itemlist-bar .infobox-tab');
  const labels = await tabs.allTextContents();
  expect(labels[0]).toBe('All (' + (Data.items.length + 1) + ')');
  const all = Data.items.map(i => (i === twice ? i.name + ' x2' : i.name)).sort();
  expect((await names(game)).sort()).toEqual(all);

  let seen = [];
  for (const label of labels.slice(1)) {
    await tabs.getByText(label, { exact: true }).click();
    await expect(game.main.locator('.itemlist-bar .active')).toHaveText(label);
    const shown = await names(game);
    const count = shown.reduce((sum, n) => sum + Number((/ x(\d+)$/.exec(n) || [0, 1])[1]), 0);
    expect(label, 'the number on the tab').toContain('(' + count + ')');
    seen = seen.concat(shown);
  }
  expect(seen.sort(), 'every item in exactly one tab').toEqual(all);
  await game.checkScreen('Inventory filters');
});

test('every way of sorting puts the backpack in order', async ({ game }) => {
  await backpack(game, Data.items.map(i => i.id));
  const sort = game.main.getByRole('combobox', { name: 'Sort by' });
  const choices = await sort.locator('option').evaluateAll(list => list.map(o => o.value));
  const fields = { level: 'levelReq', weight: 'weight', value: 'value' };
  expect(choices.slice().sort()).toEqual(['level', 'name', 'recent', 'value', 'weight']);
  for (const choice of choices.slice(1).concat('recent')) {
    await sort.selectOption(choice);
    const shown = await names(game);
    expect(shown, choice + ': number of rows').toHaveLength(Data.items.length);
    if (choice === 'recent') expect(shown).toEqual(Data.items.map(i => i.name));
    else if (choice === 'name') expect(shown).toEqual(await game.page.evaluate(list => list.slice().sort((a, b) => a.localeCompare(b)), shown));
    else {
      const values = shown.map(name => Data.items.find(i => i.name === name)[fields[choice]] || 0);
      expect(values, 'sorted by ' + choice).toEqual(values.slice().sort((a, b) => b - a));
    }
  }
});

test('discarding asks first, one item or all of them', async ({ game }) => {
  const [a, b] = ['potion_minor_healing', 'tent_ragged_bedroll'].map(item);
  await backpack(game, [a.id, a.id, a.id, b.id]);
  const left = async () => (await game.stats()).inventory;

  game.answerNext(false);
  await game.button('Discard', row(game, b.name)).click();
  expect(game.dialogs.at(-1)).toContain('Discard ' + b.name);
  expect(await left()).toHaveLength(4);
  await game.button('Discard', row(game, b.name)).click();
  await expect(row(game, b.name)).toHaveCount(0);

  await game.button('Discard', row(game, a.name + ' x3')).click();
  await expect(row(game, a.name + ' x2')).toBeVisible();
  game.answerNext(false);
  await game.button('Discard all', row(game, a.name + ' x2')).click();
  expect(await left()).toEqual([a.id, a.id]);
  await game.button('Discard all', row(game, a.name + ' x2')).click();
  await expect(game.main).toContainText('Your backpack is empty.');
  expect(await left()).toEqual([]);
});

test('items can be dragged onto Auto-Equip, Unequip, Discard and their slot', async ({ game }) => {
  const sword = wearable.find(i => i.slot === 'weapon');
  const hat = wearable.find(i => i.slot === 'head' && !cursed(i));
  const potion = item('potion_minor_healing');
  await backpack(game, [sword.id, hat.id, potion.id]);

  await row(game, sword.name).dragTo(dropBox(game, 'Auto-Equip'));
  await expect(slotRow(game, 'weapon')).toContainText(sword.name);
  await row(game, potion.name).dragTo(dropBox(game, 'Auto-Equip'));
  await expect(game.toast).toContainText('This item cannot be equipped.');
  await row(game, potion.name).dragTo(dropBox(game, /^Unequip$/));
  await expect(game.toast).toContainText('not currently equipped');
  await row(game, hat.name).dragTo(slotRow(game, 'feet'));
  await expect(game.toast).toContainText("doesn't fit that slot");
  await row(game, hat.name).dragTo(slotRow(game, 'head'));
  await expect(slotRow(game, 'head')).toContainText(hat.name);
  await slotRow(game, 'weapon').dragTo(dropBox(game, /^Unequip$/));
  await expect(slotRow(game, 'weapon')).toContainText('empty');

  game.answerNext(false);
  await row(game, potion.name).dragTo(dropBox(game, 'Discard'));
  await expect.poll(() => game.dialogs.length).toBe(1);
  await expect(row(game, potion.name)).toBeVisible();
  await row(game, potion.name).dragTo(dropBox(game, 'Discard'));
  await expect(row(game, potion.name)).toHaveCount(0);
});

// ---------- Techs ----------

// In the order of the screen: by skill, and class techniques after them by class.
const source = tech => tech.skill || Data.classes.filter(c => c.abilities.some(a => a.techId === tech.id || (a.techIds || []).includes(tech.id))).map(c => c.name).join(', ');
const everyTech = Data.techs.filter(tech => !tech.monsterOnly);
const sources = Array.from(new Set(Object.keys(Data.skillInfo).concat(everyTech.map(source))));
const techs = sources.flatMap(name => everyTech.filter(tech => source(tech) === name));

// One row per technique; a row with several known ranks has a choice of rank.
const entryOf = tech => tech.chain || tech.id;
const entries = Array.from(new Set(techs.map(entryOf)));
const techRow = (game, tech) => game.main.locator('.tech-row').nth(entries.indexOf(entryOf(tech)));
const ranked = tech => techs.filter(t => entryOf(t) === entryOf(tech)).length > 1;
async function selectTech(game, tech) {
  if (ranked(tech)) await techRow(game, tech).getByRole('combobox').selectOption(tech.id);
  else await techRow(game, tech).click();
  await expect(techRow(game, tech), tech.name).toHaveClass(/selected/);
}

async function scholar(game) {
  await game.hero({ level: 100, stats: 5000, more: { techs: techs.map(t => t.id), techSets: [0, 1, 2].map(() => Array(8).fill(null)) } });
  await game.go('Techs');
}

// A slot's title: the name, and what is missing when the gear doesn't fit.
const named = name => new RegExp(exact(name).source.replace(/\$$/, '( — needs .*)?$'));

test('changing weapons tells which techniques stop working', { tag: '@phone' }, async ({ game }) => {
  const weapon = skill => wearable.find(i => i.slot === 'weapon' && i.skill === skill && !cursed(i));
  const sword = weapon('Swords'), spear = weapon('Polearms');
  await backpack(game, [sword.id, spear.id]);
  await game.page.evaluate(() => {
    const c = window.Game.state.character;
    c.techs = ['tech_cleave_1', 'tech_impale_1'];
    c.techSets[0] = c.techs.concat(Array(6).fill(null));
  });
  await game.button('Equip', row(game, sword.name)).click();
  await game.button('Equip', row(game, spear.name)).click();
  await expect(game.toast).toContainText('Cleave I needs a sword in your main hand.');
  await game.go('Techs');
  await expect(game.main.locator('.tech-row').filter({ hasText: 'Cleave' })).toContainText('needs a sword in your main hand');
  await expect(game.main.locator('.tech-row').filter({ hasText: 'Impale' })).not.toContainText('needs');
  await expect(game.main.locator('.tech-slot.gear-missing')).toHaveCount(1);
  await game.checkScreen('Techs with the wrong weapon');
});

test('techniques go into all three sets, can be cleared, and are kept after a reload', async ({ game }) => {
  await scholar(game);
  const set = n => game.main.locator('.infobox-tab', { hasText: exact('Set ' + n) });
  const slot = n => game.main.locator('.tech-slot').nth(n);
  await expect(game.main.locator('.tech-row')).toHaveCount(entries.length);
  await expect(game.main.locator('.tech-slot')).toHaveCount(8);

  for (let s = 0; s < 3; s++) {
    await set(s + 1).click();
    for (let n = 0; n < 8; n++) {
      await selectTech(game, techs[s * 8 + n]);
      await slot(n).click();
      await expect(slot(n), techs[s * 8 + n].name + ' in set ' + (s + 1)).toHaveAttribute('title', named(techs[s * 8 + n].name));
    }
  }
  await slot(7).click();
  await expect(slot(7)).toHaveAttribute('title', 'Empty slot');
  await expect(game.main.getByText('Unsaved changes')).toBeVisible();
  await game.button('Save Settings').click();
  await expect(game.toast).toContainText('Settings saved.');
  await expect(game.main.getByText('Unsaved changes')).toHaveCount(0);
  await game.checkScreen('Techs');

  await game.reload();
  await game.go('Techs');
  for (let s = 0; s < 3; s++) {
    await set(s + 1).click();
    for (let n = 0; n < 8; n++) {
      const title = s === 2 && n === 7 ? 'Empty slot' : techs[s * 8 + n].name;
      await expect(slot(n), 'set ' + (s + 1) + ' after the reload').toHaveAttribute('title', named(title));
    }
  }
});

test('a technique has one row, with a choice of rank for the sets', { tag: '@phone' }, async ({ game }) => {
  const bolts = Data.techs.filter(t => t.chain === 'Firebolt');
  await game.hero({ level: 60, skills: { Evocation: 30 }, more: { techs: bolts.slice(0, 5).map(t => t.id).concat('tech_focus_1'), techSets: [['tech_firebolt_4'].concat(Array(7).fill(null)), Array(8).fill(null), Array(8).fill(null)] } });
  await game.go('Techs');
  await expect(game.main.locator('.tech-row')).toHaveCount(2);
  const row = game.main.locator('.tech-row').filter({ hasText: 'Firebolt' });
  const rank = row.getByRole('combobox');
  const slot = n => game.main.locator('.tech-slot').nth(n);
  await expect(rank, 'the highest known rank comes first').toHaveValue(bolts[4].id);
  await expect(rank.locator('option')).toHaveText(['Rank V', 'Rank IV', 'Rank III', 'Rank II', 'Rank I']);
  await expect(row.locator('.in-set')).toHaveText('in set: IV');
  await expect(slot(0)).toHaveText('IV');

  // Opening the choice leaves the row alone; choosing a rank selects it and shows its Energy cost.
  await rank.click();
  await expect(row).not.toHaveClass(/selected/);
  await game.page.keyboard.press('Escape');
  await rank.selectOption(bolts[1].id);
  await expect(row).toHaveClass(/selected/);
  await expect(row).toContainText(bolts[1].energyCost + ' energy');
  await game.button('Info', row).click();
  await expect(game.window).toContainText('Firebolt II');
  await game.closeWindow();
  await slot(1).click();
  await expect(slot(1)).toHaveText('II');
  await expect(row.locator('.in-set')).toHaveText('in set: II, IV');
  await expect(rank, 'the choice stays').toHaveValue(bolts[1].id);
  await game.checkScreen('Techs with a choice of rank');
  expect((await game.stats()).techSets[0].slice(0, 3)).toEqual([bolts[3].id, bolts[1].id, null]);
});

// Opens the window of each technique whose position and id are given, and returns the texts.
async function techWindows(game, wanted) {
  return game.page.evaluate(wanted => {
    const row = n => document.querySelectorAll('#maincontent .tech-row')[n];
    return wanted.map(([n, id]) => {
      const rank = row(n).querySelector('select');
      if (rank) { rank.value = id; rank.dispatchEvent(new Event('change', { bubbles: true })); }
      Array.from(row(n).querySelectorAll('button')).find(b => b.textContent === 'Info').click();
      const box = document.querySelector('.infobox');
      const text = box ? box.textContent : '';
      if (box) box.querySelector('.infobox-close').click();
      return text;
    });
  }, wanted);
}

async function checkWindows(game, list) {
  await scholar(game);
  await game.button('Info', techRow(game, list[0])).click();
  await expect(game.window).toContainText(entryOf(list[0]));
  await game.closeWindow();
  const windows = await techWindows(game, list.map(tech => [entries.indexOf(entryOf(tech)), tech.id]));
  list.forEach((tech, n) => {
    expect(windows[n], tech.name + ': name').toContain(tech.name);
    expect(windows[n], tech.name + ': description').toContain(tech.desc);
  });
  await expect(game.window).toHaveCount(0);
}

test('every technique has an information window', async ({ game }) => {
  await checkWindows(game, techs);
});


// ---------- Status ----------

test('stat points are spent with the + buttons', async ({ game }) => {
  await game.hero({ level: 10, more: { statPoints: STATS.length + 1 } });
  const line = name => game.main.locator('.stat-row').filter({ has: game.page.locator('.stat-name', { hasText: exact(name) }) });
  const value = async name => Number(await line(name).locator('.stat-value').innerText());
  for (const name of STATS.concat(STATS[0])) {
    const before = await value(name);
    await game.button('+', line(name)).click();
    await expect(line(name).locator('.stat-value'), name).toHaveText(String(before + 1));
  }
  await expect(game.main).toContainText('Stat Points available: 0');
  await expect(game.button('+')).toHaveCount(0);
});

test('the Status screen shows the hero beside the text, whatever the class', { tag: '@phone' }, async ({ game }) => {
  const lines = Data.classes.filter(c => c.tier === 3).map(third => {
    const second = Data.classes.find(c => c.id === third.baseClass);
    return [second.baseClass, second.id, third.id];
  });
  for (const classes of [[]].concat(lines)) {
    await game.hero({ level: 100, race: 'Arkan', gender: 'Female', classes, more: { statPoints: 5, honor: 900, ascensionHigh: 9, legendaryClass: 'vaultbreaker' } });
    await expect(game.main.locator('.status-hero')).toBeVisible();
    await game.checkScreen('Status, ' + classes.join(' / '));
    const cut = await game.main.locator('.status-top .scroll-x').evaluate(n => n.scrollWidth - n.clientWidth);
    expect(cut, 'text cut off beside ' + classes.join(' / ')).toBeLessThanOrEqual(0);
  }
});

test('the hero picture does not make the Status panel higher on a computer', async ({ game, page }) => {
  for (const width of [1920, 1280, 900, 700]) {
    await page.setViewportSize({ width, height: 800 });
    for (const more of [{}, { statPoints: 5 }, { legendaryClass: 'vaultbreaker' }]) {
      for (const classes of [[], ['warrior', 'crusader', 'paladin']]) {
        await game.hero({ level: 70, classes, more });
        const [withHero, without] = await page.evaluate(() => {
          const top = document.querySelector('.status-top'), high = top.offsetHeight;
          document.querySelector('.status-hero').remove();
          return [high, top.offsetHeight];
        });
        expect(withHero, width + ' wide, ' + JSON.stringify(more)).toBe(without);
      }
    }
  }
});

test('every information button on the Status screen opens', async ({ game }) => {
  // Gear and blessings so that every combat stat is listed.
  const wear = Object.keys(SLOTS).map(slot => wearable.filter(i => i.slot === slot && !cursed(i))
    .sort((a, b) => Object.keys(b.bonuses || {}).length - Object.keys(a.bonuses || {}).length)[0].id);
  for (const key of Object.keys(Data.statInfo)) {
    const source = wearable.find(i => i.bonuses && i.bonuses[key] && !cursed(i));
    if (source) wear[Object.keys(SLOTS).indexOf(source.slot)] = source.id;
  }
  await game.hero({ level: 100, stats: 5000, wear, more: { shrineBuffs: Data.shrine.map(b => ({ id: b.id, battlesLeft: 5 })) } });
  const buttons = game.main.locator('.info-btn');
  // And one beside each travel skill that unlocks something on trips.
  const skills = ['Tracking', 'Herb Lore', 'Thievery'];
  await expect(buttons).toHaveCount(Object.keys(Data.statInfo).length + skills.length);
  const titles = [];
  for (let n = 0; n < await buttons.count(); n++) {
    await buttons.nth(n).click();
    await expect(game.window).toBeVisible();
    titles.push((await game.window.locator('.tcat').innerText()).replace('[x]', '').trim());
    await game.closeWindow();
  }
  expect(titles.sort()).toEqual(Object.values(Data.statInfo).map(info => info.name).concat(skills).sort());
  await game.checkScreen('Status');
});

test('the Classes tab shows all three tiers of every class line', async ({ game }) => {
  const cls = id => Data.classes.find(c => c.id === id);
  for (const third of Data.classes.filter(c => c.tier === 3)) {
    const line = [cls(cls(third.baseClass).baseClass), cls(third.baseClass), third];
    await game.hero({ level: 100, classes: line.map(c => c.id) });
    const tab = game.main.locator('.infobox-tab', { hasText: 'Classes' });
    if (!await game.main.getByText('Hero Tree', { exact: true }).isVisible()) await tab.click();
    for (const [n, label] of ['Calling', 'Ascension', 'Mastery'].entries()) {
      const tree = game.main.locator('.stat-row').filter({ has: game.page.locator('.stat-name', { hasText: exact(label) }) });
      await expect(tree, label + ' of the ' + third.name + ' line').toContainText(line[n].name);
    }
    for (const c of line) {
      for (const ability of c.abilities) await expect(game.main, c.name + ': ' + ability.name).toContainText(ability.name);
    }
  }
  await game.checkScreen('Classes');
});
