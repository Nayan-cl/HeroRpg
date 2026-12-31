// HeroRPG remake — world: travel, camping, town facilities (DESIGN.md §2 world/locations,
// §6 economy & towns; New_Player_Guide.md §5.1-5.4 Traveling/Hunting/Battling/Healing).
// Pure state-mutation module (no DOM access), mirroring the PLAN.md architecture rule for
// js/core/battle.js.

var Game = window.Game || {};

Game.World = (function () {

  function getArea(areaId) {
    var list = Game.Data.areas || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === areaId) return list[i];
    }
    return null;
  }

  function currentArea() {
    var c = Game.state.character;
    if (!c) return null;
    return getArea(c.currentLocation);
  }

  function getFacility(area, type) {
    if (!area || !area.facilities) return null;
    for (var i = 0; i < area.facilities.length; i++) {
      if (area.facilities[i].type === type) return area.facilities[i];
    }
    return null;
  }

  // Shared with js/core/battle.js: routes through Game.Battle._rng() (default Math.random) so
  // tests can stub the same single rng surface instead of adding a second one.
  // Everything in this file draws through it.
  function rng() {
    return Game.Battle._rng();
  }

  // Shared by hunting trips and camp()'s ambush mishap: the area's regular (non-boss) monster pool.
  // Bosses never come from either random source — they stay explicit Lair fights (area.lair).
  function nonBossPool(area) {
    var pool = (area.monsters || []).filter(function (monsterId) {
      var def = Game.Battle.getMonsterDef(monsterId);
      return def && !def.boss;
    });
    // invented, docs/SPEC-FIRST-LEVELS.md §2.2: newcomers meet only the weakest monsters, if the
    // area has any.
    if (Game.state.character.level >= BALANCE.HUNT_NEWCOMER_LEVEL) return pool;
    var weak = pool.filter(function (monsterId) {
      return Game.Battle.getMonsterDef(monsterId).level <= BALANCE.HUNT_NEWCOMER_MONSTER_LEVEL;
    });
    return weak.length ? weak : pool;
  }

  // The value the bound Eidolons give (docs/SPEC-EIDOLONS.md section 7), 0 without them.
  function gift(c, effect) {
    return Game.Eidolons ? Game.Eidolons.gift(c, effect) : 0;
  }

  // Eidolon news is named in the message so the toast mentions it.
  function withNews(message, news) {
    return (news || []).reduce(function (text, n) { return text + ' ' + n.title + '!'; }, message);
  }

  // The area's monsters as the weather draws them out.
  function encounterPool(c, area) {
    var pool = nonBossPool(area);
    return Game.Elements ? Game.Elements.huntPool(c, area, pool) : pool;
  }

  // ---------------- Travel (New_Player_Guide.md §5.1 "Traveling") ----------------

  // archived: Level.md "All areas have minimum level requirements."
  function travelTo(areaId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot travel during a battle.' };
    var area = getArea(areaId);
    if (!area) return { ok: false, message: 'Unknown location.' };
    // v1.3.1 fix 4 [invented]: a character's own home town is always reachable, regardless of its
    // minLevel gate — no archived record of this exemption survives, but without it an Arkan
    // character (home: Saratus, js/core/character.js create(); Saratus gated at minLevel 14,
    // js/data/areas.js) cannot accept or turn in their own L1/L6/L8 racial quests at their own
    // starting town until level 14. Game.Character.homeTownId(c) re-derives the home town from
    // race every call — NOT a new persisted field.
    var isHomeTown = Game.Character && Game.Character.homeTownId && Game.Character.homeTownId(c) === areaId;
    if (!isHomeTown && c.level < area.minLevel) {
      return { ok: false, message: 'Requires Level ' + area.minLevel + ' (you are Level ' + c.level + ').' };
    }
    if (Game.Trip && Game.Trip.held()) return { ok: false, message: Game.Trip.held() };
    if (Game.Trip) Game.Trip.stop();
    c.currentLocation = areaId;
    // Phase 5: mark visit-step progress on active quests (guarded — same optional-hook style
    // as the Game.World shrine hooks in battle.js).
    if (Game.Quests) Game.Quests.recordVisit(areaId);
    var news = Game.Eidolons ? Game.Eidolons.onTravel(c, area) : [];
    if (Game.persist) Game.persist();
    return { ok: true, message: withNews('You travel to ' + area.name + '.', news) };
  }

  // ---------------- Camp (New_Player_Guide.md §5.4 "Healing") ----------------

  // Best tent's tentQuality restores that fraction of max HP AND Energy (fraction+Energy
  // inclusion invented; New_Player_Guide.md only documents HP restore scaled by tent quality:
  // "restore your HP by a percentage depending on whether you have a tent... Better tents
  // restore more HP"). Hunting areas only — "you cannot camp" mid-battle, and camping is
  // presented under the Hunt link in town-less wilderness (archived layout).
  function bestTentQuality(c) {
    var best = BALANCE.CAMP_HEAL_NO_TENT;
    for (var i = 0; i < c.inventory.length; i++) {
      var item = Game.Inventory.getItem(c.inventory[i]);
      if (item && item.tags && item.tags.indexOf('tent') !== -1 && item.tentQuality > best) {
        best = item.tentQuality;
      }
    }
    return best;
  }

  // camp()'s risk roll. archived: reference/forum/t-756.md — a player
  // complained "those damn thieves keep taking all my damn gold whenever I try to rest [camping]
  // ... I have only ever had enough GP to sleep in the inn like one time"; developer Nerevar's
  // reply: "you should use the vault to prevent your gold from being stolen while camping." That
  // exchange is the authority for the mechanic below; BALANCE.CAMP_* rates are invented. Returns
  // the raw outcome only (no message text). rng() order: event roll, then (if an event fires) a
  // robbery-vs-ambush roll, then (if ambush) a pool-pick roll.
  function rollRiskEvent(c, area) {
    if (rng() >= BALANCE.CAMP_EVENT_CHANCE * (1 - gift(c, 'riskLess'))) {
      return { event: 'none' };
    }

    // An event strikes: robbery (CAMP_ROBBERY_WEIGHT of events) or ambush (the remainder) —
    // invented split, the risk itself is archived (t-756.md above).
    var robbery = rng() < BALANCE.CAMP_ROBBERY_WEIGHT;
    var carried = Game.Character.goldTotalAsGold(c);
    var foundNothing = false;
    if (robbery && carried <= 0) {
      // Carrying 0 gold: thieves find nothing to steal — escalate straight to an ambush instead
      // (invented flavor, per the phase brief).
      robbery = false;
      foundNothing = true;
    }

    if (robbery) {
      var less = gift(c, 'robberyLess');
      var stolen = less > 0
        ? Math.ceil(carried * BALANCE.CAMP_ROBBERY_GOLD_FRACTION * (1 - less) - 1e-9) // no rounding-error gold
        : Math.ceil(carried * BALANCE.CAMP_ROBBERY_GOLD_FRACTION);
      spendGold(c, stolen); // carried gold only (platinum+gold) — vault is untouched, per Nerevar's advice
      return { event: 'robbery', stolen: stolen };
    }

    // Ambush: the hunting trips' non-boss pool; no champion roll (invented: ambushers caught
    // you off guard — ordinary monsters, not the rarer Champion encounter).
    var pool = encounterPool(c, area);
    if (pool.length === 0) {
      // Nothing to ambush with — degrade gracefully to a no-event outcome.
      return { event: 'none', foundNothing: foundNothing };
    }
    var pick = pool[Math.floor(rng() * pool.length)];
    var battle = Game.Battle.start(pick, { ambush: true });
    return { event: 'ambush', monsterId: pick, battle: battle, foundNothing: foundNothing };
  }

  // Camping risk (user-directed feature; makes Inn vs Camp a real decision — camp is free but
  // risky, Inn stays the safe/complete option). See rollRiskEvent above for the shared risk-roll
  // mechanic and its archived citation.
  function camp() {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot camp during a battle.' };
    var area = currentArea();
    if (!area || area.type !== 'hunting') {
      return { ok: false, message: 'You can only camp in a hunting area.' };
    }

    if (Game.Trip && Game.Trip.held()) return { ok: false, message: Game.Trip.held() };
    if (Game.Trip) Game.Trip.stop(); // docs/SPEC-HUNTING-TRIPS.md section 2: camping ends the trip

    // (a) Heal/energy restore applies FIRST — you did sleep some, even if the night goes wrong
    // afterward.
    var shareBefore = c.hitPoints / c.hitPointsMax;
    var hpBefore = c.hitPoints;
    var energyBefore = c.energy;
    var noTent = !c.inventory.some(function (id) {
      var item = Game.Inventory.getItem(id);
      return !!(item && item.tags && item.tags.indexOf('tent') !== -1);
    });
    var quality = bestTentQuality(c);
    var campMore = gift(c, 'campMore');
    var fullEnergy = gift(c, 'campEnergy') > 0;
    var hpGain = Math.round(c.hitPointsMax * quality * (1 + campMore));
    var energyGain = fullEnergy ? c.energyMax
      : Math.round(c.energyMax * quality * BALANCE.CAMP_ENERGY_FRACTION_OF_HEAL * (1 + campMore));
    // Feature B (user-directed): camp recovery is HEALING (unlike the Inn, which is rest) and is
    // therefore halved while Haunted, consistent with the potion/tech halving in js/core/battle.js
    // useItem/useTech. Energy restore is untouched — Haunting only ever affects HP healing (spec:
    // "ALL magical/consumable healing HALVED").
    if (hpGain > 0 && Game.Character && Game.Character.hasAffliction && Game.Character.hasAffliction(c, 'haunting')) {
      hpGain = Math.max(1, Math.round(hpGain * BALANCE.HAUNTING_HEAL_MULT));
    }
    c.hitPoints = Math.min(c.hitPointsMax, c.hitPoints + hpGain);
    c.energy = Math.min(c.energyMax, c.energy + energyGain);
    // With a gift at work, name what was really restored.
    if (campMore || fullEnergy) {
      hpGain = Math.max(0, c.hitPoints - hpBefore);
      energyGain = Math.max(0, c.energy - energyBefore);
    }
    var message = 'You make camp and recover ' + hpGain + ' HP and ' + energyGain + ' Energy.';
    if (Game.Eidolons) {
      message = withNews(message, Game.Eidolons.onCamp(c, area, { share: shareBefore, noTent: noTent }));
    }

    // (b) Roll the risk event AFTER healing, through the single shared rng() stub point (the
    // same Game.Battle._rng() surface everything routes through — see rng()'s comment above).
    var risk = rollRiskEvent(c, area);
    if (Game.Elements) Game.Elements.tick(c); // after the ambush, which came in the weather that was shown
    if (risk.event === 'robbery') {
      message += ' Thieves creep into your camp and make off with ' + risk.stolen + ' gold! ' +
        '(Your Vault gold stays safe from camp robberies.)'; // archived advice: reference/forum/t-756.md
      if (Game.persist) Game.persist();
      return { ok: true, message: message, event: 'robbery', stolen: risk.stolen };
    }
    if (risk.event === 'ambush') {
      var monsterDef = Game.Battle.getMonsterDef(risk.monsterId);
      message += risk.foundNothing
        ? ' Thieves creep into your camp but find your pockets empty — before you can rest easy, ' + (monsterDef ? Game.Battle.withA(monsterDef.name, true) : 'a monster') + ' catches your scent!'
        : ' You are ambushed in your sleep!';
      if (Game.persist) Game.persist();
      return { ok: true, message: message, event: 'ambush', monsterId: risk.monsterId, battle: risk.battle };
    }
    // event === 'none' — either a clean high roll, or a robbery-turned-ambush that found an empty
    // non-boss pool to ambush with (foundNothing, degraded gracefully).
    if (risk.foundNothing) message += ' Thieves creep into your camp but find your pockets empty.';
    if (Game.persist) Game.persist();
    return { ok: true, message: message, event: 'none' };
  }

  // ---------------- Forage (v1.4 P4, G4 — docs/SPEC-V1.4-GAMEPLAY.md §5) ----------------
  // [archived] concept: reference/forum/t-449.md ("Luck determines what kind of items you can
  // Forage for" — the same thread that describes tradeskill plans). [revised] keying: the remake
  // has no Luck stat, so what's available instead follows the current hunting area's own
  // `forage: [itemIds]` table (js/data/areas.js). Hunting areas only, same gate as camp() above.
  // bag: item ids kept, and the names of what is in the pack, left behind and in the Vault.
  function addForageYield(c, itemId, bag) {
    var item = Game.Inventory.getItem(itemId);
    if (!item) return;
    if (Game.Inventory.addItem(c, itemId)) {
      bag.pack.push(item.name);
    } else if (gift(c, 'overflowVault')) {
      c.vault.items.push(itemId); // Pack Tortoise
      bag.vault.push(item.name);
    } else {
      // Weight overflow never blocks the rest of the find; the message names what stayed behind.
      bag.left.push(item.name);
      return;
    }
    bag.items.push(itemId);
  }

  // Health and Energy a forage restores (Dryad). Returns the sentence, or ''.
  function forageRest(c) {
    var healShare = gift(c, 'forageHeal');
    var energyShare = gift(c, 'forageEnergy');
    var parts = [];
    if (healShare > 0) {
      var heal = Math.max(1, Math.round(c.hitPointsMax * healShare));
      if (Game.Character.hasAffliction && Game.Character.hasAffliction(c, 'haunting')) {
        heal = Math.max(1, Math.round(heal * BALANCE.HAUNTING_HEAL_MULT));
      }
      var hp = Math.max(0, Math.min(c.hitPointsMax, c.hitPoints + heal) - c.hitPoints);
      c.hitPoints += hp;
      if (hp) parts.push(hp + ' HP');
    }
    if (energyShare > 0) {
      var energy = Math.max(0, Math.min(c.energyMax, c.energy + Math.round(c.energyMax * energyShare)) - c.energy);
      c.energy += energy;
      if (energy) parts.push(energy + ' Energy');
    }
    return parts.length ? ' You recover ' + parts.join(' and ') + '.' : '';
  }

  // docs/SPEC-SECONDARY-STATS.md §2.7: Luck's archived "lucky pick" forage role (reference/forum/
  // t-449.md). Picks a base candidate (always one rng() call, same as before this spec); only when
  // Luck is above 0 does it roll an extra chance (one more rng() call) to draw a SECOND candidate
  // and keep whichever has the higher item `value` — NO extra rng() call at Luck 0, so existing
  // forage tests' rng sequence is unaffected.
  function pickForageItem(c, table) {
    var candidate = table[Math.floor(rng() * table.length)];
    var luck = (Game.Character && Game.Character.getSecondaryStat) ? Game.Character.getSecondaryStat(c, 'luck') : 0;
    if (luck > 0 && rng() < luck * BALANCE.LUCK_FORAGE_PICK_PER_POINT) {
      var candidate2 = table[Math.floor(rng() * table.length)];
      var item1 = Game.Inventory.getItem(candidate);
      var item2 = Game.Inventory.getItem(candidate2);
      var v1 = (item1 && item1.value) || 0;
      var v2 = (item2 && item2.value) || 0;
      if (v2 > v1) candidate = candidate2;
    }
    return candidate;
  }

  // docs/SPEC-OILS-WEATHER.md section 4: while there is weather, one more roll for its essence. Not a normal
  // find, so it counts for no Eidolon deed.
  function forageEssence(c, area, bag) {
    var essence = Game.Elements ? Game.Elements.weatherAt(c, area.id).essence : [];
    if (!essence.length) return;
    var r = rng();
    if (r >= BALANCE.ESSENCE_FORAGE_CHANCE) return;
    var el = essence[Math.floor(r / BALANCE.ESSENCE_FORAGE_CHANCE * essence.length)];
    addForageYield(c, 'essence_' + el.toLowerCase(), bag);
  }

  function questNeeds(c, itemId) {
    return !!Game.Quests && (Game.Data.quests || []).some(function (quest) {
      var entry = Game.Quests.entry(c, quest.id);
      return !!entry && entry.status === 'active' && quest.steps.some(function (step) {
        return step.kind === 'collect' && step.itemId === itemId && !Game.Quests.stepSatisfied(c, entry, step);
      });
    });
  }

  // The one an active quest still needs, else the one of the higher value; the first on a tie.
  function betterFind(c, a, b) {
    var needA = questNeeds(c, a), needB = questNeeds(c, b);
    if (needA !== needB) return needA ? a : b;
    var itemA = Game.Inventory.getItem(a), itemB = Game.Inventory.getItem(b);
    return ((itemB && itemB.value) || 0) > ((itemA && itemA.value) || 0) ? b : a;
  }

  // The first item of a find. options: herb = id of the rare herb that may take its place, best = drawn twice
  // (docs/SPEC-TRIP-EXPANSION.md section 5). Without them no extra draw.
  function drawFind(c, table, options) {
    if (options && options.herb && rng() < BALANCE.TRIP_HERB_CHANCE) return options.herb;
    var id = pickForageItem(c, table);
    return options && options.best ? betterFind(c, id, pickForageItem(c, table)) : id;
  }

  // The one find in a thief's chest (section 7); the fight it ends is still on screen. options as drawFind.
  // Returns { items: ids that reached the pack or the Vault, message }.
  function chestFind(options) {
    var c = Game.state.character;
    var area = currentArea();
    var table = (area && area.forage) || [];
    var bag = { items: [], pack: [], left: [], vault: [] };
    if (table.length) addForageYield(c, drawFind(c, table, options), bag);
    var message = bag.pack.length ? 'You find: ' + bag.pack.join(', ') + '.' : '';
    if (bag.vault.length) message = bag.vault.join(', ') + ' went to your Vault.';
    if (bag.left.length) message = 'You cannot carry ' + bag.left.join(', ') + ', so it stays behind.';
    return { items: bag.items, message: message };
  }

  // One find of a hunting trip (docs/SPEC-HUNTING-TRIPS.md section 3); always at least one item.
  // options: second = more chance of a second item, twice = every item found counts double (Herb Pouch).
  // Returns { ok, message, items: ids that reached the pack or the Vault }.
  function forage(options) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.', items: [] };
    if (Game.state.battle) return { ok: false, message: 'You cannot forage during a battle.', items: [] };
    var area = currentArea();
    if (!area || area.type !== 'hunting') {
      return { ok: false, message: 'You can only forage in a hunting area.', items: [] };
    }

    var table = area.forage || [];
    var bag = { items: [], pack: [], left: [], vault: [] };
    var heavy = Game.Inventory.currentWeight(c) / Game.Inventory.carryCapacity(c);
    var times = options && options.twice ? 2 : 1;
    var found = 0;
    function take(first) {
      var id = first ? drawFind(c, table, options) : pickForageItem(c, table);
      if (Game.Inventory.getItem(id)) found += 1;
      for (var i = 0; i < times; i++) addForageYield(c, id, bag);
    }
    if (table.length > 0) take(true);
    if (rng() < BALANCE.FORAGE_SECOND_ITEM + gift(c, 'forageSecond') + ((options && options.second) || 0) && table.length > 0) {
      take();
      var third = gift(c, 'forageThird'); // drawn only when the gift is there
      if (third > 0 && rng() < third) take();
    }
    forageEssence(c, area, bag);

    var message = bag.pack.length > 0
      ? 'You find: ' + bag.pack.join(', ') + '.'
      : (bag.items.length || bag.left.length ? 'Your pack is full.' : 'You find nothing worth keeping.');
    if (bag.vault.length > 0) {
      message += ' ' + bag.vault.join(', ') + ' went to your Vault.';
    }
    if (bag.left.length > 0) {
      message += ' You couldn\'t carry everything — ' + bag.left.join(', ') + ' was left behind.';
    }
    message += forageRest(c);
    if (Game.Eidolons) {
      message = withNews(message, Game.Eidolons.onForage(c, area, { found: found, heavy: heavy }));
    }
    if (Game.persist) Game.persist();
    return { ok: true, message: message, items: bag.items };
  }

  // ---------------- Inn (New_Player_Guide.md §5.4 "Healing" — "pay to stay at an inn") ----------------

  function innFee(c) {
    if (gift(c, 'freeInn')) return 0; // Aquess
    return BALANCE.INN_FEE_BASE + BALANCE.INN_FEE_PER_LEVEL * c.level; // invented
  }

  function innRest() {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot rest during a battle.' };
    var area = currentArea();
    var inn = getFacility(area, 'inn');
    if (!inn) return { ok: false, message: 'There is no Inn here.' };
    var fee = innFee(c);
    if (Game.Character.goldTotalAsGold(c) < fee) {
      return { ok: false, message: 'You cannot afford the Inn (' + fee + ' gold).' };
    }
    spendGold(c, fee);
    c.hitPoints = c.hitPointsMax;
    c.energy = c.energyMax;
    // DESIGN.md §4 adapted rule: fury resets daily in the original multiplayer game; in this
    // single-player remake it resets on death/flee (Phase 3) and, additionally, on Inn rest —
    // the closest single-player analogue to "a new day" (invented adaptation).
    c.fury = 0;
    var news = Game.Eidolons ? Game.Eidolons.onInn(c) : [];
    if (Game.persist) Game.persist();
    var rest = fee ? 'You rest at the Inn for ' + fee + ' gold.' : 'You rest at the Inn.';
    return { ok: true, message: withNews(rest + ' HP, Energy, and Fury are restored.', news) };
  }

  // ---------------- Gold helpers (spend, mirrors Character.addGold) ----------------

  function spendGold(c, amountGold) {
    var total = Game.Character.goldTotalAsGold(c) - amountGold;
    if (total < 0) return false;
    c.platinum = Math.floor(total / BALANCE.GOLD_PER_PLATINUM);
    c.gold = total % BALANCE.GOLD_PER_PLATINUM;
    return true;
  }

  // ---------------- Shop (New_Player_Guide.md via DESIGN.md §6; per-town stock in areas.js) ----------------

  function shopStock(area) {
    var shop = getFacility(area, 'shop');
    return shop ? shop.stock : [];
  }

  function buy(itemId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot shop during a battle.' };
    var area = currentArea();
    var stock = shopStock(area);
    if (!area || stock.indexOf(itemId) === -1) return { ok: false, message: 'That item is not sold here.' };
    var item = Game.Inventory.getItem(itemId);
    if (!item) return { ok: false, message: 'Unknown item.' };
    if (Game.Character.goldTotalAsGold(c) < item.value) {
      return { ok: false, message: 'You cannot afford ' + item.name + ' (' + item.value + ' gold).' };
    }
    // Add the item first so a failed addItem (over capacity) never charges the player.
    var added = Game.Inventory.addItem(c, itemId);
    if (!added) {
      return { ok: false, message: 'You cannot carry ' + item.name + ' — too much weight.' };
    }
    spendGold(c, item.value);
    if (Game.persist) Game.persist();
    return { ok: true, message: 'You bought ' + item.name + ' for ' + item.value + ' gold.' };
  }

  // ---------------- AA Exchange (v1.4 P2, G1 — docs/SPEC-V1.4-GAMEPLAY.md §3) ----------------
  // [archived] the "AA list" (reference/site/homepage_2006.md "Added 20+ items to the AA list for
  // all price ranges"); a per-town 'exchange' facility whose stock is priced in Advantage Points
  // (character.ap) instead of gold — mirrors buy() above (same "add item first, so a failed
  // addItem never charges the player" ordering, same battle/facility/afford gates), spending AP
  // instead of gold and reading stock as { itemId, costAp } pairs instead of a plain id list.
  function exchangeStock(area) {
    var exchange = getFacility(area, 'exchange');
    return exchange ? exchange.stock : [];
  }

  function buyAp(itemId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot shop during a battle.' };
    var area = currentArea();
    var stock = exchangeStock(area);
    var entry = null;
    for (var i = 0; i < stock.length; i++) {
      if (stock[i].itemId === itemId) { entry = stock[i]; break; }
    }
    if (!area || !entry) return { ok: false, message: 'That item is not sold here.' };
    var item = Game.Inventory.getItem(itemId);
    if (!item) return { ok: false, message: 'Unknown item.' };
    if ((c.ap || 0) < entry.costAp) {
      return { ok: false, message: 'You cannot afford ' + item.name + ' (' + entry.costAp + ' Advantage Points).' };
    }
    // Add the item first so a failed addItem (over capacity) never spends AP.
    var added = Game.Inventory.addItem(c, itemId);
    if (!added) {
      return { ok: false, message: 'You cannot carry ' + item.name + ' — too much weight.' };
    }
    c.ap -= entry.costAp;
    if (Game.persist) Game.persist();
    return { ok: true, message: 'You bought ' + item.name + ' for ' + entry.costAp + ' Advantage Points.' };
  }

  function sellValue(item) {
    var more = gift(Game.state.character, 'sellMore'); // Ember Hart
    if (item.sells !== undefined) return item.sells;
    return Math.floor(item.value * BALANCE.SHOP_SELL_RATE * (1 + more)); // invented rate
  }

  // Inventory only — equipped items cannot be sold directly (unequip first).
  function sell(itemId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot shop during a battle.' };
    if (c.inventory.indexOf(itemId) === -1) {
      return { ok: false, message: 'You do not have that item (or it is equipped).' };
    }
    var item = Game.Inventory.getItem(itemId);
    if (!item) return { ok: false, message: 'Unknown item.' };
    var payout = sellValue(item);
    Game.Inventory.removeFromInventory(c, itemId);
    Game.Character.addGold(c, payout);
    if (Game.persist) Game.persist();
    return { ok: true, message: 'You sold ' + item.name + ' for ' + payout + ' gold.' };
  }

  // ---------------- Vault (Recent_Updates.md 2007-08-01; account-wide safe storage, no fees) ----------------

  // v1.3.1 fix 8: the four vault ops below were missing BOTH gates every sibling town-facility op
  // already has — a Game.state.battle check (like buy/sell/innRest/camp/travelTo) and a facility
  // presence check (like learnTech/buyBuff gate on 'academy'/'shrine'). Mirroring those exactly
  // (same error-message style) so the Vault behaves like every other facility.
  function depositGold(amountGold) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot use the Vault during a battle.' };
    var area = currentArea();
    if (!getFacility(area, 'vault')) return { ok: false, message: 'There is no Vault here.' };
    if (amountGold <= 0) return { ok: false, message: 'Enter a positive amount.' };
    if (Game.Character.goldTotalAsGold(c) < amountGold) {
      return { ok: false, message: 'You do not have that much gold.' };
    }
    spendGold(c, amountGold);
    vaultAddGold(c, amountGold);
    if (Game.persist) Game.persist();
    return { ok: true, message: 'Deposited ' + amountGold + ' gold into the Vault.' };
  }

  function withdrawGold(amountGold) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot use the Vault during a battle.' };
    var area = currentArea();
    if (!getFacility(area, 'vault')) return { ok: false, message: 'There is no Vault here.' };
    if (amountGold <= 0) return { ok: false, message: 'Enter a positive amount.' };
    var vaultTotal = c.vault.platinum * BALANCE.GOLD_PER_PLATINUM + c.vault.gold;
    if (vaultTotal < amountGold) return { ok: false, message: 'The Vault does not hold that much gold.' };
    vaultSpendGold(c, amountGold);
    Game.Character.addGold(c, amountGold);
    if (Game.persist) Game.persist();
    return { ok: true, message: 'Withdrew ' + amountGold + ' gold from the Vault.' };
  }

  function vaultAddGold(c, amount) {
    c.vault.gold += amount;
    while (c.vault.gold >= BALANCE.GOLD_PER_PLATINUM) {
      c.vault.gold -= BALANCE.GOLD_PER_PLATINUM;
      c.vault.platinum += 1;
    }
  }

  function vaultSpendGold(c, amount) {
    var total = c.vault.platinum * BALANCE.GOLD_PER_PLATINUM + c.vault.gold - amount;
    c.vault.platinum = Math.floor(total / BALANCE.GOLD_PER_PLATINUM);
    c.vault.gold = total % BALANCE.GOLD_PER_PLATINUM;
  }

  // Vault items are weightless storage (archived: "store items and gold (safely)") — they never
  // count toward Game.Inventory.currentWeight, since they live in c.vault.items, not c.inventory.
  // Cursed-equipped items can't be deposited: they live in c.equipment, not c.inventory, until
  // the Shrine's uncurse() moves them back — so the inventory-membership check below already
  // excludes them without any special-casing.
  function depositItem(itemId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot use the Vault during a battle.' };
    var area = currentArea();
    if (!getFacility(area, 'vault')) return { ok: false, message: 'There is no Vault here.' };
    if (c.inventory.indexOf(itemId) === -1) {
      return { ok: false, message: 'You do not have that item (or it is equipped).' };
    }
    var item = Game.Inventory.getItem(itemId);
    Game.Inventory.discard(c, itemId); // removes exactly one copy from c.inventory
    c.vault.items.push(itemId);
    if (Game.persist) Game.persist();
    return { ok: true, message: 'Deposited ' + (item ? item.name : itemId) + ' into the Vault.' };
  }

  function withdrawItem(itemId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    if (Game.state.battle) return { ok: false, message: 'You cannot use the Vault during a battle.' };
    var area = currentArea();
    if (!getFacility(area, 'vault')) return { ok: false, message: 'There is no Vault here.' };
    var idx = c.vault.items.indexOf(itemId);
    if (idx === -1) return { ok: false, message: 'That item is not in your Vault.' };
    var item = Game.Inventory.getItem(itemId);
    var weight = item ? item.weight : 0;
    if (Game.Inventory.currentWeight(c) + weight > Game.Inventory.carryCapacity(c)) {
      return { ok: false, message: 'You cannot carry ' + (item ? item.name : itemId) + ' — too much weight.' };
    }
    c.vault.items.splice(idx, 1);
    c.inventory.push(itemId);
    if (Game.persist) Game.persist();
    return { ok: true, message: 'Withdrew ' + (item ? item.name : itemId) + ' from the Vault.' };
  }

  // ---------------- Academy (Techniques.md, Techs.md; homepage_2007.md chain-gating model) ----------------

  function learnableTechs() {
    // Phase 6a: classOnly techs (js/data/techs.js) are bought with Class Levels in the Academy's
    // Class Abilities section (js/core/classes.js buyAbility), NOT with Training Points here.
    return (Game.Data.techs || []).filter(function (t) { return !t.monsterOnly && !t.classOnly; });
  }

  // ---------------- v1.13: per-town Academy curricula ----------------
  // Each academy teaches only techs whose governing-skill requirement is at or below its own cap
  // (js/balance.js ACADEMY_SKILLREQ_CAP -- see there for the citation and the full ladder). This
  // gates WHERE a rank is bought, never what it does: a tech already known is never touched, so
  // legacy saves keep every technique they learned under the old flat curriculum.

  function academyCap(areaId) {
    var caps = (typeof BALANCE !== 'undefined' && BALANCE.ACADEMY_SKILLREQ_CAP) || {};
    // Fail-open: an academy town absent from the table teaches everything, so adding a town can
    // never silently strand a tech (tests/test_academy.js asserts the table stays complete).
    return Object.prototype.hasOwnProperty.call(caps, areaId) ? caps[areaId] : Infinity;
  }

  // Every academy town, cheapest cap first — the order techs become available along the journey.
  function academyTowns() {
    var out = [];
    (Game.Data.areas || []).forEach(function (a) {
      if (getFacility(a, 'academy')) out.push({ id: a.id, name: a.name, minLevel: a.minLevel || 0, cap: academyCap(a.id) });
    });
    out.sort(function (x, y) { return x.cap - y.cap || x.minLevel - y.minLevel; });
    return out;
  }

  function teachesTech(areaId, tech) {
    if (!tech) return false;
    return (tech.skillReq || 0) <= academyCap(areaId);
  }

  // The EARLIEST academy that teaches this tech — what the UI/wiki tell the player when a rank is
  // not on the local curriculum ("Taught at ..."). null if no academy teaches it (a data bug the
  // test suite forbids, handled gracefully here rather than crashing the panel).
  function academyForTech(tech) {
    var towns = academyTowns();
    for (var i = 0; i < towns.length; i++) {
      if (teachesTech(towns[i].id, tech)) return towns[i];
    }
    return null;
  }

  // Chain gating (invented model, per homepage_2007.md news: "per-spell chains... gated by
  // governing skill level, learned at a trainer"): rank>1 requires the previous rank in the same
  // chain already known, AND the governing skill at or above tech.skillReq.
  function previousRankId(tech) {
    if (tech.rank <= 1) return null;
    var list = Game.Data.techs || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].chain === tech.chain && list[i].rank === tech.rank - 1) return list[i].id;
    }
    return null;
  }

  // areaId defaults to where the player is standing; pass it explicitly to ask "could I learn this
  // at town X?" (the Academy panel and the wiki both do).
  function canLearn(c, tech, areaId) {
    var failures = [];
    if (c.techs.indexOf(tech.id) !== -1) {
      failures.push('Already known.');
      return { ok: false, failures: failures };
    }
    var where = areaId || (currentArea() && currentArea().id);
    if (where && !teachesTech(where, tech)) {
      var host = academyForTech(tech);
      failures.push(host
        ? 'Not taught at this Academy — ' + host.name + ' teaches it (level ' + host.minLevel + ').'
        : 'Not taught at this Academy.');
    }
    if (tech.rank > 1) {
      var prevId = previousRankId(tech);
      if (!prevId || c.techs.indexOf(prevId) === -1) {
        failures.push('Requires ' + tech.chain + ' rank ' + (tech.rank - 1) + ' to be known first.');
      }
    }
    var skLevel = (tech.skill && c.skills[tech.skill]) ? c.skills[tech.skill].level : 0;
    if (tech.skillReq && skLevel < tech.skillReq) {
      failures.push('Requires ' + tech.skill + ' ' + tech.skillReq + ' (you have ' + skLevel + ').');
    }
    if (c.trainingPoints < tech.trainingCost) {
      failures.push('Requires ' + tech.trainingCost + ' Training Points (you have ' + c.trainingPoints + ').');
    }
    return { ok: failures.length === 0, failures: failures };
  }

  function learnTech(techId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    var area = currentArea();
    if (!getFacility(area, 'academy')) return { ok: false, message: 'There is no Academy here.' };
    var tech = null;
    var list = Game.Data.techs || [];
    for (var i = 0; i < list.length; i++) { if (list[i].id === techId) tech = list[i]; }
    // v1.3.1 fix 1: classOnly techs (js/data/techs.js) have no trainingCost field, so the
    // `c.trainingPoints < tech.trainingCost` check in canLearn() above (`x < undefined` is always
    // false) passed vacuously and c.trainingPoints -= undefined below corrupted it to NaN.
    // learnableTechs() already excludes classOnly techs (js/core/world.js above) — this rejection
    // must match it exactly so the Academy's Training-Points path can never reach a classOnly tech
    // (those are bought with Class Levels instead, via Game.Classes.buyAbility).
    if (!tech || tech.monsterOnly || tech.classOnly) return { ok: false, message: 'Unknown technique.' };
    var check = canLearn(c, tech);
    if (!check.ok) return { ok: false, message: check.failures.join(' ') };
    c.trainingPoints -= tech.trainingCost;
    c.techs.push(techId);
    if (Game.persist) Game.persist();
    return { ok: true, message: 'Learned ' + tech.name + '.' };
  }

  // ---------------- Spirit Shrine (Eldor only; Anima_Shards.md, Cursed.md) ----------------

  function buyBuff(buffId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    var area = currentArea();
    if (!getFacility(area, 'shrine')) return { ok: false, message: 'There is no Spirit Shrine here.' };
    var buff = null;
    var list = Game.Data.shrine || [];
    for (var i = 0; i < list.length; i++) { if (list[i].id === buffId) buff = list[i]; }
    if (!buff) return { ok: false, message: 'Unknown buff.' };
    if (c.animaShards < buff.shardCost) {
      return { ok: false, message: 'You need ' + buff.shardCost + ' Anima Shards (you have ' + c.animaShards + ').' };
    }
    c.animaShards -= buff.shardCost;
    // Refresh duration if already active, otherwise add a new entry (invented: no stacking of
    // the same buff — Anima_Shards.md does not specify, so the simpler behavior is chosen).
    var existing = null;
    for (var j = 0; j < c.shrineBuffs.length; j++) {
      if (c.shrineBuffs[j].id === buffId) existing = c.shrineBuffs[j];
    }
    if (existing) {
      existing.battlesLeft = buff.battles;
    } else {
      c.shrineBuffs.push({ id: buffId, battlesLeft: buff.battles });
    }
    if (Game.persist) Game.persist();
    return { ok: true, message: 'You are blessed with ' + buff.name + ' for ' + buff.battles + ' battles.' };
  }

  // Feature B (user-directed): Spirit Shrine service that cures the Haunting affliction (see
  // balance.js HAUNTING_* comment / js/core/character.js addAffliction/removeAffliction). Fee
  // mirrors innFee's base+per-level shape. Only meaningful while haunted — the UI (js/ui/screen-town.js
  // renderShrinePanel) only offers this panel while Game.Character.hasAffliction(c,'haunting').
  function cleanseHauntingFee(c) {
    return BALANCE.HAUNTING_CLEANSE_FEE_BASE + BALANCE.HAUNTING_CLEANSE_FEE_PER_LEVEL * c.level; // invented (user-directed)
  }

  function cleanseHaunting() {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    var area = currentArea();
    if (!getFacility(area, 'shrine')) return { ok: false, message: 'There is no Spirit Shrine here.' };
    if (!Game.Character || !Game.Character.hasAffliction || !Game.Character.hasAffliction(c, 'haunting')) {
      return { ok: false, message: 'You are not Haunted.' };
    }
    var fee = cleanseHauntingFee(c);
    if (Game.Character.goldTotalAsGold(c) < fee) {
      return { ok: false, message: 'The Shrine requires ' + fee + ' gold to cleanse the Haunting.' };
    }
    spendGold(c, fee);
    Game.Character.removeAffliction(c, 'haunting');
    if (c.eidolons) c.eidolons.hauntWins = 0;
    if (Game.persist) Game.persist();
    return { ok: true, message: 'The Shrine cleanses the Haunting from you for ' + fee + ' gold.' };
  }

  // archived: Cursed.md "at the cost of a fee depending on the value of the items being removed."
  function uncurse(slot) {
    return Game.Curses.takeOff(slot);
  }

  // ---------------- Synthesis (Eldor only; Synthesis_Shop.md) ----------------

  function getRecipe(recipeId) {
    var list = Game.Data.recipes || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === recipeId) return list[i];
    }
    return null;
  }

  // Counts how many of each required input id the character has available in c.inventory
  // (unequipped only) so multi-copy recipes (e.g. 2x same dagger) are checked correctly.
  function missingInputs(c, recipe) {
    var have = {};
    for (var i = 0; i < c.inventory.length; i++) {
      have[c.inventory[i]] = (have[c.inventory[i]] || 0) + 1;
    }
    var need = {};
    for (var j = 0; j < recipe.inputs.length; j++) {
      need[recipe.inputs[j]] = (need[recipe.inputs[j]] || 0) + 1;
    }
    var missing = [];
    for (var id in need) {
      if (!Object.prototype.hasOwnProperty.call(need, id)) continue;
      var shortfall = need[id] - (have[id] || 0);
      if (shortfall > 0) missing.push({ itemId: id, shortfall: shortfall });
    }
    return missing;
  }

  function synthesize(recipeId) {
    var c = Game.state.character;
    if (!c) return { ok: false, message: 'No character.' };
    var area = currentArea();
    if (!getFacility(area, 'synthesis')) return { ok: false, message: 'There is no Synthesis Shop here.' };
    var recipe = getRecipe(recipeId);
    if (!recipe) return { ok: false, message: 'Unknown recipe.' };

    var missing = missingInputs(c, recipe);
    if (missing.length > 0) {
      var names = missing.map(function (m) {
        var it = Game.Inventory.getItem(m.itemId);
        return (m.shortfall > 1 ? m.shortfall + 'x ' : '') + (it ? it.name : m.itemId);
      });
      return { ok: false, message: 'Missing: ' + names.join(', ') + '.' };
    }
    if (Game.Character.goldTotalAsGold(c) < recipe.gold) {
      return { ok: false, message: 'You need ' + recipe.gold + ' gold to synthesize this.' };
    }

    var outputItem = Game.Inventory.getItem(recipe.output);

    // Verify the output will fit AFTER the inputs are consumed, BEFORE consuming anything —
    // otherwise a near-capacity synthesis would eat the inputs and gold yet drop the output.
    var inputsWeight = 0;
    for (var w = 0; w < recipe.inputs.length; w++) {
      var inputItem = Game.Inventory.getItem(recipe.inputs[w]);
      if (inputItem) inputsWeight += inputItem.weight;
    }
    var outputWeight = outputItem ? outputItem.weight : 0;
    if (Game.Inventory.currentWeight(c) - inputsWeight + outputWeight > Game.Inventory.carryCapacity(c)) {
      return { ok: false, message: 'You cannot carry ' + (outputItem ? outputItem.name : recipe.output) + ' — too much weight. Free up space first.' };
    }

    // Consume inputs (one inventory copy per listed input id).
    for (var i = 0; i < recipe.inputs.length; i++) {
      Game.Inventory.discard(c, recipe.inputs[i]);
    }
    spendGold(c, recipe.gold);
    Game.Inventory.addItem(c, recipe.output);

    if (Game.persist) Game.persist();
    return { ok: true, message: 'You synthesize ' + Game.Battle.withA(outputItem ? outputItem.name : recipe.output, true) + '.' };
  }

  // ---------------- Shrine-buff battle integration hooks (called from js/core/battle.js) ----------------

  function shrineBonus(c, effect) {
    var total = 0;
    for (var i = 0; i < (c.shrineBuffs || []).length; i++) {
      var entry = c.shrineBuffs[i];
      var def = null;
      var list = Game.Data.shrine || [];
      for (var j = 0; j < list.length; j++) { if (list[j].id === entry.id) def = list[j]; }
      if (def && def.effect === effect) total += def.power;
    }
    return total;
  }

  // Decrements every active shrine buff by one battle-end (win/loss/flee all count per spec),
  // dropping any that reach zero. Called once from Game.Battle at the end of a battle.
  function tickShrineBuffsOnBattleEnd(c) {
    if (!c || !Array.isArray(c.shrineBuffs)) return;
    var remaining = [];
    for (var i = 0; i < c.shrineBuffs.length; i++) {
      var entry = c.shrineBuffs[i];
      entry.battlesLeft -= 1;
      if (entry.battlesLeft > 0) remaining.push(entry);
    }
    c.shrineBuffs = remaining;
  }

  return {
    getArea: getArea,
    currentArea: currentArea,
    getFacility: getFacility,
    travelTo: travelTo,
    nonBossPool: nonBossPool,
    encounterPool: encounterPool,
    camp: camp,
    forage: forage,
    bestTentQuality: bestTentQuality,
    innFee: innFee,
    innRest: innRest,
    shopStock: shopStock,
    buy: buy,
    sell: sell,
    sellValue: sellValue,
    chestFind: chestFind,
    exchangeStock: exchangeStock,
    buyAp: buyAp,
    depositGold: depositGold,
    withdrawGold: withdrawGold,
    depositItem: depositItem,
    withdrawItem: withdrawItem,
    learnableTechs: learnableTechs,
    canLearn: canLearn,
    learnTech: learnTech,
    academyCap: academyCap,
    academyTowns: academyTowns,
    teachesTech: teachesTech,
    academyForTech: academyForTech,
    buyBuff: buyBuff,
    uncurse: uncurse,
    cleanseHauntingFee: cleanseHauntingFee,
    cleanseHaunting: cleanseHaunting,
    spendGold: spendGold,
    getRecipe: getRecipe,
    missingInputs: missingInputs,
    synthesize: synthesize,
    shrineBonus: shrineBonus,
    tickShrineBuffsOnBattleEnd: tickShrineBuffsOnBattleEnd
  };
})();

window.Game = Game;
