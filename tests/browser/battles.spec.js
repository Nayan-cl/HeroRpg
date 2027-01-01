// Fights: every command, every class, every technique, every monster, Champions, camping and foraging.
const { test, expect } = require('./game.js');
const Data = require('./content.js');

const REFUSED = /requires|You need|Not enough|not equipped|Unknown technique|no weapon|cannot answer|cannot use/;
const playable = Data.techs.filter(t => !t.monsterOnly);
const regulars = Data.monsters.filter(m => !m.boss);
const nearest = level => regulars.reduce((a, b) => Math.abs(b.level - level) < Math.abs(a.level - level) ? b : a);
const weakest = nearest(0);
const huntingFor = id => Data.areas.find(a => (a.monsters || []).indexOf(id) !== -1);

// All lines of the fight so far, the older ones included.
const messages = game => game.page.locator('.bscene-messages');
const command = (game, name) => game.button(name, game.page.locator('.bscene'));
const about = (game, name) => game.page.locator('.bscene').getByTitle('About ' + name, { exact: true });

// Starts a fight without going through Hunt. `tough` makes a monster that survives anything.
function fight(game, monsterId, options, tough) {
  return game.page.evaluate(([id, opts, hard]) => {
    const G = window.Game;
    G.state.battle = null;
    const b = G.Battle.start(id, opts || undefined);
    if (hard) { b.monster.hp = b.monster.hpMax = 1000000; }
    G.Screens.navigate('battle');
  }, [monsterId, options || null, !!tough]);
}

// Changes the running fight and draws it again.
function change(game, values) {
  return game.page.evaluate(v => {
    const b = window.Game.state.battle;
    if (v.monsterHp !== undefined) { b.monster.hp = v.monsterHp; b.monster.hpMax = Math.max(b.monster.hpMax, v.monsterHp); }
    if (v.hp !== undefined) b.player.hitPoints = v.hp;
    if (v.energy !== undefined) b.player.energy = v.energy;
    window.Game.Screens.navigate('battle');
  }, values);
}

// The scene is drawn only once the backdrop, the hero and the monster have loaded.
async function sceneDrawn(game, what) {
  await expect.poll(() => game.page.evaluate(() => {
    const canvas = document.querySelector('.bscene-canvas');
    if (!canvas || !canvas.width || !canvas.height) return 0;
    const small = document.createElement('canvas');
    small.width = small.height = 32;
    const g = small.getContext('2d');
    g.drawImage(canvas, 0, 0, 32, 32);
    const pixels = g.getImageData(0, 0, 32, 32).data;
    const colours = new Set();
    for (let i = 0; i < pixels.length; i += 4) colours.add(pixels[i] + ',' + pixels[i + 1] + ',' + pixels[i + 2]);
    return colours.size;
  }), { message: what + ': the battle scene stays empty' }).toBeGreaterThan(20);
}

async function hunt(game) {
  await game.hunt();
  await expect(game.page.locator('.bscene')).toBeVisible();
}

// Puts on the best gear this hero can use: { weapon: skill, offhand: 'shield' | 'weapon' | null, body: skill }.
function wear(game, want) {
  return game.page.evaluate(w => {
    const G = window.Game;
    const c = G.state.character;
    const best = (fits) => {
      const found = G.Data.items.filter(fits).sort((a, b) => (b.levelReq || 0) - (a.levelReq || 0))
        .find(item => G.Inventory.canUse(c, item).ok);
      if (!found) return;
      c.inventory.push(found.id);
      G.Inventory.equip(c, found.id);
    };
    c.equipment.offhand = null;
    if (w.weapon) best(i => i.slot === 'weapon' && i.skill === w.weapon);
    if (w.offhand) best(i => i.slot === 'offhand' && (i.damage !== undefined) === (w.offhand === 'weapon'));
    if (w.body) best(i => i.slot === 'body' && i.skill === w.body);
    G.Character.recalcDerived(c);
  }, want);
}

const WEAPON_SKILLS = Array.from(new Set(Data.items.filter(i => i.slot === 'weapon').map(i => i.skill)));
function gearFor(techs, fallbackWeapon) {
  const armor = techs.map(t => t.requiresArmorClass).find(Boolean);
  const offhandWeapon = techs.some(t => t.requiresOffhandWeapon);
  const weaponTech = techs.find(t => WEAPON_SKILLS.indexOf(t.skill) !== -1);
  return {
    weapon: weaponTech ? weaponTech.skill : fallbackWeapon,
    offhand: techs.some(t => t.requiresShield) ? 'shield' : offhandWeapon ? 'weapon' : null,
    body: armor ? armor.charAt(0).toUpperCase() + armor.slice(1).replace(/( armor)?$/i, ' Armor') : null
  };
}

test.describe('commands', () => {
  test('Attack, a technique, a potion, Defend, the log, Limit Break and Escape all work', { tag: '@phone' }, async ({ game }) => {
    const tech = playable.find(t => t.effect === 'damage' && !t.classOnly && t.rank === 1 && WEAPON_SKILLS.indexOf(t.skill) === -1);
    const potion = Data.items.find(i => i.combatUsable && i.heal && !i.levelReq) || Data.items.find(i => i.combatUsable && i.heal);
    const foe = nearest(20);
    await game.hero({ level: 20, at: huntingFor(foe.id).id, classes: ['warrior'], techs: [tech.id], items: [potion.id, potion.id], more: { fury: 30 } });
    await hunt(game);
    await change(game, { monsterHp: 100000 });
    const name = await game.page.evaluate(() => window.Game.state.battle.monster.name);
    const limit = await game.page.evaluate(() => window.Game.Battle.getLimitBreak(window.Game.state.character).name);

    for (const [title, shows] of [['Attack', 'Energy Cost'], ['Defend', 'Energy Cost'], [limit, 'Energy Cost'], [name, 'Weak to|Element']]) {
      await about(game, title).click();
      await expect(game.window, 'information about ' + title).toContainText(new RegExp(shows));
      await game.closeWindow();
    }

    await command(game, 'Attack').click();
    await expect(messages(game)).toContainText(/You (strike|hit|attack)|glancing|dodges|damage/i);

    await command(game, 'Techniques').click();
    await about(game, tech.name).click();
    await expect(game.window).toContainText(tech.name);
    await game.closeWindow();
    await game.page.locator('.tech-slot', { hasText: tech.name }).click();
    await expect(messages(game)).toContainText(tech.name);

    await change(game, { hp: 20 });
    await command(game, 'Items').click();
    await about(game, potion.name).first().click();
    await expect(game.window).toContainText(potion.name);
    await game.closeWindow();
    await game.page.locator('.bscene-list .stat-row', { hasText: potion.name }).first().getByRole('button', { name: 'Use' }).click();
    await expect(messages(game)).toContainText('You use ' + potion.name);
    expect((await game.stats()).inventory.filter(i => i === potion.id).length, 'potions left').toBe(1);

    const energy = (await game.stats()).energy;
    await command(game, 'Defend').click();
    await expect.poll(async () => (await game.stats()).energy, 'Energy after Defend').toBeLessThan(energy);

    await messages(game).click();
    await expect(game.page.locator('.bscene-log')).toContainText('appears!');
    await game.button('Close', game.page.locator('.bscene-log')).click();
    await expect(game.page.locator('.bscene-log')).toHaveCount(0);

    await command(game, limit).click();
    await expect(messages(game)).toContainText(limit);
    await expect(command(game, limit)).toBeDisabled();

    await game.checkScreen('battle');
    for (let i = 0; i < 30 && !(await game.page.locator('.bscene-outcome').count()); i++) {
      await change(game, { hp: (await game.stats()).hitPointsMax });
      await command(game, /^Escape/).click();
    }
    await expect(game.page.locator('.bscene-outcome')).toContainText('You escaped.');
    await game.leaveBattle();
    await expect(game.main.locator('.trip-ended')).toContainText('You escaped, and your trip is over');
  });

  test('a won fight gives rewards, the loot can be taken and Continue goes back to Explore', { tag: '@phone' }, async ({ game }) => {
    await game.hero({ level: weakest.level, stats: 5000, at: huntingFor(weakest.id).id });
    for (let i = 0; i < 40; i++) {
      await hunt(game);
      expect(await game.attackToTheEnd(8)).toBe('Victory!');
      for (const kind of ['xp', 'gold', 'ap']) {
        await expect(game.page.locator('.reward-row img[src$="currency_' + kind + '.png"]'), kind + ' icon').toBeVisible();
      }
      const outcome = game.page.locator('.bscene-outcome');
      await expect(outcome).toContainText(/\d+ XP\s*\d+ gold/);
      const loot = game.button('Loot', outcome);
      if (await loot.count()) {
        const id = await game.page.evaluate(() => window.Game.state.battle.pendingLoot || window.Game.state.battle.pendingStolenLoot);
        const before = (await game.stats()).inventory.filter(x => x === id).length;
        await loot.click();
        await expect(loot).toHaveCount(0);
        expect((await game.stats()).inventory.filter(x => x === id).length, id + ' in the backpack').toBeGreaterThan(before);
        await game.leaveBattle();
        await expect(game.main.locator('.trip-panel')).toBeVisible();
        return;
      }
      await game.leaveBattle();
    }
    throw new Error('no monster dropped anything in 40 won fights');
  });

  test('loot that does not fit asks to make room', { tag: '@phone' }, async ({ game }) => {
    await game.hero({ level: weakest.level, at: huntingFor(weakest.id).id });
    await game.page.evaluate(() => {
      const G = window.Game;
      const c = G.state.character;
      const bySize = G.Data.items.filter(i => i.weight > 0).sort((a, b) => b.weight - a.weight);
      for (const item of bySize) {
        while (G.Inventory.currentWeight(c) + item.weight <= G.Inventory.carryCapacity(c)) c.inventory.push(item.id);
      }
      G.persist();
    });
    const loot = game.button('Loot', game.page.locator('.bscene-outcome'));
    for (let i = 0; i < 40 && !(await loot.count()); i++) {
      if (await game.page.locator('.bscene').count()) await game.leaveBattle();
      await hunt(game);
      await change(game, { monsterHp: 1 });
      await game.attackToTheEnd(8);
    }
    const outcome = game.page.locator('.bscene-outcome');
    await expect(outcome).toContainText('Make room');
    const id = await game.page.evaluate(() => window.Game.state.battle.pendingLoot || window.Game.state.battle.pendingStolenLoot);
    await loot.click();
    await expect(game.toast).toContainText('too much weight');
    for (let i = 0; i < 20 && (await outcome.getByText('Make room').count()); i++) {
      await outcome.getByRole('button', { name: 'Drop', exact: true }).first().click();
    }
    await expect(outcome.getByText('Make room')).toHaveCount(0);
    await loot.click();
    await expect(loot).toHaveCount(0);
    expect((await game.stats()).inventory).toContain(id);
  });

  test('a lost fight shows Defeat and the hero is back afterwards', { tag: '@phone' }, async ({ game }) => {
    await game.hero({ level: 1, at: huntingFor(weakest.id).id, gold: 100 });
    await fight(game, nearest(20).id);
    const outcome = game.page.locator('.bscene-outcome');
    for (let i = 0; i < 10 && !(await outcome.count()); i++) {
      await change(game, { hp: 1 });
      await command(game, 'Defend').click();
    }
    await expect(outcome).toContainText('Defeat...');
    await game.leaveBattle();
    await expect(game.main.locator('.place-here')).toBeVisible();
    const hero = await game.stats();
    expect(hero.hitPoints).toBe(1);
    expect(hero.gold, 'gold after dying').toBeLessThan(100);
  });

  test('out of Energy only Escape is left', { tag: '@phone' }, async ({ game }) => {
    await game.hero({ level: weakest.level, at: huntingFor(weakest.id).id });
    await hunt(game);
    await change(game, { monsterHp: 100000, energy: 1 });
    await command(game, 'Attack').click();
    for (const name of ['Attack', 'Items', 'Defend']) await expect(command(game, name)).toBeDisabled();
    await expect(game.page.locator('.bscene-messages')).toContainText('out of Energy');
    await expect(command(game, /^Escape/)).toBeEnabled();
  });

  test('the menu is locked during a fight, and a reload in a fight leaves the save whole', { tag: '@phone' }, async ({ game }) => {
    await game.hero({ level: weakest.level, at: huntingFor(weakest.id).id, name: 'Reload' });
    await hunt(game);
    await change(game, { monsterHp: 100000 });
    await expect(game.page.locator(game.phone ? '#mobiletabs' : '#navlist')).toHaveText('In battle...');
    await command(game, 'Attack').click();
    await game.reload();
    await expect(game.page.locator('.bscene')).toHaveCount(0);
    await expect(game.main).toContainText('Reload the Human');
    await hunt(game);
    await command(game, 'Attack').click();
    await expect(messages(game)).not.toBeEmpty();
  });
});

test.describe('classes', () => {
  const classById = id => Data.classes.find(c => c.id === id);
  const lineOf = cls => (cls.tier < 4 && cls.baseClass ? lineOf(classById(cls.baseClass)) : []).concat(cls.id);
  const techsOf = cls => cls.abilities.reduce((all, a) => all.concat(a.techIds || (a.techId ? [a.techId] : [])), [])
    .map(id => Data.techs.find(t => t.id === id));
  const LEVELS = { 1: 5, 2: 30, 3: 60 };
  const ROOT_WEAPON = { warrior: 'Swords', magician: 'Rods', thief: 'Knives' };

  for (const cls of Data.classes) {
    test('the ' + cls.name + ' casts every class technique in a fight', async ({ game }) => {
      const level = LEVELS[cls.tier] || Math.max(60, (cls.obtain && cls.obtain.minLevel) || 0);
      const line = lineOf(cls);
      const techs = techsOf(cls);
      expect(techs.length, cls.name + ' has no technique').toBeGreaterThan(0);
      await game.hero({ level, classes: line, abilities: true, techs: techs.map(t => t.id), shards: 1000 });
      await wear(game, gearFor(techs, ROOT_WEAPON[line[0]] || 'Swords'));
      await game.page.evaluate(at => { window.Game.state.character.currentLocation = at; }, huntingFor(nearest(level).id).id);
      await fight(game, nearest(level).id, null, true);
      await sceneDrawn(game, cls.name);
      await command(game, 'Techniques').click();
      for (let i = 0; i < techs.length; i++) {
        const tech = techs[i];
        await game.page.evaluate(() => {
          const b = window.Game.state.battle;
          const c = b.player;
          c.hitPoints = c.hitPointsMax;
          c.energy = c.energyMax;
          b.playerStatuses = [];
          b.monster.hp = b.monster.hpMax;
          b.monster.energy = b.monster.energyMax;
          if (b.companion) b.companion.hp = b.companion.hpMax;
          window.Game.Screens.navigate('battle');
        });
        if (i % 8 === 0 && i) await game.page.locator('.bscene-list').getByText('Set ' + (i / 8 + 1), { exact: true }).click();
        await game.page.locator('.bscene-list .tech-slot')
          .filter({ has: game.page.getByText(tech.name, { exact: true }) }).click();
        const expected = tech.summonKind ? Data.companions.find(k => k.id === tech.summonKind).name : tech.name;
        await expect(messages(game), cls.name + ' casting ' + tech.name).toContainText(expected);
        await expect(messages(game), cls.name + ' casting ' + tech.name).not.toContainText(REFUSED);
      }
      await game.checkScreen(cls.name);
    });
  }

  for (const base of Data.classes.filter(c => c.tier === 1)) {
    test('the ' + base.name + ' is drawn for every race and gender', async ({ game }) => {
      for (const race of ['Human', 'Arkan']) {
        for (const gender of ['Male', 'Female']) {
          await game.hero({ level: 5, race, gender, classes: [base.id] });
          await game.page.evaluate(at => { window.Game.state.character.currentLocation = at; }, huntingFor(weakest.id).id);
          await fight(game, weakest.id);
          await sceneDrawn(game, race + ' ' + gender + ' ' + base.name);
          await game.checkScreen(race + ' ' + gender + ' ' + base.name);
        }
      }
    });
  }
});

test.describe('techniques', () => {
  const GROUP = 40;

  // A new fight with everything this technique asks for.
  function prepare(game, tech, monsterId) {
    return game.page.evaluate(([id, foe]) => {
      const G = window.Game;
      const c = G.state.character;
      G.state.battle = null;
      const t = G.Data.techs.find(x => x.id === id);
      c.lineage = { tier1: null, tier2: null, tier3: null };
      c.legendaryClass = null;
      c.classes = {};
      if (t.classOnly) G.Classes.obtainClass(c, t.classId);
      c.techs = [id];
      c.techSets = [0, 1, 2].map(s => [s ? null : id, null, null, null, null, null, null, null]);
      c.animaShards = 1000;
      c.companion = null;
      if (t.requiresCompanion) G.Companion.summon(c, t.requiresCompanion);
      c.hitPoints = c.hitPointsMax;
      c.energy = c.energyMax;
      const b = G.Battle.start(foe);
      b.monster.hp = b.monster.hpMax = 1000000;
      c.hitPoints = c.hitPointsMax;
      G.Screens.navigate('battle');
    }, [tech.id, monsterId]);
  }

  for (let from = 0; from < playable.length; from += GROUP) {
    const group = playable.slice(from, from + GROUP);
    test('every technique can be cast, numbers ' + (from + 1) + ' to ' + (from + group.length), async ({ game }) => {
      await game.hero({ level: 100, at: huntingFor(weakest.id).id });
      let open = false;
      let worn = '';
      for (const tech of group) {
        const gear = gearFor([tech], 'Swords');
        if (JSON.stringify(gear) !== worn) {
          await game.page.evaluate(() => { window.Game.state.battle = null; });
          await wear(game, gear);
          worn = JSON.stringify(gear);
        }
        await prepare(game, tech, weakest.id);
        if (!open) { await command(game, 'Techniques').click(); open = true; }
        await game.page.locator('.bscene-list .tech-slot').click();
        const expected = tech.summonKind ? Data.companions.find(k => k.id === tech.summonKind).name : tech.name;
        await expect(messages(game), 'casting ' + tech.name).toContainText(expected);
        await expect(messages(game), 'casting ' + tech.name).not.toContainText(REFUSED);
      }
    });
  }

  const gates = [
    ['a shield', t => t.requiresShield, /You need .*Shield/],
    ['a second weapon', t => t.requiresOffhandWeapon, /You need .*offhand/],
    ['a kind of armor', t => t.requiresArmorClass, /You need .*Armor/],
    ['a weapon', t => t.weaponTech, /no weapon equipped/],
    ['a matching weapon', t => t.weaponTech && t.skill === 'Knives', /You need a knife in your main hand/],
    ['a companion', t => t.requiresCompanion, /requires a bound/],
    ['Anima Shards', t => t.effect === 'buff' && t.shardCost, /You need \d+ Anima Shards/]
  ];

  test('a technique that lacks something says what it needs', async ({ game }) => {
    await game.hero({ level: 100, at: huntingFor(weakest.id).id });
    let open = false;
    for (const [what, has, says] of gates) {
      const tech = playable.find(has);
      if (!tech) continue;
      await game.page.evaluate(() => { window.Game.state.battle = null; });
      await wear(game, { weapon: 'Swords' });
      await game.page.evaluate(gone => {
        const e = window.Game.state.character.equipment;
        e.body = null;
        if (gone) e.weapon = null;
      }, what === 'a weapon');
      await prepare(game, tech, weakest.id);
      await game.page.evaluate(() => {
        const b = window.Game.state.battle;
        b.player.animaShards = 0;
        b.player.companion = null;
        b.companion = null;
        window.Game.Screens.navigate('battle');
      });
      if (!open) { await command(game, 'Techniques').click(); open = true; }
      await game.page.locator('.bscene-list .tech-slot').click();
      await expect(messages(game), tech.name + ' without ' + what).toContainText(says);
    }
  });
});

test.describe('monsters', () => {
  async function meet(game, monster) {
    await sceneDrawn(game, monster.name);
    await expect(game.page.locator('.bscene-plate'), monster.name).toContainText(monster.name);
    await about(game, monster.name).click();
    await expect(game.window, 'information about ' + monster.name).toContainText(monster.desc);
    await game.closeWindow();
    const energy = (await game.stats()).energy;
    await command(game, 'Defend').click();
    await expect.poll(async () => (await game.stats()).energy, monster.name + ': Defend').toBeLessThan(energy);
    await game.checkScreen(monster.name);
    // A few monsters dodge now and then.
    expect(await game.attackToTheEnd(6), monster.name).toBe('Victory!');
    await game.leaveBattle();
  }

  for (const area of Data.areas) {
    const here = (area.monsters || []).concat(area.lair ? [area.lair.monsterId] : [])
      .map(id => Data.monsters.find(m => m.id === id));
    if (!here.length) continue;
    test('every monster of ' + area.name + ' can be fought and beaten', async ({ game }) => {
      await game.hero({ level: 100, stats: 5000, at: area.id });
      for (const monster of here) {
        if (area.lair && area.lair.monsterId === monster.id) {
          await game.go('Explore');
          await game.page.evaluate(id => {
            window.Game.state.character.lairs[id] = window.BALANCE.TRIP_LAIR_CLUES;
            window.Game.Screens.navigate('explore');
          }, area.id);
          await game.button('Head for the Lair').click();
          await game.page.evaluate(() => {
            const G = window.Game;
            const t = G.Trip.get();
            while (!t.waiting) {
              t.sinceEvent = 0;
              t.track = null;
              G.Trip.advance(G.Trip.turnMs(t));
              if (t.waiting && t.waiting.kind !== 'lair') { t.phase = 'walk'; t.waiting = null; }
            }
            G.Screens.navigate('explore');
          });
          await game.button('Fight the boss').click();
        } else {
          await fight(game, monster.id);
        }
        await meet(game, monster);
      }
    });
  }

  test('no monster is left without a place', () => {
    const placed = new Set(Data.areas.reduce((all, a) => all.concat(a.monsters || [], a.lair ? [a.lair.monsterId] : []), []));
    expect(Data.monsters.filter(m => !m.roaming && !placed.has(m.id)).map(m => m.name)).toEqual([]);
  });

  test('a Champion of every kind shows its name and trait and can be beaten', async ({ game }) => {
    const affixes = await game.hero({ level: 10, stats: 5000, at: huntingFor(weakest.id).id })
      .then(() => game.page.evaluate(() => window.BALANCE.CHAMPION_AFFIXES));
    for (const affix of affixes) {
      await fight(game, weakest.id, { champion: true, affix });
      const label = affix.charAt(0).toUpperCase() + affix.slice(1);
      await expect(game.page.locator('.bscene-plate'), affix).toContainText('Champion ' + weakest.name);
      await expect(game.page.locator('.bscene-plate'), affix).toContainText('[CHAMPION - ' + label + ']');
      await expect(messages(game), affix).toContainText('A Champion prowls the area');
      await sceneDrawn(game, affix + ' Champion');
      expect(await game.attackToTheEnd(8), affix + ' Champion').toBe('Victory!');
      await game.leaveBattle();
    }
  });

  test('hunting long enough brings a Champion', async ({ game }) => {
    await game.hero({ level: 10, stats: 5000, at: huntingFor(weakest.id).id });
    for (let i = 0; i < 200; i++) {
      await hunt(game);
      if (await game.page.locator('.bscene-plate', { hasText: 'Champion' }).count()) return;
      await game.attackToTheEnd(8);
      await game.leaveBattle();
    }
    throw new Error('200 fights and no Champion');
  });
});

test.describe('camp', () => {
  async function until(game, button, kinds) {
    await game.hero({ level: weakest.level, stats: 5000, at: huntingFor(weakest.id).id });
    await game.go('Explore');
    const seen = new Set();
    for (let i = 0; i < 150 && seen.size < Object.keys(kinds).length; i++) {
      // Half the nights with empty pockets, so that thieves can find nothing.
      await game.page.evaluate(gold => {
        const c = window.Game.state.character;
        c.gold = gold;
        c.platinum = 0;
        c.energy = c.energyMax;
        c.hitPoints = c.hitPointsMax;
      }, i % 2 ? 500 : 0);
      await game.button(button).click();
      await game.arrive();
      const said = await game.toast.textContent();
      const kind = Object.keys(kinds).find(k => kinds[k].test(said));
      expect(kind, button + ' said: ' + said).toBeTruthy();
      seen.add(kind);
      if (await game.page.locator('.bscene').count()) {
        expect(['ambush', 'thievesFoundNothing'], said).toContain(kind);
        await expect(messages(game)).toContainText('ambushed');
        expect(await game.attackToTheEnd(8)).toBe('Victory!');
        await game.leaveBattle();
      }
    }
    expect(Array.from(seen).sort(), button + ': what happened').toEqual(Object.keys(kinds).sort());
  }

  test('camping can pass quietly, be robbed or be ambushed', async ({ game }) => {
    await until(game, 'Camp', {
      robbery: /make off with \d+ gold/,
      thievesFoundNothing: /pockets empty/,
      ambush: /ambushed in your sleep/,
      quiet: /You make camp and recover \d+ HP and \d+ Energy\.$/
    });
  });
});

// The figures of the scene, in CSS pixels, and the windows around them.
test.describe('an upright phone', () => {
  const bosses = Data.monsters.filter(m => m.boss);

  async function standing(game, what, ally) {
    await expect.poll(() => game.page.evaluate(() => Object.keys(window.Game.UI.BattleScene.places()).length), what).toBe(ally ? 3 : 2);
    const places = await game.page.evaluate(() => window.Game.UI.BattleScene.places());
    const top = async s => (await game.page.locator(s).boundingBox()).y;
    const menu = await top('.bscene-menu');
    for (const who of Object.keys(places)) {
      expect(places[who].feet, what + ': the feet of the ' + who + ' are above the menu').toBeLessThanOrEqual(menu);
      expect(places[who].feet, what + ': the ' + who + ' stands near the menu').toBeGreaterThan(menu - 60);
    }
    const plate = await game.page.locator('.bscene-plate').boundingBox();
    expect(places.hero.top, what + ': the hero is below the plate').toBeGreaterThan(plate.y + plate.height);
  }

  for (const [width, height] of [[360, 560], [360, 624], [390, 844], [480, 832]]) {
    test('everyone stands above the menu at ' + width + ' by ' + height, async ({ game }) => {
      await game.page.setViewportSize({ width, height });
      const foe = nearest(15), boss = bosses[0];
      for (const id of [foe.id, boss.id]) {
        const area = Data.areas.find(a => JSON.stringify(a).indexOf('"' + id + '"') !== -1);
        await game.hero({ level: 20, stats: 500, at: area.id, classes: ['warrior'], more: { fury: 30 } });
        await fight(game, id, null, true);
        await sceneDrawn(game, id);
        await expect(command(game, 'Attack')).toBeVisible();
        await standing(game, id);
        await command(game, 'Attack').click();
        await standing(game, id + ' after a blow');
      }
    });
  }

  test('the companion stands above the menu too', async ({ game }) => {
    await game.page.setViewportSize({ width: 360, height: 624 });
    const bind = Data.techs.find(t => t.summonKind);
    await game.hero({ level: 60, at: huntingFor(weakest.id).id, classes: ['magician', 'wizard', 'conjurer'], abilities: true, techs: [bind.id] });
    await fight(game, weakest.id, null, true);
    await command(game, 'Techniques').click();
    await game.page.locator('.bscene-list .tech-slot', { hasText: bind.name }).click();
    await standing(game, bind.name, true);
  });
});
